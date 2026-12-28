-- Phones, laptops, TVs and other electronics: sales and repairs.
alter type public.category add value 'gadgets' after 'ac_equipment';
alter type public.category add value 'gadget_repair' after 'gadgets';
alter table public.profiles drop constraint profiles_trades_check,
  add constraint profiles_trades_check check (cardinality(trades) <= 10);

alter table public.listings
  add column condition text check (condition in ('new', 'foreign_used', 'local_used'));
grant insert (condition), update (condition) on public.listings to authenticated;
