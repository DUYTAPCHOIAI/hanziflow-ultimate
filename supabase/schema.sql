-- HanziFlow Ultimate — Supabase Cloud Sync Schema
-- Run this SQL in your Supabase Dashboard > SQL Editor to enable real-time laptop-to-phone sync.

-- 1. Study Items Table (vocabulary, grammar, spoken, idioms, confusables + FSRS-5 state)
create table if not exists public.study_items (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  hanzi text not null,
  pinyin text not null default '',
  han_viet text,
  meaning text not null default '',
  category text not null,
  type text not null,
  pos text,
  topic text,
  sub_tag text not null default '',
  radical_breakdown text,
  collocation text,
  example_cn text not null default '',
  example_vi text not null default '',
  grammar_formula text,
  common_mistake_vi text,
  nuance_tag text,
  literal_meaning text,
  figurative_meaning text,
  grammar_role text,
  contrast_pair jsonb,
  fsrs jsonb not null,
  rescue_flag boolean not null default false,
  source text not null default 'seed',
  created_at bigint not null,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists idx_study_items_category on public.study_items(category);
create index if not exists idx_study_items_updated_at on public.study_items(updated_at desc);
create index if not exists idx_study_items_user_id on public.study_items(user_id);

-- 2. Review Logs Table (Analytics, Heatmap, Accuracy Tracking)
create table if not exists public.review_logs (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  item_id text not null references public.study_items(id) on delete cascade,
  date_key text not null,
  timestamp bigint not null,
  rating smallint not null check (rating between 1 and 4),
  is_correct boolean not null,
  duration_ms integer not null default 0,
  mode text not null,
  category text not null
);

create index if not exists idx_review_logs_date_key on public.review_logs(date_key);
create index if not exists idx_review_logs_timestamp on public.review_logs(timestamp desc);

-- 3. AI Essay & Writing History Table
create table if not exists public.essay_records (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  created_at bigint not null,
  mode text not null check (mode in ('sentence', 'essay')),
  prompt_title text not null,
  mandatory_words jsonb not null default '[]'::jsonb,
  user_text text not null,
  char_count integer not null default 0,
  score numeric(4,1) not null default 0,
  hsk_band text,
  feedback_vi text not null default '',
  idiom_check text,
  corrected_cn text not null default '',
  native_upgrade_cn text not null default ''
);

create index if not exists idx_essay_records_created_at on public.essay_records(created_at desc);

-- 4. Row Level Security (RLS)
-- By default, enable RLS. For personal single-user personal projects using anon key without auth,
-- you may either sign in via Supabase Auth or adjust policies to match your security model.
alter table public.study_items enable row level security;
alter table public.review_logs enable row level security;
alter table public.essay_records enable row level security;

-- Authenticated user policies (recommended for multi-device secure sync)
create policy "Users manage own study_items"
  on public.study_items
  for all
  using (auth.uid() = user_id or user_id is null)
  with check (auth.uid() = user_id or user_id is null);

create policy "Users manage own review_logs"
  on public.review_logs
  for all
  using (auth.uid() = user_id or user_id is null)
  with check (auth.uid() = user_id or user_id is null);

create policy "Users manage own essay_records"
  on public.essay_records
  for all
  using (auth.uid() = user_id or user_id is null)
  with check (auth.uid() = user_id or user_id is null);

-- 5. Enable Realtime replication (optional, for instant cross-device updates)
-- alter publication supabase_realtime add table public.study_items;
-- alter publication supabase_realtime add table public.review_logs;
-- alter publication supabase_realtime add table public.essay_records;
