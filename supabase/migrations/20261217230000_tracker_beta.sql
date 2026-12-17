-- Pro for free, for people Ivan picks: a link with a number of places,
-- chumoku.co/?beta=<code>. Kept apart from user_tokens.plan, which is what was
-- paid for, so someone in the beta can still buy a plan. Deleting a code ends
-- it for everyone who came with it; deleting a row, for one person.
create table tracker_beta_codes (
  code text primary key,
  places int not null,
  created_at timestamptz not null default now()
);
create table tracker_beta (
  user_id uuid primary key references auth.users on delete cascade,
  code text not null references tracker_beta_codes on delete cascade,
  created_at timestamptz not null default now()
);
alter table tracker_beta_codes enable row level security;
alter table tracker_beta enable row level security;

-- True when the person is in. The row lock keeps two people from taking the
-- last place.
create function tracker_join_beta(p_user uuid, p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare left_over int;
begin
  if exists (select 1 from tracker_beta where user_id = p_user) then return true; end if;
  select places into left_over from tracker_beta_codes where code = p_code for update;
  if left_over is null or left_over <= (select count(*) from tracker_beta where code = p_code) then return false; end if;
  insert into tracker_beta (user_id, code) values (p_user, p_code) on conflict do nothing;
  return true;
end $$;
revoke execute on function tracker_join_beta(uuid, text) from public, anon, authenticated;
grant execute on function tracker_join_beta(uuid, text) to service_role;
