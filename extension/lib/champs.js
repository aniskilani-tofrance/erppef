// Règles sur les champs et les déclencheurs, reprises à l'identique de l'outil opco-auto (src/assistant.js).
// Logique pure, sans accès au navigateur : utilisée par le popup pour revalider le plan reçu de l'ERP
// avant toute injection dans la page. Le script injecté (remplir.js) refait les mêmes contrôles dans la page,
// sur l'élément réel, avec ses propres copies de ces motifs (il ne peut rien importer) ; un test vérifie
// que les deux copies sont identiques.

export const TYPES_PERMIS = Object.freeze(['texte', 'select', 'select-prefixe', 'radio']);
export const ROLES_DECLENCHEUR = Object.freeze(['button', 'link']);

// Motifs recherchés dans un sélecteur ou un identifiant, après normalisation
// (minuscules, sans accents, sans espaces ni tirets ni guillemets).
export const MOTIF_MOT_DE_PASSE = 'password|passwd|pwd|motdepasse|mdp|passphrase|onetimecode';
export const MOTIF_CAPTCHA = 'captcha|turnstile|sitekey|robot';
export const MOTIF_CONSENTEMENT =
  'cgu|cgv|cgg|rgpd|gdpr|consent|accept|agree|conditions|terms|privac|confidentialit|optin|validation|checkbox|caseacocher';
export const MOTIF_ENVOI = 'submit|button|btn|bouton|envoyer|envoi|soumettre|soumission|valider|send';
export const MOTIF_ENVOI_IDENTITE = 'submit|envoyer|envoi|soumettre|soumission|valider|send';
export const MOTIF_NON_MODIFIABLE = 'type=hidden|type=file|type=image|type=reset';
// Libellés de boutons d'envoi relevés ou usuels : jamais utilisés comme déclencheur.
// Premier filtre seulement : la vraie protection est structurelle, dans la page (voir remplir.js).
export const MOTIF_NOM_ENVOI =
  'envoyer|envoi|soumettre|soumission|submit|valid|inscription|sinscrire|inscris|continuer|poursuivre|suivant|confirm|accepte|approuve|autoris|' +
  'enregistrer|terminer|finaliser|transmettre|deposer|payer|connecter|connexion|creer|^ok$';

const RE_MOT_DE_PASSE = new RegExp(MOTIF_MOT_DE_PASSE);
const RE_CAPTCHA = new RegExp(MOTIF_CAPTCHA);
const RE_CONSENTEMENT = new RegExp(MOTIF_CONSENTEMENT);
const RE_ENVOI = new RegExp(MOTIF_ENVOI);
const RE_NON_MODIFIABLE = new RegExp(MOTIF_NON_MODIFIABLE);
const RE_NOM_ENVOI = new RegExp(MOTIF_NOM_ENVOI);

/** Minuscules, sans accents, sans espaces, tirets, points, guillemets ni apostrophes. */
export function normaliser(texte) {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s\-_.'"’]/g, '');
}

/**
 * Raison (en français) pour laquelle un champ décrit par le plan ne doit pas être touché, ou null s'il est permis.
 * Même logique que `raisonInterdiction` de l'outil : mot de passe, CAPTCHA, consentement, envoi, élément non modifiable,
 * cadre, puis liste blanche des types.
 */
export function raisonInterdiction(champ) {
  if (champ === null || typeof champ !== 'object') return 'champ mal formé';
  const { selecteur, type } = champ;
  if (typeof selecteur !== 'string' || selecteur.trim() === '') return 'sélecteur absent';

  const brut = selecteur.toLowerCase();
  const cibles = [normaliser(selecteur), normaliser(type)];
  if (cibles.some((c) => RE_MOT_DE_PASSE.test(c))) return "mot de passe : à saisir par vous, l'extension n'y touche jamais";
  if (cibles.some((c) => RE_CAPTCHA.test(c))) return 'CAPTCHA : à passer par vous';
  if (cibles.some((c) => RE_CONSENTEMENT.test(c))) return 'case de consentement ou de validation : à cocher par vous';
  if (cibles.some((c) => RE_ENVOI.test(c))) return "bouton d'envoi : à cliquer par vous";
  if (cibles.some((c) => RE_NON_MODIFIABLE.test(c))) return "élément que l'extension ne modifie pas";
  if (brut.includes('>>') || brut.includes('internal:') || /frame/.test(brut)) return "élément dans un cadre : l'extension n'y entre pas";
  if (!TYPES_PERMIS.includes(type)) return `type de champ non pris en charge : ${String(type)}`;
  return null;
}

/**
 * Vrai si le champ vise un mot de passe, un CAPTCHA, une case de consentement ou de CGU, ou un bouton d'envoi.
 * Liste blanche : tout type autre que texte, select, select-prefixe ou radio est aussi interdit.
 */
export function estChampInterdit(champ) {
  return raisonInterdiction(champ) !== null;
}

/**
 * Vrai si le nom d'un bouton ressemble à un envoi, une validation, une acceptation ou une connexion :
 * un tel bouton n'est jamais utilisé comme déclencheur.
 */
export function nomRessembleAUnEnvoi(nom) {
  const n = normaliser(nom);
  return RE_NOM_ENVOI.test(n) || RE_MOT_DE_PASSE.test(n) || RE_CAPTCHA.test(n);
}

/** Raison pour laquelle un déclencheur décrit par le plan est refusé d'avance, ou null. */
export function raisonDeclencheurRefuse(declencheur) {
  if (declencheur === null || typeof declencheur !== 'object') return 'déclencheur mal décrit';
  const { role, nom } = declencheur;
  if (typeof nom !== 'string' || nom.trim() === '' || !ROLES_DECLENCHEUR.includes(role)) {
    return 'déclencheur mal décrit (rôle « button » ou « link » et nom attendus)';
  }
  if (nom.length > 200) return 'nom de déclencheur trop long';
  if (nomRessembleAUnEnvoi(nom)) return `« ${nom} » ressemble à un bouton d'envoi, de validation ou de connexion`;
  return null;
}
