-- 0066 · Organismes clients du module OPCO : les accueillir sans rien leur ouvrir de l'ERP.
-- Spécification : docs/opco/CONTRAT.md et docs/opco/ouverture.md.
--
-- Principe : chaque organisme extérieur est une organisation à part entière
-- (organizations.kind = 'opco_client'). Ses données sont isolées par org_id, comme
-- aujourd'hui, et trois verrous indépendants l'enferment dans le module OPCO :
--   1. la base (ce fichier) : toute table de l'ERP portant un org_id, hors opco_*, refuse
--      lecture et écriture à une organisation qui n'est pas « interne », même via l'API ;
--   2. le proxy (src/proxy.ts) : seules les adresses du module répondent, toutes méthodes ;
--   3. l'application (requireRole, layout) : les actions de l'ERP refusent une telle organisation.
--
-- Additive et sans effet sur les organisations existantes : elles sont toutes « interne »
-- (valeur par défaut). Idempotente : collable plusieurs fois dans le SQL Editor.
-- À appliquer AVANT d'inviter le premier organisme client.

-- ── 1. Type d'organisation ────────────────────────────────────────────────────
alter table public.organizations
  add column if not exists kind text not null default 'interne';
alter table public.organizations drop constraint if exists organizations_kind_check;
alter table public.organizations add constraint organizations_kind_check
  check (kind in ('interne', 'opco_client'));

-- L'admin d'une organisation peut modifier sa ligne (politique org_update) : il ne doit pas
-- pouvoir changer son type. Seul le compte de service (page d'administration, scripts) le peut.
create or replace function private.organizations_kind_guard()
returns trigger
language plpgsql
as $$
begin
  if new.kind is distinct from old.kind
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Le type d''une organisation ne se modifie pas depuis l''application.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists organizations_kind_guard on public.organizations;
create trigger organizations_kind_guard
  before update on public.organizations
  for each row execute function private.organizations_kind_guard();

-- Type de l'organisation de la personne connectée, lu en base (pas dans le jeton) :
-- un jeton émis avant cette migration ou avant un changement de type ne trompe pas la base.
create or replace function private.org_kind()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select o.kind from public.organizations o where o.id = private.jwt_org_id();
$$;
revoke execute on function private.org_kind() from public, anon;
grant execute on function private.org_kind() to authenticated;

-- ── 2. Jeton de session : type d'organisation, organisation choisie de façon stable ─────
-- Ordre (repris de la migration 0065, organisation choisie) : la dernière organisation choisie,
-- sinon une organisation interne d'abord, puis la plus ancienne adhésion.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb;
  m record;
begin
  select mb.org_id, mb.role, coalesce(o.kind, 'interne') as kind into m
  from public.memberships mb
  join public.organizations o on o.id = mb.org_id
  where mb.user_id = (event ->> 'user_id')::uuid
  order by mb.choisie_le desc nulls last, (o.kind = 'interne') desc, mb.created_at asc
  limit 1;

  claims := coalesce(event -> 'claims', '{}'::jsonb);
  if m.org_id is not null then
    claims := jsonb_set(claims, '{org_id}', to_jsonb(m.org_id::text));
    claims := jsonb_set(claims, '{app_role}', to_jsonb(m.role::text));
    claims := jsonb_set(claims, '{org_kind}', to_jsonb(m.kind));
  end if;
  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant select on table public.memberships to supabase_auth_admin;
grant select on table public.organizations to supabase_auth_admin;
drop policy if exists organizations_auth_admin_read on public.organizations;
create policy organizations_auth_admin_read on public.organizations for select
  to supabase_auth_admin using (true);

-- ── 3. Verrou de la base : les tables de l'ERP restent aux organisations internes ──────
-- Politique RESTRICTIVE (combinée en ET avec les politiques existantes) sur chaque table du
-- schéma public qui porte un org_id, sauf le module OPCO et les adhésions. La liste est
-- calculée ici : elle est complète par construction. Une table créée plus tard doit recevoir
-- la même politique : private.tables_sans_verrou_interne() la signale (voir le contrôle final).
create or replace function private.tables_sans_verrou_interne()
returns setof text
language sql
stable
as $$
  select c.relname::text
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and exists (select 1 from pg_attribute a
                where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)
    and c.relname not like 'opco\_%'
    and c.relname <> 'memberships'
    and not exists (select 1 from pg_policies p
                    where p.schemaname = 'public' and p.tablename = c.relname
                      and p.policyname = c.relname || '_interne_seulement')
  order by 1;
$$;

do $$
declare
  t text;
begin
  -- On ne touche pas à l'activation de la RLS : l'activer sur une table qui ne l'a pas la
  -- fermerait aussi aux comptes internes. Une telle table est signalée par le contrôle final.
  for t in select * from private.tables_sans_verrou_interne() s
           where (select c.relrowsecurity from pg_class c
                  where c.oid = format('public.%I', s)::regclass) loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using ((select private.org_kind()) = ''interne'')
         with check ((select private.org_kind()) = ''interne'')',
      t || '_interne_seulement', t);
  end loop;
end;
$$;

-- ── 4. Stockage : aucun fichier de l'ERP pour une organisation cliente ─────────────────
-- Les buckets « documents » (CV des formateurs) et « photos » acceptent aujourd'hui toute
-- personne connectée. Le module OPCO n'utilise aucun fichier : on ferme tout le stockage aux
-- organisations non internes. Rien ne change pour les comptes internes.
drop policy if exists storage_interne_seulement on storage.objects;
create policy storage_interne_seulement on storage.objects as restrictive for all to authenticated
  using ((select private.org_kind()) = 'interne')
  with check ((select private.org_kind()) = 'interne');

-- Contrôle : colonne posée, organisations existantes internes, aucune table oubliée.
-- « tables_sans_verrou » doit valoir 0. Sinon, ce sont des tables à org_id sans RLS active :
-- elles sont déjà lisibles par toute personne connectée, quelle que soit son organisation ;
-- les corriger avant d'inviter un organisme client (liste : select * from private.tables_sans_verrou_interne()).
select
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'organizations' and column_name = 'kind') as type_ok,
  (select count(*) from public.organizations where kind <> 'interne') as organisations_clientes,
  (select count(*) from private.tables_sans_verrou_interne()) as tables_sans_verrou,
  exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
          and policyname = 'storage_interne_seulement') as stockage_ok;
