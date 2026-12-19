-- Run once in Supabase SQL Editor. No destructive statements.
create table if not exists public.mediqueue_demo_state (
  board_id text primary key,
  version bigint not null default 0 check (version >= 0),
  state jsonb not null
);
alter table public.mediqueue_demo_state enable row level security;
revoke all on table public.mediqueue_demo_state from public, anon, authenticated;
grant select, insert, update on table public.mediqueue_demo_state to service_role;
