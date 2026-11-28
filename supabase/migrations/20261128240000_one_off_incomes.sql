-- Rentrées d'argent ponctuelles : remboursement, vente, cadeau… Elles ne se répètent pas
-- (contrairement aux revenus récurrents) et ne comptent que dans le mois où elles sont reçues.
create table public.one_off_incomes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  received_on   date not null default current_date,
  label         text not null check (length(trim(label)) between 1 and 80),
  amount_cents  integer not null check (amount_cents > 0),
  created_at    timestamptz not null default now()
);
create index one_off_incomes_user_date_idx on public.one_off_incomes (user_id, received_on);

alter table public.one_off_incomes enable row level security;
create policy "owner_all" on public.one_off_incomes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
