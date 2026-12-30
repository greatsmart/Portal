-- Kinds of work that aren't tied to one city, and salons. New values can't be used in the migration that adds them.
alter type public.category add value 'tutors' after 'car_repair';
alter type public.category add value 'online_services' after 'tutors';
alter type public.category add value 'beauty' after 'online_services';
alter type public.price_unit add value 'hour' after 'day';
alter table public.profiles drop constraint profiles_trades_check,
  add constraint profiles_trades_check check (cardinality(trades) <= 13);
