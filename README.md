# 🥗 NutriFit 2.0

Sistema web de **acompanhamento nutricional** com painéis analíticos, alertas inteligentes e um assistente de **inteligência artificial** — Trabalho de Graduação do curso de Análise e Desenvolvimento de Sistemas da Fatec Carapicuíba.

Esta versão implementa os itens previstos para o protótipo final no documento do TG1 (RF01–RF17, backlog B01–B30): persistência real, consentimento LGPD, base TACO, registro de refeições por foto, assistente conversacional, alertas inteligentes, relatório para o nutricionista e PWA.

![Início](docs/screenshots/03-inicio.png)

## 🚀 Funcionalidades

| Área | O que faz |
| --- | --- |
| Conta e privacidade | Cadastro com idade mínima de 18 anos, consentimento específico para dados de saúde e para IA (revogável), exportação dos dados em JSON, exclusão da conta, histórico de consentimentos e auditoria |
| Perfil e metas | Onboarding com metas sugeridas (Mifflin‑St Jeor), metas de calorias, macronutrientes, água e exercício semanal |
| Refeições | Busca na base TACO (sem acentos, por similaridade de trigramas), medidas caseiras, receitas com nutrientes calculados, registro manual, edição e exclusão |
| Registro por foto | A IA identifica alimentos, porções e confiança; os nutrientes vêm da TACO; o usuário revisa antes de salvar. A imagem é reduzida no navegador, perde o EXIF e não é armazenada |
| Atividades | 14 atividades com gasto por MET × peso × duração, meta semanal e gráfico |
| Água e peso | Registro em um toque com atualização otimista |
| Painel | KPIs do Quadro 5, janelas de 7/14/30 dias, comparação semanal, insights do Quadro 4 e conquistas |
| Assistente de IA | Sugestões estruturadas (registráveis em 1 clique), análise do dia e chat com contexto do usuário, guardrails (risco, perguntas clínicas, fora do escopo), histórico apagável com retenção de 90 dias |
| Alertas inteligentes | Regras do Quadro 9 (água, refeição no horário habitual, proteína, retomada, resumo semanal), silêncio noturno, limite diário e tipos configuráveis; tarefa agendada no servidor; notificações do navegador |
| Relatórios | Semanal, mensal ou personalizado, com aderência às metas, peso, exercício, alimentos frequentes, impressão/PDF, CSV e compartilhamento |
| Experiência | Responsivo (navegação inferior no celular), tema escuro, PWA instalável, carregamento sob demanda das páginas |

## 🏗️ Arquitetura

```
Navegador (React SPA + módulo analítico + PWA)
        │  HTTPS / JSON (JWT)
        ▼
API NutriFit (Node.js + Express 5)
  ├─ Autenticação (JWT + scrypt), Helmet, CORS restrito, rate limit
  ├─ Rotas validadas com Zod (mesmos esquemas do front)
  ├─ Camada de IA (Gemini opcional / motor local) + guardrails
  ├─ Motor de alertas agendado (a cada hora) e retenção do chat
  └─ SQLite (node:sqlite) — toda consulta filtrada pelo usuário autenticado
```

- `src/lib/analytics.ts` e `src/lib/alert-rules.ts` são **funções puras** compartilhadas entre front e back (os números do painel, do relatório e os enviados à IA são os mesmos).
- A chave do Gemini fica somente no servidor. Sem chave, o NutriFit usa um **motor local determinístico** (sugestões calculadas pela TACO, análise e chat por intenções) e o registro por foto funciona em **modo demonstração**.
- `supabase/migrations` contém o modelo equivalente em PostgreSQL com RLS, para implantação em nuvem.

## 🛠️ Tecnologias

React 18 · TypeScript · Vite 5 · Tailwind CSS · shadcn/ui (Radix) · Recharts · date-fns · Zod · Node.js 22+ · Express 5 · node:sqlite · JWT · Helmet · express-rate-limit · Google Gemini (opcional) · Vitest · Supertest · Playwright

## ▶️ Como executar

Requisitos: **Node.js 22.13+** e npm. O servidor usa o módulo nativo `node:sqlite`. Execute os comandos na raiz do projeto:

```bash
npm install
npm run dev
```

Abra **http://localhost:8080**. O Vite encaminha as chamadas `/api` à API em **http://localhost:3333**. Cadastre uma conta e complete o perfil para acessar a aplicação.

Para experimentar com dados fictícios, execute `npm run seed:demo` e entre com `demo@nutrifit.app` / `demo1234`. **O comando apaga e recria a conta de demonstração e seus dados**, caso já exista; use-o apenas em um banco de teste. Nunca use essa conta ou senha em produção.

### Configuração

Opcionalmente, copie [`.env.example`](.env.example) para `.env` na raiz e ajuste as variáveis:

| Variável | Finalidade | Padrão |
| --- | --- | --- |
| `PORT` | Porta da API | `3333` |
| `ALLOWED_ORIGINS` | Origens autorizadas por CORS, separadas por vírgula | `http://localhost:8080,http://127.0.0.1:8080,http://localhost:4173` |
| `JWT_SECRET` | Segredo para assinar tokens | Gerado em `server/data/.jwt-secret` se não informado |
| `NUTRIFIT_DATA_DIR` | Diretório do banco e do segredo gerado | `server/data` |
| `DATABASE_FILE` | Caminho do arquivo SQLite; substitui o caminho padrão do banco | `server/data/nutrifit.db`, ou o arquivo no diretório configurado acima |
| `GEMINI_API_KEY` | Chave opcional do Gemini; sem ela, usa o motor local | Vazia |
| `GEMINI_MODEL` | Modelo Gemini | `gemini-2.0-flash` |
| `CHAT_DAILY_LIMIT` | Limite de mensagens do usuário em 24 horas | `60` |
| `CHAT_RETENTION_DAYS` | Retenção das mensagens de chat, em dias | `90` |

O exemplo de `.env` define uma lista explícita de origens; ajuste-a se precisar de `127.0.0.1`. O proxy de desenvolvimento e de preview está configurado para a porta `3333` em [`vite.config.ts`](vite.config.ts): ao mudar `PORT`, ajuste também o proxy ou use o servidor que entrega o build. Mantenha `.env`, o banco e o segredo do JWT fora do controle de versão. Em ambiente real, configure um segredo forte e persistente, HTTPS, origens adequadas e backup seguro do banco.

### Scripts npm

| Script | Descrição |
| --- | --- |
| `npm run dev` | API (watch) + front (Vite) |
| `npm run dev:api` / `npm run dev:web` | Inicia separadamente a API ou o front-end |
| `npm run build` / `npm start` | Gera o front-end em `dist` / inicia a API, que também serve o `dist` existente |
| `npm run preview` | Pré-visualiza o build do Vite; requer a API separada para `/api` |
| `npm test` | Testes (analítico, alertas, API, isolamento entre usuários, guardrails) |
| `npm run typecheck` | Verificação de tipos do front e do servidor |
| `npm run lint` | Executa o ESLint |
| `npm run seed:demo` | Recria a usuária de demonstração (`DEMO_TODAY_HOUR=15` simula o dia até as 15h) |

Para executar o build pelo servidor da API:

```bash
npm run build
npm start
```

O endereço padrão é **http://localhost:3333**. O comando `start` executa o servidor TypeScript com `tsx`; mantenha as dependências de desenvolvimento instaladas nesse fluxo.

### Capturas de tela e apresentação

Os scripts Python são opcionais. Com a aplicação em execução e a conta de demonstração criada:

```bash
pip install playwright pillow python-pptx && python -m playwright install chromium
python scripts/capture_screenshots.py http://localhost:8080
python scripts/build_presentation.py
```

As capturas são gravadas em [`docs/screenshots/`](docs/screenshots/). Por padrão, a apresentação é gerada na pasta pai do projeto; é possível informar outro caminho como argumento.

## 🧭 Telas e API

Após autenticação e preenchimento do perfil, as rotas do front-end são:

| Rota | Tela |
| --- | --- |
| `/` | Início e resumo diário |
| `/painel` | Indicadores e evolução |
| `/refeicoes` | Registro e consulta de refeições |
| `/atividades` | Atividades físicas |
| `/assistente` | Assistente de IA |
| `/relatorios` | Relatórios |
| `/alertas` | Alertas |
| `/configuracoes` | Perfil, metas e privacidade |

A API usa JSON sob `/api`. `GET /api/health` informa o estado e o provedor de IA; `POST /api/auth/register` e `POST /api/auth/login` permitem cadastro e entrada. Os demais recursos de registros, alimentos, relatórios, alertas e IA exigem autenticação com `Authorization: Bearer <token>`; os recursos de IA também exigem consentimento. As rotas estão em [`server/routes/`](server/routes/).

## 📁 Estrutura

```
server/             API Express, SQLite, IA, rotas, seed e testes
src/lib/            análise, regras de alerta, validações, estado e cliente da API
src/pages/          telas carregadas sob demanda
src/components/     layout, diálogos, componentes do painel e UI
src/hooks/          hooks da aplicação
public/             manifest, service worker e arquivos estáticos
supabase/           migrações PostgreSQL e função de borda original
scripts/            captura de telas e geração da apresentação
docs/screenshots/   imagens do sistema
```

O fluxo local descrito usa Express e SQLite; a pasta `supabase/` reúne artefatos adicionais e não é necessária para iniciá-lo.

## 🔐 Privacidade e segurança

- Senhas com scrypt e comparação em tempo constante; sessões JWT (7 dias).
- Cada consulta é restrita ao `user_id` do token (equivalente às políticas RLS) — coberto por testes.
- O contexto enviado à IA não contém nome, e-mail nem data de nascimento.
- Fotos não são armazenadas; somente a lista de itens reconhecidos e as correções.
- Exportação, revogação de consentimento e exclusão definitiva em **Configurações › Privacidade**.

> Os valores nutricionais têm como base a TACO (NEPA/Unicamp, 4ª ed.); itens que não constam na tabela estão marcados como "Referência complementar". O NutriFit não faz diagnóstico nem prescreve dietas.
