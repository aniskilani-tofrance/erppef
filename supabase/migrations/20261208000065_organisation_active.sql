-- 0065 · Plusieurs organisations pour une même personne : choisir celle où l'on travaille.
-- Cas d'origine : l'association ParlerEmploi Formation (organisation « pef ») et la SASU
-- ParlerEmploi Centre de formation sont deux personnes morales distinctes, chacune avec son
-- espace dans l'ERP ; une même personne peut appartenir aux deux.
--
-- Avant : le jeton de session prenait une adhésion « limit 1 » sans tri, donc au hasard pour
-- qui en a plusieurs. Désormais : la dernière organisation choisie, sinon la plus ancienne
-- adhésion. Pour qui n'a qu'une organisation (tout le monde aujourd'hui), rien ne change.
--
-- Additive et idempotente : une colonne, deux fonctions, le hook réécrit. Ne dépend pas de
-- la migration 0066 (organismes clients), qui reprend ce même ordre dans son propre hook.

-- ── 1. Dernier choix de la personne, par adhésion ───────────────────────────────
alter table public.memberships add column if not exists choisie_le timestamptz;

-- ── 2. Jeton de session : l'organisation choisie, sinon la plus ancienne ────────
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  m record;
begin
  select mb.org_id, mb.role into m
  from public.memberships mb
  where mb.user_id = (event ->> 'user_id')::uuid
  order by mb.choisie_le desc nulls last, mb.created_at asc
  limit 1;

  claims := coalesce(event -> 'claims', '{}'::jsonb);
  if m.org_id is not null then
    claims := jsonb_set(claims, '{org_id}', to_jsonb(m.org_id::text));
    claims := jsonb_set(claims, '{app_role}', to_jsonb(m.role::text));
  end if;
  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant select on table public.memberships to supabase_auth_admin;

-- ── 3. Mes organisations (pour le sélecteur) ────────────────────────────────────
-- Les noms des autres organisations ne sont pas lisibles par la RLS (organisation du jeton
-- seulement) : cette fonction ne renvoie que celles dont la personne connectée est membre.
create or replace function public.mes_organisations()
returns table (org_id uuid, nom text, role text, active boolean)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.name, mb.role::text, o.id = private.jwt_org_id()
  from public.memberships mb
  join public.organizations o on o.id = mb.org_id
  where mb.user_id = auth.uid()
  order by o.name;
$$;
revoke execute on function public.mes_organisations() from public, anon;
grant execute on function public.mes_organisations() to authenticated;

-- ── 4. Choisir son organisation ─────────────────────────────────────────────────
-- Ne fait que marquer l'adhésion de la personne connectée ; le nouveau jeton (rafraîchi
-- ensuite par l'application) porte alors cette organisation. Renvoie false si la personne
-- n'en est pas membre : rien n'est modifié.
create or replace function public.choisir_organisation(p_org_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  update public.memberships set choisie_le = now()
  where user_id = auth.uid() and org_id = p_org_id;
  return found;
end;
$$;
revoke execute on function public.choisir_organisation(uuid) from public, anon;
grant execute on function public.choisir_organisation(uuid) to authenticated;

-- Contrôle : colonne présente, hook et fonctions en place.
select
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'memberships' and column_name = 'choisie_le') as colonne_ok,
  to_regprocedure('public.mes_organisations()') is not null as mes_organisations_ok,
  to_regprocedure('public.choisir_organisation(uuid)') is not null as choisir_ok,
  position('choisie_le' in pg_get_functiondef('public.custom_access_token_hook(jsonb)'::regprocedure)) > 0 as hook_ok;
