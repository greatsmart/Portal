-- Deals: two people write down what they agreed, and the buyer says when it is done. Only then can they review
-- each other. Portal keeps the record. It does not hold or move the money.

create type public.deal_status as enum ('proposed', 'agreed', 'done', 'declined', 'cancelled');
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  proposed_by uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  amount bigint not null check (amount between 1 and 100000000000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  terms text not null default '' check (char_length(terms) <= 1000),
  -- The seller's local time, as they would say it. No time zone on purpose.
  starts_at timestamp,
  status public.deal_status not null default 'proposed',
  created_at timestamptz not null default now(),
  agreed_at timestamptz,
  done_at timestamptz,
  check (seller_id <> buyer_id),
  check (proposed_by in (seller_id, buyer_id))
);
create index on public.deals (seller_id, created_at desc);
create index on public.deals (buyer_id, created_at desc);
create index on public.deals (proposed_by);
create index on public.deals (listing_id);
create index on public.deals (done_at) where status = 'done';
create trigger limit_rows before insert on public.deals
  for each row execute function private.limit_rows('proposed_by', '30', '1 day');

alter table public.deals enable row level security;
revoke all on public.deals from anon, authenticated;
-- Reading only. Every change goes through the two functions below, so neither person can rewrite what was agreed.
grant select on public.deals to authenticated;
create policy "The two people in a deal see it" on public.deals for select to authenticated
  using ((select auth.uid()) in (seller_id, buyer_id));
create policy "Only a complete sign-in" on public.deals as restrictive for all to authenticated
  using ((select private.signed_in())) with check ((select private.may_act()));

alter table public.alerts
  add column deal_id uuid references public.deals (id) on delete cascade,
  drop constraint alerts_kind_check,
  add constraint alerts_kind_check check (kind in ('like', 'comment', 'follow', 'mention', 'deal', 'match'));
alter table public.alerts drop constraint alerts_user_id_actor_id_kind_post_id_comment_id_key,
  add constraint alerts_once unique nulls not distinct (user_id, actor_id, kind, post_id, comment_id, deal_id);
create index on public.alerts (deal_id);

-- One alert for each deal and person: the newest news replaces the last.
create function private.tell_deal(deal uuid, to_person uuid, from_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.alerts where user_id = to_person and deal_id = deal;
  insert into public.alerts (user_id, actor_id, kind, deal_id) values (to_person, from_person, 'deal', deal);
end;
$$;

create function private.propose_deal(
  other uuid, i_sell boolean, listing uuid, title text, amount bigint, currency text, terms text, starts_at timestamp
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  seller uuid := case when i_sell then me else other end;
  made uuid;
begin
  if not private.may_act() or not coalesce(private.may_talk(least(me, other), greatest(me, other)), false)
     or not private.have_talked(other) or exists (select 1 from public.profiles where id = other and closed) then
    raise exception 'both people must have written first' using errcode = '42501';
  end if;
  if listing is not null and not exists (select 1 from public.listings l where l.id = listing and l.seller_id = seller) then
    raise exception 'not the seller''s listing' using errcode = '42501';
  end if;
  insert into public.deals (seller_id, buyer_id, proposed_by, listing_id, title, amount, currency, terms, starts_at)
  values (seller, case when i_sell then other else me end, me, listing, btrim(title), amount, currency, coalesce(terms, ''), starts_at)
  returning id into made;
  perform private.tell_deal(made, other, me);
  return made;
end;
$$;

create function private.answer_deal(deal uuid, answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  d public.deals;
begin
  if not private.may_act() then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into d from public.deals where id = deal and me in (seller_id, buyer_id) for update;
  if d.id is null then raise exception 'not your deal' using errcode = '42501'; end if;
  if answer = 'accept' and d.status = 'proposed' and me <> d.proposed_by then
    update public.deals set status = 'agreed', agreed_at = now() where id = deal;
  elsif answer = 'decline' and d.status = 'proposed' and me <> d.proposed_by then
    update public.deals set status = 'declined' where id = deal;
  elsif answer = 'cancel' and (d.status = 'agreed' or (d.status = 'proposed' and me = d.proposed_by)) then
    update public.deals set status = 'cancelled' where id = deal;
  elsif answer = 'done' and d.status = 'agreed' and me = d.buyer_id then
    -- Only the buyer can say so. Otherwise a seller could finish deals alone and collect a record.
    update public.deals set status = 'done', done_at = now() where id = deal;
  else
    raise exception 'that can''t be done now' using errcode = '42501';
  end if;
  perform private.tell_deal(deal, case when me = d.seller_id then d.buyer_id else d.seller_id end, me);
end;
$$;
create function public.propose_deal(
  other uuid, i_sell boolean, listing uuid, title text, amount bigint, currency text, terms text, starts_at timestamp
) returns uuid language sql security invoker set search_path = '' as $$
  select private.propose_deal(other, i_sell, listing, title, amount, currency, terms, starts_at);
$$;
create function public.answer_deal(deal uuid, answer text) returns void
language sql security invoker set search_path = '' as $$ select private.answer_deal(deal, answer); $$;

-- Reviews only from real deals -----------------------------------------------------

create function private.have_dealt(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.deals d where d.status = 'done'
      and ((d.seller_id = other and d.buyer_id = (select auth.uid())) or (d.buyer_id = other and d.seller_id = (select auth.uid())))
  );
$$;
create or replace function public.can_review(seller uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select (select auth.uid()) is not null and private.have_dealt(seller);
$$;
drop policy "People review sellers they have talked to" on public.reviews;
create policy "People review those they finished a deal with" on public.reviews for insert to authenticated
  with check ((select auth.uid()) = author_id and private.have_dealt(seller_id));

-- Standing: what buyers can expect from a seller, worked out by the database ---------

alter table public.profiles
  add column deals_done int not null default 0,
  -- The middle time to a first answer over 90 days, in minutes. Null until three people have written.
  add column reply_minutes int,
  add column standing real not null default 35;
grant select (deals_done, reply_minutes, standing) on public.profiles to anon, authenticated;

create function private.refresh_standing(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  sold int;
  replies int;
  stars numeric;
  total int;
begin
  select count(*) into sold from public.deals where seller_id = person and status = 'done';
  select avg(rating), count(*) into stars, total from public.reviews where seller_id = person;
  -- A question that is still waiting counts for as long as it has waited.
  select case when count(*) >= 3 then least(percentile_cont(0.5) within group (order by waited), 100000)::int end into replies
  from (
    select extract(epoch from coalesce(
      (select min(m.created_at) from public.messages m where m.conversation_id = c.id and m.sender_id = person), now()
    ) - first.created_at) / 60 as waited
    from public.conversations c
    join lateral (select m.sender_id, m.created_at from public.messages m where m.conversation_id = c.id order by m.id limit 1) first on true
    where person in (c.low_id, c.high_id) and first.sender_id <> person and first.created_at > now() - interval '90 days'
  ) asked;
  update public.profiles p set deals_done = sold, reply_minutes = replies,
    -- A few reviews move it a little and many move it a lot, so one kind friend isn't enough.
    standing = ((coalesce(stars, 0) * total + 3.5 * 3) / (total + 3) * 10 + least(sold, 20)
      + case when replies <= 60 then 20 when replies <= 1440 then 10 else 0 end + case when p.is_checked then 10 else 0 end)::real
  where p.id = person;
end;
$$;

create function private.standing_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'reviews' then
    perform private.refresh_standing(case when tg_op = 'DELETE' then old.seller_id else new.seller_id end);
  elsif tg_table_name = 'deals' then
    perform private.refresh_standing(new.seller_id);
  elsif not exists (select 1 from public.messages where conversation_id = new.conversation_id and sender_id = new.sender_id and id < new.id) then
    perform private.refresh_standing(new.sender_id);
  end if;
  return null;
end;
$$;
create trigger standing_changed after insert or delete on public.reviews for each row execute function private.standing_changed();
create trigger standing_changed after update of status on public.deals
  for each row when (new.status = 'done') execute function private.standing_changed();
create trigger standing_changed after insert on public.messages for each row execute function private.standing_changed();

revoke all on function private.tell_deal(uuid, uuid, uuid), private.refresh_standing(uuid), private.standing_changed(), private.have_dealt(uuid),
  private.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp), private.answer_deal(uuid, text),
  public.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp), public.answer_deal(uuid, text) from public, anon, authenticated;
grant execute on function private.have_dealt(uuid),
  private.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp), private.answer_deal(uuid, text),
  public.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp), public.answer_deal(uuid, text) to authenticated;
