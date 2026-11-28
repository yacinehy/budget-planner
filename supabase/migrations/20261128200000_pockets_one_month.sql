-- Un pocket ne se répète pas : il n'existe que pour le mois où on l'a créé.
update public.recurring_items
set end_month = start_month
where kind = 'pocket' and (end_month is null or end_month > start_month);

-- Les surcharges d'un pocket n'ont plus de sens (le montant se modifie directement).
delete from public.month_overrides o
using public.recurring_items i
where o.item_id = i.id and i.kind = 'pocket';
