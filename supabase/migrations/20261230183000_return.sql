-- Reasons to come back: saved searches, a weekly report for sellers, emails people ask for,
-- and the numbers that show whether a city is working.

-- Saved searches --------------------------------------------------------------------

create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  words text not null default '' check (char_length(words) <= 100),
  categories public.category[] not null default '{}' check (cardinality(categories) <= 13),
  country text check (country ~ '^[A-Z]{2}$'),
  city text not null default '' check (char_length(city) <= 60),
  city_key text generated always as (
    btrim(regexp_replace(regexp_replace(normalize(lower(city), NFD), '[\u0300-\u036f]', '', 'g'), '[^[:alnum:]]+', ' ', 'g'))
  ) stored,
  area text not null default '' check (char_length(area) <= 60),
  currency text check (currency ~ '^[A-Z]{3}$'),
  min_price bigint check (min_price between 1 and 100000000000),
  max_price bigint check (max_price between 1 and 100000000000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(min_price, max_price) = 0 or currency is not null),
  check (city = '' or country is not null),
  -- Something must narrow it down, or every new listing would send an alert.
  check (words <> '' or categories <> '{}' or country is not null)
);
create index on public.saved_searches (user_id, created_at desc);
-- Saving the same search twice would send every alert twice.
create unique index saved_searches_once on public.saved_searches (user_id, words, categories, country, city_key, area, currency, min_price, max_price) nulls not distinct;

create function private.limit_searches() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('searches' || new.user_id::text, 0));
  if (select count(*) from public.saved_searches where user_id = new.user_id) >= 20 then
    raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many_searches';
  end if;
  return new;
end;
$$;
create trigger limit_searches before insert on public.saved_searches for each row execute function private.limit_searches();

-- Tells people about a new listing, or one whose price now fits. Its name sorts after sync_post, which makes the post.
create function private.tell_searchers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.alerts (user_id, actor_id, kind, post_id)
  select distinct s.user_id, new.seller_id, 'match', p.id
  from public.saved_searches s join public.posts p on p.listing_id = new.id
  where s.user_id <> new.seller_id
    and (s.categories = '{}' or new.category = any (s.categories))
    and (s.country is null or new.remote or (s.country = new.country
      and (s.city_key = '' or s.city_key = new.city_key) and (s.area = '' or lower(s.area) = lower(new.area))))
    and (num_nonnulls(s.min_price, s.max_price) = 0 or (s.currency = new.currency
      and new.price >= coalesce(s.min_price, 0) and new.price <= coalesce(s.max_price, new.price)))
    and (s.words = '' or new.search @@ websearch_to_tsquery('english', s.words))
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = s.user_id and b.blocked_id = new.seller_id) or (b.blocker_id = new.seller_id and b.blocked_id = s.user_id)
    )
  on conflict do nothing;
  return null;
end;
$$;
create trigger tell_searchers after insert on public.listings
  for each row when (new.status = 'active') execute function private.tell_searchers();
create trigger tell_searchers_again after update of price on public.listings
  for each row when (new.status = 'active' and new.price is distinct from old.price) execute function private.tell_searchers();

-- Emails, only for those who ask ----------------------------------------------------

create table public.email_choices (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  matches boolean not null default false,
  weekly boolean not null default false,
  matches_sent_at timestamptz not null default now(),
  weekly_sent_at timestamptz
);

alter table public.saved_searches enable row level security;
alter table public.email_choices enable row level security;
revoke all on public.saved_searches, public.email_choices from anon, authenticated;
grant select, insert (words, categories, country, city, area, currency, min_price, max_price), delete on public.saved_searches to authenticated;
grant select (user_id, matches, weekly), insert (matches, weekly), update (matches, weekly) on public.email_choices to authenticated;
create policy "People see their own searches" on public.saved_searches for select to authenticated using ((select auth.uid()) = user_id);
create policy "People save their own searches" on public.saved_searches for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "People delete their own searches" on public.saved_searches for delete to authenticated using ((select auth.uid()) = user_id);
create policy "People see their own choices" on public.email_choices for select to authenticated using ((select auth.uid()) = user_id);
create policy "People make their own choices" on public.email_choices for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "People change their own choices" on public.email_choices for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- What the numbers are counted from ----------------------------------------------------

-- One row for each visitor, page and day. `visitor` is a scrambled code that changes every day, not an address.
create table private.visits (
  seller_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  day date not null default current_date,
  visitor text not null,
  unique nulls not distinct (seller_id, day, visitor, listing_id)
);
create index on private.visits (listing_id);
create index on private.visits (day);
create table private.phone_days (
  person_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  primary key (person_id, day, viewer_id)
);
create index on private.phone_days (viewer_id);
create table private.active_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  primary key (user_id, day)
);
create index on private.active_days (day);
alter table private.visits enable row level security;
alter table private.phone_days enable row level security;
alter table private.active_days enable row level security;

create function private.note_visit(seller uuid, listing uuid, visitor text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if visitor !~ '^[0-9a-f]{32}$' or seller = (select auth.uid()) then return; end if;
  if listing is not null and not exists (select 1 from public.listings l where l.id = listing and l.seller_id = seller) then return; end if;
  if not exists (select 1 from public.profiles where id = seller and not closed) then return; end if;
  -- Anyone can call this, so one page can't fill the table.
  if (select count(*) from private.visits v where v.seller_id = seller and v.day = current_date) >= 5000 then return; end if;
  insert into private.visits (seller_id, listing_id, visitor) values (seller, listing, visitor) on conflict do nothing;
end;
$$;
create function public.note_visit(seller uuid, listing uuid, visitor text) returns void
language sql security invoker set search_path = '' as $$ select private.note_visit(seller, listing, visitor); $$;

create function private.check_in() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.may_act() then
    insert into private.active_days (user_id) values ((select auth.uid())) on conflict do nothing;
  end if;
end;
$$;
create function public.check_in() returns void
language sql security invoker set search_path = '' as $$ select private.check_in(); $$;

create function private.count_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.phone_days (person_id, viewer_id) values (new.person_id, new.viewer_id) on conflict do nothing;
  return null;
end;
$$;
create trigger count_phone after insert or update on private.phone_views for each row execute function private.count_phone();

-- The weekly report ----------------------------------------------------------------------

create function private.week_of(person uuid, from_day date, to_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'visitors', (select count(distinct (day, visitor)) from private.visits where seller_id = person and day >= from_day and day < to_day),
    'writers', (
      select count(distinct m.sender_id) from public.conversations c join public.messages m on m.conversation_id = c.id
      where person in (c.low_id, c.high_id) and m.sender_id <> person and m.created_at >= from_day and m.created_at < to_day
    ),
    'numbers', (select count(distinct viewer_id) from private.phone_days where person_id = person and day >= from_day and day < to_day),
    'followers', (select count(*) from public.follows where seller_id = person and created_at >= from_day and created_at < to_day),
    'deals', (select count(*) from public.deals where seller_id = person and status = 'done' and done_at >= from_day and done_at < to_day)
  );
$$;

create function private.report_for(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    -- Seven full days, today included.
    'now', private.week_of(person, current_date - 6, current_date + 1),
    'before', private.week_of(person, current_date - 13, current_date - 6),
    'reply_minutes', p.reply_minutes,
    -- Other sellers are only ever shown as the middle of five or more.
    'usual_reply', (
      select case when count(*) >= 5 then percentile_cont(0.5) within group (order by o.reply_minutes)::int end
      from public.profiles o where o.id <> person and o.trades && p.trades and o.reply_minutes is not null and not o.closed
    ),
    'listings', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.visitors desc, x.title) from (
        select l.id, l.title, l.price, l.currency, l.price_unit,
          (select count(distinct (v.day, v.visitor)) from private.visits v where v.listing_id = l.id and v.day >= current_date - 6) as visitors,
          (select count(distinct m.sender_id) from public.messages m
            where m.listing_id = l.id and m.sender_id <> person and m.created_at >= current_date - 6) as writers,
          (select case when count(*) >= 5 then percentile_cont(0.5) within group (order by o.price)::bigint end
            from public.listings o where o.category = l.category and o.currency = l.currency and o.price_unit = l.price_unit
              and o.country = l.country and o.status = 'active' and o.price is not null and o.seller_id <> person) as usual_price
        from public.listings l where l.seller_id = person and l.status = 'active' order by visitors desc, l.title limit 10
      ) x
    ), '[]'::jsonb)
  ) from public.profiles p where p.id = person;
$$;
create function private.my_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.signed_in() then raise exception 'sign in first' using errcode = '42501'; end if;
  return private.report_for((select auth.uid()));
end;
$$;
create function public.my_report() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_report(); $$;

-- For the team: is Portal working, and where? ---------------------------------------------

create function private.market_health() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  return (
    with started as (
      select c.id, first.created_at as asked, (
        select min(m.created_at) from public.messages m where m.conversation_id = c.id and m.sender_id <> first.sender_id
      ) as answered
      from public.conversations c
      join lateral (select m.sender_id, m.created_at from public.messages m where m.conversation_id = c.id order by m.id limit 1) first on true
      where first.created_at between now() - interval '31 days' and now() - interval '1 day'
    ), joined as (
      select user_id, min(day) as first_day from private.active_days group by user_id
      having min(day) between current_date - 60 and current_date - 30
    ), on_offer as (select id, seller_id, country, city, city_key from public.listings where status = 'active'
    ), asked_about as (
      select m.listing_id, max(m.created_at) as latest from public.messages m join public.listings l on l.id = m.listing_id
      where m.sender_id <> l.seller_id and m.created_at > now() - interval '30 days' group by m.listing_id
    )
    select jsonb_build_object(
      'asked', (select count(*) from started),
      'answered', (select count(*) from started where answered <= asked + interval '24 hours'),
      'joined', (select count(*) from joined),
      'returned', (select count(*) from joined j where exists (
        select 1 from private.active_days a where a.user_id = j.user_id and a.day > j.first_day and a.day <= j.first_day + 30)),
      'sellers', (select count(distinct seller_id) from on_offer),
      'sellers_asked', (select count(distinct o.seller_id) from on_offer o join asked_about a on a.listing_id = o.id where a.latest > now() - interval '7 days'),
      'listings', (select count(*) from on_offer),
      'listings_asked', (select count(*) from on_offer o join asked_about a on a.listing_id = o.id),
      'requests', (select count(*) from public.requests where created_at > now() - interval '30 days' and status <> 'hidden'),
      'requests_answered', (select count(*) from public.requests r where r.created_at > now() - interval '30 days' and r.status <> 'hidden'
        and exists (select 1 from public.messages m where m.request_id = r.id and m.sender_id <> r.buyer_id)),
      'cities', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select o.country, min(o.city) as city, count(*) as listings, count(distinct o.seller_id) as sellers, count(a.listing_id) as asked
        from on_offer o left join asked_about a on a.listing_id = o.id
        group by o.country, o.city_key order by count(*) desc, 2 limit 20) x), '[]'::jsonb),
      -- What a commission would be worked out from.
      'deals', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select p.name, p.handle, d.currency, count(*) as deals, sum(d.amount) as total
        from public.deals d join public.profiles p on p.id = d.seller_id
        where d.status = 'done' and d.done_at > now() - interval '7 days'
        group by p.id, d.currency order by count(*) desc, p.name limit 100) x), '[]'::jsonb)
    )
  );
end;
$$;
create function public.market_health() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.market_health(); $$;

-- The daily job. Only the server's secret key may call these ---------------------------------

-- Hands over the emails that are due and marks them as sent, so a second run can't send them twice.
create function private.take_match_emails() returns table (email text, name text, items jsonb)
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
  select u.email::text, p.name, x.items from marked m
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
create function private.take_weekly_emails() returns table (email text, name text, report jsonb)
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
  select u.email::text, p.name, private.report_for(p.id) from marked m
  join auth.users u on u.id = m.user_id join public.profiles p on p.id = m.user_id
  where u.email_confirmed_at is not null;
end;
$$;
-- Waiting questions get older without anyone doing anything, so standings are worked out again each day.
create function private.daily_upkeep() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.visits where day < current_date - 35;
  delete from private.phone_days where day < current_date - 35;
  delete from private.active_days where day < current_date - 100;
  perform private.refresh_standing(p.id) from public.profiles p where not p.closed
    and (p.trades <> '{}' or exists (select 1 from public.listings l where l.seller_id = p.id));
end;
$$;
create function public.take_match_emails() returns table (email text, name text, items jsonb)
language sql security invoker set search_path = '' as $$ select * from private.take_match_emails(); $$;
create function public.take_weekly_emails() returns table (email text, name text, report jsonb)
language sql security invoker set search_path = '' as $$ select * from private.take_weekly_emails(); $$;
create function public.daily_upkeep() returns void
language sql security invoker set search_path = '' as $$ select private.daily_upkeep(); $$;

-- Menus: a page behind a QR code on the table --------------------------------------------------

create table public.menus (
  owner_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 60),
  note text not null default '' check (char_length(note) <= 200),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- Shown to everyone who opens the menu, unlike the number on a profile. The owner types it in for this.
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  is_open boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.menus (owner_id) on delete cascade,
  section text not null default '' check (char_length(section) <= 40),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  about text not null default '' check (char_length(about) <= 200),
  price bigint not null check (price between 1 and 100000000000),
  available boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.menu_items (owner_id, created_at);
create function private.limit_menu() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('menu' || new.owner_id::text, 0));
  if (select count(*) from public.menu_items where owner_id = new.owner_id) >= 200 then
    raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many_items';
  end if;
  return new;
end;
$$;
create trigger limit_menu before insert on public.menu_items for each row execute function private.limit_menu();

alter table public.menus enable row level security;
alter table public.menu_items enable row level security;
revoke all on public.menus, public.menu_items from anon, authenticated;
grant select on public.menus, public.menu_items to anon, authenticated;
grant insert (title, note, currency, phone, is_open), update (title, note, currency, phone, is_open) on public.menus to authenticated;
grant insert (section, name, about, price, available), update (section, name, about, price, available), delete on public.menu_items to authenticated;
create policy "Anyone can open a menu that is on" on public.menus for select to anon, authenticated
  using ((is_open and owner_id <> all ((select private.closed_people())::uuid[])) or owner_id = (select auth.uid()));
create policy "People make their own menu" on public.menus for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.may_act()));
create policy "People change their own menu" on public.menus for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.may_act())) with check (owner_id = (select auth.uid()) and (select private.may_act()));
create policy "Anyone can read what is on an open menu" on public.menu_items for select to anon, authenticated
  using (owner_id in (select m.owner_id from public.menus m));
create policy "People add to their own menu" on public.menu_items for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.may_act()));
create policy "People change their own items" on public.menu_items for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.may_act())) with check (owner_id = (select auth.uid()) and (select private.may_act()));
create policy "People delete their own items" on public.menu_items for delete to authenticated
  using (owner_id = (select auth.uid()) and (select private.may_act()));

do $$
declare t text;
begin
  foreach t in array array['saved_searches', 'email_choices'] loop
    execute format('create policy "Only a complete sign-in" on public.%I as restrictive for all to authenticated
      using ((select private.signed_in())) with check ((select private.may_act()))', t);
  end loop;
end $$;

revoke all on function private.limit_searches(), private.tell_searchers(), private.limit_menu(), private.count_phone(),
  private.note_visit(uuid, uuid, text), public.note_visit(uuid, uuid, text), private.check_in(), public.check_in(),
  private.week_of(uuid, date, date), private.report_for(uuid), private.my_report(), public.my_report(),
  private.market_health(), public.market_health(), private.take_match_emails(), public.take_match_emails(),
  private.take_weekly_emails(), public.take_weekly_emails(), private.daily_upkeep(), public.daily_upkeep()
  from public, anon, authenticated;
grant execute on function private.note_visit(uuid, uuid, text), public.note_visit(uuid, uuid, text) to anon, authenticated;
grant execute on function private.check_in(), public.check_in(), private.my_report(), public.my_report(),
  private.market_health(), public.market_health() to authenticated;
grant usage on schema private to service_role;
grant execute on function private.take_match_emails(), public.take_match_emails(), private.take_weekly_emails(),
  public.take_weekly_emails(), private.daily_upkeep(), public.daily_upkeep() to service_role;
