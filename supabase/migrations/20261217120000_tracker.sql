-- The tracker: boards of public social accounts.
--
-- Only the edge functions (service role) touch these tables, so RLS is on with
-- no policies: a browser holding the anon key sees nothing. Accounts and their
-- history are shared between people, because they are public numbers and
-- reading one twice would be paying twice.

create table tracker_accounts (
  id uuid primary key default gen_random_uuid(),
  network text not null,
  handle text not null,
  name text,
  avatar text,
  followers bigint,
  problem text,
  stats jsonb,
  posts jsonb not null default '[]',
  synced_at timestamptz,
  unique (network, handle)
);

-- One line a day, written only on days someone looked.
create table tracker_days (
  account_id uuid not null references tracker_accounts on delete cascade,
  day date not null,
  followers bigint,
  views bigint not null default 0,
  primary key (account_id, day)
);

create table tracker_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  columns jsonb not null,
  sort text,
  period int not null default 30,
  created_at timestamptz not null default now()
);
create index on tracker_boards (user_id);

create table tracker_board_accounts (
  board_id uuid not null references tracker_boards on delete cascade,
  account_id uuid not null references tracker_accounts on delete cascade,
  position int not null default 0,
  primary key (board_id, account_id)
);

create table tracker_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  text text not null,
  url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tracker_notes (user_id, created_at desc);

-- The personal MCP link, as a hash.
create table tracker_keys (
  user_id uuid primary key references auth.users on delete cascade,
  hash text not null unique,
  created_at timestamptz not null default now()
);

-- Daily ceilings: 'reads' for the whole product, 'ask:<user>' for each person.
create table tracker_usage (
  day date not null default current_date,
  key text not null,
  count int not null default 0,
  primary key (day, key)
);

create function tracker_spend(p_key text, p_limit int) returns boolean
language sql security definer set search_path = public as $$
  insert into tracker_usage (key, count) values (p_key, 1)
  on conflict (day, key) do update set count = tracker_usage.count + 1
  returning count <= p_limit;
$$;
revoke execute on function tracker_spend(text, int) from public, anon, authenticated;
grant execute on function tracker_spend(text, int) to service_role;

alter table tracker_accounts enable row level security;
alter table tracker_days enable row level security;
alter table tracker_boards enable row level security;
alter table tracker_board_accounts enable row level security;
alter table tracker_notes enable row level security;
alter table tracker_keys enable row level security;
alter table tracker_usage enable row level security;
