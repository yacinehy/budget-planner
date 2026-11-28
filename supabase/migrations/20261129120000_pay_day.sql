-- Jour de paie : à partir de ce jour, on vit sur le budget du mois suivant
-- (la paie de fin novembre finance décembre). Null = mois calendaire.
alter table public.user_settings
  add column pay_day smallint check (pay_day between 1 and 31);
