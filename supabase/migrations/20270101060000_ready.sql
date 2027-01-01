-- Ready to open: nobody under 13, one-tap email stop, and no double posts when the network drops.

-- Age ------------------------------------------------------------------------------
-- The date of birth never reaches the database. The sign-up form sends "adult", or for someone aged 13 to 17
-- the first day of the month after they turn 18. Adults leave no record here at all.

create table private.minors (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  adult_from date not null,
  guardian_agreed_at timestamptz not null default now()
);
alter table private.minors enable row level security;
revoke all on private.minors from public, anon, authenticated;

create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given text := left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 60);
  age text := coalesce(new.raw_user_meta_data ->> 'age', '');
  adult_from date;
  stem text;
begin
  -- Refusing here undoes the whole sign-up, so nothing about a child under 13 is kept.
  if age <> 'adult' then
    if age !~ '^\d{4}-\d\d-01$' then raise exception 'age needed' using errcode = '23514', hint = 'age_needed'; end if;
    adult_from := age::date;
    if adult_from > date_trunc('month', current_date + interval '5 years') + interval '1 month' then
      raise exception 'too young' using errcode = '23514', hint = 'too_young';
    end if;
    if adult_from > current_date and new.raw_user_meta_data ->> 'guardian' is distinct from 'yes' then
      raise exception 'guardian needed' using errcode = '23514', hint = 'guardian_needed';
    end if;
  end if;
  if char_length(given) < 2 or not private.honest_name(given) then given := 'New member'; end if;
  stem := btrim(left(regexp_replace(lower(given), '[^a-z0-9]+', '-', 'g'), 20), '-');
  if stem = '' or not private.honest_handle(stem) then stem := 'member'; end if;
  insert into public.profiles (id, handle, name)
  values (new.id, stem || '-' || substr(replace(new.id::text, '-', ''), 1, 8), given);
  if adult_from > current_date then insert into private.minors (user_id, adult_from) values (new.id, adult_from); end if;
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'age' - 'guardian' where id = new.id;
  return new;
end;
$$;
-- The sign-in service writes its own copy of the form again straight after, so it is taken out of every update.
create function private.forget_age() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.raw_user_meta_data := new.raw_user_meta_data - 'age' - 'guardian';
  return new;
end;
$$;
revoke all on function private.forget_age() from public, anon, authenticated;
create trigger forget_age before update on auth.users for each row
  when (new.raw_user_meta_data ?| array['age', 'guardian']) execute function private.forget_age();

drop function public.my_account();
drop function private.my_account();
create function private.my_account() returns table (ready boolean, closed boolean, phone text, team text, minor boolean)
language sql stable security definer set search_path = '' as $$
  select private.signed_in(), p.closed, case when private.signed_in() then p.phone end,
    case when not exists (select 1 from private.admins a where a.user_id = p.id) then 'no'
      when private.is_admin() then 'yes' else 'needs_code' end,
    exists (select 1 from private.minors m where m.user_id = p.id and m.adult_from > current_date)
  from public.profiles p where p.id = (select auth.uid());
$$;
create function public.my_account() returns table (ready boolean, closed boolean, phone text, team text, minor boolean)
language sql stable security invoker set search_path = '' as $$ select * from private.my_account(); $$;
revoke all on function private.my_account(), public.my_account() from public, anon, authenticated;
grant execute on function private.my_account(), public.my_account() to authenticated;

-- Emails: each one carries a signed link that stops it without signing in -----------------

drop function public.take_match_emails();
drop function private.take_match_emails();
create function private.take_match_emails() returns table (person uuid, email text, name text, items jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select e.user_id, e.matches_sent_at as since from public.email_choices e join public.profiles p on p.id = e.user_id
    where e.matches and not p.closed and exists (
      select 1 from public.alerts a where a.user_id = e.user_id and a.kind = 'match' and a.created_at > e.matches_sent_at)
    order by e.matches_sent_at limit 90 for update of e skip locked
  ), marked as (
    update public.email_choices e set matches_sent_at = now() from due where e.user_id = due.user_id returning e.user_id, due.since
  )
  select u.id, u.email::text, p.name, x.items from marked m
  join auth.users u on u.id = m.user_id join public.profiles p on p.id = m.user_id
  join lateral (
    select jsonb_agg(to_jsonb(l)) as items from (
      select li.id, li.title, li.price, li.price_unit, li.currency, li.city
      from public.alerts a join public.posts po on po.id = a.post_id join public.listings li on li.id = po.listing_id
      join public.profiles s on s.id = li.seller_id
      where a.user_id = m.user_id and a.kind = 'match' and a.created_at > m.since and li.status = 'active' and not s.closed
      order by a.id desc limit 10
    ) l
  ) x on x.items is not null
  where u.email_confirmed_at is not null;
end;
$$;
create function public.take_match_emails() returns table (person uuid, email text, name text, items jsonb)
language sql security invoker set search_path = '' as $$ select * from private.take_match_emails(); $$;

drop function public.take_weekly_emails();
drop function private.take_weekly_emails();
create function private.take_weekly_emails() returns table (person uuid, email text, name text, report jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select e.user_id from public.email_choices e join public.profiles p on p.id = e.user_id
    where e.weekly and not p.closed and (e.weekly_sent_at is null or e.weekly_sent_at < now() - interval '6 days 12 hours')
      and exists (select 1 from public.listings l where l.seller_id = e.user_id and l.status = 'active')
    order by e.weekly_sent_at nulls first limit 90 for update of e skip locked
  ), marked as (
    update public.email_choices e set weekly_sent_at = now() from due where e.user_id = due.user_id returning e.user_id
  )
  select u.id, u.email::text, p.name, private.report_for(p.id) from marked m
  join auth.users u on u.id = m.user_id join public.profiles p on p.id = m.user_id
  where u.email_confirmed_at is not null;
end;
$$;
create function public.take_weekly_emails() returns table (person uuid, email text, name text, report jsonb)
language sql security invoker set search_path = '' as $$ select * from private.take_weekly_emails(); $$;

create function private.stop_emails(person uuid, kind text) returns void
language sql security definer set search_path = '' as $$
  update public.email_choices set matches = matches and kind <> 'matches', weekly = weekly and kind <> 'weekly' where user_id = person;
$$;
create function public.stop_emails(person uuid, kind text) returns void
language sql security invoker set search_path = '' as $$ select private.stop_emails(person, kind); $$;

revoke all on function private.take_match_emails(), public.take_match_emails(), private.take_weekly_emails(), public.take_weekly_emails(),
  private.stop_emails(uuid, text), public.stop_emails(uuid, text) from public, anon, authenticated;
grant execute on function private.take_match_emails(), public.take_match_emails(), private.take_weekly_emails(), public.take_weekly_emails(),
  private.stop_emails(uuid, text), public.stop_emails(uuid, text) to service_role;

-- No double posts ------------------------------------------------------------------------
-- The form makes the id before sending. Sending the same form again hits the same id, so it can't post twice.

grant insert (id) on public.listings, public.requests, public.posts, public.comments to authenticated;
alter table public.messages add column key uuid not null default gen_random_uuid();
alter table public.messages add constraint one_send unique (sender_id, key);
grant insert (key) on public.messages to authenticated;

-- Paid plans -----------------------------------------------------------------------------
-- Only the payment service, through the server, can start or renew one. The member can read their own and cancel it
-- in one tap. Cancelling stops the next payment and can't be undone by editing the row.

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  price bigint not null check (price > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  renews_on date not null,
  cancelled_at timestamptz
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select, update (cancelled_at) on public.subscriptions to authenticated;
create policy "People see their own plan" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "People cancel their own plan" on public.subscriptions for update to authenticated
  using (user_id = (select auth.uid()) and cancelled_at is null) with check (user_id = (select auth.uid()) and cancelled_at is not null);
create policy "Only a complete sign-in" on public.subscriptions as restrictive for all to authenticated using ((select private.signed_in()));

-- Deleting means gone ---------------------------------------------------------------------
-- The sign-in service keeps its own log with the person's id and email address, and doesn't clear it when they leave.
create or replace function private.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mail text;
begin
  if me is null or not private.signed_in() then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select lower(email) into mail from auth.users where id = me;
  delete from auth.audit_log_entries
    where payload ->> 'actor_id' = me::text or payload -> 'traits' ->> 'user_id' = me::text
      or lower(payload ->> 'actor_username') = mail or lower(payload -> 'traits' ->> 'user_email') = mail;
  delete from auth.users where id = me;
end;
$$;
