-- Portal in every country: each listing and request says its country, city and currency.

-- Existing posts were all made in Port Harcourt. New ones must say where they are, so the defaults go again.
alter table public.listings
  add column country text not null default 'NG' check (country ~ '^[A-Z]{2}$'),
  add column city text not null default 'Port Harcourt' check (char_length(city) between 2 and 60),
  add column currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  -- True when it can be done online for someone in any country. Never for things people must see first.
  add column remote boolean not null default false check (not remote or category in ('tutors', 'online_services')),
  -- "Bogotá", "bogota" and "BOGOTA" are one city. lib/places.ts does the same to what people search for.
  add column city_key text generated always as (
    btrim(regexp_replace(regexp_replace(normalize(lower(city), NFD), '[\u0300-\u036f]', '', 'g'), '[^[:alnum:]]+', ' ', 'g'))
  ) stored,
  drop constraint listings_area_check, add constraint listings_area_check check (char_length(area) <= 60),
  drop column search;
alter table public.listings
  alter column country drop default, alter column city drop default, alter column currency drop default,
  alter column area set default '',
  add column search tsvector generated always as (
    to_tsvector('english', title || ' ' || area || ' ' || city || ' ' || description)
  ) stored;
create index on public.listings using gin (search);
create index on public.listings (country, city_key, created_at desc) where status = 'active';
create index on public.listings (created_at desc) where status = 'active' and remote;
grant insert (country, city, currency, remote), update (country, city, currency, remote) on public.listings to authenticated;

alter table public.requests
  add column country text not null default 'NG' check (country ~ '^[A-Z]{2}$'),
  add column city text not null default 'Port Harcourt' check (char_length(city) between 2 and 60),
  add column currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  drop constraint requests_area_check, add constraint requests_area_check check (char_length(area) <= 60);
alter table public.requests
  alter column country drop default, alter column city drop default, alter column currency drop default,
  alter column area set default '';
create index on public.requests (country, created_at desc) where status = 'open';
grant insert (country, city, currency) on public.requests to authenticated;

alter table public.profiles
  add column country text check (country ~ '^[A-Z]{2}$'),
  add column city text not null default '' check (char_length(city) <= 60);
grant select (country, city), update (country, city) on public.profiles to authenticated;
grant select (country, city) on public.profiles to anon;

create or replace function private.reset_papers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.title, new.description, new.area, new.city, new.country, new.category, new.photos)
     is distinct from (old.title, old.description, old.area, old.city, old.country, old.category, old.photos) then
    new.papers_checked := false;
  end if;
  return new;
end;
$$;
