-- 0064 · Module « OPCO » : création des comptes prestataire auprès des 11 OPCO.
-- Profil d'organisme, avancement par OPCO, journal, jetons de l'extension Chrome.
-- Spécification : docs/opco/CONTRAT.md.
--
-- Additive : 4 tables nouvelles, aucune donnée existante modifiée. Aucune donnée d'apprenant :
-- l'identité légale de l'organisme (SIRET, NDA, Qualiopi) et un contact professionnel.
-- Idempotente : collable plusieurs fois dans le SQL Editor.
--
-- Accès : admin et coordinator de l'organisation (lecture et écriture). Les autres rôles ne
-- voient rien du module. Les jetons de l'extension ne sont lus en clair par personne : seule
-- leur empreinte SHA-256 est stockée ; l'API de l'extension les vérifie avec le compte de service.

-- ── 1. Profil de l'organisme (un par organisation) ────────────────────────────
create table if not exists public.opco_profiles (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  -- Même forme que le profil de l'outil (src/lib/opco/profil.ts, profilSchema) ; validé côté serveur.
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists opco_profiles_updated_at on public.opco_profiles;
create trigger opco_profiles_updated_at before update on public.opco_profiles
  for each row execute function private.set_updated_at();

-- ── 2. Avancement par OPCO (une ligne par organisation et par OPCO) ───────────
create table if not exists public.opco_progress (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  opco_id text not null check (opco_id in (
    'akto', 'opco2i', 'atlas', 'opcommerce', 'mobilites', 'ocapiat',
    'constructys', 'opcoep', 'afdas', 'uniformation', 'sante')),
  statut text not null default 'a-faire' check (statut in (
    'a-faire', 'en-cours', 'compte-cree', 'rattachement-demande', 'demande-envoyee',
    'attente-validation', 'attente-courrier', 'actif', 'sans-objet', 'bloque')),
  -- Un statut fixé à la main se lit dans le journal (événement « statut ») : src/lib/opco/etat.ts.
  depuis date not null default current_date,
  etapes_faites text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, opco_id)
);
create index if not exists opco_progress_org_idx on public.opco_progress (org_id);
drop trigger if exists opco_progress_updated_at on public.opco_progress;
create trigger opco_progress_updated_at before update on public.opco_progress
  for each row execute function private.set_updated_at();

-- ── 3. Journal (étapes notées, statuts fixés, relances) ───────────────────────
create table if not exists public.opco_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  opco_id text not null,
  date date not null,
  type text not null check (type in ('etape-faite', 'statut', 'relance')),
  etape text,
  statut text,
  note text not null default '',
  -- Origine : saisie à l'écran, extension Chrome, import, ou événement posé par l'outil lui-même
  -- (« dejaFait » : reprise du profil ; « applicable » : OPCO devenu sans objet ou de nouveau applicable).
  origine text not null default 'ecran' check (origine in ('ecran', 'extension', 'import', 'dejaFait', 'applicable')),
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists opco_events_org_opco_idx on public.opco_events (org_id, opco_id, date);

-- ── 4. Jetons personnels de l'extension Chrome ────────────────────────────────
create table if not exists public.opco_extension_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Extension Chrome' check (length(trim(label)) between 1 and 80),
  -- Empreinte SHA-256 (hexadécimal) du jeton : le jeton lui-même n'est montré qu'une fois.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Quatre derniers caractères, pour reconnaître un jeton dans la liste.
  token_hint text not null check (length(token_hint) = 4),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists opco_extension_tokens_user_idx on public.opco_extension_tokens (org_id, user_id);

-- ── 5. RLS ────────────────────────────────────────────────────────────────────
alter table public.opco_profiles enable row level security;
alter table public.opco_progress enable row level security;
alter table public.opco_events enable row level security;
alter table public.opco_extension_tokens enable row level security;

drop policy if exists opco_profiles_team on public.opco_profiles;
create policy opco_profiles_team on public.opco_profiles for all
  using (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator'))
  with check (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator'));

drop policy if exists opco_progress_team on public.opco_progress;
create policy opco_progress_team on public.opco_progress for all
  using (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator'))
  with check (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator'));

-- Journal : on ajoute et on lit, on ne réécrit pas l'histoire.
drop policy if exists opco_events_select on public.opco_events;
create policy opco_events_select on public.opco_events for select
  using (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator'));
drop policy if exists opco_events_insert on public.opco_events;
create policy opco_events_insert on public.opco_events for insert
  with check (org_id = private.jwt_org_id() and private.jwt_role() in ('admin', 'coordinator')
              and (author_id is null or author_id = auth.uid()));

-- Jetons : chacun voit, crée et révoque les siens ; l'admin voit et révoque ceux de l'organisation.
drop policy if exists opco_extension_tokens_select on public.opco_extension_tokens;
create policy opco_extension_tokens_select on public.opco_extension_tokens for select
  using (org_id = private.jwt_org_id()
         and private.jwt_role() in ('admin', 'coordinator')
         and (user_id = auth.uid() or private.jwt_role() = 'admin'));
drop policy if exists opco_extension_tokens_insert on public.opco_extension_tokens;
create policy opco_extension_tokens_insert on public.opco_extension_tokens for insert
  with check (org_id = private.jwt_org_id()
              and private.jwt_role() in ('admin', 'coordinator')
              and user_id = auth.uid());
drop policy if exists opco_extension_tokens_revoke on public.opco_extension_tokens;
create policy opco_extension_tokens_revoke on public.opco_extension_tokens for update
  using (org_id = private.jwt_org_id()
         and private.jwt_role() in ('admin', 'coordinator')
         and (user_id = auth.uid() or private.jwt_role() = 'admin'))
  with check (org_id = private.jwt_org_id());

-- Contrôle : quatre tables, RLS active partout.
select
  to_regclass('public.opco_profiles') is not null as profils_ok,
  to_regclass('public.opco_progress') is not null as avancement_ok,
  to_regclass('public.opco_events') is not null as journal_ok,
  to_regclass('public.opco_extension_tokens') is not null as jetons_ok,
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.opco_profiles'::regclass, 'public.opco_progress'::regclass,
                  'public.opco_events'::regclass, 'public.opco_extension_tokens'::regclass)) as rls_ok;
