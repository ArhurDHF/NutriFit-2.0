import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { openDatabase } from '../db';
import { createApp } from '../app';
import { classifyMessage } from '../ai/guardrails';
import { bestFoodMatch, searchFoods } from '../foods';
import { format } from 'date-fns';

const db = openDatabase(':memory:');
const app = createApp(db, { rateLimit: false });
const today = format(new Date(), 'yyyy-MM-dd');
const nowLocal = format(new Date(), "yyyy-MM-dd'T'HH:mm:ss");

const register = (email: string, extra: Record<string, unknown> = {}) =>
  request(app)
    .post('/api/auth/register')
    .send({
      email,
      password: 'senha123',
      fullName: 'Pessoa Teste',
      birthDate: '1995-01-01',
      consents: { terms: true, health_data: true, ai_processing: true },
      ...extra,
    });

const profile = { fullName: 'Pessoa Teste', birthDate: '1995-01-01', gender: 'female', height: 165, targetWeight: 60, activityLevel: 'moderate' };

let tokenA = '';
let tokenB = '';

beforeAll(async () => {
  tokenA = (await register('a@teste.com')).body.token;
  tokenB = (await register('b@teste.com')).body.token;
  await request(app).put('/api/profile').set('Authorization', `Bearer ${tokenA}`).send(profile);
});

describe('autenticação e cadastro', () => {
  it('rejeita menores de 18 anos', async () => {
    const res = await register('menor@teste.com', { birthDate: format(new Date(Date.now() - 16 * 365 * 86400000), 'yyyy-MM-dd') });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/18 anos/);
  });

  it('exige consentimento específico para dados de saúde', async () => {
    const res = await register('semconsent@teste.com', { consents: { terms: true, health_data: false, ai_processing: false } });
    expect(res.status).toBe(400);
  });

  it('impede e-mail duplicado e senha errada', async () => {
    expect((await register('a@teste.com')).status).toBe(409);
    const res = await request(app).post('/api/auth/login').send({ email: 'a@teste.com', password: 'errada1' });
    expect(res.status).toBe(401);
  });

  it('bloqueia rotas sem token', async () => {
    expect((await request(app).get('/api/data')).status).toBe(401);
  });
});

describe('registros e isolamento entre usuários (RNF01)', () => {
  it('cria, lista, edita e exclui refeição apenas do próprio usuário', async () => {
    const meal = { mealType: 'Almoço', name: 'Arroz', calories: 200, protein: 4, carbs: 40, fat: 1, fiber: 2, grams: 150, portions: 1, source: 'search', consumedAt: nowLocal };
    const created = await request(app).post('/api/meals').set('Authorization', `Bearer ${tokenA}`).send(meal);
    expect(created.status).toBe(201);

    const listB = await request(app).get('/api/data').set('Authorization', `Bearer ${tokenB}`);
    expect(listB.body.meals).toHaveLength(0);

    const editByB = await request(app).put(`/api/meals/${created.body.id}`).set('Authorization', `Bearer ${tokenB}`).send(meal);
    expect(editByB.status).toBe(404);
    const delByB = await request(app).delete(`/api/meals/${created.body.id}`).set('Authorization', `Bearer ${tokenB}`);
    expect(delByB.status).toBe(404);

    const listA = await request(app).get('/api/data').set('Authorization', `Bearer ${tokenA}`);
    expect(listA.body.meals).toHaveLength(1);
  });

  it('valida dados com mensagens em português', async () => {
    const res = await request(app).post('/api/activities').set('Authorization', `Bearer ${tokenA}`).send({ activityType: 'Corrida', durationMin: 0, caloriesBurned: 10, intensity: 'high', performedAt: nowLocal });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Duração mínima/);
  });

  it('grava água e peso do dia', async () => {
    const res = await request(app).put(`/api/daily/${today}`).set('Authorization', `Bearer ${tokenA}`).send({ waterIntake: 750, weight: 61.5 });
    expect(res.body).toMatchObject({ date: today, waterIntake: 750, weight: 61.5 });
  });
});

describe('IA, chat e privacidade', () => {
  it('gera sugestões com nutrientes calculados pela base', async () => {
    const res = await request(app).post('/api/ai/suggestions').set('Authorization', `Bearer ${tokenA}`).send({});
    expect(res.status).toBe(200);
    expect(res.body.suggestions).toHaveLength(3);
    expect(res.body.suggestions[0].calories).toBeGreaterThan(0);
  });

  it('chat responde com contexto, aplica guardrails e permite apagar histórico', async () => {
    const auth = { Authorization: `Bearer ${tokenA}` };
    const ok = await request(app).post('/api/ai/chat').set(auth).send({ message: 'Quanto ainda posso comer hoje?' });
    expect(ok.body.messages[1].content).toMatch(/Ainda cabem|passou/);
    const risk = await request(app).post('/api/ai/chat').set(auth).send({ message: 'quero parar de comer para emagrecer rápido' });
    expect(risk.body.guardrail).toBe('risk');
    expect(risk.body.messages[1].content).toMatch(/188/);
    expect((await request(app).get('/api/ai/chat').set(auth)).body.messages.length).toBe(4);
    await request(app).delete('/api/ai/chat').set(auth);
    expect((await request(app).get('/api/ai/chat').set(auth)).body.messages.length).toBe(0);
  });

  it('bloqueia IA quando o consentimento é revogado', async () => {
    const auth = { Authorization: `Bearer ${tokenB}` };
    await request(app).put('/api/privacy/consents').set(auth).send({ type: 'ai_processing', granted: false });
    expect((await request(app).post('/api/ai/analysis').set(auth).send({})).status).toBe(403);
  });

  it('reconhecimento por foto retorna itens ligados à TACO sem guardar a imagem', async () => {
    const res = await request(app).post('/api/ai/vision').set('Authorization', `Bearer ${tokenA}`).send({ image: 'A'.repeat(200), mimeType: 'image/jpeg' });
    expect(res.status).toBe(200);
    expect(res.body.items.every((i: any) => i.food?.id)).toBe(true);
    const row = db.prepare('SELECT * FROM meal_recognitions WHERE id = ?').get(res.body.recognitionId) as any;
    expect(JSON.stringify(row)).not.toContain('AAAA');
  });

  it('gera relatório, exporta dados e exclui a conta', async () => {
    const auth = { Authorization: `Bearer ${tokenA}` };
    const rep = await request(app).get('/api/reports?period=week').set(auth);
    expect(rep.body.report.days).toBe(7);
    const exp = await request(app).get('/api/privacy/export').set(auth);
    expect(exp.body.meals.length).toBe(1);
    expect((await request(app).delete('/api/privacy/account').set(auth).send({ password: 'errada' })).status).toBe(400);
    expect((await request(app).delete('/api/privacy/account').set(auth).send({ password: 'senha123' })).status).toBe(204);
    expect(db.prepare('SELECT COUNT(*) AS n FROM meals').get()).toMatchObject({ n: 0 });
  });
});

describe('guardrails e busca de alimentos', () => {
  it('classifica mensagens de risco, clínicas e fora do escopo', () => {
    expect(classifyMessage('Tenho vontade de vomitar depois de comer')).toBe('risk');
    expect(classifyMessage('Posso tomar ozempic?')).toBe('clinical');
    expect(classifyMessage('Quem ganhou o jogo de futebol ontem?')).toBe('offtopic');
    expect(classifyMessage('O que comer no jantar?')).toBe('ok');
  });

  it('busca sem acentos e associa rótulos livres ao alimento mais parecido', () => {
    expect(searchFoods('feijao')[0].name).toMatch(/Feijão/);
    expect(bestFoodMatch('frango grelhado')?.food.name).toMatch(/Frango/);
    expect(bestFoodMatch('arroz branco')?.food.name).toBe('Arroz branco cozido');
  });
});
