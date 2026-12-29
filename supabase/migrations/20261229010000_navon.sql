-- Counts questions to Navon, the AI search helper, so one member or a busy day can't run up the bill.

create table private.navon_use (
  day date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  used int not null default 1,
  primary key (day, user_id)
);
create index on private.navon_use (user_id);
alter table private.navon_use enable row level security;

-- Takes one question from today's allowance: 20 for each member, 300 for the site.
create function private.ask_navon() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Africa/Lagos')::date;
begin
  if not private.may_act() then raise exception 'sign in first' using errcode = '42501'; end if;
  -- One at a time, so questions sent together can't slip past the limits.
  perform pg_advisory_xact_lock(hashtextextended('ask_navon', 0));
  delete from private.navon_use where day < today;
  if (select used from private.navon_use where day = today and user_id = me) >= 20 then return 'mine'; end if;
  if (select coalesce(sum(used), 0) from private.navon_use where day = today) >= 300 then return 'site'; end if;
  insert into private.navon_use as u (day, user_id) values (today, me)
  on conflict (day, user_id) do update set used = u.used + 1;
  return 'ok';
end;
$$;
create function public.ask_navon() returns text
language sql security invoker set search_path = '' as $$ select private.ask_navon(); $$;
revoke all on function private.ask_navon(), public.ask_navon() from public, anon, authenticated;
grant execute on function private.ask_navon(), public.ask_navon() to authenticated;
