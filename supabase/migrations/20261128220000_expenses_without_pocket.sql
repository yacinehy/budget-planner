-- Les dépenses ne se rangent plus dans un pocket : elles s'enlèvent directement du reste à vivre.
drop trigger if exists unexpected_expenses_pocket_owner on public.unexpected_expenses;
drop function if exists public.check_expense_pocket_owner();
drop index if exists public.unexpected_expenses_pocket_idx;
alter table public.unexpected_expenses drop column if exists pocket_id;
