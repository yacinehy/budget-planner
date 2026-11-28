-- Report : ce qui reste à la fin d'un mois s'ajoute au reste à vivre du mois suivant.
-- carry_from = premier mois compté (il ne reçoit rien) ; null = pas de report.
alter table public.user_settings
  add column carry_from text check (carry_from ~ '^\d{4}-(0[1-9]|1[0-2])$');
