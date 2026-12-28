-- Reels: short videos in the feed, with tagged listings, tagged people and "Take it or run" votes.

alter type public.category add value 'roommates' after 'homes_rent';
alter table public.profiles drop constraint profiles_trades_check,
  add constraint profiles_trades_check check (cardinality(trades) <= 8);

alter table public.posts
  add column video text check (char_length(video) <= 200),
  add column poster text check (char_length(poster) <= 200),
  add column tagged_id uuid references public.listings (id) on delete set null,
  add column takes int not null default 0,
  add column runs int not null default 0,
  drop constraint posts_check,
  add constraint posts_check check (case kind
    when 'update' then num_nonnulls(listing_id, request_id) = 0
      and (char_length(btrim(body)) > 0 or cardinality(photos) > 0 or video is not null)
    when 'listing' then listing_id is not null and request_id is null
    else request_id is not null and listing_id is null
  end),
  add constraint posts_reel_check check (video is null or (kind = 'update' and poster is not null and cardinality(photos) = 0));
create index on public.posts (created_at desc) where status = 'live' and video is not null;
create index on public.posts (tagged_id);
grant insert (video, poster, tagged_id) on public.posts to authenticated;

-- True when the listing is the person's own, so nobody can hang their video on someone else's listing.
create function private.owns_listing(listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = listing and seller_id = (select auth.uid()));
$$;
revoke all on function private.owns_listing(uuid) from public, anon, authenticated;
grant execute on function private.owns_listing(uuid) to authenticated;

drop policy "People post their own updates" on public.posts;
create policy "People post their own updates" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id and kind = 'update'
    and not exists (select 1 from unnest(photos || array_remove(array[video, poster], null)) p where p not like (select auth.uid())::text || '/%')
    and (tagged_id is null or private.owns_listing(tagged_id)));

-- Votes -----------------------------------------------------------------------

create table public.votes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  take boolean not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index on public.votes (user_id, created_at);

create function private.count_votes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    update public.posts set takes = takes - old.take::int, runs = runs - (not old.take)::int where id = old.post_id;
  end if;
  if tg_op <> 'DELETE' then
    update public.posts set takes = takes + new.take::int, runs = runs + (not new.take)::int where id = new.post_id;
  end if;
  return null;
end;
$$;
revoke all on function private.count_votes() from public, anon, authenticated;
create trigger count_votes after insert or update or delete on public.votes
  for each row execute function private.count_votes();
create trigger limit_rows before insert on public.votes
  for each row execute function private.limit_rows('user_id', '300', '1 hour');

alter table public.votes enable row level security;
revoke all on public.votes from anon, authenticated;
grant select, insert (post_id, take), update (take) on public.votes to authenticated;
create policy "People see their own votes" on public.votes for select to authenticated using ((select auth.uid()) = user_id);
create policy "People vote for themselves" on public.votes for insert to authenticated
  with check ((select auth.uid()) = user_id and private.may_react(post_id));
create policy "People change their own votes" on public.votes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and private.may_react(post_id));

-- Tagging people with @their-address --------------------------------------------

alter table public.alerts drop constraint alerts_kind_check,
  add constraint alerts_kind_check check (kind in ('like', 'comment', 'follow', 'mention'));

create function private.tell_tagged() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  the_post uuid := case when tg_table_name = 'posts' then new.id else (to_jsonb(new) ->> 'post_id')::uuid end;
  the_comment uuid := case when tg_table_name = 'comments' then new.id end;
  owner uuid;
begin
  if tg_table_name = 'comments' then
    select author_id into owner from public.posts where id = the_post;
  end if;
  insert into public.alerts (user_id, actor_id, kind, post_id, comment_id)
  select p.id, new.author_id, 'mention', the_post, the_comment
  from (select distinct lower(m[1]) as handle from regexp_matches(new.body, '(?:^|[^a-zA-Z0-9@])@([a-zA-Z0-9][a-zA-Z0-9-]{1,28}[a-zA-Z0-9])', 'g') m limit 5) t
  join public.profiles p on p.handle = t.handle
  where p.id <> new.author_id and p.id is distinct from owner and not exists (
    select 1 from public.blocks b
    where (b.blocker_id = p.id and b.blocked_id = new.author_id) or (b.blocker_id = new.author_id and b.blocked_id = p.id)
  )
  on conflict do nothing;
  return null;
end;
$$;
revoke all on function private.tell_tagged() from public, anon, authenticated;
create trigger tell_tagged after insert on public.posts
  for each row when (new.kind = 'update') execute function private.tell_tagged();
create trigger tell_tagged after insert on public.comments
  for each row execute function private.tell_tagged();

-- Video files --------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4', 'video/quicktime']);
create policy "People see their own video files" on storage.objects for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People add videos to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People delete their own videos" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
