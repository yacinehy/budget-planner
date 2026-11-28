-- Calculette libre : une somme de départ et des lignes (sorties / entrées).
-- Indépendant du budget mensuel : rien ici n'entre dans le reste à vivre.

create table public.scratch_sheets (
  user_id         uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  starting_cents  integer not null default 0 check (starting_cents >= 0),
  updated_at      timestamptz not null default now()
);

create table public.scratch_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('out', 'in')),
  label         text not null default '' check (length(label) <= 80),
  amount_cents  integer not null check (amount_cents > 0),
  created_at    timestamptz not null default now()
);
create index scratch_entries_user_idx on public.scratch_entries (user_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['scratch_sheets', 'scratch_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
