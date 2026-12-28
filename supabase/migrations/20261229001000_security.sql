-- Tighter security: two-step sign-in, closed accounts, private phone numbers, names that can't
-- pretend to be Portal, firm limits, and a record of what the team does.

-- Who may do what ----------------------------------------------------------------

alter table public.profiles
  add column closed boolean not null default false,
  add column has_phone boolean generated always as (phone is not null) stored;
create index on public.profiles (id) where closed;

-- True when this sign-in is still open, and the code step is done if the person turned it on.
-- Signing out elsewhere works at once, because the sign-in must still exist.
create function private.signed_in() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from auth.sessions
      where id = ((select auth.jwt()) ->> 'session_id')::uuid and user_id = (select auth.uid())
    ) and (
      (select auth.jwt()) ->> 'aal' = 'aal2'
      or not exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified')
    );
$$;
create function private.may_act() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.signed_in() and exists (select 1 from public.profiles where id = (select auth.uid()) and not closed);
$$;
create function private.closed_people() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from public.profiles where closed;
$$;

-- The team has power over other people's posts, so it must use two-step sign-in.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.jwt()) ->> 'aal' = 'aal2' and private.may_act()
    and exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;

revoke all on function private.signed_in(), private.may_act(), private.closed_people() from public, anon, authenticated;
grant execute on function private.signed_in(), private.may_act() to authenticated;
grant execute on function private.closed_people() to anon, authenticated;

-- "Restrictive" rules must pass on top of every other rule for the table.
do $$
declare t text;
begin
  foreach t in array array['follows', 'blocks', 'conversations', 'messages', 'conversation_reads', 'reports',
    'check_requests', 'likes', 'saves', 'votes', 'alerts'] loop
    execute format('create policy "Only a complete sign-in" on public.%I as restrictive for all to authenticated
      using ((select private.signed_in())) with check ((select private.may_act()))', t);
  end loop;
  foreach t in array array['profiles', 'listings', 'requests', 'posts', 'comments', 'reviews'] loop
    execute format('create policy "Only open accounts add" on public.%I as restrictive for insert to authenticated
      with check ((select private.may_act()))', t);
    execute format('create policy "Only open accounts change" on public.%I as restrictive for update to authenticated
      using ((select private.may_act())) with check ((select private.may_act()))', t);
    execute format('create policy "Only a complete sign-in deletes" on public.%I as restrictive for delete to authenticated
      using ((select private.signed_in()))', t);
  end loop;
end $$;

-- What a closed account posted disappears, for everyone except its owner and the team.
create policy "Closed accounts are hidden" on public.listings as restrictive for select to anon, authenticated
  using (seller_id <> all ((select private.closed_people())::uuid[]) or seller_id = (select auth.uid()) or (select private.is_admin()));
create policy "Closed accounts are hidden" on public.requests as restrictive for select to anon, authenticated
  using (buyer_id <> all ((select private.closed_people())::uuid[]) or buyer_id = (select auth.uid()) or (select private.is_admin()));
create policy "Closed accounts are hidden" on public.posts as restrictive for select to anon, authenticated
  using (author_id <> all ((select private.closed_people())::uuid[]) or author_id = (select auth.uid()) or (select private.is_admin()));
create policy "Closed accounts are hidden" on public.comments as restrictive for select to anon, authenticated
  using (author_id <> all ((select private.closed_people())::uuid[]) or author_id = (select auth.uid()) or (select private.is_admin()));

-- Phone numbers ------------------------------------------------------------------
-- Guests can't read them at all. Members ask for one person's number at a time, up to 40 people a day,
-- so nobody can copy the whole list.

revoke select on public.profiles from anon, authenticated;
grant select (id, handle, name, about, area, trades, is_checked, created_at, avatar, followers, closed, has_phone)
  on public.profiles to anon, authenticated;

create table private.phone_views (
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (viewer_id, person_id)
);
create index on private.phone_views (person_id);
create index on private.phone_views (viewed_at);
alter table private.phone_views enable row level security;

create function private.phone_of(person uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if not private.may_act() then raise exception 'sign in first' using errcode = '42501'; end if;
  if person <> me and not private.is_admin() then
    if not private.may_talk(least(me, person), greatest(me, person))
       or exists (select 1 from public.profiles where id = person and closed) then
      raise exception 'not available' using errcode = '42501';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('phone' || me::text, 0));
    if not exists (select 1 from private.phone_views where viewer_id = me and person_id = person and viewed_at > now() - interval '1 day')
       and (select count(*) from private.phone_views where viewer_id = me and viewed_at > now() - interval '1 day') >= 40 then
      raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many';
    end if;
    delete from private.phone_views where viewed_at < now() - interval '1 day';
    insert into private.phone_views (viewer_id, person_id) values (me, person)
    on conflict (viewer_id, person_id) do update set viewed_at = now();
  end if;
  return (select phone from public.profiles where id = person);
end;
$$;
create function public.phone_of(person uuid) returns text
language sql security invoker set search_path = '' as $$ select private.phone_of(person); $$;

-- What the site needs to know about the person who is signed in.
create function private.my_account() returns table (ready boolean, closed boolean, phone text, team text)
language sql stable security definer set search_path = '' as $$
  select private.signed_in(), p.closed, case when private.signed_in() then p.phone end,
    case when not exists (select 1 from private.admins a where a.user_id = p.id) then 'no'
      when private.is_admin() then 'yes' else 'needs_code' end
  from public.profiles p where p.id = (select auth.uid());
$$;
create function public.my_account() returns table (ready boolean, closed boolean, phone text, team text)
language sql stable security invoker set search_path = '' as $$ select * from private.my_account(); $$;

revoke all on function private.phone_of(uuid), public.phone_of(uuid), private.my_account(), public.my_account() from public, anon, authenticated;
grant execute on function private.phone_of(uuid), public.phone_of(uuid), private.my_account(), public.my_account() to authenticated;

-- Names that mislead --------------------------------------------------------------
-- No pretending to be Portal, no tick marks that look like the Checked badge, no invisible or mixed-alphabet letters.

create function private.honest_name(name text) returns boolean
language sql immutable set search_path = '' as $$
  select name !~ '[[:cntrl:]]'
    and name !~ '[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0]'
    and name !~ '[\u2611\u2705\u2713\u2714\u221A\U0001F5F8\U0001F5F9\U0001F396\U0001F3C5]'
    and not (name ~ '[A-Za-z]' and name ~ '[\u0370-\u03FF\u0400-\u052F]')
    and translate(lower(name), '0134@5|!', 'oleaasll') !~ '(^|[^a-z])p[ ._-]?o[ ._-]?r[ ._-]?t[ ._-]?a[ ._-]?l([^a-z]|$)'
    and lower(name) !~ '^\s*(admin|administrator|moderator|support|customer (care|service|support)|help ?desk|security team)\s*$';
$$;
create function private.honest_handle(handle text) returns boolean
language sql immutable set search_path = '' as $$
  select translate(handle, '0134', 'olea') !~ '(^|-)(portal|admin|administrator|moderator)(-|$)'
    and handle not in ('support', 'help', 'security', 'team', 'staff', 'official', 'customer-care', 'customer-service', 'helpdesk');
$$;

create function private.guard_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if (new.name is distinct from old.name and not private.honest_name(new.name))
     or (new.handle is distinct from old.handle and not private.honest_handle(new.handle)) then
    raise exception 'that name is reserved' using errcode = 'P0001', hint = 'reserved_name';
  end if;
  -- The badge says who the person is, so it doesn't survive a new name.
  if new.name is distinct from old.name then new.is_checked := false; end if;
  return new;
end;
$$;
create trigger guard_name before update of name, handle on public.profiles
  for each row execute function private.guard_name();

create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given text := left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 60);
  stem text;
begin
  if char_length(given) < 2 or not private.honest_name(given) then given := 'New member'; end if;
  stem := btrim(left(regexp_replace(lower(given), '[^a-z0-9]+', '-', 'g'), 20), '-');
  if stem = '' or not private.honest_handle(stem) then stem := 'member'; end if;
  insert into public.profiles (id, handle, name)
  values (new.id, stem || '-' || substr(replace(new.id::text, '-', ''), 1, 8), given);
  return new;
end;
$$;

-- Limits ---------------------------------------------------------------------------
-- A running count for each person and table. Deleting and posting again, or sending many at the same
-- moment, no longer gets round it.

create table private.usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  started_at timestamptz not null default now(),
  used int not null default 1,
  primary key (user_id, action)
);
alter table private.usage enable row level security;

create or replace function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := case tg_argv[0] when '' then auth.uid() else (to_jsonb(new) ->> tg_argv[0])::uuid end;
  fresh timestamptz := now() - tg_argv[2]::interval;
  total int;
begin
  if who is null then return new; end if;
  insert into private.usage as u (user_id, action) values (who, tg_table_name)
  on conflict (user_id, action) do update set
    used = case when u.started_at <= fresh then 1 else u.used + 1 end,
    started_at = case when u.started_at <= fresh then now() else u.started_at end
  returning used into total;
  if total > tg_argv[1]::int then
    raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many';
  end if;
  return new;
end;
$$;
create trigger limit_rows before insert on public.conversations
  for each row execute function private.limit_rows('', '25', '1 day');
create trigger limit_rows before insert on public.reviews
  for each row execute function private.limit_rows('author_id', '10', '1 day');
create trigger limit_rows before insert on public.blocks
  for each row execute function private.limit_rows('blocker_id', '100', '1 day');
create trigger limit_rows before insert on public.saves
  for each row execute function private.limit_rows('user_id', '300', '1 hour');
create trigger limit_rows before insert on public.check_requests
  for each row execute function private.limit_rows('user_id', '5', '1 day');

-- Opening a conversation that already exists doesn't count as a new one.
create or replace function public.open_conversation(other uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_id uuid;
begin
  if me is null or other is null or me = other then
    raise exception 'cannot open this conversation' using errcode = '42501';
  end if;
  select id into found_id from public.conversations where low_id = least(me, other) and high_id = greatest(me, other);
  if found_id is null then
    insert into public.conversations (low_id, high_id) values (least(me, other), greatest(me, other))
    on conflict (low_id, high_id) do nothing;
    select id into found_id from public.conversations where low_id = least(me, other) and high_id = greatest(me, other);
  end if;
  return found_id;
end;
$$;

-- Files: only from open accounts, and only so many in each folder.
create function private.may_upload(bucket text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.may_act() and (
    select count(*) < case bucket when 'videos' then 100 else 1000 end
      and count(*) filter (where created_at > now() - interval '1 day') < case bucket when 'videos' then 20 else 200 end
    from storage.objects where bucket_id = bucket and name like (select auth.uid())::text || '/%'
  );
$$;
revoke all on function private.may_upload(text) from public, anon, authenticated;
grant execute on function private.may_upload(text) to authenticated;
create policy "Only open accounts upload, within limits" on storage.objects as restrictive for insert to authenticated
  with check ((select private.may_act()) and private.may_upload(bucket_id));
create policy "Only a complete sign-in sees files" on storage.objects as restrictive for select to authenticated
  using ((select private.signed_in()));
create policy "Only a complete sign-in deletes files" on storage.objects as restrictive for delete to authenticated
  using ((select private.signed_in()));

-- Blocking also stops following, in both directions.
drop policy "People follow for themselves" on public.follows;
create policy "People follow for themselves" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id and private.may_talk(follower_id, seller_id));
create function private.unfollow_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and seller_id = new.blocked_id) or (follower_id = new.blocked_id and seller_id = new.blocker_id);
  return null;
end;
$$;
create trigger unfollow_blocked after insert on public.blocks
  for each row execute function private.unfollow_blocked();

-- The team ----------------------------------------------------------------------------

create table private.team_log (
  id bigint generated always as identity primary key,
  member_id uuid references auth.users (id) on delete set null,
  action text not null,
  target uuid not null,
  yes boolean not null,
  created_at timestamptz not null default now()
);
create index on private.team_log (member_id);
alter table private.team_log enable row level security;

create or replace function private.team_action(action text, target uuid, yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'team only' using errcode = '42501';
  end if;
  case action
    when 'check_seller' then
      update public.profiles set is_checked = yes where id = target;
      delete from public.check_requests where user_id = target;
    when 'check_papers' then
      update public.listings set papers_checked = yes where id = target;
    when 'hide_listing' then
      update public.listings set status = case when yes then 'hidden' else 'active' end::public.listing_status where id = target;
    when 'hide_request' then
      update public.requests set status = case when yes then 'hidden' else 'open' end::public.request_status where id = target;
    when 'hide_post' then
      update public.posts set status = case when yes then 'hidden' else 'live' end::public.post_status
      where id = target and kind = 'update';
    when 'remove_comment' then
      delete from public.comments where id = target;
    when 'resolve_report' then
      update public.reports set resolved = yes where id = target;
    when 'close_account' then
      if exists (select 1 from private.admins where user_id = target) then
        raise exception 'team accounts are closed from the database' using errcode = '42501';
      end if;
      update public.profiles set closed = yes, is_checked = is_checked and not yes where id = target;
    else raise exception 'unknown action';
  end case;
  insert into private.team_log (member_id, action, target, yes) values ((select auth.uid()), action, target, yes);
end;
$$;

create or replace function private.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.signed_in() then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function private.honest_name(text), private.honest_handle(text), private.guard_name(), private.unfollow_blocked()
  from public, anon, authenticated;
