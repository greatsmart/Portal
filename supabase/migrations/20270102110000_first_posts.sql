
-- Sellers nobody knows yet. Homes, land, rooms and car hire wait for an identity check and for the team, every time.
-- In the other kinds only the first few listings wait. Several reports hide a post until the team has looked.
-- Waiting never closes an account.

alter table private.settings
  add column listing_checks boolean not null default true,
  -- How many approved listings someone needs before they post freely in the kinds that carry less risk.
  add column first_posts int not null default 3 check (first_posts >= 0),
  -- How many different members must report a post before it is hidden for the team to look at.
  add column reports_to_hide int not null default 3 check (reports_to_hide > 0);

create table private.listing_checks (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'more', 'refused', 'approved')),
  -- What the team asks for or why it said no. The seller reads this.
  note text not null default '' check (char_length(note) <= 500),
  -- What the seller says to the team, and photos of papers in the private store.
  reply text not null default '' check (char_length(reply) <= 500),
  papers text[] not null default '{}' check (cardinality(papers) <= 12),
  sent_at timestamptz not null default now(),
  shown_at timestamptz,
  decided_at timestamptz,
  decided_by uuid
);
create index on private.listing_checks (seller_id, status);
create index on private.listing_checks (sent_at) where status = 'waiting';

-- Listings the team has approved and not taken down since. They stay counted after the seller sells and deletes them.
create table private.approved_posts (listing_id uuid primary key, seller_id uuid not null references public.profiles (id) on delete cascade);
create index on private.approved_posts (seller_id);

create function private.risky(kind public.category) returns boolean
language sql immutable set search_path = '' as $$
  select kind::text in ('homes_rent', 'roommates', 'homes_sale', 'land', 'car_hire');
$$;
create function private.needs_check(person uuid, kind public.category, listing uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select s.listing_checks and (private.risky(kind) or (
    not (select is_checked from public.profiles where id = person)
    and (select count(*) from private.approved_posts a where a.seller_id = person and a.listing_id <> listing) < s.first_posts))
  from private.settings s;
$$;
-- Volatile, because the same save may just have put the listing back in the queue.
create function private.in_check(listing uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (select 1 from private.listing_checks c where c.listing_id = listing and c.status <> 'approved');
$$;

create function private.check_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  state text;
  changed boolean;
begin
  if tg_op = 'INSERT' then
    if me is null then return new; end if;
    if private.risky(new.category) and exists (select 1 from private.minors where user_id = me and adult_from > current_date) then
      raise exception 'adults only' using errcode = 'P0001', hint = 'adults_only';
    end if;
    if private.needs_check(me, new.category, new.id) then new.status := 'hidden'; end if;
    return new;
  end if;
  select status into state from private.listing_checks where listing_id = old.id for update;
  changed := (new.title, new.description, new.area, new.city, new.country, new.category, new.photos)
    is distinct from (old.title, old.description, old.area, old.city, old.country, old.category, old.photos);
  if state <> 'approved' then
    -- Nobody can show it before it is approved, by any road. A correction goes back to the team.
    new.status := 'hidden';
    if me = old.seller_id and (changed or new.price is distinct from old.price) then
      update private.listing_checks set status = 'waiting', sent_at = now() where listing_id = old.id;
    end if;
  elsif me = old.seller_id and changed then
    if private.risky(new.category) and exists (select 1 from private.minors where user_id = me and adult_from > current_date) then
      raise exception 'adults only' using errcode = 'P0001', hint = 'adults_only';
    end if;
    -- An approved listing can't be swapped for something else.
    if private.needs_check(me, new.category, old.id) then
      new.status := 'hidden';
      insert into private.listing_checks as c (listing_id, seller_id) values (old.id, me)
      on conflict (listing_id) do update set status = 'waiting', note = '', sent_at = now();
    end if;
  end if;
  return new;
end;
$$;
create trigger check_listing before insert or update on public.listings for each row execute function private.check_listing();

create function private.start_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.listing_checks (listing_id, seller_id) values (new.id, new.seller_id);
  return null;
end;
$$;
create trigger start_check after insert on public.listings for each row when (new.status = 'hidden') execute function private.start_check();

create function private.count_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'hidden' then
    insert into private.approved_posts values (new.id, new.seller_id) on conflict do nothing;
  elsif not private.in_check(new.id) then
    -- Taken down by the team or after reports. A seller's own correction doesn't come here.
    delete from private.approved_posts where listing_id = new.id;
  end if;
  return null;
end;
$$;
create trigger count_approval after update on public.listings
  for each row when ((old.status = 'hidden') <> (new.status = 'hidden')) execute function private.count_approval();

-- The older triggers run only when a save names the status, and the rule above changes it quietly.
create trigger sync_post_again after update on public.listings
  for each row when (old.status is distinct from new.status) execute function private.sync_post();
create trigger tell_searchers_live after update on public.listings
  for each row when (old.status = 'hidden' and new.status = 'active') execute function private.tell_searchers();

-- Sellers can correct a listing that is waiting, but not one the team has taken down.
drop policy "Sellers edit their own listings" on public.listings;
create policy "Sellers edit their own listings" on public.listings for update to authenticated
  using ((select auth.uid()) = seller_id and (status <> 'hidden' or private.in_check(id)))
  with check ((select auth.uid()) = seller_id and (status <> 'hidden' or private.in_check(id))
    and not exists (select 1 from unnest(photos) p where p not like (select auth.uid())::text || '/%'));

-- Papers: a private folder for each listing, emptied when the listing goes -------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('papers', 'papers', false, 5242880, array['image/jpeg']);
create policy "Only the team sees papers" on storage.objects for select to authenticated
  using (bucket_id = 'papers' and (select private.is_admin()));
create or replace function private.start_upload(person uuid, bucket text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = person and not closed) then return false; end if;
  if (select count(*) from storage.objects where bucket_id = bucket and name like person::text || '/%')
    >= (case bucket when 'videos' then 100 when 'identity' then 20 else 1000 end) then return false; end if;
  return private.spend(person, 'file:' || bucket, case bucket when 'videos' then 20 when 'identity' then 6 when 'papers' then 30 else 200 end, interval '1 day');
end;
$$;
create function private.drop_papers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.papers <> '{}' then insert into private.file_chores values (old.listing_id, 'papers') on conflict do nothing; end if;
  return null;
end;
$$;
create trigger drop_papers after delete on private.listing_checks for each row execute function private.drop_papers();

create function private.send_papers(listing uuid, files text[], words text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not private.may_act() then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(distinct o.name) from storage.objects o where o.bucket_id = 'papers' and o.name = any (files) and o.name like listing::text || '/%') <> cardinality(files) then
    raise exception 'not found' using errcode = '23514', hint = 'photos_needed';
  end if;
  if (select cardinality(c.papers) + cardinality(files) from private.listing_checks c where c.listing_id = listing) > 12 then
    raise exception 'too many' using errcode = 'P0001', hint = 'too_many_papers';
  end if;
  update private.listing_checks c set papers = c.papers || files, reply = left(btrim(words), 500), status = 'waiting', sent_at = now()
  where c.listing_id = listing and c.seller_id = me and c.status <> 'approved';
  if not found then raise exception 'nothing to check' using errcode = '42501'; end if;
end;
$$;
create function private.my_listing_check(listing uuid) returns table (status text, note text, papers int, risky boolean, known boolean, identity text)
language sql stable security definer set search_path = '' as $$
  select c.status, c.note, cardinality(c.papers), private.risky(l.category), p.is_checked or private.identity_ok(p.id),
    coalesce((select i.status from private.identity_checks i where i.user_id = p.id), 'none')
  from private.listing_checks c join public.listings l on l.id = c.listing_id join public.profiles p on p.id = c.seller_id
  where c.listing_id = listing and c.seller_id = (select auth.uid());
$$;

-- The team ------------------------------------------------------------------------------------------------------------

create function private.listing_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by x.sent_at), '[]') from (
    select l.id, l.title, l.category, c.sent_at, cardinality(c.papers) as papers, private.risky(l.category) as risky, p.name, p.handle,
      p.is_checked or private.identity_ok(p.id) as known, coalesce((select i.status from private.identity_checks i where i.user_id = p.id), 'none') as identity
    from private.listing_checks c join public.listings l on l.id = c.listing_id join public.profiles p on p.id = c.seller_id
    where c.status = 'waiting' and not p.closed order by c.sent_at limit 100) x);
end;
$$;
-- Opening someone's papers is written down.
create function private.open_listing_check(listing uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  insert into private.team_log (member_id, action, target, yes) values ((select auth.uid()), 'open_papers', listing, true);
  return (select jsonb_build_object('status', c.status, 'note', c.note, 'reply', c.reply, 'papers', c.papers, 'sent_at', c.sent_at, 'shown_before', c.shown_at is not null,
      'risky', private.risky(l.category), 'known', p.is_checked or private.identity_ok(p.id),
      'identity', coalesce((select i.status from private.identity_checks i where i.user_id = p.id), 'none'), 'joined', p.created_at,
      'approved', (select count(*) from private.approved_posts x where x.seller_id = p.id),
      'refused', (select count(*) from private.listing_checks x where x.seller_id = p.id and x.status = 'refused'),
      'copies', (select count(*) from public.listings o where o.seller_id <> p.id and o.title = l.title and o.description = l.description))
    from private.listing_checks c join public.listings l on l.id = c.listing_id join public.profiles p on p.id = c.seller_id where c.listing_id = listing);
end;
$$;
create function private.decide_listing(listing uuid, answer text, words text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  c private.listing_checks;
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  select * into c from private.listing_checks where listing_id = listing for update;
  if c.listing_id is null or c.status <> 'waiting' or c.seller_id = me then raise exception 'not waiting' using errcode = '42501'; end if;
  if answer = 'approve' then
    if (select private.risky(l.category) from public.listings l where l.id = listing)
      and not (private.identity_ok(c.seller_id) or (select is_checked from public.profiles where id = c.seller_id)) then
      raise exception 'identity first' using errcode = 'P0001', hint = 'identity_first';
    end if;
    update private.listing_checks set status = 'approved', note = '', shown_at = coalesce(shown_at, now()), decided_at = now(), decided_by = me where listing_id = listing;
    -- The first time, it goes to the top of the feed as if it was posted now.
    update public.listings set status = 'active', created_at = case when c.shown_at is null then now() else created_at end where id = listing;
    if c.shown_at is null then update public.posts set created_at = now() where listing_id = listing; end if;
  elsif answer in ('more', 'refuse') then
    if char_length(btrim(words)) < 5 then raise exception 'say why' using errcode = 'P0001', hint = 'say_why'; end if;
    update private.listing_checks set status = case answer when 'more' then 'more' else 'refused' end, note = left(btrim(words), 500), decided_at = now(), decided_by = me
    where listing_id = listing;
  else raise exception 'unknown answer'; end if;
  delete from public.alerts a using public.posts p where p.listing_id = listing and a.post_id = p.id and a.kind = 'check';
  insert into public.alerts (user_id, actor_id, kind, post_id) select c.seller_id, c.seller_id, 'check', p.id from public.posts p where p.listing_id = listing;
  insert into private.team_log (member_id, action, target, yes) values (me, 'listing_' || answer, listing, answer = 'approve');
end;
$$;
do $$
declare rule text;
begin
  for rule in select conname from pg_constraint where conrelid = 'public.alerts'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%match%' loop
    execute format('alter table public.alerts drop constraint %I', rule);
  end loop;
end $$;
alter table public.alerts add constraint alerts_kind_check check (kind in ('like', 'comment', 'follow', 'mention', 'deal', 'match', 'check'));

-- Reports ----------------------------------------------------------------------------------------------------------------

-- Only members with a proved number and an account older than a day count, so a crowd of new accounts can't take a rival down.
create function private.weigh_reports() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n int;
  owner uuid;
begin
  if num_nonnulls(new.listing_id, new.request_id, new.post_id) <> 1 then return null; end if;
  select count(distinct r.reporter_id) into n from public.reports r join public.profiles p on p.id = r.reporter_id
  where not r.resolved and (r.listing_id = new.listing_id or r.request_id = new.request_id or r.post_id = new.post_id)
    and private.phone_ok(r.reporter_id) and p.created_at < now() - interval '1 day' and not p.closed;
  if n < (select reports_to_hide from private.settings) then return null; end if;
  if new.listing_id is not null then
    update public.listings set status = 'hidden' where id = new.listing_id and status = 'active' returning seller_id into owner;
  elsif new.request_id is not null then
    update public.requests set status = 'hidden' where id = new.request_id and status = 'open' returning buyer_id into owner;
  else
    update public.posts set status = 'hidden' where id = new.post_id and kind = 'update' and status = 'live' returning author_id into owner;
  end if;
  if owner is not null then
    insert into private.flags (user_id, kind, detail) values (owner, 'reports', n || ' members reported one post, so it is hidden until you look') on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger weigh_reports after insert on public.reports for each row execute function private.weigh_reports();

-- Once the team shows something again, its old reports are dealt with. One more report can't hide it straight away.
create function private.settle_reports() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.reports set resolved = true where not resolved and new.id = case tg_table_name when 'listings' then listing_id when 'requests' then request_id else post_id end;
  return null;
end;
$$;
create trigger settle_reports after update on public.listings for each row when (old.status = 'hidden' and new.status <> 'hidden') execute function private.settle_reports();
create trigger settle_reports after update on public.requests for each row when (old.status = 'hidden' and new.status <> 'hidden') execute function private.settle_reports();
create trigger settle_reports after update on public.posts for each row when (old.status = 'hidden' and new.status <> 'hidden') execute function private.settle_reports();

-- Doors --------------------------------------------------------------------------------------------------------------------

create function public.send_papers(listing uuid, files text[], words text) returns void
language sql security invoker set search_path = '' as $$ select private.send_papers(listing, files, words); $$;
create function public.my_listing_check(listing uuid) returns table (status text, note text, papers int, risky boolean, known boolean, identity text)
language sql stable security invoker set search_path = '' as $$ select * from private.my_listing_check(listing); $$;
create function public.listing_queue() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.listing_queue(); $$;
create function public.open_listing_check(listing uuid) returns jsonb language sql security invoker set search_path = '' as $$ select private.open_listing_check(listing); $$;
create function public.decide_listing(listing uuid, answer text, words text) returns void
language sql security invoker set search_path = '' as $$ select private.decide_listing(listing, answer, words); $$;

alter table private.listing_checks enable row level security;
alter table private.approved_posts enable row level security;
revoke all on private.listing_checks, private.approved_posts from public, anon, authenticated, service_role;
do $$
declare
  f regprocedure;
  members text[] := array['send_papers', 'my_listing_check', 'listing_queue', 'open_listing_check', 'decide_listing', 'in_check'];
  inside text[] := array['risky', 'needs_check', 'check_listing', 'start_check', 'count_approval', 'drop_papers', 'weigh_reports', 'settle_reports'];
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname = any (members || inside) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname = any (members) loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
