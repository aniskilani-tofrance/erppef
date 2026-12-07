-- 0063 · Congés : congé, maladie et formation validés par la DIRECTION seulement (décision
-- d'Anis du 07/12/2026). Verrou en base, quel que soit le chemin (écran, API, autre outil) :
--   • seul un compte admin (ou le serveur en service_role) peut mettre « approuvee » ou
--     « refusee » sur un congé, une maladie ou une formation ;
--   • toute autre saisie de ces absences part « en_attente » (À valider) ;
--   • une absence déjà validée modifiée par un autre compte (dates, type) repasse « en_attente ».
-- « autre » n'est pas concerné (règle de l'ERP : salarié à valider, autres contrats déclarés).
--
-- Additive et idempotente : collable plusieurs fois. Aucune ligne existante n'est réécrite.

create or replace function private.trainer_absence_guard() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Direction (admin) et serveur (service_role) : libres
  if coalesce(auth.role(), '') = 'service_role' or private.jwt_role() = 'admin' then
    return new;
  end if;
  if new.kind not in ('conge', 'maladie', 'formation') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'en_attente';
    new.decided_by := null;
    new.decided_at := null;
    return new;
  end if;

  -- UPDATE par un compte non admin
  if new.status is distinct from old.status and new.status <> 'en_attente' then
    raise exception 'Seule la direction peut valider ou refuser un congé, une maladie ou une formation.'
      using errcode = '42501';
  end if;
  if new.status <> 'en_attente' and (
    new.kind is distinct from old.kind
    or new.starts_on is distinct from old.starts_on
    or new.ends_on is distinct from old.ends_on
  ) then
    new.status := 'en_attente';
    new.decided_by := null;
    new.decided_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trainer_absence_guard on public.trainer_absences;
create trigger trainer_absence_guard
  before insert or update on public.trainer_absences
  for each row execute function private.trainer_absence_guard();

-- Contrôle : le déclencheur est en place.
select exists (
  select 1 from pg_trigger
  where tgname = 'trainer_absence_guard' and tgrelid = 'public.trainer_absences'::regclass
) as verrou_ok;
