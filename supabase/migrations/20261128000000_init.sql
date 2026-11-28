-- Planificateur de budget : schéma initial
-- Montants en centimes (integer) pour éviter les erreurs d'arrondi.
-- Mois au format 'YYYY-MM' (texte triable).

create domain month_key as text
  check (value ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- ───────────────────────── Lignes récurrentes ─────────────────────────
create table public.recurring_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('income', 'expense')),
  label         text not null check (length(trim(label)) between 1 and 80),
  amount_cents  integer not null check (amount_cents >= 0),
  start_month   month_key not null,
  end_month     month_key,
  created_at    timestamptz not null default now(),
  check (end_month is null or end_month >= start_month)
);
create index recurring_items_user_idx on public.recurring_items (user_id);

-- ───────────────────────── Surcharges mensuelles ─────────────────────────
-- scope 'month'  : ne vaut que pour ce mois (montant modifié ou ligne ignorée)
-- scope 'onward' : nouveau montant à partir de ce mois et pour la suite
create table public.month_overrides (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id       uuid not null references public.recurring_items (id) on delete cascade,
  month         month_key not null,
  scope         text not null default 'month' check (scope in ('month', 'onward')),
  amount_cents  integer check (amount_cents >= 0),
  skipped       boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (item_id, month, scope),
  check (skipped = false or scope = 'month'),
  check (skipped = true or amount_cents is not null)
);
create index month_overrides_user_idx on public.month_overrides (user_id);

-- ───────────────────────── Bons d'achat ─────────────────────────
create table public.vouchers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store         text not null check (length(trim(store)) between 1 and 60),
  amount_cents  integer not null check (amount_cents > 0),
  expires_on    date not null,
  used          boolean not null default false,
  created_at    timestamptz not null default now()
);
create index vouchers_user_idx on public.vouchers (user_id);

-- ───────────────────────── Wishlist ─────────────────────────
create table public.wishlist_items (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (length(trim(name)) between 1 and 80),
  price_cents    integer not null check (price_cents >= 0),
  store          text,
  target_month   month_key,
  spread_months  integer not null default 1 check (spread_months between 1 and 24),
  status         text not null default 'wish' check (status in ('wish', 'planned', 'bought')),
  created_at     timestamptz not null default now(),
  check (status <> 'planned' or target_month is not null)
);
create index wishlist_items_user_idx on public.wishlist_items (user_id);

-- ───────────────────────── Imprévus ─────────────────────────
create table public.unexpected_expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  spent_on      date not null default current_date,
  label         text not null check (length(trim(label)) between 1 and 80),
  amount_cents  integer not null check (amount_cents > 0),
  category      text not null default 'autre',
  created_at    timestamptz not null default now()
);
create index unexpected_expenses_user_date_idx on public.unexpected_expenses (user_id, spent_on);

-- ───────────────────────── Réglages ─────────────────────────
create table public.user_settings (
  user_id                    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  contingency_monthly_cents  integer not null default 0 check (contingency_monthly_cents >= 0),
  updated_at                 timestamptz not null default now()
);

-- ───────────────────────── RLS ─────────────────────────
-- Chaque utilisateur ne voit et ne modifie que ses propres lignes.
do $$
declare t text;
begin
  foreach t in array array[
    'recurring_items', 'month_overrides', 'vouchers',
    'wishlist_items', 'unexpected_expenses', 'user_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Une surcharge ne peut viser qu'une ligne appartenant au même utilisateur.
create or replace function public.check_override_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (
    select 1 from public.recurring_items i
    where i.id = new.item_id and i.user_id = new.user_id
  ) then
    raise exception 'La ligne % n''appartient pas à cet utilisateur', new.item_id;
  end if;
  return new;
end $$;

create trigger month_overrides_owner
  before insert or update on public.month_overrides
  for each row execute function public.check_override_owner();
