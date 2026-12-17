-- The chat, milestones and monthly allowances. Like the rest of the tracker,
-- only the edge functions touch these.

create table tracker_chat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  q text not null,
  a text not null,
  created_at timestamptz not null default now()
);
create index on tracker_chat (user_id, created_at desc);

-- A follower or view mark an account passed, or a post that took off. `key`
-- makes each happen once. `fresh` is false for what was already true at the
-- first reading: that is an award, not news.
create table tracker_events (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references tracker_accounts on delete cascade,
  key text not null,
  kind text not null,
  n bigint not null,
  post jsonb,
  fresh boolean not null default true,
  at timestamptz not null default now(),
  unique (account_id, key)
);

-- tracker_spend with the month's first day as the day.
create function tracker_spend_month(p_key text, p_limit int) returns boolean
language sql security definer set search_path = public as $$
  insert into tracker_usage (day, key, count) values (date_trunc('month', current_date)::date, p_key, 1)
  on conflict (day, key) do update set count = tracker_usage.count + 1
  returning count <= p_limit;
$$;
revoke execute on function tracker_spend_month(text, int) from public, anon, authenticated;
grant execute on function tracker_spend_month(text, int) to service_role;

alter table tracker_chat enable row level security;
alter table tracker_events enable row level security;
