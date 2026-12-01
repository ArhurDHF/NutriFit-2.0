import { z } from 'zod';
import { subDays } from 'date-fns';
import type { Goals, Meal, ActivityLog, DailyLog, User, MealType, MealSuggestion, RecognizedItem } from '../../src/lib/types';
import { calculateDailyTotals, compareWeeks, getWeeklyStats, latestWeight, toDateKey, mealsOn } from '../../src/lib/analytics';
import { getRecipes, bestFoodMatch, normalize, getFoodByName, nutrientsFor } from '../foods';
import { callGemini, geminiEnabled, parseJsonLoose, AIProviderError } from './gemini';
import { classifyMessage, RISK_RESPONSE, CLINICAL_RESPONSE, OFFTOPIC_RESPONSE, SYSTEM_RULES } from './guardrails';

/**
 * Contexto enviado à IA: somente metas e indicadores já calculados pelo módulo analítico.
 * Não inclui nome, e-mail nem data de nascimento (princípio da necessidade — LGPD).
 */
export interface AIContext {
  now: string;
  hour: number;
  goals: Goals;
  activityLevel: string;
  targetWeight: number;
  currentWeight: number | null;
  today: { calories: number; protein: number; carbs: number; fat: number; fiber: number; water: number; burned: number };
  remaining: { calories: number; protein: number; carbs: number; fat: number; water: number };
  percent: { calories: number; protein: number; carbs: number; fat: number; water: number };
  todayMeals: { mealType: MealType; name: string; calories: number; protein: number; carbs: number; fat: number }[];
  week: { avgCalories: number; avgProtein: number; daysWithRecords: number; daysInCalorieRange: number; caloriesChangePct: number; lowProteinWeekendDays: number };
}

const pct = (v: number, g: number) => (g > 0 ? Math.round((v / g) * 100) : 0);

export function buildContext(user: User, data: { meals: Meal[]; activities: ActivityLog[]; dailyLogs: DailyLog[] }, now = new Date()): AIContext {
  const g = user.goals;
  const todayKey = toDateKey(now);
  const t = calculateDailyTotals(data.meals, todayKey, data.activities, data.dailyLogs);
  const week = getWeeklyStats(data.meals, data.dailyLogs, now);
  const recorded = week.filter((d) => d.calories > 0);
  const cmp = compareWeeks(data.meals, data.dailyLogs, now);
  const weekendLow = week.filter((d) => {
    const day = new Date(`${d.date}T12:00:00`).getDay();
    return (day === 0 || day === 6) && d.calories > 0 && d.protein < g.dailyProtein * 0.8;
  }).length;
  return {
    now: now.toISOString(),
    hour: now.getHours(),
    goals: g,
    activityLevel: user.activityLevel,
    targetWeight: user.targetWeight,
    currentWeight: latestWeight(data.dailyLogs),
    today: { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber, water: t.water, burned: t.burned },
    remaining: {
      calories: Math.round(g.dailyCalories - t.calories),
      protein: Math.round((g.dailyProtein - t.protein) * 10) / 10,
      carbs: Math.round((g.dailyCarbs - t.carbs) * 10) / 10,
      fat: Math.round((g.dailyFat - t.fat) * 10) / 10,
      water: Math.max(0, g.dailyWater - t.water),
    },
    percent: {
      calories: pct(t.calories, g.dailyCalories),
      protein: pct(t.protein, g.dailyProtein),
      carbs: pct(t.carbs, g.dailyCarbs),
      fat: pct(t.fat, g.dailyFat),
      water: pct(t.water, g.dailyWater),
    },
    todayMeals: mealsOn(data.meals, todayKey).map((m) => ({
      mealType: m.mealType,
      name: m.name,
      calories: m.calories,
      protein: m.protein,
      carbs: m.carbs,
      fat: m.fat,
    })),
    week: {
      avgCalories: Math.round(recorded.reduce((s, d) => s + d.calories, 0) / (recorded.length || 1)),
      avgProtein: Math.round(recorded.reduce((s, d) => s + d.protein, 0) / (recorded.length || 1)),
      daysWithRecords: recorded.length,
      daysInCalorieRange: recorded.filter((d) => d.calories >= g.dailyCalories * 0.9 && d.calories <= g.dailyCalories * 1.1).length,
      caloriesChangePct: Math.round(cmp.caloriesDiff),
      lowProteinWeekendDays: weekendLow,
    },
  };
}

export function nextMealType(hour: number, eaten: Set<MealType>): MealType {
  const order: [MealType, number][] = [
    ['Café da manhã', 10],
    ['Almoço', 15],
    ['Lanche', 18],
    ['Jantar', 24],
  ];
  for (const [type, until] of order) if (hour < until && !eaten.has(type)) return type;
  return hour < 18 ? 'Lanche' : 'Jantar';
}

/* --------------------------- Sugestões --------------------------- */

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Motor local: escolhe e ajusta receitas da base para caber no saldo; números calculados pela base TACO. */
export function localSuggestions(ctx: AIContext, focus?: 'protein'): MealSuggestion[] {
  const eaten = new Set(ctx.todayMeals.map((m) => m.mealType));
  const mealType = nextMealType(ctx.hour, eaten);
  const remainingMeals = Math.max(1, (['Café da manhã', 'Almoço', 'Lanche', 'Jantar'] as MealType[]).filter((t) => !eaten.has(t)).length);
  const targetCal = Math.max(200, Math.min(900, ctx.remaining.calories / remainingMeals));
  const targetProt = Math.max(10, ctx.remaining.protein / remainingMeals);

  const recipes = getRecipes().filter((r) => r.mealTypes.includes(mealType));
  const pool = recipes.length >= 3 ? recipes : getRecipes();
  const scored = pool.map((r) => {
    const s = Math.min(1.6, Math.max(0.5, targetCal / r.calories));
    const items = r.items.map((it) => ({ name: it.name, grams: round5(it.grams * s) }));
    const scaled = { calories: r.calories * s, protein: r.protein * s, carbs: r.carbs * s, fat: r.fat * s };
    const protWeight = focus === 'protein' ? 2.5 : 1;
    const score =
      Math.abs(scaled.calories - targetCal) / targetCal +
      (protWeight * Math.max(0, targetProt - scaled.protein)) / targetProt +
      (ctx.remaining.fat < 5 ? scaled.fat / 30 : 0);
    return { r, items, score };
  });
  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, 3).map(({ r, items }) => {
    const totals = items.reduce(
      (acc, it) => {
        const food = getFoodByName(it.name);
        if (!food) return acc;
        const n = nutrientsFor(food, it.grams);
        return { calories: acc.calories + n.calories, protein: acc.protein + n.protein, carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      name: r.name,
      mealType,
      description: r.description,
      items,
      calories: Math.round(totals.calories),
      protein: r1(totals.protein),
      carbs: r1(totals.carbs),
      fat: r1(totals.fat),
    };
  });
}

const suggestionSchema = z.object({
  suggestions: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(300).default(''),
        items: z.array(z.object({ name: z.string().max(80), grams: z.number().min(1).max(1000) })).min(1).max(8),
      })
    )
    .min(1)
    .max(3),
});

/** Com Gemini: o modelo escolhe os alimentos (JSON validado com Zod) e o sistema calcula os nutrientes pela base. */
export async function getSuggestions(ctx: AIContext, focus?: 'protein'): Promise<{ provider: string; suggestions: MealSuggestion[] }> {
  if (!geminiEnabled()) return { provider: 'local', suggestions: localSuggestions(ctx, focus) };
  const eaten = new Set(ctx.todayMeals.map((m) => m.mealType));
  const mealType = nextMealType(ctx.hour, eaten);
  try {
    const text = await callGemini({
      system: SYSTEM_RULES,
      json: true,
      temperature: 0.6,
      contents: [
        {
          role: 'user',
          text: `Sugira 3 opções de ${mealType} com alimentos comuns no Brasil para ajudar a completar o saldo do dia${
            focus === 'protein' ? ', priorizando proteína' : ''
          }.
Saldo restante: ${JSON.stringify(ctx.remaining)}. Refeições de hoje: ${JSON.stringify(ctx.todayMeals.map((m) => m.name))}.
Responda APENAS JSON: {"suggestions":[{"name":"...","description":"...","items":[{"name":"nome do alimento simples","grams":100}]}]}`,
        },
      ],
    });
    const parsed = suggestionSchema.parse(parseJsonLoose(text));
    const suggestions = parsed.suggestions.map((s) => {
      const items = s.items.map((it) => ({ it, match: bestFoodMatch(it.name) }));
      const totals = items.reduce(
        (acc, { it, match }) => {
          if (!match) return acc;
          const n = nutrientsFor(match.food, it.grams);
          return { calories: acc.calories + n.calories, protein: acc.protein + n.protein, carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat };
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      );
      const r1 = (n: number) => Math.round(n * 10) / 10;
      return {
        name: s.name,
        mealType,
        description: s.description,
        items: items.map(({ it, match }) => ({ name: match?.food.name ?? it.name, grams: Math.round(it.grams) })),
        calories: Math.round(totals.calories),
        protein: r1(totals.protein),
        carbs: r1(totals.carbs),
        fat: r1(totals.fat),
      };
    });
    return { provider: 'gemini', suggestions };
  } catch (err) {
    if (err instanceof AIProviderError && err.status === 429) throw err;
    console.warn('[ai] sugestões via Gemini falharam, usando motor local:', (err as Error).message);
    return { provider: 'local', suggestions: localSuggestions(ctx, focus) };
  }
}

/* --------------------------- Análise do dia --------------------------- */

export function localAnalysis(ctx: AIContext): string {
  const p = ctx.percent;
  const lines: string[] = [];
  lines.push('**Avaliação geral**');
  if (ctx.todayMeals.length === 0) {
    lines.push('Você ainda não registrou refeições hoje. Registrar logo após comer deixa os totais mais confiáveis.');
  } else {
    const status = p.calories < 60 ? 'ainda está bem abaixo' : p.calories <= 110 ? 'está dentro da faixa esperada' : 'passou';
    lines.push(
      `Hoje você consumiu ${ctx.today.calories} kcal (${p.calories}% da meta de ${ctx.goals.dailyCalories} kcal) e ${status} da meta calórica, considerando ${ctx.todayMeals.length} refeição(ões) registrada(s).`
    );
  }
  const positives: string[] = [];
  if (p.protein >= 80) positives.push(`Proteína em ${p.protein}% da meta — ótimo para saciedade e massa muscular.`);
  if (p.water >= 75) positives.push(`Hidratação em dia: ${ctx.today.water} ml (${p.water}%).`);
  if (ctx.today.fiber >= 20) positives.push(`Boa ingestão de fibras (${ctx.today.fiber} g).`);
  if (ctx.today.burned > 0) positives.push(`Você gastou ${ctx.today.burned} kcal em atividades.`);
  if (ctx.week.daysInCalorieRange >= 3) positives.push(`${ctx.week.daysInCalorieRange} dias da semana dentro da faixa de 90–110% da meta.`);
  if (positives.length === 0) positives.push('Você está registrando — esse é o primeiro passo para entender seus hábitos.');
  lines.push('', '**Pontos positivos**', ...positives.slice(0, 3).map((s) => `- ${s}`));

  const improve: string[] = [];
  if (p.protein < 80) improve.push(`Faltam ${Math.max(0, ctx.remaining.protein)} g de proteína: inclua ovos, frango, peixe, iogurte ou leguminosas.`);
  if (p.water < 50) improve.push(`Beba mais água: faltam ${ctx.remaining.water} ml para a meta.`);
  if (p.fat > 110) improve.push('Gorduras acima da meta: prefira preparações grelhadas ou cozidas.');
  if (p.calories > 110) improve.push('Calorias acima da meta: nas próximas refeições, priorize vegetais e proteínas magras.');
  if (ctx.today.fiber < 15 && ctx.todayMeals.length > 0) improve.push('Fibras baixas: acrescente feijão, frutas, verduras ou aveia.');
  if (improve.length === 0) improve.push('Mantenha a variedade: alimentos in natura e minimamente processados como base.');
  lines.push('', '**Sugestões de melhoria**', ...improve.slice(0, 3).map((s) => `- ${s}`));

  lines.push('', '**Dica para amanhã**');
  lines.push(
    ctx.week.lowProteinWeekendDays > 0
      ? 'Nos fins de semana sua proteína tende a cair. Deixe uma opção pronta (ovos cozidos, frango desfiado) para facilitar.'
      : 'Planeje o café da manhã com uma fonte de proteína e uma fruta — começar bem facilita fechar o dia dentro da meta.'
  );
  return lines.join('\n');
}

export async function getAnalysis(ctx: AIContext): Promise<{ provider: string; content: string }> {
  if (!geminiEnabled()) return { provider: 'local', content: localAnalysis(ctx) };
  try {
    const content = await callGemini({
      system: SYSTEM_RULES,
      contents: [
        {
          role: 'user',
          text: `Analise meu dia com base no contexto abaixo (números já calculados pelo sistema):
${JSON.stringify(ctx)}
Estruture em: **Avaliação geral** (2-3 frases), **Pontos positivos** (1-2 itens), **Sugestões de melhoria** (1-2 itens) e **Dica para amanhã**.`,
        },
      ],
    });
    return { provider: 'gemini', content };
  } catch (err) {
    if (err instanceof AIProviderError && err.status === 429) throw err;
    return { provider: 'local', content: localAnalysis(ctx) };
  }
}

/* --------------------------- Assistente conversacional --------------------------- */

export function localChat(ctx: AIContext, message: string): string {
  const t = normalize(message);
  const r = ctx.remaining;
  const fmtList = (s: MealSuggestion[]) =>
    s.map((x) => `- **${x.name}** — ${x.calories} kcal, ${x.protein} g de proteína (${x.items.map((i) => `${i.name} ${i.grams} g`).join(', ')})`).join('\n');

  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey)\b/.test(t)) {
    return `Olá! 👋 Sou o assistente do NutriFit. Hoje você está com **${ctx.today.calories} kcal** (${ctx.percent.calories}% da meta) e **${ctx.today.protein} g de proteína** (${ctx.percent.protein}%). Posso sugerir refeições, explicar seus números ou resumir sua semana. O que precisa?`;
  }
  if (/obrigad|valeu/.test(t)) return 'Por nada! Conte comigo sempre que precisar. 💚';
  if (/(quem e voce|o que voce faz|como funciona|ajuda)/.test(t)) {
    return `Eu uso as suas metas e os seus registros para responder dúvidas do dia a dia:
- quanto ainda cabe na meta hoje;
- sugestões de refeições para completar proteína ou calorias;
- resumo da semana e dicas de hidratação.
Não faço diagnóstico nem prescrevo dietas — para isso, procure um(a) nutricionista.`;
  }
  if (/(doce|sobremesa|chocolate|sorvete|brigadeiro|bolo)/.test(t)) {
    if (r.calories <= 0) return `Hoje você já atingiu a meta calórica (${ctx.today.calories} de ${ctx.goals.dailyCalories} kcal). Se bater vontade, uma fruta como morango ou uma fatia de mamão é uma opção leve — e tudo bem ajustar amanhã. 🍓`;
    const choc = Math.min(30, Math.max(10, Math.round(r.calories / 5.4 / 2)));
    return `Cabe sim, com moderação! Você ainda tem **${r.calories} kcal** no saldo de hoje. Por exemplo, ${choc} g de chocolate ao leite têm cerca de ${Math.round(choc * 5.4)} kcal. Uma estratégia é combinar o doce com uma fruta para aumentar a saciedade. 😉`;
  }
  if (/(proteina)/.test(t) || /jantar-proteina/.test(t)) {
    const s = localSuggestions(ctx, 'protein');
    return `Você está com **${ctx.today.protein} g** de proteína (meta ${ctx.goals.dailyProtein} g)${
      r.protein > 0 ? `, faltam **${r.protein} g**` : ' — meta batida! 🎉'
    }. Opções para a próxima refeição:\n${fmtList(s)}\n\n_Valores calculados pela base TACO; porções aproximadas._`;
  }
  if (/(jantar|janta|almoco|almocar|lanche|lanchar|cafe da manha|o que comer|sugest|cardapio|comer agora)/.test(t)) {
    const s = localSuggestions(ctx);
    return `Seu saldo agora é de **${Math.max(0, r.calories)} kcal**, ${Math.max(0, r.protein)} g de proteína, ${Math.max(0, r.carbs)} g de carboidratos e ${Math.max(0, r.fat)} g de gordura. Sugestões de ${s[0]?.mealType.toLowerCase() ?? 'refeição'}:\n${fmtList(s)}\n\nVocê pode registrar qualquer uma delas no painel com um clique.`;
  }
  if (/(agua|hidrat|beber)/.test(t)) {
    return r.water > 0
      ? `Você bebeu **${ctx.today.water} ml** de ${ctx.goals.dailyWater} ml (${ctx.percent.water}%). Faltam ${r.water} ml — cerca de ${Math.ceil(r.water / 250)} copo(s) de 250 ml. Deixar uma garrafa à vista ajuda bastante! 💧`
      : `Meta de água batida: **${ctx.today.water} ml**! 💧 Continue se hidratando conforme a sede, principalmente se treinar.`;
  }
  if (/(semana|progresso|evolu|como estou|como fui|resumo)/.test(t)) {
    const w = ctx.week;
    const trend = w.caloriesChangePct === 0 ? 'sem comparação com a semana anterior' : `${w.caloriesChangePct > 0 ? '+' : ''}${w.caloriesChangePct}% de calorias em relação à semana anterior`;
    return `Resumo dos últimos 7 dias:
- **${w.daysWithRecords} dia(s)** com registro;
- média de **${w.avgCalories} kcal** e **${w.avgProtein} g de proteína** por dia;
- **${w.daysInCalorieRange}** dia(s) dentro da faixa de 90–110% da meta;
- ${trend}.${w.lowProteinWeekendDays > 0 ? '\nPercebi que a proteína cai no fim de semana — vale planejar uma opção prática.' : ''}`;
  }
  if (/(peso|emagrec|engord|balanca)/.test(t)) {
    const cw = ctx.currentWeight;
    return cw
      ? `Seu último peso registrado é **${cw} kg** e o peso-alvo é **${ctx.targetWeight} kg** (diferença de ${Math.round((cw - ctx.targetWeight) * 10) / 10} kg). Mudanças sustentáveis costumam ser graduais; acompanhe a tendência semanal no Painel em vez do número de um único dia.`
      : 'Você ainda não registrou seu peso. Registre na tela Início para acompanharmos a tendência no Painel. ⚖️';
  }
  if (/(caloria|quanto (ainda )?(falta|posso|cabe)|saldo|meta)/.test(t)) {
    return `Hoje: **${ctx.today.calories} kcal** de ${ctx.goals.dailyCalories} kcal (${ctx.percent.calories}%). ${
      r.calories > 0 ? `Ainda cabem **${r.calories} kcal**.` : `Você passou ${-r.calories} kcal da meta — sem problema, o importante é a média da semana.`
    } Proteína: ${ctx.today.protein}/${ctx.goals.dailyProtein} g · Carboidratos: ${ctx.today.carbs}/${ctx.goals.dailyCarbs} g · Gorduras: ${ctx.today.fat}/${ctx.goals.dailyFat} g.`;
  }
  if (/(fibra|intestino)/.test(t)) {
    return `Hoje você consumiu **${ctx.today.fiber} g de fibras**. Uma referência comum para adultos é de 25 g/dia. Feijão, lentilha, aveia, frutas com casca e verduras são ótimas fontes.`;
  }
  if (/(treino|exercicio|atividade|academia|correr|caminhada)/.test(t)) {
    return `Hoje você gastou **${ctx.today.burned} kcal** em atividades. Antes do treino, prefira carboidratos de fácil digestão (banana, pão); depois, combine proteína e carboidrato (ex.: shake de whey com banana ou arroz com frango).`;
  }
  return `Posso ajudar com suas metas e registros. Hoje você está com ${ctx.today.calories} kcal (${ctx.percent.calories}%) e ${ctx.today.protein} g de proteína (${ctx.percent.protein}%). Experimente perguntar: "o que comer no jantar?", "como foi minha semana?" ou "ainda posso comer um doce?".`;
}

export async function chatReply(
  ctx: AIContext,
  history: { role: 'user' | 'assistant'; content: string }[],
  message: string
): Promise<{ provider: string; content: string; guardrail?: string }> {
  const cls = classifyMessage(message);
  if (cls === 'risk') return { provider: 'guardrail', content: RISK_RESPONSE, guardrail: 'risk' };
  if (cls === 'clinical') return { provider: 'guardrail', content: CLINICAL_RESPONSE, guardrail: 'clinical' };
  if (cls === 'offtopic') return { provider: 'guardrail', content: OFFTOPIC_RESPONSE, guardrail: 'offtopic' };
  if (!geminiEnabled()) return { provider: 'local', content: localChat(ctx, message) };
  try {
    const content = await callGemini({
      system: `${SYSTEM_RULES}\n\nContexto do usuário (calculado pelo NutriFit):\n${JSON.stringify(ctx)}`,
      contents: [
        ...history.slice(-10).map((h) => ({ role: (h.role === 'assistant' ? 'model' : 'user') as 'user' | 'model', text: h.content })),
        { role: 'user', text: message },
      ],
      maxTokens: 600,
    });
    return { provider: 'gemini', content };
  } catch (err) {
    if (err instanceof AIProviderError && err.status === 429) throw err;
    return { provider: 'local', content: localChat(ctx, message) };
  }
}

/* --------------------------- Reconhecimento por foto --------------------------- */

const visionSchema = z.object({
  items: z
    .array(z.object({ name: z.string().min(1).max(80), grams: z.number().min(1).max(1500), confidence: z.number().min(0).max(1) }))
    .max(12),
});

const DEMO_PLATE = [
  { name: 'arroz branco cozido', grams: 120, confidence: 0.92 },
  { name: 'feijão carioca cozido', grams: 90, confidence: 0.88 },
  { name: 'frango peito grelhado', grams: 110, confidence: 0.81 },
  { name: 'alface', grams: 25, confidence: 0.55 },
  { name: 'tomate', grams: 40, confidence: 0.47 },
];

function toRecognized(items: { name: string; grams: number; confidence: number }[]): RecognizedItem[] {
  return items.map((it) => {
    const match = bestFoodMatch(it.name);
    return { label: it.name, grams: Math.round(it.grams), confidence: Math.round(it.confidence * 100) / 100, food: match?.food ?? null };
  });
}

/** A IA identifica alimentos e porções; os nutrientes vêm da base TACO e o usuário revisa antes de salvar. */
export async function recognizeMeal(image: { mimeType: string; base64: string }): Promise<{ provider: string; items: RecognizedItem[]; demo: boolean }> {
  if (!geminiEnabled()) return { provider: 'demo', items: toRecognized(DEMO_PLATE), demo: true };
  const text = await callGemini({
    system: 'Você é um sistema de visão computacional especializado em pratos brasileiros. Responda somente JSON válido.',
    json: true,
    temperature: 0.2,
    image,
    contents: [
      {
        role: 'user',
        text: `Identifique os alimentos visíveis nesta foto de refeição. Para cada um, estime a porção em gramas e o grau de confiança (0 a 1).
Use nomes simples em português (ex.: "arroz branco cozido", "feijão carioca", "frango grelhado"). Ignore pessoas, objetos e o ambiente.
Formato: {"items":[{"name":"...","grams":100,"confidence":0.9}]}. Se não houver comida, retorne {"items":[]}.`,
      },
    ],
  });
  const parsed = visionSchema.parse(parseJsonLoose(text));
  return { provider: 'gemini', items: toRecognized(parsed.items), demo: false };
}

export const sinceDate = (days: number, now = new Date()) => toDateKey(subDays(now, days));
