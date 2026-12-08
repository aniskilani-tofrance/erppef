# Ouvrir le module OPCO à d'autres organismes de formation

Ce document décrit comment un organisme extérieur (« organisme client ») utilise le module OPCO sans
rien voir du reste de l'ERP, et la procédure pour l'ouvrir.

## Principe

Chaque organisme client est une **organisation à part entière** (`organizations.kind = 'opco_client'`).
Ses données (profil, avancement, journal, jetons) sont isolées par `org_id`, comme celles de toute organisation.
Trois verrous indépendants l'enferment dans le module :

| Verrou | Où | Effet |
|---|---|---|
| Base | migration `0066`, politiques `*_interne_seulement` et `storage_interne_seulement` | Aucune table de l'ERP portant un `org_id` (53 aujourd'hui), ni aucun fichier, n'est lisible ou modifiable par une organisation non interne, même par l'API Supabase directe. Le type est lu **en base** : un jeton ancien ou trafiqué ne trompe rien. |
| Proxy | `src/proxy.ts`, `src/lib/org-kind.ts` | Seules `/opco/*`, `/compte`, `/api/opco/*` répondent, pour **toutes** les méthodes (y compris les Server Actions). |
| Application | `requireRole` (`src/lib/auth.ts`) | Toute action de l'ERP refuse une organisation non interne, avant même de regarder le rôle. Menu réduit au module, sans recherche, aide ni formation internes ; ni logo ni nouveautés de Parleremploi. |

Autres garde-fous de la migration `0066` :
- un admin d'organisation ne peut pas changer le type de son organisation (déclencheur `organizations_kind_guard`) ;
- le jeton de session choisit toujours la même organisation : une organisation interne d'abord, puis la plus ancienne adhésion (avant : `limit 1` sans tri) ;
- `private.tables_sans_verrou_interne()` liste toute table à `org_id` qui n'aurait pas le verrou : **une nouvelle table de l'ERP doit recevoir la politique `<table>_interne_seulement`** (la recopier depuis la migration 0066), sinon cette fonction la signale.

## Vérification faite

Les 65 migrations ont été rejouées dans un Postgres local (PGlite), avec un simulacre de Supabase, et l'isolation
testée avec une organisation interne et une organisation cliente : 28 contrôles sur 28 réussis.

Contrôles couverts :
- jeton : `org_kind` présent, et choix de l'organisation interne pour une double adhésion ;
- tables : verrou posé sur les 53, lecture et écriture refusées au client ;
- équipe interne : lecture et écriture inchangées ;
- stockage : fermé au client ;
- type d'organisation : non modifiable par le client ;
- module OPCO : cloisonné entre organisations, et par rôle ;
- jeton sans `org_kind`, ou qui prétend « interne » : toujours refusé.

Le script se trouve hors du dépôt. À intégrer aux tests si vous voulez le rejouer à chaque migration (voir « Suites possibles »).

## Mise en service, dans l'ordre

1. Appliquer `20261208000064_opco.sql`, puis vérifier que le `select` final ne renvoie que des `true`.
   Appliquer aussi `20261208000065_organisation_active.sql` (choix de l'organisation pour qui en a
   plusieurs, par exemple l'association et la SASU) : `select` final tout à `true`.
2. Appliquer `20261208000066_opco_clients.sql`, puis vérifier le `select` final :
   - `organisations_clientes` vaut 0 ;
   - **`tables_sans_verrou` vaut 0**. Sinon, ne pas aller plus loin : une table à `org_id` sans RLS active est déjà lisible par toute personne connectée, il faut la corriger d'abord ;
   - `stockage_ok` vaut `true`.
3. Vérifier que le hook `custom_access_token_hook` est toujours activé (Supabase → Authentication → Hooks).
4. Se déconnecter puis se reconnecter : le jeton porte désormais `org_kind`.
5. Déployer l'application.
6. Créer un organisme client **de test** dans `/opco/organismes` avec une adresse à vous, se connecter avec ce compte et vérifier que :
   - `/dashboard`, `/apprenants` et `/parametres` renvoient vers `/opco` ;
   - le menu ne montre que « OPCO » ;
   - un appel direct à l'API Supabase avec ce compte ne renvoie rien des tables de l'ERP.
7. Seulement ensuite, inviter un vrai organisme.

## Limites connues

- **`create_group_with_sessions`** (fonction `security definer` appelable par un utilisateur connecté) : un admin
  client pourrait créer des groupes dans **sa propre** organisation, qu'il ne verrait pas. Il n'y a aucune lecture ni
  écriture chez Parleremploi, donc aucune fuite. Pour fermer cette porte, ajouter en tête de la fonction :
  `if (select private.org_kind()) is distinct from 'interne' then raise exception 'Accès refusé'; end if;`.
- **E-mails d'invitation et page `/auth/bienvenue`** : mêmes modèles que l'ERP (marque Parleremploi). Pour les
  organismes clients, donner l'adresse `https://pef-erp.vercel.app/login?espace=opco`, qui est neutre.
- **Plusieurs organisations par personne** (migration `0065`) : une même adresse peut appartenir à plusieurs
  organisations et passer de l'une à l'autre (« Changer d'organisation », en bas du menu). Sans choix, l'organisation
  interne l'emporte, puis la plus ancienne adhésion. Inviter une adresse déjà inscrite lui ajoute simplement
  l'adhésion (`src/lib/invitations.ts`).

## RGPD : projets de textes (à faire valider)

Ces textes sont des **projets**, à faire relire par votre conseil ou votre DPO avant toute ouverture.

**Rôles.** Pour les données d'un organisme client (identité de l'organisme, nom, e-mail et téléphone professionnels
de ses contacts), Parleremploi agit en **sous-traitant** (art. 28 RGPD) : l'organisme client décide de ce qu'il
saisit et de son usage. Un **contrat de sous-traitance** est à signer avec chaque organisme client.

**Mention d'information (à afficher dans l'espace OPCO).**
> Les informations saisies dans cet espace (identité de votre organisme, coordonnées professionnelles de vos
> contacts) servent uniquement à préparer et suivre vos demandes de compte auprès des OPCO. Elles sont hébergées
> dans l'Union européenne et ne sont transmises à aucun tiers. Seul votre SIRET est envoyé, à votre demande, à l'API
> publique de l'État recherche-entreprises.api.gouv.fr pour préremplir votre profil. Vous pouvez à tout moment
> demander la rectification ou la suppression de ces données en écrivant à [adresse de contact à compléter].

**Registre des traitements (fiche à ajouter).**
- Finalité : accompagnement d'organismes de formation dans leurs démarches auprès des OPCO.
- Personnes concernées : contacts professionnels des organismes clients.
- Données : nom, prénom, fonction, civilité, e-mail et téléphone professionnels.
- Durée : durée du contrat, puis suppression dans les 3 mois.
- Destinataires : l'organisme client lui-même ; aucun tiers.
- Sous-traitants : Supabase (hébergement de la base) et Vercel (hébergement de l'application), à vérifier dans vos contrats actuels.
- Sécurité : isolation par organisation, verrous décrits plus haut ; aucun mot de passe d'OPCO n'est jamais saisi ni stocké.

**Ce qui n'est jamais collecté** : mots de passe des portails OPCO, pièces d'identité, dates de naissance, données d'apprenants.

## Suites possibles

- Intégrer le test d'isolation aux tests du dépôt (dépendance de développement `@electric-sql/pglite`).
- Inscription libre des organismes, au lieu de l'invitation.
- Facturation, conditions générales de service.
