-- Portal: people, listings, requests, messages, reviews and reports.
-- Every table has row level security. Grants are explicit, so a new column is private until it is granted.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create type public.category as enum (
  'homes_rent', 'homes_sale', 'land', 'car_hire', 'home_repair', 'ac_equipment', 'car_repair'
);
create type public.price_unit as enum ('total', 'year', 'month', 'day', 'job');
create type public.listing_status as enum ('active', 'taken', 'hidden');
create type public.request_status as enum ('open', 'closed', 'hidden');

-- People ---------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 60),
  about text not null default '' check (char_length(about) <= 600),
  area text not null default '' check (char_length(area) <= 60),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  trades public.category[] not null default '{}' check (cardinality(trades) <= 7),
  is_checked boolean not null default false,
  created_at timestamptz not null default now()
);

create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.admins enable row level security;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;

-- Each new account gets a profile. The name comes from the sign-up form and can be edited later.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given text := left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 60);
  stem text;
begin
  if char_length(given) < 2 then given := 'New member'; end if;
  stem := btrim(left(regexp_replace(lower(given), '[^a-z0-9]+', '-', 'g'), 20), '-');
  if stem = '' then stem := 'member'; end if;
  insert into public.profiles (id, handle, name)
  values (new.id, stem || '-' || substr(replace(new.id::text, '-', ''), 1, 8), given);
  return new;
end;
$$;
create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

-- Listings and requests --------------------------------------------------

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category public.category not null,
  title text not null check (char_length(title) between 5 and 90),
  description text not null check (char_length(description) between 20 and 3000),
  price bigint check (price between 1 and 100000000000),
  price_unit public.price_unit not null default 'total',
  area text not null check (char_length(area) between 2 and 60),
  photos text[] not null default '{}' check (cardinality(photos) <= 8),
  status public.listing_status not null default 'active',
  papers_checked boolean not null default false,
  created_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('english', title || ' ' || area || ' ' || description)
  ) stored
);
create index on public.listings (seller_id);
create index on public.listings (category, created_at desc) where status = 'active';
create index on public.listings (created_at desc) where status = 'active';
create index on public.listings using gin (search);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category public.category not null,
  title text not null check (char_length(title) between 5 and 90),
  details text not null default '' check (char_length(details) <= 1500),
  budget bigint check (budget between 1 and 100000000000),
  area text not null check (char_length(area) between 2 and 60),
  status public.request_status not null default 'open',
  created_at timestamptz not null default now()
);
create index on public.requests (buyer_id);
create index on public.requests (category, created_at desc) where status = 'open';

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, seller_id),
  check (follower_id <> seller_id)
);
create index on public.follows (seller_id);

-- Messages ---------------------------------------------------------------

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);

-- One conversation for each pair of people. low_id < high_id keeps the pair unique.
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  low_id uuid not null references public.profiles (id) on delete cascade,
  high_id uuid not null references public.profiles (id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (low_id, high_id),
  check (low_id < high_id)
);
create index on public.conversations (high_id);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  listing_id uuid references public.listings (id) on delete set null,
  request_id uuid references public.requests (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.messages (conversation_id, id);
create index on public.messages (sender_id, created_at);
create index on public.messages (listing_id);
create index on public.messages (request_id);

create table public.conversation_reads (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index on public.conversation_reads (user_id);

create function private.in_conversation(conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conversation and (select auth.uid()) in (c.low_id, c.high_id)
  );
$$;

-- False when either person has blocked the other. Only answers for the caller's own pairs.
create function private.may_talk(low uuid, high uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) in (low, high) and not exists (
    select 1 from public.blocks b
    where (b.blocker_id = low and b.blocked_id = high) or (b.blocker_id = high and b.blocked_id = low)
  );
$$;

create function private.may_send(conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select private.may_talk(c.low_id, c.high_id) from public.conversations c where c.id = conversation
  ), false);
$$;

create function private.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;
create trigger touch_conversation after insert on public.messages
  for each row execute function private.touch_conversation();

-- Runs as the caller, so the table rules below still apply.
create function public.open_conversation(other uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_id uuid;
begin
  if me is null or other is null or me = other then
    raise exception 'cannot open this conversation' using errcode = '42501';
  end if;
  insert into public.conversations (low_id, high_id)
  values (least(me, other), greatest(me, other))
  on conflict (low_id, high_id) do nothing;
  select id into found_id from public.conversations
  where low_id = least(me, other) and high_id = greatest(me, other);
  return found_id;
end;
$$;

-- Reviews, reports and seller checks -------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(btrim(body)) between 10 and 1000),
  created_at timestamptz not null default now(),
  unique (seller_id, author_id),
  check (seller_id <> author_id)
);
create index on public.reviews (author_id);

-- A review needs a real exchange on Portal: both people have written to each other.
create function private.have_talked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(distinct m.sender_id) = 2
  from public.conversations c join public.messages m on m.conversation_id = c.id
  where c.low_id = least((select auth.uid()), other) and c.high_id = greatest((select auth.uid()), other);
$$;
create function public.can_review(seller uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select (select auth.uid()) is not null and private.have_talked(seller);
$$;

create view public.seller_ratings with (security_invoker = true) as
  select seller_id, round(avg(rating), 1)::float as average, count(*)::int as total
  from public.reviews group by seller_id;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  request_id uuid references public.requests (id) on delete cascade,
  reason text not null check (reason in ('scam', 'wrong_details', 'not_theirs', 'rude', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  check (num_nonnulls(profile_id, listing_id, request_id) = 1)
);
create index on public.reports (reporter_id);
create index on public.reports (profile_id);
create index on public.reports (listing_id);
create index on public.reports (request_id);

-- A seller asks to be checked. The check happens in person or by phone: no ID documents are stored here.
create table public.check_requests (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

-- Limits against flooding ------------------------------------------------

create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recent int;
begin
  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - $2::interval',
    tg_table_schema, tg_table_name, tg_argv[0]
  ) into recent using (to_jsonb(new) ->> tg_argv[0])::uuid, tg_argv[2];
  if recent >= tg_argv[1]::int then
    raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many';
  end if;
  return new;
end;
$$;
create trigger limit_rows before insert on public.listings
  for each row execute function private.limit_rows('seller_id', '20', '1 day');
create trigger limit_rows before insert on public.requests
  for each row execute function private.limit_rows('buyer_id', '10', '1 day');
create trigger limit_rows before insert on public.messages
  for each row execute function private.limit_rows('sender_id', '120', '1 hour');
create trigger limit_rows before insert on public.reports
  for each row execute function private.limit_rows('reporter_id', '20', '1 day');

-- A checked price or address must stay what was checked.
create function private.reset_papers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.title, new.description, new.area, new.category, new.photos)
     is distinct from (old.title, old.description, old.area, old.category, old.photos) then
    new.papers_checked := false;
  end if;
  return new;
end;
$$;
create trigger reset_papers before update on public.listings
  for each row execute function private.reset_papers();

-- Team actions: the only way to change a badge or hide someone else's post.
create function private.team_action(action text, target uuid, yes boolean) returns void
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
    when 'resolve_report' then
      update public.reports set resolved = yes where id = target;
    else raise exception 'unknown action';
  end case;
end;
$$;
create function public.team_action(action text, target uuid, yes boolean) returns void
language sql security invoker set search_path = '' as $$
  select private.team_action(action, target, yes);
$$;
create function public.is_team() returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_admin(); $$;

-- People can leave and take their data with them.
create function private.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '42501'; end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;
create function public.delete_my_account() returns void
language sql security invoker set search_path = '' as $$ select private.delete_my_account(); $$;

-- Access rules -------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.requests enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_reads enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.check_requests enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant select on public.profiles, public.listings, public.requests, public.reviews, public.seller_ratings to anon, authenticated;
grant update (handle, name, about, area, phone, trades) on public.profiles to authenticated;
grant insert (category, title, description, price, price_unit, area, photos) on public.listings to authenticated;
grant update (category, title, description, price, price_unit, area, photos, status) on public.listings to authenticated;
grant insert (category, title, details, budget, area) on public.requests to authenticated;
grant update (status) on public.requests to authenticated;
grant delete on public.listings, public.requests, public.reviews to authenticated;
grant insert (seller_id, rating, body) on public.reviews to authenticated;
grant select, insert (seller_id), delete on public.follows to authenticated;
grant select, insert (blocked_id), delete on public.blocks to authenticated;
grant select, insert (low_id, high_id) on public.conversations to authenticated;
grant select, insert (conversation_id, body, listing_id, request_id) on public.messages to authenticated;
grant select, insert (conversation_id, user_id, read_at), update (read_at, conversation_id, user_id) on public.conversation_reads to authenticated;
grant select, insert (profile_id, listing_id, request_id, reason, details) on public.reports to authenticated;
grant select, insert (note), delete on public.check_requests to authenticated;

grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.in_conversation(uuid), private.may_talk(uuid, uuid), private.may_send(uuid),
  private.have_talked(uuid), private.team_action(text, uuid, boolean), private.delete_my_account() to authenticated;
grant execute on function public.open_conversation(uuid), public.can_review(uuid),
  public.team_action(text, uuid, boolean), public.is_team(), public.delete_my_account() to authenticated;

create policy "Anyone can see profiles" on public.profiles for select to anon, authenticated using (true);
create policy "People edit their own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Anyone can see listings that are not hidden" on public.listings for select to anon, authenticated
  using (status <> 'hidden' or (select auth.uid()) = seller_id or (select private.is_admin()));
create policy "Sellers add their own listings" on public.listings for insert to authenticated
  with check ((select auth.uid()) = seller_id
    and not exists (select 1 from unnest(photos) p where p not like (select auth.uid())::text || '/%'));
create policy "Sellers edit their own listings" on public.listings for update to authenticated
  using ((select auth.uid()) = seller_id and status <> 'hidden')
  with check ((select auth.uid()) = seller_id and status <> 'hidden'
    and not exists (select 1 from unnest(photos) p where p not like (select auth.uid())::text || '/%'));
create policy "Sellers delete their own listings" on public.listings for delete to authenticated
  using ((select auth.uid()) = seller_id);

create policy "Anyone can see requests that are not hidden" on public.requests for select to anon, authenticated
  using (status <> 'hidden' or (select auth.uid()) = buyer_id or (select private.is_admin()));
create policy "Buyers add their own requests" on public.requests for insert to authenticated
  with check ((select auth.uid()) = buyer_id);
create policy "Buyers close their own requests" on public.requests for update to authenticated
  using ((select auth.uid()) = buyer_id and status <> 'hidden')
  with check ((select auth.uid()) = buyer_id and status <> 'hidden');
create policy "Buyers delete their own requests" on public.requests for delete to authenticated
  using ((select auth.uid()) = buyer_id);

create policy "People see their own follows" on public.follows for select to authenticated using ((select auth.uid()) = follower_id);
create policy "People follow for themselves" on public.follows for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "People unfollow for themselves" on public.follows for delete to authenticated using ((select auth.uid()) = follower_id);

create policy "People see their own blocks" on public.blocks for select to authenticated using ((select auth.uid()) = blocker_id);
create policy "People block for themselves" on public.blocks for insert to authenticated with check ((select auth.uid()) = blocker_id);
create policy "People unblock for themselves" on public.blocks for delete to authenticated using ((select auth.uid()) = blocker_id);

create policy "Members see their conversations" on public.conversations for select to authenticated
  using ((select auth.uid()) in (low_id, high_id));
create policy "Members open conversations" on public.conversations for insert to authenticated
  with check (private.may_talk(low_id, high_id));

create policy "Members read messages" on public.messages for select to authenticated
  using (private.in_conversation(conversation_id));
create policy "Members send messages" on public.messages for insert to authenticated
  with check ((select auth.uid()) = sender_id and private.may_send(conversation_id));

create policy "People see their own read marks" on public.conversation_reads for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "People add their own read marks" on public.conversation_reads for insert to authenticated
  with check ((select auth.uid()) = user_id and private.in_conversation(conversation_id));
create policy "People move their own read marks" on public.conversation_reads for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.in_conversation(conversation_id));

create policy "Anyone can read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "People review sellers they have talked to" on public.reviews for insert to authenticated
  with check ((select auth.uid()) = author_id and private.have_talked(seller_id));
create policy "People delete their own reviews" on public.reviews for delete to authenticated
  using ((select auth.uid()) = author_id);

create policy "People see their own reports, the team sees all" on public.reports for select to authenticated
  using ((select auth.uid()) = reporter_id or (select private.is_admin()));
create policy "People report as themselves" on public.reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id);

create policy "People see their own check request, the team sees all" on public.check_requests for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "People ask to be checked themselves" on public.check_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "People withdraw their own check request" on public.check_requests for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Listing photos: public to view, and each person writes only to their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 3145728, array['image/webp', 'image/jpeg', 'image/png']);
create policy "People see their own photo files" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People add photos to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People delete their own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
