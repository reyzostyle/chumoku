-- Apps connected over MCP (chumoku.co/mcp), each let in by the person on
-- /connect. A row starts as a one-time code (challenge set, good for ten
-- minutes) and becomes the app's token when the app trades the code in. Only
-- hashes are kept.
create table tracker_tokens (
  hash text primary key,
  user_id uuid not null references auth.users on delete cascade,
  app text not null,
  client text not null,
  redirect text,
  challenge text,
  created_at timestamptz not null default now()
);
create index on tracker_tokens (user_id);
alter table tracker_tokens enable row level security;
