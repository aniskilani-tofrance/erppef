# Extension Chrome « Préremplissage OPCO »

Cette extension préremplit, dans votre propre navigateur, les formulaires de création de compte des OPCO, à partir des
données de votre organisme enregistrées dans l'ERP (module OPCO). Elle vous assiste : c'est toujours vous qui relisez,
complétez et envoyez.

## Installation (manuelle)

L'extension n'est pas publiée sur le Chrome Web Store : elle s'installe à partir de ce dossier.

1. Récupérez le dossier `extension/` du dépôt de l'ERP sur votre ordinateur (et gardez-le à cet endroit : Chrome le
   relit à chaque démarrage).
2. Dans Google Chrome, ouvrez l'adresse `chrome://extensions`.
3. Activez le **Mode développeur** (interrupteur en haut à droite).
4. Cliquez sur **Charger l'extension non empaquetée**, puis choisissez le dossier `extension/`.
5. L'extension « Préremplissage OPCO » apparaît dans la liste. Épinglez-la : cliquez sur l'icône en forme de pièce de
   puzzle à droite de la barre d'adresse, puis sur la punaise à côté de « Préremplissage OPCO ».

Pour installer une nouvelle version : remplacez le contenu du dossier, puis cliquez sur la flèche circulaire
« Actualiser » de l'extension dans `chrome://extensions`.

## Connexion à l'ERP avec votre jeton

1. Dans l'ERP, ouvrez la page **/opco/extension** (par exemple `https://pef-erp.vercel.app/opco/extension`) et créez
   un jeton personnel. Copiez-le.
2. Cliquez sur l'icône de l'extension, puis sur **Ouvrir les options** (ou clic droit sur l'icône, puis « Options »).
3. Vérifiez l'adresse de l'ERP (par défaut `https://pef-erp.vercel.app`), collez le jeton, puis cliquez sur
   **Enregistrer et vérifier**. Le nom de votre organisme s'affiche si tout va bien.

Le jeton est gardé dans ce navigateur seulement (`chrome.storage.local`). Il ne sert qu'à dialoguer avec l'ERP. Si vous
le perdez ou changez d'ordinateur, révoquez-le dans l'ERP et créez-en un autre. « Oublier le jeton », dans les options,
l'efface de ce navigateur.

L'extension n'a l'autorisation de joindre que `https://pef-erp.vercel.app`. Une autre adresse d'ERP (préproduction,
poste de développement) ne fonctionnera que si cet ERP accepte les appels de l'extension (en-têtes CORS), ou si
l'adresse est ajoutée à `host_permissions` dans `manifest.json`.

## Utilisation

1. Ouvrez le formulaire de création de compte de l'OPCO (le tableau de bord OPCO de l'ERP indique lequel), puis cliquez
   sur l'icône de l'extension.
2. Le popup affiche l'OPCO et l'étape, la liste des champs qui seront remplis et leurs valeurs, les informations qui
   manquent dans votre profil, et ce qui restera à faire par vous.
3. Cliquez sur **Préremplir cette page**. Le bilan s'affiche (champs remplis, introuvables, refusés), et un bandeau
   « À faire par vous » apparaît en haut de la page.
4. Complétez vous-même ce qui reste (mot de passe, cases à cocher, CAPTCHA…), puis envoyez le formulaire vous-même.
5. Rouvrez l'extension et cliquez sur **J'ai terminé cette étape** : l'étape est notée comme faite dans l'ERP.

Formulaires pris en charge : Atlas (`myatlas.opco-atlas.fr`), OPCO Mobilités (`sso.opcomobilites.fr`), L'Opcommerce
(`auth.lopcommerce.com`, `auth0.lopcommerce.com`), OCAPIAT (`moncompte.ocapiat.fr`), OPCO 2i (`portail.opco2i.fr`) et
OPCO EP (`id.opcoep.fr`). Les autres OPCO se suivent depuis le tableau de bord de l'ERP.

## Ce que fait l'extension

- Sur une page d'un formulaire pris en charge, et seulement là, elle envoie à l'ERP l'adresse de la page (sans ses
  paramètres) pour obtenir le plan de remplissage de votre organisme. Sur toute autre page, elle n'envoie rien.
- Elle revalide ce plan avant d'agir : la page doit être sur l'un des hôtes prévus pour l'étape, en https ; tout champ qui
  vise un mot de passe, une case, un CAPTCHA, un bouton d'envoi ou un cadre est écarté.
- Au clic sur « Préremplir cette page », elle saisit les valeurs dans les champs de texte, choisit les options des listes
  (par libellé) et sélectionne les boutons radio prévus, en déclenchant les événements que la page attend.
- Pour OPCO 2i, elle clique sur « Je crée mon compte » pour ouvrir la demande, et seulement si ce bouton est un simple
  bouton hors de tout formulaire, au nom exact.
- Elle affiche un bandeau « À faire par vous » dans la page et garde, le temps de la session du navigateur, un bilan
  sans aucune valeur saisie (seulement des sélecteurs), pour le bouton « J'ai terminé cette étape ».

## Ce qu'elle ne fera jamais

- Saisir, lire, générer ou garder un mot de passe.
- Toucher à un CAPTCHA.
- Cocher une case de consentement, de conditions générales ou de validation.
- Cliquer sur un bouton d'envoi, ou laisser la page s'envoyer d'elle-même pendant qu'elle travaille : un « garde
  d'envoi » annule tout envoi tenté par la page pendant le remplissage, et l'extension s'arrête alors et le signale.
  Le garde est retiré avant de vous rendre la main : vous seul envoyez.
- Agir sur un autre site que celui de l'OPCO prévu pour l'étape, ni dans un cadre (iframe).
- Transmettre votre jeton à une page web : il ne quitte pas l'extension, et le script injecté dans la page ne reçoit que
  le plan de remplissage.
- Exécuter du code venu du réseau : tout son code est dans ce dossier, sans dépendance, et respecte la politique de
  sécurité par défaut des extensions Manifest V3.

## Pour les développeurs

- Aucune étape de construction : JavaScript tel quel, modules ES, textes en français.
- `remplir.js` : fonctions injectées par `chrome.scripting.executeScript`, autonomes (sans import ni variable
  extérieure). `remplir` s'exécute dans le monde de la page (`world: 'MAIN'`) pour pouvoir neutraliser
  `form.submit()` ; `lireLibelles` (lecture seule) dans le monde isolé de l'extension.
- `lib/` : logique pure et testée (hôtes, revalidation du plan, appels à l'API, messages, suivi).
- Tests : `npx vitest run tests/extension` depuis la racine de l'ERP. Les tests navigateur lancent Google Chrome sans
  fenêtre sur des copies locales des formulaires (`tests/extension/fixtures`) ; sans Chrome, ils se déclarent ignorés
  (`OPCO_TESTS_NAVIGATEUR=obligatoire` en fait un échec).
- API utilisée (voir `docs/opco/CONTRAT.md`, lot B) : `GET /api/opco/extension/moi`,
  `GET /api/opco/extension/plan?url=…`, `POST /api/opco/extension/etape`, avec `Authorization: Bearer <jeton>`.
