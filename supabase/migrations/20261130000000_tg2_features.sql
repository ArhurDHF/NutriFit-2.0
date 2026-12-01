-- NutriFit TG2: tabelas previstas no Quadro 8 do TG1, consentimentos e busca por similaridade.
-- Espelha o modelo do backend Node/SQLite (server/db.ts) para implantação no Supabase.

create extension if not exists pg_trgm;

alter table food_items add column if not exists fiber numeric default 0;
alter table food_items add column if not exists portion_label text;
create index if not exists food_items_name_trgm on food_items using gin (name gin_trgm_ops);

create table if not exists consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('terms', 'health_data', 'ai_processing')),
  granted boolean not null,
  created_at timestamptz not null default now()
);

create table if not exists chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_user_created on chat_messages(user_id, created_at);

create table if not exists notification_settings (
  user_id uuid primary key references users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb
);

create table if not exists alert_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  key text not null,
  title text not null,
  body text not null,
  action text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, key)
);

create table if not exists meal_recognitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  provider text not null,
  items jsonb not null,
  corrections jsonb,
  confirmed boolean not null default false,
  duration_ms integer not null,
  created_at timestamptz not null default now()
);

alter table consents enable row level security;
alter table chat_messages enable row level security;
alter table notification_settings enable row level security;
alter table alert_events enable row level security;
alter table meal_recognitions enable row level security;

create policy "consents_own" on consents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "chat_own" on chat_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notif_own" on notification_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alerts_own" on alert_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "recog_own" on meal_recognitions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Retenção do histórico do assistente (executar via pg_cron diariamente)
-- delete from chat_messages where created_at < now() - interval '90 days';
