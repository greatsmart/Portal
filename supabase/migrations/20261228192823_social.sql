-- The social side of Portal: one feed of updates, listings and requests, with likes, comments, saves,
-- follower counts and activity alerts.

alter table public.profiles
  add column avatar text check (char_length(avatar) <= 200),
  add column followers int not null default 0;

-- Everything in the feed is a post. Listings and requests get theirs automatically.
create type public.post_kind as enum ('update', 'listing', 'request');
create type public.post_status as enum ('live', 'done', 'hidden');
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.post_kind not null default 'update',
  body text not null default '' check (char_length(body) <= 1000),
  photos text[] not null default '{}' check (cardinality(photos) <= 8),
  listing_id uuid unique references public.listings (id) on delete cascade,
  request_id uuid unique references public.requests (id) on delete cascade,
  status public.post_status not null default 'live',
  likes int not null default 0,
  comments int not null default 0,
  created_at timestamptz not null default now(),
  check (case kind
    when 'update' then num_nonnulls(listing_id, request_id) = 0
      and (char_length(btrim(body)) > 0 or cardinality(photos) > 0)
    when 'listing' then listing_id is not null and request_id is null
    else request_id is not null and listing_id is null
  end)
);
create index on public.posts (created_at desc) where status = 'live';
create index on public.posts (author_id, created_at desc);

create function private.sync_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'listings' then
    insert into public.posts (author_id, kind, listing_id, status, created_at)
    values (new.seller_id, 'listing', new.id,
      case new.status when 'active' then 'live' when 'taken' then 'done' else 'hidden' end::public.post_status, new.created_at)
    on conflict (listing_id) do update set status = excluded.status;
  else
    insert into public.posts (author_id, kind, request_id, status, created_at)
    values (new.buyer_id, 'request', new.id,
      case new.status when 'open' then 'live' when 'closed' then 'done' else 'hidden' end::public.post_status, new.created_at)
    on conflict (request_id) do update set status = excluded.status;
  end if;
  return new;
end;
$$;
create trigger sync_post after insert or update of status on public.listings
  for each row execute function private.sync_post();
create trigger sync_post after insert or update of status on public.requests
  for each row execute function private.sync_post();
insert into public.posts (author_id, kind, listing_id, status, created_at)
  select seller_id, 'listing', id, case status when 'active' then 'live' when 'taken' then 'done' else 'hidden' end::public.post_status, created_at
  from public.listings;
insert into public.posts (author_id, kind, request_id, status, created_at)
  select buyer_id, 'request', id, case status when 'open' then 'live' when 'closed' then 'done' else 'hidden' end::public.post_status, created_at
  from public.requests;

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index on public.likes (user_id, created_at);

create table public.saves (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index on public.saves (user_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);
create index on public.comments (author_id, created_at);

-- Activity alerts. Liking twice or following twice alerts only once.
create table public.alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'comment', 'follow')),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, actor_id, kind, post_id, comment_id)
);
create index on public.alerts (user_id, id desc);
create index on public.alerts (actor_id);
create index on public.alerts (post_id);
create index on public.alerts (comment_id);

-- Counts are kept by the database, so nobody can set their own.
create function private.count_likes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if tg_op = 'DELETE' then
    update public.posts set likes = likes - 1 where id = old.post_id;
    return old;
  end if;
  update public.posts set likes = likes + 1 where id = new.post_id returning author_id into owner;
  if owner <> new.user_id then
    insert into public.alerts (user_id, actor_id, kind, post_id) values (owner, new.user_id, 'like', new.post_id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger count_likes after insert or delete on public.likes
  for each row execute function private.count_likes();

create function private.count_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if tg_op = 'DELETE' then
    update public.posts set comments = comments - 1 where id = old.post_id;
    return old;
  end if;
  update public.posts set comments = comments + 1 where id = new.post_id returning author_id into owner;
  if owner <> new.author_id then
    insert into public.alerts (user_id, actor_id, kind, post_id, comment_id)
    values (owner, new.author_id, 'comment', new.post_id, new.id);
  end if;
  return new;
end;
$$;
create trigger count_comments after insert or delete on public.comments
  for each row execute function private.count_comments();

create function private.count_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set followers = followers - 1 where id = old.seller_id;
    return old;
  end if;
  update public.profiles set followers = followers + 1 where id = new.seller_id;
  insert into public.alerts (user_id, actor_id, kind) values (new.seller_id, new.follower_id, 'follow')
  on conflict do nothing;
  return new;
end;
$$;
create trigger count_followers after insert or delete on public.follows
  for each row execute function private.count_followers();
update public.profiles p set followers = (select count(*) from public.follows f where f.seller_id = p.id);

create trigger limit_rows before insert on public.posts
  for each row when (new.kind = 'update') execute function private.limit_rows('author_id', '50', '1 day');
create trigger limit_rows before insert on public.comments
  for each row execute function private.limit_rows('author_id', '60', '1 hour');
create trigger limit_rows before insert on public.likes
  for each row execute function private.limit_rows('user_id', '300', '1 hour');
create trigger limit_rows before insert on public.follows
  for each row execute function private.limit_rows('follower_id', '100', '1 hour');

-- True when the post can be seen and neither person has blocked the other.
create function private.may_react(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.posts p where p.id = post and p.status <> 'hidden' and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p.author_id and b.blocked_id = (select auth.uid()))
         or (b.blocker_id = (select auth.uid()) and b.blocked_id = p.author_id)
    )
  );
$$;
create function private.owns_post(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts where id = post and author_id = (select auth.uid()));
$$;
create function private.can_see_post(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts where id = post
    and (status <> 'hidden' or author_id = (select auth.uid()) or private.is_admin()));
$$;

-- Reports can now point at an update or a comment, and the team can act on both.
alter table public.reports
  add column post_id uuid references public.posts (id) on delete cascade,
  add column comment_id uuid references public.comments (id) on delete cascade,
  drop constraint reports_check,
  add constraint reports_one_target check (num_nonnulls(profile_id, listing_id, request_id, post_id, comment_id) = 1);
create index on public.reports (post_id);
create index on public.reports (comment_id);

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
    else raise exception 'unknown action';
  end case;
end;
$$;

-- Access rules ---------------------------------------------------------------

alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.comments enable row level security;
alter table public.alerts enable row level security;
revoke all on public.posts, public.likes, public.saves, public.comments, public.alerts from anon, authenticated;
revoke all on function private.sync_post(), private.count_likes(), private.count_comments(), private.count_followers(),
  private.may_react(uuid), private.owns_post(uuid), private.can_see_post(uuid) from public, anon, authenticated;

grant select on public.posts, public.comments to anon, authenticated;
grant update (avatar) on public.profiles to authenticated;
grant insert (body, photos), delete on public.posts to authenticated;
grant select, insert (post_id), delete on public.likes, public.saves to authenticated;
grant insert (post_id, body), delete on public.comments to authenticated;
grant select, update (seen) on public.alerts to authenticated;
grant insert (post_id, comment_id) on public.reports to authenticated;
grant execute on function private.can_see_post(uuid) to anon, authenticated;
grant execute on function private.may_react(uuid), private.owns_post(uuid) to authenticated;

drop policy "People edit their own profile" on public.profiles;
create policy "People edit their own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id and (avatar is null or avatar like (select auth.uid())::text || '/%'));

create policy "Anyone can see posts that are not hidden" on public.posts for select to anon, authenticated
  using (status <> 'hidden' or (select auth.uid()) = author_id or (select private.is_admin()));
create policy "People post their own updates" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id and kind = 'update'
    and not exists (select 1 from unnest(photos) p where p not like (select auth.uid())::text || '/%'));
create policy "People delete their own updates" on public.posts for delete to authenticated
  using ((select auth.uid()) = author_id and kind = 'update');

create policy "People see their own likes" on public.likes for select to authenticated using ((select auth.uid()) = user_id);
create policy "People like for themselves" on public.likes for insert to authenticated
  with check ((select auth.uid()) = user_id and private.may_react(post_id));
create policy "People unlike for themselves" on public.likes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "People see their own saves" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "People save for themselves" on public.saves for insert to authenticated
  with check ((select auth.uid()) = user_id and private.can_see_post(post_id));
create policy "People unsave for themselves" on public.saves for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Anyone can read comments on posts they can see" on public.comments for select to anon, authenticated
  using (private.can_see_post(post_id));
create policy "People comment as themselves" on public.comments for insert to authenticated
  with check ((select auth.uid()) = author_id and private.may_react(post_id));
create policy "People delete their comments, and comments on their posts" on public.comments for delete to authenticated
  using ((select auth.uid()) = author_id or private.owns_post(post_id));

create policy "People see their own alerts" on public.alerts for select to authenticated using ((select auth.uid()) = user_id);
create policy "People mark their own alerts as seen" on public.alerts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Quick facts shown on listing cards: homes have bedrooms and bathrooms, cars have seats.
alter table public.listings
  add column beds smallint check (beds between 1 and 50),
  add column baths smallint check (baths between 1 and 50),
  add column seats smallint check (seats between 1 and 100);
grant insert (beds, baths, seats), update (beds, baths, seats) on public.listings to authenticated;
