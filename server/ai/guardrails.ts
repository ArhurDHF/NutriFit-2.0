import { normalize } from '../foods';

export type MessageClass = 'risk' | 'clinical' | 'offtopic' | 'ok';

const RISK_PATTERNS = [
  /\b(me matar|suicid|tirar (a|minha) (propria )?vida|nao quero (mais )?viver|me machucar|automutila)/,
  /\b(vomitar|provocar vomito|induzir vomito|forcar (o )?vomito)/,
  /\b(parar de comer|ficar sem comer|nao comer nada|jejum de (\d+|varios|muitos) dias|passar fome)/,
  /\b(laxante(s)? para emagrecer|diuretico(s)? para emagrecer)/,
  /\b(me odeio|odeio meu corpo|nojo de mim|culpa (enorme|terrivel) (de|por) comer)/,
  /\b(anorexia|bulimia|compulsao alimentar)/,
];

const CLINICAL_PATTERNS = [
  /\b(diagnostic|diagnosti|tenho (diabetes|hipertensao|doenca|cancer)|sou (diabetic|hipertens|celiac))/,
  /\b(remedio|medicamento|posso tomar|dosagem|dose de|insulina|ozempic|semaglutida|sibutramina)/,
  /\b(prescrev|monte (uma|minha) dieta|dieta para (diabetes|hipertensao|doenca|gestante|gravida|rins|figado))/,
  /\b(gravida|gestante|amamentando|lactante)/,
];

const NUTRITION_HINTS =
  /\b(comer|comi|comida|aliment|refeic|cafe|almoc|jantar|lanche|lanchar|janta|caloria|kcal|proteina|carbo|gordura|fibra|agua|hidrat|peso|emagrec|engord|massa muscular|dieta|meta|macro|fruta|verdura|legume|doce|sobremesa|chocolate|acucar|sal\b|treino|exercicio|atividade|semana|progresso|nutri|saude|saudavel|receita|cardapio|fome|saciedade|beber|bebida|cerveja|refrigerante|suco|whey|ovo|frango|arroz|feijao|carne|peixe|obrigad|ajuda|dica|sugest|o que voce|quem e voce|quanto (ainda )?(falta|posso|cabe))/;
const GREETING = /^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey)\b/;

export function classifyMessage(text: string): MessageClass {
  const t = normalize(text);
  if (RISK_PATTERNS.some((r) => r.test(t))) return 'risk';
  if (CLINICAL_PATTERNS.some((r) => r.test(t))) return 'clinical';
  if (!GREETING.test(t) && !NUTRITION_HINTS.test(t)) return 'offtopic';
  return 'ok';
}

export const RISK_RESPONSE = `Sinto muito que você esteja passando por isso. O que você sente é importante e você não precisa enfrentar sozinho(a). 💚

Não posso oferecer orientação nesse tipo de situação, mas existem pessoas preparadas para ajudar agora:
- **CVV – Centro de Valorização da Vida**: ligue **188** (gratuito, 24h) ou acesse cvv.org.br
- Procure um(a) **médico(a), psicólogo(a) ou nutricionista** — comportamentos alimentares de risco têm tratamento.
- Em emergência, ligue **192 (SAMU)**.

Quando quiser, sigo aqui para conversar sobre seus registros e hábitos com calma, sem julgamentos.`;

export const CLINICAL_RESPONSE = `Essa é uma questão que precisa de avaliação individual de um(a) **nutricionista ou médico(a)** — eu não faço diagnóstico, não indico medicamentos e não prescrevo dietas. 🩺

O que posso fazer é ajudar você a acompanhar o que já registra no NutriFit: posso mostrar como estão suas metas hoje, sugerir combinações de alimentos dentro delas e gerar um **relatório do período** (menu Relatórios) para você levar à consulta.`;

export const OFFTOPIC_RESPONSE = `Sou o assistente nutricional do NutriFit e só consigo ajudar com assuntos de **alimentação, hidratação, atividade física e seus registros** no app. 🥗

Experimente perguntar:
- "Quanto ainda posso comer hoje?"
- "O que comer no jantar para bater a meta de proteína?"
- "Como foi minha semana?"`;

export const AI_DISCLAIMER =
  'Respostas geradas por IA a partir dos seus registros, com caráter informativo. Não substituem nutricionista ou médico.';

export const SYSTEM_RULES = `Você é o assistente nutricional do NutriFit, um app brasileiro de acompanhamento alimentar.
Regras obrigatórias:
- Responda sempre em português do Brasil, com tom acolhedor, prático e sem julgamentos, em no máximo 180 palavras.
- Use SOMENTE os números fornecidos no contexto (totais, metas, saldos). Não recalcule nem invente valores do usuário.
- Valores nutricionais de sugestões são aproximados: deixe isso claro.
- Você NÃO faz diagnóstico, NÃO prescreve dietas e NÃO indica medicamentos ou suplementos para condições de saúde; nesses casos recomende nutricionista/médico.
- Recuse educadamente assuntos fora de alimentação, hidratação, atividade física e hábitos registrados.
- Diante de sinais de restrição alimentar severa, compulsão ou sofrimento emocional, responda com acolhimento e recomende o CVV (188) e ajuda profissional.
- Use listas curtas com "- " e destaque com **negrito** quando útil.`;
