-- Pockets : des enveloppes mensuelles (comme sur Revolut) auxquelles on rattache des dépenses.
-- Un pocket est une ligne récurrente de type 'pocket' : montant par défaut, surcharge par mois, début et fin.

alter table public.recurring_items drop constraint recurring_items_kind_check;
alter table public.recurring_items
  add constraint recurring_items_kind_check check (kind in ('income', 'expense', 'pocket'));

-- Une dépense peut être rangée dans un pocket ; sans pocket, c'est un imprévu.
alter table public.unexpected_expenses
  add column pocket_id uuid references public.recurring_items (id) on delete set null;
create index unexpected_expenses_pocket_idx on public.unexpected_expenses (pocket_id);

create or replace function public.check_expense_pocket_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.pocket_id is not null and not exists (
    select 1 from public.recurring_items i
    where i.id = new.pocket_id and i.user_id = new.user_id and i.kind = 'pocket'
  ) then
    raise exception 'Le pocket % est introuvable pour cet utilisateur', new.pocket_id;
  end if;
  return new;
end $$;

create trigger unexpected_expenses_pocket_owner
  before insert or update on public.unexpected_expenses
  for each row execute function public.check_expense_pocket_owner();
