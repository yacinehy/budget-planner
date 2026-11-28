-- Épargne : des virements mensuels vers l'épargne (des lignes récurrentes, comme les charges),
-- et des relevés de ce qu'on a vraiment de côté, pour tracer la courbe et la prolonger.
alter table public.recurring_items drop constraint recurring_items_kind_check;
alter table public.recurring_items
  add constraint recurring_items_kind_check check (kind in ('income', 'expense', 'pocket', 'saving'));

create table public.savings_balances (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  noted_on      date not null default current_date,
  amount_cents  integer not null check (amount_cents >= 0),
  created_at    timestamptz not null default now()
);
create index savings_balances_user_date_idx on public.savings_balances (user_id, noted_on);

alter table public.savings_balances enable row level security;
create policy "owner_all" on public.savings_balances for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
