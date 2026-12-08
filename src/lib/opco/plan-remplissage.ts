// Plan de remplissage d'un formulaire OPCO : partie pure de src/assistant.js de l'outil opco-parleremploi,
// plus ce dont l'extension Chrome a besoin (trouver l'étape d'une page, plan au format de l'API).
//
// Règles de sécurité appliquées ici (docs/opco/CONTRAT.md) : jamais de mot de passe, jamais de CAPTCHA, jamais de case
// de consentement, jamais de bouton d'envoi ; remplissage limité aux hôtes autorisés de l'étape ; seules les rubriques
// organisme, representantLegal et contact du profil sont lues.

import { prochaineEtape } from "./etat";
import { rendreMessage as rendreMessageParDefaut, type Modeles } from "./messages";
import { cheminProfilAutorise, normaliserCivilite, raisonCheminProfilInterdit as raisonCheminInterdit } from "./profil";
import type { Action, Adaptateur, Declencheur, Etape, Etat, PlanExtension, PlanRemplissage, TypeChamp } from "./types";

const TYPES_PERMIS = new Set<unknown>(['texte', 'select', 'select-prefixe', 'radio']);
const HOTES_LOCAUX = ['127.0.0.1', 'localhost', '[::1]'];

// Motifs recherchés dans un sélecteur ou un identifiant, après normalisation
// (minuscules, sans accents, sans espaces ni tirets ni guillemets).
const MOTIF_MOT_DE_PASSE = 'password|passwd|pwd|motdepasse|mdp|passphrase|onetimecode';
const MOTIF_CAPTCHA = 'captcha|turnstile|sitekey|robot';
const MOTIF_CONSENTEMENT = 'cgu|cgv|cgg|rgpd|gdpr|consent|accept|agree|conditions|terms|privac|confidentialit|optin|validation|checkbox|caseacocher';
const MOTIF_ENVOI = 'submit|button|btn|bouton|envoyer|envoi|soumettre|soumission|valider|send';
const MOTIF_NON_MODIFIABLE = 'type=hidden|type=file|type=image|type=reset';
// Libellés de boutons d'envoi relevés (reconnaissance.json) ou usuels : jamais utilisés comme déclencheur.
const MOTIF_NOM_ENVOI =
  'envoyer|envoi|soumettre|soumission|submit|valid|inscription|sinscrire|inscris|continuer|poursuivre|suivant|confirm|accepte|approuve|autoris|' +
  'enregistrer|terminer|finaliser|transmettre|deposer|payer|connecter|connexion|creer|^ok$';

const RE_MOT_DE_PASSE = new RegExp(MOTIF_MOT_DE_PASSE);
const RE_CAPTCHA = new RegExp(MOTIF_CAPTCHA);
const RE_CONSENTEMENT = new RegExp(MOTIF_CONSENTEMENT);
const RE_ENVOI = new RegExp(MOTIF_ENVOI);
const RE_NON_MODIFIABLE = new RegExp(MOTIF_NON_MODIFIABLE);
const RE_NOM_ENVOI = new RegExp(MOTIF_NOM_ENVOI);

function normaliser(texte: unknown): string {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s\-_.'"’]/g, '');
}

function estVide(valeur: unknown): boolean {
  return valeur === undefined || valeur === null || (typeof valeur === 'string' && valeur.trim() === '');
}

function lireChemin(objet: unknown, chemin: string): unknown {
  let courant: unknown = objet;
  for (const cle of String(chemin).split('.')) {
    if (courant === null || typeof courant !== 'object' || !Object.hasOwn(courant, cle)) return undefined;
    courant = (courant as Record<string, unknown>)[cle];
  }
  return courant;
}

// Liste blanche des chemins du profil : règle unique de profil.ts, réexportée ici comme dans l'outil.
export { cheminProfilAutorise };

/**
 * Vrai si le nom d'un bouton ressemble à un envoi, une validation, une acceptation ou une connexion :
 * un tel bouton n'est jamais utilisé comme déclencheur.
 */
export function nomRessembleAUnEnvoi(nom: unknown): boolean {
  const n = normaliser(nom);
  return RE_NOM_ENVOI.test(n) || RE_MOT_DE_PASSE.test(n) || RE_CAPTCHA.test(n);
}

function normaliserHotes(hotesAutorises: unknown): string[] {
  if (!Array.isArray(hotesAutorises)) return [];
  return hotesAutorises
    .filter((hote): hote is string => typeof hote === 'string')
    .map((hote) => hote.trim().toLowerCase())
    .filter((hote) => hote !== '');
}

// Raison (en français) pour laquelle un champ ne doit pas être touché, ou null s'il est permis.
function raisonInterdiction(champ: unknown): string | null {
  if (champ === null || typeof champ !== 'object') return 'champ mal formé';
  const { selecteur, type } = champ as { selecteur?: unknown; type?: unknown };
  if (typeof selecteur !== 'string' || selecteur.trim() === '') return 'sélecteur absent';

  const brut = selecteur.toLowerCase();
  const cibles = [normaliser(selecteur), normaliser(type)];
  if (cibles.some((c) => RE_MOT_DE_PASSE.test(c))) return "mot de passe : à saisir par vous, l'outil n'y touche jamais";
  if (cibles.some((c) => RE_CAPTCHA.test(c))) return 'CAPTCHA : à passer par vous';
  if (cibles.some((c) => RE_CONSENTEMENT.test(c))) return 'case de consentement ou de validation : à cocher par vous';
  if (cibles.some((c) => RE_ENVOI.test(c))) return "bouton d'envoi : à cliquer par vous";
  if (cibles.some((c) => RE_NON_MODIFIABLE.test(c))) return "élément que l'outil ne modifie pas";
  if (brut.includes('>>') || brut.includes('internal:') || /frame/.test(brut)) return "élément dans un cadre : l'outil n'y entre pas";
  if (!TYPES_PERMIS.has(type)) return `type de champ non pris en charge : ${String(type)}`;
  return null;
}

/**
 * Vrai si le champ vise un mot de passe, un CAPTCHA, une case de consentement ou de CGU, ou un bouton d'envoi.
 * Liste blanche : tout type autre que texte, select, select-prefixe ou radio est aussi interdit.
 */
export function estChampInterdit(champ: unknown): boolean {
  return raisonInterdiction(champ) !== null;
}

/**
 * Vrai si l'URL est en http(s) et que son nom d'hôte est exactement l'un des hôtes autorisés.
 * Aucun joker, aucun sous-domaine implicite, aucun identifiant dans l'adresse.
 */
export function hoteAutorise(url: unknown, hotesAutorises: unknown): boolean {
  const hotes = normaliserHotes(hotesAutorises);
  if (hotes.length === 0) return false;
  let cible: URL;
  try {
    cible = new URL(String(url));
  } catch {
    return false;
  }
  if (cible.protocol !== 'https:' && cible.protocol !== 'http:') return false;
  if (cible.username !== '' || cible.password !== '') return false;
  return hotes.includes(cible.hostname.toLowerCase());
}

function hoteDe(url: unknown): string {
  try {
    return new URL(String(url)).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Raison pour laquelle une page ne doit pas être remplie, ou null : hôte hors liste blanche,
 * ou connexion non chiffrée (http) hors boucle locale.
 */
export function raisonPageRefusee(url: unknown, hotes: unknown): string | null {
  if (!hoteAutorise(url, hotes)) {
    const hote = hoteDe(url);
    return `hôte non autorisé : ${hote || String(url)}`;
  }
  const cible = new URL(String(url));
  if (cible.protocol !== 'https:' && !HOTES_LOCAUX.includes(cible.hostname.toLowerCase())) {
    return `connexion non chiffrée vers ${cible.hostname}`;
  }
  return null;
}

/** Fonction de rendu d'un modèle de message (remplaçable dans les tests). */
export type RenduMessage = (modeleId: string, profil: unknown, modeles?: Modeles) => { corps?: unknown; manquants?: unknown } | null | undefined;

/**
 * PURE. Calcule ce qui sera rempli, sans toucher à aucun navigateur.
 * → { actions: [{ selecteur, type, valeur }], ignores: [{ selecteur, raison }], manquants: string[], aFaireParVous: string[] }
 * Un champ sans valeur va dans manquants et n'est pas rempli ; un champ interdit va dans ignores.
 * Options : `modeles` (modèles de messages, par défaut ceux livrés) et `rendreMessage` (remplace celui de messages.ts).
 */
export function planRemplissage(
  etape: Partial<Etape> | { formulaire?: unknown } | null | undefined,
  profil: unknown,
  { modeles, rendreMessage }: { modeles?: Modeles; rendreMessage?: RenduMessage } = {},
): PlanRemplissage {
  const plan: PlanRemplissage = { actions: [], ignores: [], manquants: [], aFaireParVous: [] };
  const formulaire = (etape as { formulaire?: unknown } | null | undefined)?.formulaire;
  if (formulaire === null || typeof formulaire !== 'object') return plan;
  const { aFaireParVous, champs } = formulaire as { aFaireParVous?: unknown; champs?: unknown };

  if (Array.isArray(aFaireParVous)) {
    plan.aFaireParVous = aFaireParVous.filter((t): t is string => typeof t === 'string' && t.trim() !== '');
  }
  const noterManquant = (chemin: unknown) => {
    if (typeof chemin === 'string' && chemin !== '' && !plan.manquants.includes(chemin)) plan.manquants.push(chemin);
  };
  const rendu: RenduMessage = typeof rendreMessage === 'function'
    ? rendreMessage
    : (id, p, m) => rendreMessageParDefaut(id, p, m);

  for (const brut of Array.isArray(champs) ? champs : []) {
    const champ = brut as Record<string, unknown> | null | undefined;
    const selecteur = typeof champ?.selecteur === 'string' ? champ.selecteur : '';
    const ignorer = (raison: string) => plan.ignores.push({ selecteur, raison });

    const interdit = raisonInterdiction(champ);
    if (interdit || !champ) {
      ignorer(interdit ?? 'champ mal formé');
      continue;
    }
    const type = champ.type as TypeChamp;

    if (champ.si !== undefined) {
      const si = champ.si as { chemin?: unknown; egal?: unknown } | null;
      const chemin = si?.chemin;
      if (typeof chemin !== 'string' || chemin === '') {
        ignorer('condition « si » mal formée');
        continue;
      }
      const cheminRefuse = raisonCheminInterdit(chemin);
      if (cheminRefuse) {
        ignorer(`condition « si » : ${cheminRefuse}`);
        continue;
      }
      const constate = lireChemin(profil, chemin);
      if (estVide(constate)) {
        noterManquant(chemin);
        continue;
      }
      // Civilité : quand la valeur attendue en est une (« M. », « Mme »), les écritures usuelles du profil
      // valent la même chose. Toute autre condition est comparée à la lettre.
      const attendu = String(si?.egal).trim();
      const civiliteAttendue = normaliserCivilite(attendu);
      const remplie = civiliteAttendue !== null
        ? normaliserCivilite(String(constate)) === civiliteAttendue
        : String(constate).trim() === attendu;
      if (!remplie) {
        ignorer(`condition non remplie (${chemin} ≠ « ${String(si?.egal)} »)`);
        continue;
      }
    }

    if (type === 'radio') {
      plan.actions.push({ selecteur, type: 'radio', valeur: true });
      continue;
    }

    let valeur: unknown;
    if (champ.source !== undefined) {
      if (typeof champ.source !== 'string' || champ.source === '') {
        ignorer('source mal formée');
        continue;
      }
      const sourceRefusee = raisonCheminInterdit(champ.source);
      if (sourceRefusee) {
        ignorer(sourceRefusee);
        continue;
      }
      valeur = lireChemin(profil, champ.source);
      if (estVide(valeur)) {
        noterManquant(champ.source);
        continue;
      }
      // Espaces de début et de fin (copier-coller dans le profil) : jamais saisis dans un formulaire.
      if (typeof valeur === 'string') valeur = valeur.trim();
    } else if (champ.valeur !== undefined) {
      valeur = champ.valeur;
      if (estVide(valeur)) {
        ignorer('valeur vide');
        continue;
      }
      if (typeof valeur === 'string') valeur = valeur.trim();
    } else if (champ.message !== undefined) {
      let message;
      try {
        message = rendu(String(champ.message), profil, modeles);
      } catch (erreur) {
        ignorer(`modèle de message « ${String(champ.message)} » illisible : ${(erreur as Error)?.message ?? String(erreur)}`);
        continue;
      }
      for (const chemin of Array.isArray(message?.manquants) ? message.manquants : []) noterManquant(chemin);
      valeur = message?.corps;
      if (estVide(valeur)) {
        ignorer(`modèle de message « ${String(champ.message)} » vide`);
        continue;
      }
    } else {
      ignorer('aucune valeur prévue pour ce champ');
      continue;
    }

    if (typeof valeur === 'number' || typeof valeur === 'boolean') valeur = String(valeur);
    if (typeof valeur !== 'string') {
      ignorer("la valeur n'est pas un texte");
      continue;
    }
    plan.actions.push({ selecteur, type, valeur });
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Extension Chrome
// ---------------------------------------------------------------------------

function pageAutoriseePour(etape: Etape, url: unknown): boolean {
  return !!etape.formulaire && raisonPageRefusee(url, etape.formulaire.hotesAutorises) === null;
}

/**
 * Étape à remplir pour la page ouverte à `url`, ou null si aucun formulaire connu ne correspond.
 * L'OPCO retenu est le premier (dans l'ordre des adaptateurs) dont une étape à formulaire autorise l'hôte de l'adresse.
 * On préfère sa prochaine étape non faite si elle porte un formulaire pour cet hôte, sinon sa première étape à
 * formulaire pour cet hôte. L'adresse doit être en https (http seulement en boucle locale), sans identifiants.
 */
export function etapePourUrl(
  etat: Etat | null | undefined,
  adaptateurs: readonly Adaptateur[],
  url: unknown,
): { adaptateur: Adaptateur; etape: Etape } | null {
  for (const adaptateur of adaptateurs ?? []) {
    const correspondantes = (adaptateur.etapes ?? []).filter((e) => pageAutoriseePour(e, url));
    if (correspondantes.length === 0) continue;
    const prochaine = prochaineEtape(etat, adaptateur);
    if (prochaine && pageAutoriseePour(prochaine, url)) return { adaptateur, etape: prochaine };
    return { adaptateur, etape: correspondantes[0] };
  }
  return null;
}

/**
 * Plan au format de l'API de l'extension (`GET /api/opco/extension/plan`, sans `ok`), ou null si l'étape n'a pas
 * de formulaire. Construit à partir de `planRemplissage` ; par précaution, chaque action est contrôlée de nouveau
 * (aucun mot de passe, CAPTCHA, case ou bouton d'envoi) et un déclencheur qui ressemble à un envoi n'est pas transmis.
 */
export function planPourExtension(
  adaptateur: Pick<Adaptateur, 'id' | 'nom'>,
  etape: Etape,
  profil: unknown,
  options: { modeles?: Modeles; rendreMessage?: RenduMessage } = {},
): PlanExtension | null {
  const formulaire = etape?.formulaire;
  if (!formulaire || typeof formulaire !== 'object') return null;
  const plan = planRemplissage(etape, profil, options);
  const actions: Action[] = plan.actions
    .filter((action) => !estChampInterdit({ selecteur: action.selecteur, type: action.type }))
    .map((action) => ({ selecteur: action.selecteur, type: action.type, valeur: action.valeur }));
  const declencheur: Declencheur | null = formulaire.declencheur
    && (formulaire.declencheur.role === 'button' || formulaire.declencheur.role === 'link')
    && typeof formulaire.declencheur.nom === 'string'
    && formulaire.declencheur.nom.trim() !== ''
    && !nomRessembleAUnEnvoi(formulaire.declencheur.nom)
    ? { role: formulaire.declencheur.role, nom: formulaire.declencheur.nom }
    : null;
  return {
    opco: { id: adaptateur.id, nom: adaptateur.nom },
    etape: { id: etape.id, titre: etape.titre },
    hotesAutorises: normaliserHotes(formulaire.hotesAutorises),
    captcha: formulaire.captcha === true,
    declencheur,
    actions,
    aFaireParVous: plan.aFaireParVous,
    manquants: plan.manquants,
  };
}
