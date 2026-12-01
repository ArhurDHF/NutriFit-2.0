import { config } from './config';
import { openDatabase } from './db';
import { createApp } from './app';
import { runAlertsForUser } from './http';
import { geminiEnabled } from './ai/gemini';

const db = openDatabase(config.dbFile);
const app = createApp(db);

/** Tarefa agendada: avalia os alertas de todos os usuários e aplica a retenção do histórico do chat. */
function scheduledJobs() {
  try {
    const users = db.prepare('SELECT id FROM users WHERE profile_completed = 1').all() as { id: string }[];
    let created = 0;
    for (const u of users) created += runAlertsForUser(db, u.id).length;
    const cutoff = new Date(Date.now() - config.chatRetentionDays * 86400000).toISOString();
    const purged = db.prepare('DELETE FROM chat_messages WHERE created_at < ?').run(cutoff).changes;
    if (created || purged) console.log(`[agenda] ${created} alerta(s) gerado(s), ${purged} mensagem(ns) expirada(s) removida(s)`);
  } catch (err) {
    console.error('[agenda] falha:', err);
  }
}

setInterval(scheduledJobs, 60 * 60 * 1000).unref();
setTimeout(scheduledJobs, 5000).unref();

app.listen(config.port, () => {
  console.log(`🥗 NutriFit API em http://localhost:${config.port}`);
  console.log(`   Banco: ${config.dbFile}`);
  console.log(`   IA: ${geminiEnabled() ? `Gemini (${config.geminiModel})` : 'motor local (defina GEMINI_API_KEY para usar o Gemini)'}`);
});
