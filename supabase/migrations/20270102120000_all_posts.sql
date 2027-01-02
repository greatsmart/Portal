
-- Reels, updates and requests wait for the team too, so a scam can't go around the check on listings.
-- Someone new: their first three posts of any kind. Someone we don't know: anything that seems to offer a home, land, a
-- room or a car, and videos that say nothing about what they show, every time.

alter table private.approved_posts add column kind public.post_kind not null default 'listing';

-- Only approved listings count towards posting listings freely. Three harmless updates prove nothing about a seller.
create or replace function private.needs_check(person uuid, kind public.category, listing uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select s.listing_checks and (private.risky(kind) or (
    not (select is_checked from public.profiles where id = person)
    and (select count(*) from private.approved_posts a where a.seller_id = person and a.kind = 'listing' and a.listing_id <> listing) < s.first_posts))
  from private.settings s;
$$;

create table private.post_checks (
  post_id uuid primary key references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'more', 'refused', 'approved')),
  note text not null default '' check (char_length(note) <= 500),
  reply text not null default '' check (char_length(reply) <= 500),
  sent_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create index on private.post_checks (author_id);
create index on private.post_checks (sent_at) where status = 'waiting';

-- A guess from the words. It only decides what a person reads first, never what is refused.
-- `asking` is for requests, where "I need a flat" is normal and "I have a flat" is not.
create function private.sounds_like_place(words text, asking boolean) returns boolean
language sql immutable set search_path = '' as $$
  select words ~* '\m(flats?|apartments?|houses?|homes?|duplex(es)?|bungalows?|mansions?|land|plots?|hectares?|acres?|rooms?|bedrooms?|roommates?|flatmates?|self[ -]?con(tain(ed)?)?|hostels?|lodges?|shortlets?|short[ -]lets?|shops?|property|properties|estates?|cars?|buses|bus|suvs?|toyota|lexus|hilux|sienna)\M'
    and case when asking
      then words ~* '\m(i have|we have|i''?m selling|i am selling|we sell|to let|up for (sale|rent)|available|vacant|inspection|agency fee|call|whats ?app|dm)\M' or words ~ '(\+?234|0)[789][01][ -]?[0-9]'
      else words ~* '\m(rent|rents|rental|sale|sell|selling|let|letting|lease|hire|buy|available|vacant|move in|inspection|agent|agency|landlord|deposit|pay|price|naira|call|whats ?app|dm|book|per (day|month|year|annum|night))\M' or words ~ '[₦$£€]|[0-9][0-9 ,.]{4,}|\m[0-9.]+ ?[kKmM]\M'
    end;
$$;

-- Do we know who this is? The badge, or an identity check that was confirmed.
create function private.known(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.identity_ok(person) or exists (select 1 from public.profiles where id = person and is_checked);
$$;
create function private.post_needs_check(person uuid, words text, asking boolean, silent_video boolean) returns boolean
language sql volatile security definer set search_path = '' as $$
  select s.listing_checks and not private.known(person) and (
    (select count(*) from private.approved_posts a where a.seller_id = person) < s.first_posts
    or silent_video or private.sounds_like_place(words, asking))
  from private.settings s;
$$;

create function private.check_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return new; end if;
  if tg_table_name = 'requests' then
    if private.post_needs_check(me, new.title || ' ' || new.details, true, false) then new.status := 'hidden'; end if;
  elsif private.post_needs_check(me, new.body, false, new.video is not null and char_length(btrim(new.body)) < 15) then
    new.status := 'hidden';
  end if;
  return new;
end;
$$;
create trigger check_post before insert on public.posts for each row when (new.kind = 'update') execute function private.check_post();
create trigger check_post before insert on public.requests for each row execute function private.check_post();

-- A request makes its own post, so both kinds are followed by the id of the post.
create function private.start_post_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.post_checks (post_id, author_id) values (new.id, new.author_id);
  return null;
end;
$$;
create trigger start_post_check after insert on public.posts
  for each row when (new.kind <> 'listing' and new.status = 'hidden') execute function private.start_post_check();

-- Nothing shows before it is approved, by any road.
create function private.hold_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.post_checks c join public.posts p on p.id = c.post_id
    where c.status <> 'approved' and case tg_table_name when 'requests' then p.request_id else p.id end = new.id) then
    new.status := 'hidden';
  end if;
  return new;
end;
$$;
create trigger hold_post before update on public.posts
  for each row when (old.status = 'hidden' and new.status <> 'hidden') execute function private.hold_post();
create trigger hold_post before update on public.requests
  for each row when (old.status = 'hidden' and new.status <> 'hidden') execute function private.hold_post();

create function private.count_post_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'hidden' then delete from private.approved_posts where listing_id = new.id;
  else insert into private.approved_posts (listing_id, seller_id, kind) values (new.id, new.author_id, new.kind) on conflict do nothing; end if;
  return null;
end;
$$;
create trigger count_post_approval after update on public.posts
  for each row when (new.kind <> 'listing' and (old.status = 'hidden') <> (new.status = 'hidden')) execute function private.count_post_approval();

-- People who are tagged hear about it when the post shows, not while it waits.
drop trigger tell_tagged on public.posts;
create trigger tell_tagged after insert on public.posts
  for each row when (new.kind = 'update' and new.status = 'live') execute function private.tell_tagged();
create trigger tell_tagged_live after update on public.posts
  for each row when (new.kind = 'update' and old.status = 'hidden' and new.status = 'live') execute function private.tell_tagged();

-- The author and the team ------------------------------------------------------------------------------------------------

create function private.my_post_check(post uuid) returns table (status text, note text)
language sql stable security definer set search_path = '' as $$
  select c.status, c.note from private.post_checks c where c.post_id = post and c.author_id = (select auth.uid());
$$;
create function private.answer_post_check(post uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_act() then raise exception 'not allowed' using errcode = '42501'; end if;
  update private.post_checks set reply = left(btrim(words), 500), status = 'waiting', sent_at = now()
  where post_id = post and author_id = (select auth.uid()) and status <> 'approved';
  if not found then raise exception 'nothing to check' using errcode = '42501'; end if;
end;
$$;
create function private.post_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by x.place desc, x.sent_at), '[]') from (
    select p.id, p.kind, p.video is not null as video, left(coalesce(r.title, p.body), 120) as words, c.sent_at, a.name, a.handle,
      private.sounds_like_place(coalesce(r.title || ' ' || r.details, p.body), r.id is not null) as place
    from private.post_checks c join public.posts p on p.id = c.post_id join public.profiles a on a.id = c.author_id left join public.requests r on r.id = p.request_id
    where c.status = 'waiting' and not a.closed order by c.sent_at limit 100) x);
end;
$$;
create function private.open_post_check(post uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  return (select jsonb_build_object('status', c.status, 'note', c.note, 'reply', c.reply, 'sent_at', c.sent_at, 'joined', a.created_at,
      'place', private.sounds_like_place(coalesce(r.title || ' ' || r.details, p.body), r.id is not null),
      'approved', (select count(*) from private.approved_posts x where x.seller_id = a.id))
    from private.post_checks c join public.posts p on p.id = c.post_id join public.profiles a on a.id = c.author_id left join public.requests r on r.id = p.request_id
    where c.post_id = post);
end;
$$;
create function private.decide_post(post uuid, answer text, words text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  c private.post_checks;
  request uuid;
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  select * into c from private.post_checks where post_id = post for update;
  if c.post_id is null or c.status <> 'waiting' or c.author_id = me then raise exception 'not waiting' using errcode = '42501'; end if;
  if answer = 'approve' then
    update private.post_checks set status = 'approved', note = '', decided_at = now(), decided_by = me where post_id = post;
    select request_id into request from public.posts where id = post;
    if request is not null then update public.requests set status = 'open', created_at = now() where id = request; end if;
    update public.posts set status = 'live', created_at = now() where id = post;
  elsif answer in ('more', 'refuse') then
    if char_length(btrim(words)) < 5 then raise exception 'say why' using errcode = 'P0001', hint = 'say_why'; end if;
    update private.post_checks set status = case answer when 'more' then 'more' else 'refused' end, note = left(btrim(words), 500), decided_at = now(), decided_by = me
    where post_id = post;
  else raise exception 'unknown answer'; end if;
  delete from public.alerts where post_id = post and kind = 'check';
  insert into public.alerts (user_id, actor_id, kind, post_id) values (c.author_id, c.author_id, 'check', post);
  insert into private.team_log (member_id, action, target, yes) values (me, 'post_' || answer, post, answer = 'approve');
end;
$$;

create function public.my_post_check(post uuid) returns table (status text, note text)
language sql stable security invoker set search_path = '' as $$ select * from private.my_post_check(post); $$;
create function public.answer_post_check(post uuid, words text) returns void
language sql security invoker set search_path = '' as $$ select private.answer_post_check(post, words); $$;
create function public.post_queue() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.post_queue(); $$;
create function public.open_post_check(post uuid) returns jsonb language sql stable security invoker set search_path = '' as $$ select private.open_post_check(post); $$;
create function public.decide_post(post uuid, answer text, words text) returns void
language sql security invoker set search_path = '' as $$ select private.decide_post(post, answer, words); $$;

alter table private.post_checks enable row level security;
revoke all on private.post_checks from public, anon, authenticated, service_role;
do $$
declare
  f regprocedure;
  members text[] := array['my_post_check', 'answer_post_check', 'post_queue', 'open_post_check', 'decide_post'];
  inside text[] := array['sounds_like_place', 'known', 'post_needs_check', 'check_post', 'start_post_check', 'hold_post', 'count_post_approval'];
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname = any (members || inside) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname = any (members) loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
