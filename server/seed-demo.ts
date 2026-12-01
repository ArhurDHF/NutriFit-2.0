/** Cria (ou recria) a usuária de demonstração com 3 semanas de registros fictícios. Uso: npm run seed:demo */
import { subDays, format } from 'date-fns';
import { config } from './config';
import { openDatabase, setConsent, nowIso } from './db';
import { hashPassword } from './auth';
import { getFoodByName, nutrientsFor } from './foods';
import { suggestGoals } from '../src/lib/analytics';
import crypto from 'node:crypto';

const EMAIL = 'demo@nutrifit.app';
const PASSWORD = 'demo1234';

const db = openDatabase(config.dbFile);
const old = db.prepare('SELECT id FROM users WHERE email = ?').get(EMAIL) as { id: string } | undefined;
if (old) db.prepare('DELETE FROM users WHERE id = ?').run(old.id);

const id = crypto.randomUUID();
const goals = suggestGoals({ weightKg: 68, heightCm: 165, age: 28, gender: 'female', activityLevel: 'moderate', weightGoal: 'lose' });
db.prepare(
  `INSERT INTO users (id, email, password_hash, full_name, birth_date, gender, height, target_weight, activity_level, goals, profile_completed, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, 'female', 165, 63, 'moderate', ?, 1, ?, ?)`
).run(id, EMAIL, hashPassword(PASSWORD), 'Ana Souza', '1998-04-12', JSON.stringify(goals), nowIso(), nowIso());
for (const t of ['terms', 'health_data', 'ai_processing'] as const) setConsent(db, id, t, true);

// Gerador pseudoaleatório determinístico para dados reprodutíveis.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const MENUS: Record<string, [string, number][][]> = {
  'Café da manhã': [
    [['Pão francês', 50], ['Ovo de galinha cozido', 100], ['Café coado sem açúcar', 100], ['Mamão papaia', 155]],
    [['Iogurte natural integral', 170], ['Aveia em flocos', 30], ['Banana prata', 70]],
    [['Tapioca (goma hidratada)', 60], ['Queijo minas frescal', 30], ['Café coado sem açúcar', 100]],
    [['Pão de forma integral', 50], ['Requeijão cremoso', 20], ['Leite de vaca desnatado', 200]],
  ],
  'Almoço': [
    [['Arroz branco cozido', 120], ['Feijão carioca cozido', 86], ['Frango, peito sem pele, grelhado', 120], ['Alface crespa', 30], ['Tomate', 60]],
    [['Arroz integral cozido', 120], ['Feijão preto cozido', 86], ['Carne bovina, patinho grelhado', 100], ['Brócolis cozido', 60]],
    [['Macarrão cozido', 180], ['Carne moída refogada', 80], ['Salada de legumes cozidos', 100]],
    [['Arroz branco cozido', 100], ['Lentilha cozida', 80], ['Tilápia grelhada', 120], ['Abobrinha cozida', 60]],
  ],
  'Lanche': [
    [['Maçã fuji com casca', 130], ['Castanha-do-pará', 8]],
    [['Iogurte grego natural', 100], ['Granola', 25]],
    [['Banana prata', 70], ['Pasta de amendoim', 15]],
    [['Pão de queijo assado', 40], ['Café coado sem açúcar', 50]],
  ],
  'Jantar': [
    [['Omelete simples', 110], ['Pão de forma integral', 25], ['Tomate', 40]],
    [['Salmão grelhado', 120], ['Batata-doce cozida', 150], ['Brócolis cozido', 60]],
    [['Sopa de legumes', 300], ['Frango desfiado', 60]],
    [['Arroz branco cozido', 90], ['Feijão carioca cozido', 86], ['Ovo de galinha frito', 50], ['Couve manteiga refogada', 40]],
    [['Pizza de muçarela', 200]],
  ],
};
const TIMES: Record<string, [number, number]> = { 'Café da manhã': [7, 30], 'Almoço': [12, 30], 'Lanche': [16, 0], 'Jantar': [20, 0] };

const insertMeal = db.prepare(
  `INSERT INTO meals (id, user_id, date, meal_type, name, calories, protein, carbs, fat, fiber, grams, portions, food_id, source, consumed_at, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
);
const insertActivity = db.prepare(
  `INSERT INTO activity_logs (id, user_id, date, activity_type, duration_min, calories_burned, intensity, notes, performed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
);
const insertDaily = db.prepare('INSERT INTO daily_logs (user_id, date, weight, water_ml) VALUES (?, ?, ?, ?)');

const now = new Date();
// Permite simular o dia de hoje até determinada hora (ex.: DEMO_TODAY_HOUR=15) em apresentações noturnas.
const todayCutoffHour = process.env.DEMO_TODAY_HOUR ? Number(process.env.DEMO_TODAY_HOUR) : now.getHours();
db.exec('BEGIN');
for (let d = 20; d >= 0; d--) {
  const day = subDays(now, d);
  const date = format(day, 'yyyy-MM-dd');
  const isToday = d === 0;
  if (d === 9 || d === 10) continue; // pausa de dois dias, realista
  for (const mealType of Object.keys(MENUS)) {
    if (isToday && (mealType === 'Jantar' || (mealType === 'Lanche' && todayCutoffHour < 17))) continue;
    if (!isToday && mealType === 'Lanche' && rand() < 0.3) continue;
    const [h, m] = TIMES[mealType];
    const minutes = h * 60 + m + Math.round((rand() - 0.5) * 50);
    const at = `${date}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00`;
    if (isToday && Number(at.slice(11, 13)) > todayCutoffHour) continue;
    for (const [foodName, grams] of pick(MENUS[mealType])) {
      const food = getFoodByName(foodName)!;
      const g = Math.round(grams * (1.3 + rand() * 0.35));
      const n = nutrientsFor(food, g);
      insertMeal.run(crypto.randomUUID(), id, date, mealType, `${food.name} (${g} g)`, n.calories, n.protein, n.carbs, n.fat, n.fiber, g, food.id, rand() < 0.2 ? 'photo' : 'search', at, nowIso());
    }
  }
  if (!isToday && rand() < 0.55) {
    const act = pick([
      ['Caminhada', 3.5, 40],
      ['Musculação', 5.0, 50],
      ['Corrida', 9.8, 30],
      ['Yoga', 3.0, 45],
      ['Ciclismo', 6.8, 40],
    ] as [string, number, number][]);
    const kcal = Math.round(act[1] * 68 * (act[2] / 60));
    insertActivity.run(crypto.randomUUID(), id, date, act[0], act[2], kcal, 'moderate', `${date}T18:30:00`, nowIso());
  }
  const weight = Math.round((68.4 - (20 - d) * 0.06 + (rand() - 0.5) * 0.4) * 10) / 10;
  const water = isToday ? 1000 : Math.round((1400 + rand() * 1200) / 250) * 250;
  insertDaily.run(id, date, d % 2 === 0 ? weight : null, water);
}
const chat = [
  ['user', 'O que comer no jantar para bater a meta de proteína?'],
  ['assistant', 'Você está com boa parte da meta! Opções para o jantar:\n- **Salmão com batata-doce e brócolis** — cerca de 520 kcal e 31 g de proteína\n- **Omelete com pão integral** — cerca de 400 kcal e 22 g de proteína\n\n_Valores calculados pela base TACO; porções aproximadas._'],
];
const insertChat = db.prepare('INSERT INTO chat_messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)');
chat.forEach(([role, content], i) => insertChat.run(crypto.randomUUID(), id, role, content, new Date(Date.now() - 86400000 + i * 1000).toISOString()));

const alerts: [string, string, string, string, number, boolean][] = [
  ['water', 'Hora de se hidratar 💧', 'Você registrou 750 ml de água. O esperado até as 15h é cerca de 1200 ml.', '/', 2, false],
  ['protein', 'Proteína abaixo da metade da meta', 'Até agora foram 38 g de 136 g. Que tal uma sugestão de jantar rico em proteína?', '/assistente?prompt=jantar-proteina', 5, false],
  ['meal', 'Registrou seu lanche?', 'Você costuma registrar essa refeição por volta das 16:00. Leva poucos segundos — pode ser por foto!', '/refeicoes', 26, true],
  ['weekly', 'Seu resumo semanal está pronto 📊', 'Suas calorias caíram 6% em relação à semana anterior. Veja os detalhes.', '/relatorios', 50, true],
  ['comeback', 'Sentimos sua falta 🌱', 'Que tal registrar uma refeição hoje? Um registro já ajuda a retomar a rotina.', '/refeicoes', 24 * 9, true],
];
const insertAlert = db.prepare('INSERT INTO alert_events (id, user_id, type, key, title, body, action, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
for (const [type, title, body, action, hoursAgo, read] of alerts) {
  const at = new Date(Date.now() - hoursAgo * 3600000).toISOString();
  insertAlert.run(crypto.randomUUID(), id, type, `demo:${type}:${hoursAgo}`, title, body, action, at, read ? at : null);
}
db.exec('COMMIT');

console.log(`Usuária de demonstração criada: ${EMAIL} / ${PASSWORD}`);
