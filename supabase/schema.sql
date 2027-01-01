-- 치지직 라이브 알림 MVP - Supabase 스키마
-- Supabase Dashboard -> SQL Editor 에 붙여넣고 실행하세요.

create extension if not exists "pgcrypto";

-- 1. 방송인 목록 (플랫폼 확장 대비: chzzk, soop, cimi, youtube, naver_cafe, twitter)
create table if not exists public.creators (
  id uuid primary key default gen_random_uuid(),
  platform text not null default 'chzzk'
    check (platform in ('chzzk', 'soop', 'cimi', 'youtube', 'naver_cafe', 'twitter')),
  external_id text not null, -- 치지직 channelId
  name text not null,
  avatar_url text,
  is_live boolean not null default false,
  last_live_id text,
  last_live_title text,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (platform, external_id)
);

-- 2. 유저별 방송인 구독
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references public.creators(id) on delete cascade,
  notify_live boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, creator_id)
);

-- 3. 유저별 Web Push 구독 정보 (기기별 여러 개 가능)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 4. 발송 로그 (중복 발송 방지 및 디버깅용)
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators(id) on delete cascade,
  event_type text not null, -- 'live_start', 'cafe_post', 'tweet'
  event_id text not null,
  sent_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (creator_id, event_type, event_id)
);

-- RLS(Row Level Security) 활성화
alter table public.creators enable row level security;
alter table public.subscriptions enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_logs enable row level security;

-- creators: 누구나 조회 가능, 로그인 유저가 신규 방송인 추가 가능
create policy "creators_select_all" on public.creators
  for select using (true);

create policy "creators_insert_auth" on public.creators
  for insert to authenticated with check (true);

-- subscriptions: 본인 구독만 조회/추가/삭제 가능
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);

create policy "subscriptions_insert_own" on public.subscriptions
  for insert to authenticated with check (auth.uid() = user_id);

create policy "subscriptions_delete_own" on public.subscriptions
  for delete to authenticated using (auth.uid() = user_id);

-- push_subscriptions: 본인 기기 구독 정보만 관리 가능
create policy "push_select_own" on public.push_subscriptions
  for select to authenticated using (auth.uid() = user_id);

create policy "push_insert_own" on public.push_subscriptions
  for insert to authenticated with check (auth.uid() = user_id);

create policy "push_delete_own" on public.push_subscriptions
  for delete to authenticated using (auth.uid() = user_id);

-- 테이블 기본 권한 부여 (permission denied 방지)
grant usage on schema public to anon, authenticated;
grant select on public.creators to anon, authenticated;
grant insert, update on public.creators to authenticated;
grant select, insert, delete on public.subscriptions to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

-- notification_logs: 서버(Service Role)에서만 접근
