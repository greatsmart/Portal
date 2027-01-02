-- One person, one account: emails in one form, phone numbers proved with a code. Identity checks. Deals that look odd
-- wait for a person on the team. Files reach the site only through the server. Leaving keeps what the law asks for.

-- Settings the owner can change in the SQL editor, and words only the database knows ----------------

create table private.settings (
  one boolean primary key default true check (one),
  -- Posting, writing first and making deals need a proved phone number. Turn off only while there is no SMS service.
  phone_needed boolean not null default true,
  -- Deals at or above the amount in private.big_amounts need an identity check first.
  identity_needed boolean not null default true,
  -- The most codes the whole site may text in a day, so nobody can run up the bill.
  texts_a_day int not null default 500
);
insert into private.settings default values;
create table private.big_amounts (currency text primary key, amount bigint not null check (amount > 0));
insert into private.big_amounts values ('NGN', 5000000), ('USD', 3500), ('GBP', 2500), ('EUR', 3000), ('GHS', 40000), ('KES', 450000), ('ZAR', 60000);
create table private.secrets (name text primary key, value text not null);
insert into private.secrets values ('phone', encode(extensions.gen_random_bytes(32), 'hex'));

-- Counting --------------------------------------------------------------------------------------

create table private.flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  seen boolean not null default false
);
create unique index one_open_flag on private.flags (user_id, kind) where not seen;

create table private.pace (user_id uuid primary key references public.profiles (id) on delete cascade, times timestamptz[] not null);

-- People are uneven. A script is fast, or it acts at the same beat again and again. Either raises a flag for the team.
-- Only a speed no person can reach is refused, and only until it slows down.
create function private.watch_pace(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz[];
  quick int;
  beat double precision;
begin
  insert into private.pace as p (user_id, times) values (who, array[clock_timestamp()])
  on conflict (user_id) do update set times = (array[clock_timestamp()] || p.times)[1:41]
  returning times into t;
  select count(*) into quick from unnest(t) x where x > clock_timestamp() - interval '10 seconds';
  if quick > 40 then raise exception 'too fast' using errcode = 'P0001', hint = 'too_fast'; end if;
  if quick >= 15 then
    insert into private.flags (user_id, kind, detail) values (who, 'fast', quick || ' actions in 10 seconds') on conflict do nothing;
  end if;
  if cardinality(t) >= 12 then
    select stddev_samp(gap) / nullif(avg(gap), 0) into beat from (
      select extract(epoch from t[i] - t[i + 1])::double precision as gap from generate_series(1, 11) i) g where gap < 3600;
    if beat < 0.05 then
      insert into private.flags (user_id, kind, detail) values (who, 'steady', '12 actions at the same beat') on conflict do nothing;
    end if;
  end if;
end;
$$;

-- Counts one use. False when the person has used up their share.
create function private.spend(who uuid, what text, most int, span interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  insert into private.usage as u (user_id, action) values (who, what)
  on conflict (user_id, action) do update set
    used = case when u.started_at <= now() - span then 1 else u.used + 1 end,
    started_at = case when u.started_at <= now() - span then now() else u.started_at end
  returning used into total;
  return total <= most;
end;
$$;
create or replace function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := case tg_argv[0] when '' then auth.uid() else (to_jsonb(new) ->> tg_argv[0])::uuid end;
begin
  if who is null then return new; end if;
  if not private.spend(who, tg_table_name, tg_argv[1]::int, tg_argv[2]::interval) then
    raise exception 'limit reached' using errcode = 'P0001', hint = 'too_many';
  end if;
  if auth.uid() is not null then perform private.watch_pace(who); end if;
  return new;
end;
$$;

-- One email, one account ---------------------------------------------------------------------------
-- The site sends emails in this form already. This stops anyone who skips the site.

create function private.plain_email(email text) returns text
language sql immutable set search_path = '' as $$
  select case when split_part(e, '@', 2) in ('gmail.com', 'googlemail.com')
    then replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com' else e end
  from (select lower(btrim(email)) as e) x;
$$;
create function private.guard_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.email is not null and new.email <> private.plain_email(new.email) then
    raise exception 'write the email in its plain form' using errcode = '23514', hint = 'plain_email';
  end if;
  return new;
end;
$$;
create trigger guard_email before insert or update of email on auth.users for each row execute function private.guard_email();

-- A new password ends every sign-in, on every device, however the password was changed.
create function private.password_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.sessions where user_id = new.id;
  return null;
end;
$$;
create trigger password_changed after update of encrypted_password on auth.users for each row
  when (coalesce(old.encrypted_password, '') <> '' and new.encrypted_password is distinct from old.encrypted_password)
  execute function private.password_changed();

-- One phone number, one account, for good ------------------------------------------------------------
-- Who owns a number is kept as a keyed scramble. It stays after the account is gone, so the number can't open another.

create table private.phone_claims (
  key text primary key,
  user_id uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz not null default now()
);
create index on private.phone_claims (user_id);
create table private.code_sends (key text not null, kind text not null check (kind in ('phone', 'email')), sent_at timestamptz not null default now());
create index on private.code_sends (key, sent_at);
create index on private.code_sends (sent_at);
create table private.phone_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  code text not null,
  tries int not null default 0,
  ends_at timestamptz not null
);
revoke update (phone) on public.profiles from authenticated;

create function private.scramble(text) returns text
language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac($1, (select value from private.secrets where name = 'phone'), 'sha256'), 'hex');
$$;
create function private.phone_ok(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.phone_claims where user_id = person);
$$;

-- 'ok' means: send it. Counted before anything is sent, by number and by email, never by internet address.
create function private.reserve_code(person uuid, phone text, code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  number_key text := private.scramble(phone);
  mail_key text;
begin
  select private.scramble('mail:' || u.email) into mail_key
  from auth.users u join public.profiles p on p.id = u.id where u.id = person and not p.closed;
  if mail_key is null then return 'no'; end if;
  perform pg_advisory_xact_lock(hashtextextended('phone codes', 0));
  if (select count(*) from private.code_sends where key = mail_key and sent_at > now() - interval '1 hour') >= 3
    or (select count(*) from private.code_sends where key = number_key and sent_at > now() - interval '1 hour') >= 3
    or (select count(*) from private.code_sends where key = number_key and sent_at > now() - interval '1 day') >= 6
    or (select count(*) from private.code_sends where kind = 'phone' and sent_at > now() - interval '1 day') >= (select texts_a_day from private.settings)
  then return 'too_many'; end if;
  insert into private.code_sends (key, kind) values (mail_key, 'email');
  if exists (select 1 from private.phone_claims c where c.key = number_key and c.user_id is distinct from person) then return 'taken'; end if;
  insert into private.code_sends (key, kind) values (number_key, 'phone');
  insert into private.phone_codes as c (user_id, phone, code, ends_at) values (person, phone, code, now() + interval '10 minutes')
  on conflict (user_id) do update set phone = excluded.phone, code = excluded.code, tries = 0, ends_at = excluded.ends_at;
  return 'ok';
end;
$$;
create function private.use_code(person uuid, code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  c private.phone_codes;
  owner uuid;
begin
  select * into c from private.phone_codes p where p.user_id = person for update;
  if c.user_id is null or c.ends_at < now() or c.tries >= 5 then return 'old'; end if;
  if c.code <> use_code.code then
    update private.phone_codes set tries = tries + 1 where user_id = person;
    return 'wrong';
  end if;
  insert into private.phone_claims (key, user_id) values (private.scramble(c.phone), person) on conflict (key) do nothing;
  select user_id into owner from private.phone_claims where key = private.scramble(c.phone);
  delete from private.phone_codes where user_id = person;
  if owner is distinct from person then return 'taken'; end if;
  update public.profiles set phone = c.phone where id = person;
  return 'ok';
end;
$$;
-- Hides the number from others. It still belongs to this account.
create function private.hide_my_phone() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.signed_in() then raise exception 'sign in first' using errcode = '42501'; end if;
  update public.profiles set phone = null where id = (select auth.uid());
end;
$$;

create function private.ask_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and (select phone_needed from private.settings) and not private.phone_ok(auth.uid()) then
    raise exception 'confirm your phone first' using errcode = 'P0001', hint = 'phone_needed';
  end if;
  return new;
end;
$$;
create trigger ask_phone before insert on public.listings for each row execute function private.ask_phone();
create trigger ask_phone before insert on public.requests for each row execute function private.ask_phone();
create trigger ask_phone before insert on public.conversations for each row execute function private.ask_phone();
create trigger ask_phone before insert on public.deals for each row execute function private.ask_phone();

-- Files: nobody writes to storage directly -------------------------------------------------------------
-- The server opens a one-time ticket into a private waiting room, looks inside the file, and only then moves it on.

drop policy "People add photos to their own folder" on storage.objects;
drop policy "People add videos to their own folder" on storage.objects;
drop policy "Only open accounts upload, within limits" on storage.objects;
drop function private.may_upload(text);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('incoming', 'incoming', false, 52428800, array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/quicktime']),
  ('identity', 'identity', false, 5242880, array['image/jpeg']);
create policy "Only the team sees identity photos" on storage.objects for select to authenticated
  using (bucket_id = 'identity' and (select private.is_admin()));

create function private.start_upload(person uuid, bucket text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = person and not closed) then return false; end if;
  if (select count(*) from storage.objects where bucket_id = bucket and name like person::text || '/%')
    >= (case bucket when 'videos' then 100 when 'identity' then 20 else 1000 end) then return false; end if;
  return private.spend(person, 'file:' || bucket, case bucket when 'videos' then 20 when 'identity' then 6 else 200 end, interval '1 day');
end;
$$;

-- Identity checks -----------------------------------------------------------------------------------------

create table private.identity_checks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  legal_name text not null check (char_length(btrim(legal_name)) between 3 and 100),
  kind text not null check (kind in ('passport', 'driver', 'voter', 'nin')),
  document text not null,
  face text not null,
  status text not null default 'waiting' check (status in ('waiting', 'confirmed', 'refused')),
  sent_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create function private.identity_ok(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.identity_checks where user_id = person and status = 'confirmed');
$$;
create function private.send_identity(legal_name text, kind text, document text, face text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not private.may_act() or exists (select 1 from private.minors where user_id = me and adult_from > current_date) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if document = face or (select count(*) from storage.objects o where o.bucket_id = 'identity' and o.name in (document, face) and o.name like me::text || '/%') <> 2 then
    raise exception 'two photos needed' using errcode = '23514', hint = 'photos_needed';
  end if;
  insert into private.identity_checks as i (user_id, legal_name, kind, document, face) values (me, btrim(legal_name), kind, document, face)
  on conflict (user_id) do update set legal_name = excluded.legal_name, kind = excluded.kind, document = excluded.document, face = excluded.face,
    status = 'waiting', sent_at = now(), decided_at = null, decided_by = null where i.status = 'refused';
  if not found then raise exception 'already sent' using errcode = '23505'; end if;
end;
$$;

-- What each sign-in looked like: written by the server, so the person can't make it up ------------------------

create table private.session_facts (
  session_id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  ip inet,
  device uuid,
  agent text not null default '',
  first_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index on private.session_facts (user_id);
create index on private.session_facts (device);
create function private.note_session(person uuid, session uuid, ip text, device uuid, agent text) returns void
language sql security definer set search_path = '' as $$
  insert into private.session_facts as f (session_id, user_id, ip, device, agent)
  select s.id, person, nullif(note_session.ip, '')::inet, note_session.device, left(note_session.agent, 200) from auth.sessions s where s.id = session and s.user_id = person
  on conflict (session_id) do update set ip = excluded.ip, device = excluded.device, agent = excluded.agent, seen_at = now();
$$;

-- Deals: facts, flags and holds -------------------------------------------------------------------------------

alter table public.deals
  add column key uuid not null default gen_random_uuid(),
  add column on_hold boolean not null default false,
  -- As they were on the day, so a receipt still says who dealt with whom and what was advertised.
  add column seller_name text not null default '',
  add column buyer_name text not null default '',
  add column listed_price bigint,
  add constraint one_proposal unique (proposed_by, key);
update public.deals d set seller_name = s.name, buyer_name = b.name from public.profiles s, public.profiles b where s.id = d.seller_id and b.id = d.buyer_id;

create table private.deal_facts (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals (id) on delete cascade,
  user_id uuid not null,
  step text not null,
  ip inet,
  device uuid,
  agent text,
  account_days int not null,
  reasons text[] not null,
  at timestamptz not null default now()
);
create index on private.deal_facts (deal_id);
create index on private.deal_facts (at);
create table private.holds (
  deal_id uuid primary key references public.deals (id) on delete cascade,
  reasons text[] not null,
  -- The answer someone gave while the deal was on hold. It counts the moment the team lets the deal go.
  waiting text check (waiting in ('accept', 'done')),
  held_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  released boolean
);

-- Writes down the facts of this step and says whether a person should look first.
create function private.weigh_deal(d public.deals, me uuid, step text) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  other uuid := case when me = d.seller_id then d.buyer_id else d.seller_id end;
  f private.session_facts;
  days int;
  big bigint;
  known boolean := private.identity_ok(me);
  why text[] := '{}';
  weight int := 0;
begin
  select * into f from private.session_facts s where s.session_id = ((select auth.jwt()) ->> 'session_id')::uuid and s.user_id = me and s.seen_at > now() - interval '5 minutes';
  select extract(day from now() - created_at)::int into days from public.profiles where id = me;
  select amount into big from private.big_amounts where currency = d.currency;
  if f.session_id is null then why := why || 'outside'::text; weight := weight + 2; end if;
  if f.device is not null and exists (select 1 from private.session_facts s where s.user_id = other and s.device = f.device) then why := why || 'same_device'::text; weight := weight + 2;
  -- Many phones in Nigeria share one address, so this alone never holds a deal.
  elsif f.ip is not null and exists (select 1 from private.session_facts s where s.user_id = other and s.ip = f.ip) then why := why || 'same_internet'::text; end if;
  if exists (select 1 from public.reports r where not r.resolved and r.reason = 'scam' and (r.profile_id = me or r.listing_id in (select l.id from public.listings l where l.seller_id = me))) then
    why := why || 'reported'::text; weight := weight + 2; end if;
  if exists (select 1 from private.flags g where g.user_id = me and not g.seen and g.kind in ('fast', 'steady')) then why := why || 'script'::text; weight := weight + 2; end if;
  if days < 7 and not known then why := why || 'new_account'::text; weight := weight + 1; end if;
  if (big is null or d.amount >= big) and not known then why := why || 'big_amount'::text; weight := weight + 1; end if;
  if f.device is not null and exists (select 1 from private.session_facts s where s.user_id = me and s.device <> f.device and s.first_at < now() - interval '1 day')
    and not exists (select 1 from private.session_facts s where s.user_id = me and s.device = f.device and s.first_at < now() - interval '1 day') then why := why || 'new_device'::text; weight := weight + 1; end if;
  if (select count(*) from public.deals x where x.proposed_by = me and x.created_at > now() - interval '1 hour') > 5 then why := why || 'many_deals'::text; weight := weight + 1; end if;
  insert into private.deal_facts (deal_id, user_id, step, ip, device, agent, account_days, reasons) values (d.id, me, step, f.ip, f.device, f.agent, days, why);
  return case when weight >= 2 then why end;
end;
$$;
create function private.need_identity(me uuid, amount bigint, currency text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select identity_needed from private.settings) and not private.identity_ok(me)
    and exists (select 1 from private.big_amounts b where b.currency = need_identity.currency and need_identity.amount >= b.amount) then
    raise exception 'identity check first' using errcode = 'P0001', hint = 'identity_needed';
  end if;
end;
$$;
create function private.hold_deal(deal uuid, why text[], answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.deals;
begin
  insert into private.holds as h (deal_id, reasons, waiting) values (deal, why, answer)
  on conflict (deal_id) do update set waiting = excluded.waiting;
  update public.deals set on_hold = true where id = deal returning * into d;
  perform private.tell_deal(deal, d.seller_id, d.buyer_id);
  perform private.tell_deal(deal, d.buyer_id, d.seller_id);
end;
$$;
create function private.move_deal(deal uuid, answer text) returns void
language sql security definer set search_path = '' as $$
  update public.deals set
    status = case answer when 'accept' then 'agreed' when 'decline' then 'declined' when 'cancel' then 'cancelled' when 'done' then 'done' end::public.deal_status,
    agreed_at = case answer when 'accept' then now() else agreed_at end, done_at = case answer when 'done' then now() else done_at end, on_hold = false
  where id = deal;
$$;

drop function public.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp);
drop function private.propose_deal(uuid, boolean, uuid, text, bigint, text, text, timestamp);
create function private.propose_deal(
  other uuid, i_sell boolean, listing uuid, title text, amount bigint, currency text, terms text, starts_at timestamp, key uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  seller uuid := case when i_sell then me else other end;
  buyer uuid := case when i_sell then other else me end;
  made public.deals;
  why text[];
begin
  if not private.may_act() or not coalesce(private.may_talk(least(me, other), greatest(me, other)), false)
     or not private.have_talked(other) or exists (select 1 from public.profiles where id = other and closed) then
    raise exception 'both people must have written first' using errcode = '42501';
  end if;
  if listing is not null and not exists (select 1 from public.listings l where l.id = listing and l.seller_id = seller) then
    raise exception 'not the seller''s listing' using errcode = '42501';
  end if;
  -- The same form sent twice, even at the same moment, makes one deal.
  perform pg_advisory_xact_lock(hashtextextended('deal' || me::text, 0));
  select * into made from public.deals d where d.proposed_by = me and d.key = propose_deal.key;
  if made.id is not null then return made.id; end if;
  perform private.need_identity(me, amount, currency);
  insert into public.deals (seller_id, buyer_id, proposed_by, listing_id, title, amount, currency, terms, starts_at, key, seller_name, buyer_name, listed_price)
  values (seller, buyer, me, listing, btrim(title), amount, currency, coalesce(terms, ''), starts_at, key,
    (select name from public.profiles where id = seller), (select name from public.profiles where id = buyer),
    (select l.price from public.listings l where l.id = listing and l.currency = propose_deal.currency))
  returning * into made;
  why := private.weigh_deal(made, me, 'propose');
  if why is not null then perform private.hold_deal(made.id, why, null); else perform private.tell_deal(made.id, other, me); end if;
  return made.id;
end;
$$;

create or replace function private.answer_deal(deal uuid, answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  d public.deals;
  why text[];
begin
  if not private.may_act() then raise exception 'sign in first' using errcode = '42501'; end if;
  -- Locked until this answer is finished, so two taps or two devices can't both count.
  select * into d from public.deals where id = deal and me in (seller_id, buyer_id) for update;
  if d.id is null then raise exception 'not your deal' using errcode = '42501'; end if;
  if not coalesce((answer in ('accept', 'decline') and d.status = 'proposed' and me <> d.proposed_by)
    or (answer = 'cancel' and (d.status = 'agreed' or (d.status = 'proposed' and me = d.proposed_by)))
    -- Only the buyer can say it is done. Otherwise a seller could finish deals alone and collect a record.
    or (answer = 'done' and d.status = 'agreed' and me = d.buyer_id), false) then
    raise exception 'that can''t be done now' using errcode = '42501';
  end if;
  if answer in ('accept', 'done') then
    if answer = 'accept' then
      if (select phone_needed from private.settings) and not private.phone_ok(me) then
        raise exception 'confirm your phone first' using errcode = 'P0001', hint = 'phone_needed'; end if;
      perform private.need_identity(me, d.amount, d.currency);
    end if;
    why := private.weigh_deal(d, me, answer);
    -- A deal the team has looked at and let go isn't held a second time.
    if d.on_hold or (why is not null and not exists (select 1 from private.holds h where h.deal_id = deal and h.released)) then
      perform private.hold_deal(deal, coalesce(why, '{}'), answer);
      return;
    end if;
  else
    update private.holds set decided_at = now() where deal_id = deal and decided_at is null;
  end if;
  perform private.move_deal(deal, answer);
  perform private.tell_deal(deal, case when me = d.seller_id then d.buyer_id else d.seller_id end, me);
end;
$$;
create function public.propose_deal(
  other uuid, i_sell boolean, listing uuid, title text, amount bigint, currency text, terms text, starts_at timestamp, key uuid
) returns uuid language sql security invoker set search_path = '' as $$
  select private.propose_deal(other, i_sell, listing, title, amount, currency, terms, starts_at, key);
$$;

-- Payments: the record that a payment service will write to. Nothing on the site takes money yet ---------------------

create table private.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  purpose text not null check (purpose in ('plan')),
  amount bigint not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  key uuid not null,
  status text not null default 'started' check (status in ('started', 'expired', 'held', 'paid', 'refund')),
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  unique (user_id, key)
);
-- The lock against paying twice: a person can have only one open payment for a thing.
create unique index one_open_payment on private.payments (user_id, purpose) where status in ('started', 'held');
create table private.payment_events (id text primary key, payment_id uuid references private.payments (id) on delete cascade, at timestamptz not null default now());
create index on private.payment_events (payment_id);

-- The price comes from the server, never from the browser. Asking twice gives the same payment back.
create function private.start_payment(person uuid, purpose text, amount bigint, currency text, key uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare found_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('pay' || person::text, 0));
  update private.payments p set status = 'expired' where p.user_id = person and p.purpose = start_payment.purpose and p.status = 'started'
    and (p.created_at < now() - interval '1 hour' or (p.amount, p.currency) is distinct from (start_payment.amount, start_payment.currency));
  select p.id into found_id from private.payments p
    where p.user_id = person and (p.key = start_payment.key or (p.purpose = start_payment.purpose and p.status in ('started', 'held'))) limit 1;
  if found_id is null then
    insert into private.payments (user_id, purpose, amount, currency, key) values (person, purpose, amount, currency, key) returning id into found_id;
  end if;
  return found_id;
end;
$$;
create function private.grant_plan(p private.payments) returns void
language sql security definer set search_path = '' as $$
  insert into public.subscriptions as s (user_id, price, currency, renews_on) values (p.user_id, p.amount, p.currency, (current_date + interval '1 month')::date)
  on conflict (user_id) do update set price = excluded.price, currency = excluded.currency, cancelled_at = null,
    renews_on = (greatest(s.renews_on, current_date) + interval '1 month')::date;
$$;
-- Called only after the message from the payment service has proved where it came from.
create function private.settle_payment(event text, reference uuid, amount bigint, currency text) returns text
language plpgsql security definer set search_path = '' as $$
declare p private.payments;
begin
  select * into p from private.payments x where x.id = reference for update;
  if p.id is null then return 'unknown'; end if;
  insert into private.payment_events (id, payment_id) values (event, p.id) on conflict do nothing;
  if not found then return 'again'; end if;
  -- Paid a second time, or after it ran out: the money is owed back, and a person must see it.
  if p.status in ('paid', 'expired', 'refund') then
    insert into private.flags (user_id, kind, detail) values (p.user_id, 'refund', 'Payment ' || p.id || ' came in again or too late. Give it back.') on conflict do nothing;
    if p.status = 'expired' then update private.payments set status = 'refund', settled_at = now() where id = p.id; end if;
    return 'refund';
  end if;
  if p.status = 'held' or (p.amount, p.currency) is distinct from (settle_payment.amount, settle_payment.currency) then
    update private.payments set status = 'held' where id = p.id;
    insert into private.flags (user_id, kind, detail) values (p.user_id, 'payment', 'Expected ' || p.amount || ' ' || p.currency || ', got ' || settle_payment.amount || ' ' || settle_payment.currency) on conflict do nothing;
    return 'held';
  end if;
  update private.payments set status = 'paid', settled_at = now() where id = p.id;
  perform private.grant_plan(p);
  return 'paid';
end;
$$;

-- Leaving Portal --------------------------------------------------------------------------------------------------
-- Someone with no finished business is deleted at once. Someone with deals, payments or an identity check becomes inactive:
-- everything they posted goes, and only those records stay until the law lets them go. An open case keeps everything, hidden.
--   Deals and payments: six years after the tax year (Nigeria Tax Administration Act 2025, s.31), and CAMA 2020, s.375.
--   Identity checks: five years after the person leaves (Money Laundering (Prevention and Prohibition) Act 2022, s.8).

create table private.legal_holds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  placed_by uuid,
  placed_at timestamptz not null default now()
);
create table private.left_people (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  name text not null, email text, phone text,
  left_at timestamptz not null default now(),
  -- Null while an open case keeps everything.
  keep_until date
);
-- Folders of files that the server still has to empty. The database can't delete files itself.
create table private.file_chores (folder uuid not null, bucket text not null, primary key (folder, bucket));

create function private.in_dispute(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.legal_holds where user_id = person)
    or exists (select 1 from public.deals where on_hold and person in (seller_id, buyer_id))
    or exists (select 1 from private.payments where user_id = person and status in ('held', 'refund'))
    or exists (select 1 from public.reports r where not r.resolved and r.reason in ('scam', 'not_theirs', 'other') and (r.profile_id = person
      or r.listing_id in (select id from public.listings where seller_id = person) or r.request_id in (select id from public.requests where buyer_id = person)
      or r.post_id in (select id from public.posts where author_id = person) or r.comment_id in (select id from public.comments where author_id = person)));
$$;
create function private.keep_until(person uuid) returns date
language sql stable security definer set search_path = '' as $$
  select greatest(
    (select make_date(extract(year from max(coalesce(done_at, agreed_at)))::int + 7, 12, 31) from public.deals where person in (seller_id, buyer_id) and agreed_at is not null),
    (select make_date(extract(year from max(created_at))::int + 7, 12, 31) from private.payments where user_id = person and status in ('paid', 'held', 'refund')),
    (select (current_date + interval '5 years')::date from private.identity_checks where user_id = person and status = 'confirmed'));
$$;
create function private.forget_sign_in(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mail text;
begin
  select lower(email) into mail from auth.users where id = person;
  -- The sign-in service keeps its own log with the person's id and email address, and doesn't clear it when they leave.
  delete from auth.audit_log_entries
    where payload ->> 'actor_id' = person::text or payload -> 'traits' ->> 'user_id' = person::text
      or lower(payload ->> 'actor_username') = mail or lower(payload -> 'traits' ->> 'user_email') = mail;
  delete from auth.sessions where user_id = person;
end;
$$;
-- Finishes leaving for one person who isn't in a dispute.
create function private.let_go(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare until date := private.keep_until(person);
begin
  insert into private.file_chores values (person, 'photos'), (person, 'videos'), (person, 'incoming') on conflict do nothing;
  if not exists (select 1 from private.identity_checks where user_id = person and status = 'confirmed') then
    insert into private.file_chores values (person, 'identity') on conflict do nothing;
    delete from private.identity_checks where user_id = person;
  end if;
  if until is null then
    perform private.forget_sign_in(person);
    delete from auth.users where id = person;
    return;
  end if;
  update private.left_people set keep_until = until where user_id = person;
  delete from public.posts where author_id = person;
  delete from public.listings where seller_id = person;
  delete from public.requests where buyer_id = person;
  delete from public.comments where author_id = person;
  delete from public.conversations where person in (low_id, high_id);
  delete from public.deals where person in (seller_id, buyer_id) and agreed_at is null;
  delete from public.reviews where person in (author_id, seller_id);
  delete from public.follows where person in (follower_id, seller_id);
  delete from public.blocks where person in (blocker_id, blocked_id);
  delete from public.likes where user_id = person;
  delete from public.saves where user_id = person;
  delete from public.votes where user_id = person;
  delete from public.alerts where person in (user_id, actor_id);
  delete from public.reports where person in (reporter_id, profile_id);
  delete from public.check_requests where user_id = person;
  delete from public.saved_searches where user_id = person;
  delete from public.email_choices where user_id = person;
  delete from public.menus where owner_id = person;
  delete from public.subscriptions where user_id = person;
  delete from private.phone_views where person in (viewer_id, person_id);
  delete from private.session_facts where user_id = person;
  delete from private.flags where user_id = person;
  delete from private.pace where user_id = person;
  delete from private.usage where user_id = person;
  delete from private.minors where user_id = person;
  delete from private.phone_codes where user_id = person;
  delete from private.visits where seller_id = person;
  delete from private.phone_days where person in (person_id, viewer_id);
  delete from private.active_days where user_id = person;
  delete from private.navon_use where user_id = person;
  update public.profiles set name = 'Deleted account', handle = 'deleted-' || substr(replace(person::text, '-', ''), 1, 12), about = '', area = '', city = '', country = null,
    phone = null, avatar = null, trades = '{}', closed = true where id = person;
  perform private.forget_sign_in(person);
  delete from auth.identities where user_id = person;
  delete from auth.mfa_factors where user_id = person;
  update auth.users set email = person::text || '@left.invalid', encrypted_password = '', raw_user_meta_data = '{}', banned_until = now() + interval '100 years' where id = person;
end;
$$;
create or replace function private.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not private.signed_in() then raise exception 'sign in first' using errcode = '42501'; end if;
  insert into private.left_people (user_id, name, email, phone)
  select p.id, p.name, u.email, p.phone from public.profiles p join auth.users u on u.id = p.id where p.id = me on conflict do nothing;
  if private.in_dispute(me) then
    update public.profiles set closed = true where id = me;
    update auth.users set banned_until = now() + interval '100 years' where id = me;
    delete from auth.sessions where user_id = me;
  else
    perform private.let_go(me);
  end if;
end;
$$;

create or replace function private.daily_upkeep() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.visits where day < current_date - 35;
  delete from private.phone_days where day < current_date - 35;
  delete from private.active_days where day < current_date - 100;
  delete from private.code_sends where sent_at < now() - interval '2 days';
  delete from private.phone_codes where ends_at < now();
  delete from private.session_facts where seen_at < now() - interval '90 days';
  -- Cases that have closed since the person left.
  perform private.let_go(l.user_id) from private.left_people l where l.keep_until is null and not private.in_dispute(l.user_id);
  -- Records whose time is up.
  insert into private.file_chores select l.user_id, 'identity' from private.left_people l where l.keep_until < current_date and not private.in_dispute(l.user_id) on conflict do nothing;
  delete from auth.users u using private.left_people l where u.id = l.user_id and l.keep_until < current_date and not private.in_dispute(l.user_id);
  perform private.refresh_standing(p.id) from public.profiles p where not p.closed
    and (p.trades <> '{}' or exists (select 1 from public.listings l where l.seller_id = p.id));
end;
$$;
create function private.old_incoming() returns setof text
language sql stable security definer set search_path = '' as $$
  select name from storage.objects where bucket_id = 'incoming' and created_at < now() - interval '1 day' limit 500;
$$;
create function private.chores() returns setof private.file_chores
language sql stable security definer set search_path = '' as $$ select * from private.file_chores limit 50; $$;
create function private.chore_done(folder uuid, bucket text) returns void
language sql security definer set search_path = '' as $$
  delete from private.file_chores c where c.folder = chore_done.folder and c.bucket = chore_done.bucket;
$$;

-- The team -----------------------------------------------------------------------------------------------------------

create or replace function private.team_action(action text, target uuid, yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  h private.holds;
  d public.deals;
  p private.payments;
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
      update public.profiles set closed = yes, is_checked = is_checked and not yes where id = target
        and not exists (select 1 from private.left_people where user_id = target);
    when 'decide_deal' then
      select * into d from public.deals where id = target for update;
      -- Nobody on the team decides their own deal.
      if d.id is null or not d.on_hold or me in (d.seller_id, d.buyer_id) then raise exception 'not on hold' using errcode = '42501'; end if;
      update private.holds set decided_at = now(), decided_by = me, released = yes where deal_id = target returning * into h;
      if not yes then perform private.move_deal(target, 'cancel');
      elsif h.waiting is not null then perform private.move_deal(target, h.waiting);
      else update public.deals set on_hold = false where id = target; end if;
      perform private.tell_deal(target, d.seller_id, d.buyer_id);
      perform private.tell_deal(target, d.buyer_id, d.seller_id);
    when 'confirm_identity' then
      if me = target then raise exception 'not your own' using errcode = '42501'; end if;
      update private.identity_checks set status = case when yes then 'confirmed' else 'refused' end, decided_at = now(), decided_by = me where user_id = target and status = 'waiting';
      if not found then raise exception 'nothing waiting' using errcode = '42501'; end if;
      if yes then
        update public.profiles set is_checked = true where id = target;
        delete from public.check_requests where user_id = target;
      end if;
    when 'legal_hold' then
      if yes then insert into private.legal_holds (user_id, placed_by) values (target, me) on conflict do nothing;
      else delete from private.legal_holds where user_id = target; end if;
    when 'free_phone' then
      -- For a number that a phone company has given to someone new.
      delete from private.phone_claims where user_id = target;
      update public.profiles set phone = null where id = target;
    when 'see_flag' then
      update private.flags set seen = true where id = target;
    when 'decide_payment' then
      select * into p from private.payments where id = target and status = 'held' for update;
      if p.id is null or p.user_id = me then raise exception 'not on hold' using errcode = '42501'; end if;
      update private.payments set status = case when yes then 'paid' else 'refund' end, settled_at = now() where id = target;
      if yes then perform private.grant_plan(p); end if;
    else raise exception 'unknown action';
  end case;
  insert into private.team_log (member_id, action, target, yes) values (me, action, target, yes);
end;
$$;

-- Everything that waits for a person, oldest first.
create function private.review_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'deals', (select coalesce(jsonb_agg(x order by x.held_at), '[]') from (
      select d.id, d.title, d.amount, d.currency, d.listed_price, h.reasons, h.waiting, h.held_at,
        jsonb_build_object('id', s.id, 'name', s.name, 'handle', s.handle) as seller, jsonb_build_object('id', b.id, 'name', b.name, 'handle', b.handle) as buyer,
        (select jsonb_agg(jsonb_build_object('who', case when f.user_id = d.seller_id then 'Seller' else 'Buyer' end, 'step', f.step, 'ip', host(f.ip), 'device', left(f.device::text, 8),
          'agent', f.agent, 'days', f.account_days, 'at', f.at) order by f.id) from private.deal_facts f where f.deal_id = d.id) as facts
      from public.deals d join private.holds h on h.deal_id = d.id join public.profiles s on s.id = d.seller_id join public.profiles b on b.id = d.buyer_id
      where d.on_hold order by h.held_at limit 50) x),
    'identities', (select coalesce(jsonb_agg(x order by x.sent_at), '[]') from (
      select p.id, p.name, p.handle, i.sent_at from private.identity_checks i join public.profiles p on p.id = i.user_id where i.status = 'waiting' order by i.sent_at limit 50) x),
    'flags', (select coalesce(jsonb_agg(x order by x.created_at), '[]') from (
      select f.id, f.kind, f.detail, f.created_at, p.name, p.handle from private.flags f join public.profiles p on p.id = f.user_id where not f.seen order by f.created_at limit 50) x),
    'payments', (select coalesce(jsonb_agg(x order by x.created_at), '[]') from (
      select y.id, y.amount, y.currency, y.created_at, p.name, p.handle from private.payments y join public.profiles p on p.id = y.user_id where y.status = 'held' order by y.created_at limit 50) x),
    -- Odd but not held, so the team can see what the rules let through.
    'passed', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
      select d.title, f.step, f.reasons, f.at, p.name, p.handle from private.deal_facts f join public.deals d on d.id = f.deal_id join public.profiles p on p.id = f.user_id
      where f.reasons <> '{}' and f.at > now() - interval '7 days' and not exists (select 1 from private.holds h where h.deal_id = d.id) order by f.at desc limit 30) x));
end;
$$;
-- Opening someone's identity photos is written down.
create function private.open_identity(person uuid) returns table (name text, handle text, legal_name text, kind text, document text, face text, status text, sent_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'team only' using errcode = '42501'; end if;
  insert into private.team_log (member_id, action, target, yes) values ((select auth.uid()), 'open_identity', person, true);
  return query select p.name, p.handle, i.legal_name, i.kind, i.document, i.face, i.status, i.sent_at
    from private.identity_checks i join public.profiles p on p.id = i.user_id where i.user_id = person;
end;
$$;

drop function public.my_account();
drop function private.my_account();
create function private.my_account() returns table (ready boolean, closed boolean, phone text, team text, minor boolean, phone_ok boolean, identity text)
language sql stable security definer set search_path = '' as $$
  select private.signed_in(), p.closed, case when private.signed_in() then p.phone end,
    case when not exists (select 1 from private.admins a where a.user_id = p.id) then 'no'
      when private.is_admin() then 'yes' else 'needs_code' end,
    exists (select 1 from private.minors m where m.user_id = p.id and m.adult_from > current_date),
    private.phone_ok(p.id) or not (select phone_needed from private.settings),
    coalesce((select i.status from private.identity_checks i where i.user_id = p.id), 'none')
  from public.profiles p where p.id = (select auth.uid());
$$;

-- Posts that came from, or also live on, another site ------------------------------------------------------------------

alter table public.posts add column source text check (char_length(source) <= 300 and source ~
  '^https://(www\.|vm\.|vt\.|m\.)?(tiktok\.com|instagram\.com|x\.com|twitter\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be)/[A-Za-z0-9@._~/?=&%+-]+$');
grant insert (source) on public.posts to authenticated;

-- Doors: the site's server, signed-in members, or nobody ------------------------------------------------------------------

create function public.my_account() returns table (ready boolean, closed boolean, phone text, team text, minor boolean, phone_ok boolean, identity text)
language sql stable security invoker set search_path = '' as $$ select * from private.my_account(); $$;
create function public.hide_my_phone() returns void language sql security invoker set search_path = '' as $$ select private.hide_my_phone(); $$;
create function public.send_identity(legal_name text, kind text, document text, face text) returns void
language sql security invoker set search_path = '' as $$ select private.send_identity(legal_name, kind, document, face); $$;
create function public.review_queue() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.review_queue(); $$;
create function public.open_identity(person uuid) returns table (name text, handle text, legal_name text, kind text, document text, face text, status text, sent_at timestamptz)
language sql security invoker set search_path = '' as $$ select * from private.open_identity(person); $$;
create function public.reserve_code(person uuid, phone text, code text) returns text language sql security invoker set search_path = '' as $$ select private.reserve_code(person, phone, code); $$;
create function public.use_code(person uuid, code text) returns text language sql security invoker set search_path = '' as $$ select private.use_code(person, code); $$;
create function public.note_session(person uuid, session uuid, ip text, device uuid, agent text) returns void
language sql security invoker set search_path = '' as $$ select private.note_session(person, session, ip, device, agent); $$;
create function public.start_upload(person uuid, bucket text) returns boolean language sql security invoker set search_path = '' as $$ select private.start_upload(person, bucket); $$;
create function public.start_payment(person uuid, purpose text, amount bigint, currency text, key uuid) returns uuid
language sql security invoker set search_path = '' as $$ select private.start_payment(person, purpose, amount, currency, key); $$;
create function public.settle_payment(event text, reference uuid, amount bigint, currency text) returns text
language sql security invoker set search_path = '' as $$ select private.settle_payment(event, reference, amount, currency); $$;
create function public.chores() returns table (folder uuid, bucket text) language sql security invoker set search_path = '' as $$ select * from private.chores(); $$;
create function public.chore_done(folder uuid, bucket text) returns void language sql security invoker set search_path = '' as $$ select private.chore_done(folder, bucket); $$;
create function public.old_incoming() returns setof text language sql security invoker set search_path = '' as $$ select private.old_incoming(); $$;

do $$
declare
  t text;
  f regprocedure;
  members text[] := array['my_account', 'hide_my_phone', 'send_identity', 'review_queue', 'open_identity', 'propose_deal'];
  server text[] := array['reserve_code', 'use_code', 'note_session', 'start_upload', 'start_payment', 'settle_payment', 'chores', 'chore_done', 'old_incoming'];
  inside text[] := array['watch_pace', 'spend', 'plain_email', 'guard_email', 'password_changed', 'scramble', 'phone_ok', 'ask_phone', 'identity_ok', 'weigh_deal', 'need_identity',
    'hold_deal', 'move_deal', 'grant_plan', 'in_dispute', 'keep_until', 'forget_sign_in', 'let_go'];
begin
  foreach t in array array['settings', 'big_amounts', 'secrets', 'flags', 'pace', 'phone_claims', 'code_sends', 'phone_codes', 'identity_checks', 'session_facts', 'deal_facts',
    'holds', 'payments', 'payment_events', 'legal_holds', 'left_people', 'file_chores'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role', t);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname = any (members || server || inside) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname = any (members) loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname = any (server) loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
-- The sign-in service runs these itself.
grant execute on function private.guard_email(), private.plain_email(text), private.password_changed() to supabase_auth_admin;
grant usage on schema private to supabase_auth_admin;
