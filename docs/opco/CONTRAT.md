# Module OPCO : contrat technique

Module de l'ERP qui aide un organisme de formation à créer ses comptes prestataire auprès des 11 OPCO.
Porté de l'outil en ligne de commande `opco-parleremploi` (hors dépôt ; son `CONTRAT.md`, ses `src/`
et ses `tests/` ont servi de référence, et l'égalité des contenus a été vérifiée au portage).

Ce fichier fixe les interfaces entre les lots écrits en parallèle. Chaque lot les respecte à la lettre.

## Règles de sécurité (non négociables, reprises de l'outil)

1. Jamais de mot de passe saisi, lu, généré ni stocké.
2. Jamais de CAPTCHA touché ni contourné.
3. Jamais de case de consentement, de CGU ou de validation cochée.
4. Jamais de bouton d'envoi cliqué, jamais d'e-mail envoyé : la personne envoie elle-même.
5. Le remplissage n'agit que sur un hôte de `hotesAutorises` de l'étape.
6. Aucun fait inventé sur les OPCO : contenu identique aux adaptateurs de l'outil (niveau de preuve compris).
7. Les données d'un organisme ne sortent que vers le portail OPCO affiché, l'ERP lui-même, et l'API publique
   recherche-entreprises.api.gouv.fr (SIRET seulement, côté serveur).

## Lot A : `src/lib/opco/` (logique pure, TypeScript, sans Supabase ni Next)

Portage fidèle de `profil.js`, `etat.js`, `messages.js`, `opco/*.js`, et de la partie pure d'`assistant.js`.
Mêmes noms de fonctions et mêmes comportements que l'outil, typés. Aucune lecture de fichier à l'exécution :
les modèles de messages deviennent des chaînes TypeScript (`modeles.ts`).

| Fichier | Exports principaux |
|---|---|
| `types.ts` | `Profil`, `Adaptateur`, `Etape`, `ChampFormulaire`, `Statut`, `Etat`, `EtatOpco`, `Evenement`, `Action`, `Relance`, `PlanRemplissage` |
| `profil.ts` | `profilSchema` (zod 4), `lire`, `siretValide`, `sirenValide`, `ndaValide`, `emailNominatif`, `validerProfil`, `champsManquants`, `cheminProfilAutorise`, `profilVide()` |
| `adaptateurs/<id>.ts`, `adaptateurs/index.ts` | `adaptateurs` (ordre conseillé), `trouver`, `validerAdaptateur`, `requisPour`, `applicabilite` |
| `etat.ts` | `STATUTS`, `LIBELLES_STATUT`, `initialiserEtat`, `synchroniserEtat`, `noterEtape`, `noterStatut`, `noterRelance`, `prochaineEtape`, `prochainesActions`, `relancesDues`, `joursEntre` |
| `modeles.ts`, `messages.ts` | `MODELES`, `rendre`, `rendreMessage`, `formaterSiret`, `blocIdentification`, `messagesDuProfil(profil, adaptateurs)` → `[{ opcoId, etapeId, canal, destinataire, objet, corps, manquants, miseEnGarde }]`, `messageDeRelance(...)` |
| `plan-remplissage.ts` | `estChampInterdit`, `nomRessembleAUnEnvoi`, `hoteAutorise`, `planRemplissage`, `etapePourUrl(etat, adaptateurs, url)`, `planPourExtension(...)` (forme ci-dessous) |
| `recherche-entreprises.ts` | `versProfil(reponseApi)` (pur, testé sur une réponse figée), `chercherParSiret(siret, fetchImpl?)` |

Toutes les fonctions qui dépendent de la date reçoivent `aujourdHui` (`AAAA-MM-JJ`) en paramètre.
Tests Vitest dans `tests/opco/` : portage des tests de l'outil (hors navigateur et hors CLI).

### Formes de données persistées (voir la migration `…_opco.sql`)

- `opco_profiles.data` : un `Profil` (même forme que `profils/exemple.json` de l'outil, sans `id`).
- L'`Etat` se reconstruit à partir des lignes : `opco_progress` (une par OPCO : `statut`, `depuis`, `etapes_faites`)
  et `opco_events` (journal). `Etat = { profil: orgId, majLe, opco: { [opcoId]: { statut, depuis, etapesFaites, evenements } } }`.

## Lot B : extension Chrome (`extension/`)

Manifest V3, JavaScript sans dépendance ni étape de construction, textes en français.

### API de l'ERP utilisée par l'extension

Base par défaut : `https://pef-erp.vercel.app` (modifiable dans les options de l'extension).
Toutes les requêtes portent `Authorization: Bearer <jeton>` (jeton personnel créé dans `/opco/extension`).
Réponses JSON au format de l'ERP : `{ ok: true, ... }` ou `{ ok: false, erreur: "phrase en français" }`.

- `GET /api/opco/extension/moi` → `{ ok: true, organisme: { nom }, utilisateur: { email } }`.
- `GET /api/opco/extension/plan?url=<adresse de l'onglet, encodée>` →
  ```json
  { "ok": true,
    "opco": { "id": "mobilites", "nom": "OPCO Mobilités" },
    "etape": { "id": "creer-compte", "titre": "Créer le compte personnel" },
    "hotesAutorises": ["sso.opcomobilites.fr"],
    "captcha": false,
    "declencheur": null,
    "actions": [ { "selecteur": "#account_firstName", "type": "texte", "valeur": "Anis" } ],
    "aFaireParVous": ["Saisir votre mot de passe, puis sa confirmation", "Cliquer sur « Inscription »"],
    "manquants": [] }
  ```
  `type` ∈ `texte` | `select` | `select-prefixe` | `radio`. `declencheur` vaut `null` ou `{ "role": "button", "nom": "Je crée mon compte" }`.
  Sans formulaire connu pour cette adresse : `{ ok: false, erreur: "…" }` (statut 200).
- `POST /api/opco/extension/etape` corps `{ "opcoId": "...", "etapeId": "...", "note": "..." }` → `{ ok: true }` (marque l'étape faite).
- 401 si le jeton est absent, inconnu ou révoqué.

### Hôtes des formulaires (permissions de l'extension)

`myatlas.opco-atlas.fr`, `sso.opcomobilites.fr`, `auth.lopcommerce.com`, `auth0.lopcommerce.com`,
`moncompte.ocapiat.fr`, `portail.opco2i.fr`, `id.opcoep.fr`, plus l'origine de l'ERP.

## Lot C (orchestrateur) : base, accès aux données, API, écrans

- Migrations : `supabase/migrations/2026120800006{4,5,6}_*.sql`.
- Accès aux données : `src/lib/opco/donnees.ts` (Supabase, côté serveur).
- Routes : `src/app/(app)/opco/**`, `src/app/api/opco/**`, composants `src/components/opco/**`.
