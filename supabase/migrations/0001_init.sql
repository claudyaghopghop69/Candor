-- Candor — initial schema
-- Every user-owned table carries user_id and is protected by Row Level Security.
-- Composite foreign keys (child.user_id, child.parent_id) -> parent(id, user_id)
-- make it impossible to attach a row to another user's parent, even with a bug in app code.

create extension if not exists pgcrypto;

-- ───────────────────────── enums ─────────────────────────
create type experience_level as enum ('student', 'fresher', 'early_career', 'mid_level', 'senior', 'leadership');
create type interview_type as enum ('hr', 'resume_deep_dive', 'technical', 'functional', 'case', 'behavioral', 'hiring_manager', 'full');
create type difficulty_level as enum ('easy', 'moderate', 'advanced');
create type application_kind as enum ('general', 'company');
create type application_status as enum ('preparing', 'applied', 'interview_scheduled', 'interview_completed', 'rejected', 'offer_received');
create type session_status as enum ('planned', 'in_progress', 'completed', 'abandoned');

-- ───────────────────────── users ─────────────────────────
create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  display_name     text check (char_length(display_name) <= 80),
  preferences      jsonb not null default '{}'::jsonb,
  training_consent boolean not null default false,   -- never used unless true
  created_at       timestamptz not null default now()
);

-- ───────────────────────── resumes (text only; originals are never stored) ─────────────────────────
create table resumes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  label       text not null default 'My resume' check (char_length(label) <= 120),
  file_name   text check (char_length(file_name) <= 200),
  raw_text    text not null check (char_length(raw_text) <= 60000),
  profile     jsonb,                 -- structured Candidate Profile (AI output, validated)
  created_at  timestamptz not null default now(),
  unique (id, user_id)
);
create index resumes_user_idx on resumes (user_id, created_at desc);

-- ───────────────────────── applications (one per target job, or a general practice track) ─────────────────────────
create table applications (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  kind             application_kind not null,
  company_name     text check (char_length(company_name) <= 120),
  job_title        text not null check (char_length(job_title) between 1 and 120),
  industry         text check (char_length(industry) <= 120),
  experience_level experience_level not null,
  background       text check (char_length(background) <= 2000),
  focus_areas      text[] not null default '{}',
  jd_text          text check (char_length(jd_text) <= 30000),
  role_profile     jsonb,
  match_report     jsonb,
  resume_id        uuid,
  company_notes    text check (char_length(company_notes) <= 8000),
  company_profile  jsonb,          -- every fact carries a provenance label
  round_info       text check (char_length(round_info) <= 2000),
  status           application_status not null default 'preparing',
  notes            text check (char_length(notes) <= 8000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id),
  foreign key (resume_id, user_id) references resumes (id, user_id) on delete set null (resume_id),
  check (kind = 'general' or company_name is not null)
);
create index applications_user_idx on applications (user_id, updated_at desc);

-- ───────────────────────── interview sessions ─────────────────────────
create table interview_sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  application_id  uuid not null,
  interview_type  interview_type not null,
  difficulty      difficulty_level not null,
  config          jsonb not null,     -- style, question count, duration, follow-ups, feedback timing
  plan            jsonb,              -- ordered plan items (competency, category, intent)
  state           jsonb,              -- engine state (cursor, follow-up count, running scores)
  status          session_status not null default 'planned',
  overall_score   numeric(5,2) check (overall_score between 0 and 100),
  started_at      timestamptz not null default now(),
  completed_at    timestamptz,
  unique (id, user_id),
  foreign key (application_id, user_id) references applications (id, user_id) on delete cascade
);
create index sessions_user_idx on interview_sessions (user_id, started_at desc);
create index sessions_app_idx on interview_sessions (application_id, started_at desc);

-- ───────────────────────── turns: one question + its answer + its evaluation ─────────────────────────
-- (Questions and answers are 1:1 in this product, so one row avoids a join on every read.)
create table interview_turns (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  session_id      uuid not null,
  seq             int not null check (seq >= 1),
  plan_index      int not null check (plan_index >= 0),
  is_follow_up    boolean not null default false,
  question        text not null check (char_length(question) <= 2000),
  competency      text not null check (char_length(competency) <= 80),
  category        interview_type not null,
  difficulty      difficulty_level not null,
  rubric          text not null,          -- behavioral | technical | case | communication
  answer          text check (char_length(answer) <= 8000),
  skipped         boolean not null default false,
  evaluation      jsonb,
  score           numeric(4,2) check (score between 0 and 10),
  asked_at        timestamptz not null default now(),
  answered_at     timestamptz,
  unique (session_id, seq),
  foreign key (session_id, user_id) references interview_sessions (id, user_id) on delete cascade
);
create index turns_session_idx on interview_turns (session_id, seq);

-- ───────────────────────── reports ─────────────────────────
create table reports (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  session_id         uuid not null unique,
  overall_score      numeric(5,2) not null check (overall_score between 0 and 100),
  readiness          text not null,
  summary            text not null,
  competency_scores  jsonb not null,   -- [{competency, score, evidence_turns}]
  strengths          text[] not null default '{}',
  weaknesses         text[] not null default '{}',
  roadmap            jsonb not null,   -- [{priority, title, why, actions}]
  created_at         timestamptz not null default now(),
  foreign key (session_id, user_id) references interview_sessions (id, user_id) on delete cascade
);

-- ───────────────────────── progress: one row per competency per completed session ─────────────────────────
create table competency_scores (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  session_id      uuid not null,
  application_id  uuid not null,
  competency      text not null check (char_length(competency) <= 80),
  score           numeric(4,2) not null check (score between 0 and 10),
  created_at      timestamptz not null default now(),
  unique (session_id, competency),
  foreign key (session_id, user_id) references interview_sessions (id, user_id) on delete cascade
);
create index comp_user_idx on competency_scores (user_id, competency, created_at desc);

-- previous vs latest per competency (powers "Improvement: +3")
create view competency_progress with (security_invoker = true) as
select user_id, competency,
       (array_agg(score order by created_at desc))[1] as latest_score,
       (array_agg(score order by created_at desc))[2] as previous_score,
       count(*) as attempts
from competency_scores
group by user_id, competency;

-- ───────────────────────── usage events (rate limiting, no content stored) ─────────────────────────
create table usage_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('interview_start', 'turn', 'resume_analysis', 'jd_analysis', 'report')),
  created_at  timestamptz not null default now()
);
create index usage_user_kind_idx on usage_events (user_id, kind, created_at desc);

-- ───────────────────────── triggers ─────────────────────────
create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger applications_touch before update on applications
  for each row execute function touch_updated_at();

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ───────────────────────── Row Level Security ─────────────────────────
alter table profiles           enable row level security;
alter table resumes            enable row level security;
alter table applications       enable row level security;
alter table interview_sessions enable row level security;
alter table interview_turns    enable row level security;
alter table reports            enable row level security;
alter table competency_scores  enable row level security;
alter table usage_events       enable row level security;

create policy own_profile on profiles for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['resumes','applications','interview_sessions','interview_turns','reports','competency_scores'] loop
    execute format('create policy own_rows on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- usage events: users may read and insert their own, never update/delete (so limits can't be reset)
create policy usage_read   on usage_events for select using (user_id = auth.uid());
create policy usage_insert on usage_events for insert with check (user_id = auth.uid());
