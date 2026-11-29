-- Situation de départ : le premier mois ne se calcule pas depuis les revenus et charges
-- (ils sont déjà passés), mais depuis ce qu'il me restait le jour où j'ai commencé.
alter table public.user_settings
  add column start_month text check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column start_date date,
  add column start_amount_cents integer;
