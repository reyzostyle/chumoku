-- Three months, six and a year. `older` is every post past the sixty that are
-- shown, as [id, at, views, likes, comments]: only the arithmetic reads it.
alter table tracker_accounts add column older jsonb;

-- Where an account's followers stood at the start of each long period: the
-- first day in it that was read. At most three rows an account.
create function tracker_starts(p_ids uuid[]) returns table (account_id uuid, day date, followers bigint, views bigint)
language sql stable security definer set search_path = public as $$
  select distinct on (d.account_id, p.days) d.account_id, d.day, d.followers::bigint, d.views::bigint
  from tracker_days d cross join (values (90), (180), (365)) p(days)
  where d.account_id = any(p_ids) and d.followers is not null and d.day >= current_date - p.days
  order by d.account_id, p.days, d.day;
$$;
revoke execute on function tracker_starts(uuid[]) from public, anon, authenticated;
grant execute on function tracker_starts(uuid[]) to service_role;
