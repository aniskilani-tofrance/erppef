// Profil d'un organisme de formation : schéma, accès par chemin et validation.
// Portage de src/profil.js de l'outil opco-parleremploi. Fonctions pures, aucun accès fichier ni réseau.

import { z } from "zod";
import type { Profil, Statut } from "./types";

/**
 * Règle unique de l'identifiant d'un profil : lettres sans accent, chiffres, tirets et tirets bas ;
 * ni espace, ni point, ni barre oblique.
 */
export const MOTIF_ID_PROFIL = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
export const REGLE_ID_PROFIL = 'lettres sans accent, chiffres, tirets et tirets bas uniquement, sans espace ni point';

/** Vrai si la valeur peut servir d'identifiant de profil. */
export function idProfilValide(id: unknown): id is string {
  return typeof id === 'string' && MOTIF_ID_PROFIL.test(id);
}

/** Civilités attendues dans le profil : les formulaires ne connaissent que ces deux valeurs. */
export const CIVILITES = Object.freeze(['M.', 'Mme'] as const);

// Texte réduit à ses lettres et chiffres : sans accents, sans casse, sans espaces ni ponctuation courante.
function reduire(texte: unknown): string {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s\-_.'"’]/g, '');
}

/**
 * Ramène une civilité à « M. » ou « Mme » : les écritures usuelles (« M », « Mr », « Monsieur », « Mme. », « Madame »,
 * quelle que soit la casse) sont reconnues. Toute autre valeur donne null : l'outil ne devine pas.
 */
export function normaliserCivilite(valeur: unknown): 'M.' | 'Mme' | null {
  if (typeof valeur !== 'string') return null;
  const cle = reduire(valeur);
  if (cle === 'm' || cle === 'mr' || cle === 'monsieur') return 'M.';
  if (cle === 'mme' || cle === 'madame') return 'Mme';
  return null;
}

// ---------------------------------------------------------------------------
// Schéma du profil (zod)
// ---------------------------------------------------------------------------

const STATUTS_PROFIL = [
  'a-faire', 'en-cours', 'compte-cree', 'rattachement-demande', 'demande-envoyee',
  'attente-validation', 'attente-courrier', 'actif', 'sans-objet', 'bloque',
] as const satisfies readonly Statut[];

const texte = () => z.string().nullable().optional();
const booleen = () => z.boolean().nullable().optional();

/**
 * Schéma d'un profil : même forme que `profils/exemple.json` de l'outil. Tous les champs sont facultatifs
 * et peuvent valoir null (à compléter). Il ne contrôle que la forme : les règles métier (SIRET, e-mail…)
 * sont celles de `validerProfil`. Les clés inconnues sont retirées.
 */
export const profilSchema = z.object({
  id: texte(),
  organisme: z.object({
    denomination: texte(),
    formeJuridique: texte(),
    siren: texte(),
    siret: texte(),
    nda: texte(),
    naf: texte(),
    dateCreation: texte(),
    adresse: z.object({
      ligne1: texte(),
      codePostal: texte(),
      ville: texte(),
      departement: texte(),
      region: texte(),
    }).nullable().optional(),
    qualiopi: z.object({
      certifie: booleen(),
      categories: z.array(z.string()).nullable().optional(),
      valableJusquau: texte(),
      numeroCertificat: texte(),
      certificateur: texte(),
      valableDepuis: texte(),
    }).nullable().optional(),
    activites: z.object({
      formationContinue: booleen(),
      apprentissage: booleen(),
    }).nullable().optional(),
  }).nullable().optional(),
  representantLegal: z.object({
    civilite: texte(),
    prenom: texte(),
    nom: texte(),
    fonction: texte(),
  }).nullable().optional(),
  contact: z.object({
    civilite: texte(),
    prenom: texte(),
    nom: texte(),
    fonction: texte(),
    email: texte(),
    telephone: texte(),
  }).nullable().optional(),
  dejaFait: z.record(z.string(), z.object({
    statut: z.enum(STATUTS_PROFIL).nullable().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date attendue au format AAAA-MM-JJ').nullable().optional(),
    note: texte(),
  }).nullable()).nullable().optional(),
  sources: z.record(z.string(), z.string()).nullable().optional(),
});

// Le schéma et le type Profil (types.ts) décrivent la même forme : contrôle à la compilation, dans les deux sens.
type ProfilDuSchema = z.infer<typeof profilSchema>;
const _schemaVersType = (p: ProfilDuSchema): Profil => p;
const _typeVersSchema = (p: Profil): ProfilDuSchema => p;
void _schemaVersType;
void _typeVersSchema;

/** Profil vierge : toutes les rubriques présentes, toutes les valeurs à compléter. */
export function profilVide(): Profil {
  return {
    organisme: {
      denomination: null,
      formeJuridique: null,
      siren: null,
      siret: null,
      nda: null,
      naf: null,
      dateCreation: null,
      adresse: { ligne1: null, codePostal: null, ville: null, departement: null, region: null },
      qualiopi: {
        certifie: null,
        categories: [],
        valableJusquau: null,
        numeroCertificat: null,
        certificateur: null,
        valableDepuis: null,
      },
      activites: { formationContinue: null, apprentissage: null },
    },
    representantLegal: { civilite: null, prenom: null, nom: null, fonction: null },
    contact: { civilite: null, prenom: null, nom: null, fonction: null, email: null, telephone: null },
    dejaFait: {},
    sources: {},
  };
}

/** Libellés en français des chemins du profil (repris du tableau de bord de l'outil). */
export const LIBELLES_CHAMP: Readonly<Record<string, string>> = Object.freeze({
  'organisme.denomination': 'Dénomination de l’organisme',
  'organisme.siren': 'SIREN',
  'organisme.siret': 'SIRET',
  'organisme.nda': 'Numéro de déclaration d’activité (NDA)',
  'organisme.adresse.ligne1': 'Adresse du siège',
  'organisme.adresse.codePostal': 'Code postal du siège',
  'organisme.adresse.ville': 'Ville du siège',
  'organisme.adresse.departement': 'Département du siège',
  'organisme.adresse.region': 'Région du siège',
  'organisme.qualiopi.certifie': 'Certification Qualiopi',
  'organisme.qualiopi.categories': 'Catégories d’actions certifiées Qualiopi',
  'organisme.qualiopi.valableJusquau': 'Fin de validité du certificat Qualiopi',
  'organisme.activites.formationContinue': 'Activité de formation continue',
  'organisme.activites.apprentissage': 'Activité d’apprentissage',
  'representantLegal.civilite': 'Civilité du représentant légal',
  'representantLegal.prenom': 'Prénom du représentant légal',
  'representantLegal.nom': 'Nom du représentant légal',
  'representantLegal.fonction': 'Fonction du représentant légal',
  'contact.civilite': 'Civilité du contact',
  'contact.prenom': 'Prénom du contact',
  'contact.nom': 'Nom du contact',
  'contact.fonction': 'Fonction du contact',
  'contact.email': 'E-mail du contact',
  'contact.telephone': 'Téléphone du contact',
});

// ---------------------------------------------------------------------------
// Liste blanche des chemins du profil
// ---------------------------------------------------------------------------

/**
 * Rubriques du profil que l'outil a le droit de lire pour remplir un champ de formulaire ou une variable de modèle.
 * Règle unique : le plan de remplissage, le rendu des messages et le contrôle des adaptateurs passent tous par
 * `raisonCheminProfilInterdit`.
 */
export const RACINES_PROFIL_LISIBLES = Object.freeze(['organisme', 'representantLegal', 'contact'] as const);

const MOTIF_SEGMENT_CHEMIN = /^[A-Za-z][A-Za-z0-9_]*$/;
// À l'intérieur de ces rubriques, un nom qui évoque un mot de passe ou un secret reste interdit (comparé une fois réduit).
const MOTIF_NOM_SECRET = new RegExp(
  'password|passwd|pwd|motdepasse|mdp|passphrase|onetimecode|'
  + 'secret|pass|token|jeton|credential|codeacces|apikey|cleapi|^clef?s?$|^pin$|^otp$|^code$|cvv|iban',
);

/**
 * Raison (en français) pour laquelle un chemin du profil ne doit pas être lu par l'outil, ou null s'il est permis.
 * Permis : « rubrique.champ[.champ…] » dans organisme, representantLegal ou contact, sans nom évoquant un secret.
 */
export function raisonCheminProfilInterdit(chemin: unknown): string | null {
  if (typeof chemin !== 'string' || chemin === '') return 'chemin du profil mal formé';
  const segments = chemin.split('.');
  if (segments.length < 2 || !segments.every((segment) => MOTIF_SEGMENT_CHEMIN.test(segment))) return `chemin du profil mal formé : ${chemin}`;
  if (!(RACINES_PROFIL_LISIBLES as readonly string[]).includes(segments[0])) {
    return `chemin hors des rubriques du profil que l'outil a le droit de lire (${RACINES_PROFIL_LISIBLES.join(', ')}) : ${chemin}`;
  }
  if (segments.some((segment) => MOTIF_NOM_SECRET.test(reduire(segment)))) {
    return "source interdite : l'outil ne lit aucun mot de passe ni code secret";
  }
  return null;
}

/**
 * Vrai si le chemin désigne une donnée du profil que l'outil a le droit de lire :
 * rubriques organisme, representantLegal ou contact, sans nom évoquant un mot de passe ou un secret.
 */
export function cheminProfilAutorise(chemin: unknown): chemin is string {
  return raisonCheminProfilInterdit(chemin) === null;
}

// ---------------------------------------------------------------------------
// Erreurs de syntaxe JSON expliquées en français (import d'un profil saisi à la main)
// ---------------------------------------------------------------------------

const MOTIF_LITTERAL_JSON = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;

class FauteJson extends Error {
  position: number;
  constructor(position: number, explication: string) {
    super(explication);
    this.position = position;
  }
}

/**
 * Cherche la première faute de syntaxe d'un texte JSON.
 * JSON.parse ne donne pas toujours la position et s'exprime en anglais : ce petit lecteur strict
 * renvoie la ligne, la colonne et une explication en français. Renvoie null si le texte est valide.
 */
export function localiserErreurJson(texte: unknown): { ligne: number; colonne: number; explication: string } | null {
  const source = String(texte ?? '').replace(/^﻿/, '');
  const fin = source.length;
  let i = 0;
  let finValeur = 0; // position juste après la dernière valeur lue : c'est là qu'une virgule oubliée manque

  const blancs = () => { while (i < fin && ' \t\r\n'.includes(source[i])) i += 1; };

  function chaine() {
    const debut = i;
    i += 1;
    for (;;) {
      if (i >= fin) throw new FauteJson(debut, 'il manque le guillemet fermant');
      const c = source[i];
      if (c === '"') { i += 1; return; }
      if (c === '\n' || c === '\r') throw new FauteJson(debut, 'il manque le guillemet fermant avant la fin de la ligne');
      if (c < ' ') throw new FauteJson(i, 'caractère invisible interdit dans un texte (tabulation ?)');
      if (c === '\\') {
        const suivant = source[i + 1];
        if (suivant === 'u' && /^[0-9a-fA-F]{4}$/.test(source.slice(i + 2, i + 6))) i += 6;
        else if (suivant !== undefined && '"\\/bfnrt'.includes(suivant)) i += 2;
        else throw new FauteJson(i, 'barre oblique inversée « \\ » mal employée (écrivez « \\\\ » pour en obtenir une)');
      } else {
        i += 1;
      }
    }
  }

  function valeur() {
    blancs();
    if (i >= fin) throw new FauteJson(i, 'le fichier s\'arrête trop tôt (il manque une valeur ou une accolade fermante « } »)');
    const c = source[i];
    if (c === '{') objet();
    else if (c === '[') liste();
    else if (c === '"') chaine();
    else {
      MOTIF_LITTERAL_JSON.lastIndex = i;
      const trouve = MOTIF_LITTERAL_JSON.exec(source);
      const apres = trouve ? source[i + trouve[0].length] : undefined;
      if (!trouve || (apres !== undefined && !' \t\r\n,}]'.includes(apres))) {
        if (c === ',' || c === '}' || c === ']') throw new FauteJson(i, 'il manque une valeur avant « ' + c + ' »');
        if (c === '\'') throw new FauteJson(i, 'un texte s\'écrit entre guillemets doubles « " », pas entre apostrophes');
        throw new FauteJson(i, 'valeur non reconnue : un texte s\'écrit entre guillemets, par exemple "Camille" (seuls les nombres, true, false et null s\'en passent)');
      }
      i += trouve[0].length;
    }
    finValeur = i;
  }

  function suite(fermant: string, nomDuBloc: string): boolean {
    // Après une valeur : une virgule (et un autre élément) ou la fermeture du bloc.
    blancs();
    if (i < fin && source[i] === ',') {
      const virgule = i;
      i += 1;
      blancs();
      if (i < fin && source[i] === fermant) throw new FauteJson(virgule, 'virgule en trop avant « ' + fermant + ' » (la dernière ligne d\'un bloc ne finit pas par une virgule)');
      return true;
    }
    if (i < fin && source[i] === fermant) { i += 1; return false; }
    if (i >= fin) throw new FauteJson(finValeur, 'il manque « ' + fermant + ' » pour fermer ' + nomDuBloc);
    throw new FauteJson(finValeur, 'il manque sans doute une virgule ici, à la fin de la ligne (ou « ' + fermant + ' » pour fermer ' + nomDuBloc + ')');
  }

  function objet() {
    i += 1;
    blancs();
    if (i < fin && source[i] === '}') { i += 1; return; }
    for (;;) {
      blancs();
      if (i >= fin) throw new FauteJson(i, 'le fichier s\'arrête trop tôt (il manque une accolade fermante « } »)');
      if (source[i] !== '"') throw new FauteJson(i, 'un nom de champ entre guillemets est attendu ici, par exemple "prenom"');
      chaine();
      blancs();
      if (i >= fin || source[i] !== ':') throw new FauteJson(i, 'il manque « : » entre le nom du champ et sa valeur');
      i += 1;
      valeur();
      if (!suite('}', 'le bloc')) return;
    }
  }

  function liste() {
    i += 1;
    blancs();
    if (i < fin && source[i] === ']') { i += 1; return; }
    for (;;) {
      valeur();
      if (!suite(']', 'la liste')) return;
    }
  }

  try {
    valeur();
    blancs();
    if (i < fin) throw new FauteJson(i, 'du texte en trop après la fin du fichier (accolade « } » en trop ?)');
    return null;
  } catch (faute) {
    if (!(faute instanceof FauteJson)) throw faute;
    const avant = source.slice(0, faute.position);
    const ligne = avant.split('\n').length;
    const colonne = faute.position - (avant.lastIndexOf('\n') + 1) + 1;
    return { ligne, colonne, explication: faute.message };
  }
}

/**
 * Explique en français pourquoi un texte n'est pas du JSON valide : « ligne 34, colonne 5 : … ».
 * Ne reprend jamais le message (en anglais) de JSON.parse.
 */
export function expliquerErreurJson(texte: unknown): string {
  const faute = localiserErreurJson(texte);
  if (!faute) return 'syntaxe incorrecte, à un endroit que l\'outil n\'a pas su situer';
  return `ligne ${faute.ligne}, colonne ${faute.colonne} : ${faute.explication}`;
}

// ---------------------------------------------------------------------------
// Lecture et contrôles
// ---------------------------------------------------------------------------

/**
 * Lit une valeur du profil par chemin pointé : lire(profil, 'contact.prenom').
 * Renvoie undefined si le chemin n'existe pas ou si la valeur est null. Ne remonte jamais le prototype.
 */
export function lire(profil: unknown, chemin: unknown): unknown {
  if (typeof chemin !== 'string' || chemin === '') return undefined;
  let courant: unknown = profil;
  for (const cle of chemin.split('.')) {
    if (courant === null || typeof courant !== 'object') return undefined;
    if (!Object.hasOwn(courant, cle)) return undefined;
    courant = (courant as Record<string, unknown>)[cle];
  }
  return courant === null ? undefined : courant;
}

// Clé de Luhn : en partant de la droite, un chiffre sur deux est doublé ; la somme doit être un multiple de 10.
function luhnValide(chiffres: string): boolean {
  let somme = 0;
  let doubler = false;
  for (let i = chiffres.length - 1; i >= 0; i -= 1) {
    let n = chiffres.charCodeAt(i) - 48;
    if (doubler) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    somme += n;
    doubler = !doubler;
  }
  return somme % 10 === 0;
}

/**
 * SIRET : chaîne d'exactement 14 chiffres (sans espace) dont la clé de Luhn est juste.
 * Une suite de zéros passe la clé de Luhn mais n'est le numéro de personne : elle est refusée.
 */
export function siretValide(siret: unknown): siret is string {
  return typeof siret === 'string' && /^\d{14}$/.test(siret) && !/^0+$/.test(siret) && luhnValide(siret);
}

/** SIREN : chaîne d'exactement 9 chiffres (sans espace) dont la clé de Luhn est juste ; une suite de zéros est refusée. */
export function sirenValide(siren: unknown): siren is string {
  return typeof siren === 'string' && /^\d{9}$/.test(siren) && !/^0+$/.test(siren) && luhnValide(siren);
}

/** Numéro de déclaration d'activité : 11 chiffres, espaces tolérés. */
export function ndaValide(nda: unknown): boolean {
  return typeof nda === 'string' && /^\d{11}$/.test(nda.replace(/\s+/g, ''));
}

const MOTIF_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Parties locales génériques (boîtes partagées), comparées sans accent ni casse.
const LOCAUX_GENERIQUES = new Set([
  'contact', 'contacts', 'info', 'infos', 'information', 'informations', 'formation', 'formations',
  'admin', 'administration', 'administratif', 'administrateur', 'accueil', 'bonjour', 'hello',
  'direction', 'secretariat', 'compta', 'comptabilite', 'facturation', 'facture', 'factures',
  'gestion', 'commercial', 'commerciale', 'vente', 'ventes', 'support', 'aide', 'sav', 'rh',
  'recrutement', 'inscription', 'inscriptions', 'noreply', 'no-reply', 'nepasrepondre',
  'webmaster', 'postmaster', 'bureau', 'equipe', 'team', 'service', 'services', 'office',
  'mail', 'email', 'courrier', 'pedagogie', 'qualite', 'opco',
]);

function emailBienForme(email: unknown): email is string {
  return typeof email === 'string' && MOTIF_EMAIL.test(email.trim());
}

/**
 * Vrai si l'adresse semble appartenir à une personne ; faux pour contact@, info@, formation@, admin@, etc.
 * Faux aussi pour une adresse absente ou mal formée.
 */
export function emailNominatif(email: unknown): boolean {
  if (!emailBienForme(email)) return false;
  const local = email.trim().split('@')[0].split('+')[0]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  if (local === '') return false;
  if (LOCAUX_GENERIQUES.has(local)) return false;
  // « contact.formation@ » ou « info-admin@ » : tous les morceaux sont génériques.
  const morceaux = local.split(/[._-]+/).filter(Boolean);
  if (morceaux.length > 0 && morceaux.every((m) => LOCAUX_GENERIQUES.has(m))) return false;
  return true;
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
}

function estVide(valeur: unknown): boolean {
  if (valeur === undefined || valeur === null) return true;
  if (typeof valeur === 'string') return valeur.trim() === '';
  if (Array.isArray(valeur)) return valeur.length === 0;
  return false;
}

/**
 * Contrôle un profil.
 * Erreurs : SIRET ou SIREN invalide, SIREN qui n'est pas le début du SIRET, e-mail absent ou mal formé.
 * Avertissements : NDA absent (ou mal formé), e-mail non nominatif, Qualiopi non certifié, téléphone absent,
 * civilité (contact et représentant légal) que normaliserCivilite ne ramène ni à « M. » ni à « Mme ».
 */
export function validerProfil(profil: unknown): { erreurs: string[]; avertissements: string[] } {
  const erreurs: string[] = [];
  const avertissements: string[] = [];

  if (!estObjet(profil)) {
    erreurs.push('Le profil est absent ou n\'est pas un objet.');
    return { erreurs, avertissements };
  }

  const siret = lire(profil, 'organisme.siret');
  const siren = lire(profil, 'organisme.siren');
  const nda = lire(profil, 'organisme.nda');
  const email = lire(profil, 'contact.email');
  const telephone = lire(profil, 'contact.telephone');

  if (estVide(siret)) {
    erreurs.push('SIRET absent (organisme.siret).');
  } else if (!siretValide(siret)) {
    erreurs.push(`SIRET invalide (organisme.siret) : « ${String(siret)} ». Attendu : 14 chiffres sans espace, entre guillemets, avec une clé de contrôle juste.`);
  }

  if (estVide(siren)) {
    erreurs.push('SIREN absent (organisme.siren).');
  } else if (!sirenValide(siren)) {
    erreurs.push(`SIREN invalide (organisme.siren) : « ${String(siren)} ». Attendu : 9 chiffres sans espace, entre guillemets, avec une clé de contrôle juste.`);
  }

  if (typeof siret === 'string' && typeof siren === 'string' && siret !== '' && siren !== '' && !siret.startsWith(siren)) {
    erreurs.push(`Le SIREN « ${siren} » ne correspond pas aux 9 premiers chiffres du SIRET « ${siret} ».`);
  }

  if (estVide(email)) {
    erreurs.push('E-mail du contact absent (contact.email).');
  } else if (!emailBienForme(email)) {
    erreurs.push(`E-mail du contact mal formé (contact.email) : « ${String(email)} ».`);
  } else if (!emailNominatif(email)) {
    avertissements.push(`E-mail non nominatif (contact.email) : « ${email} ». Certains OPCO refusent les adresses génériques.`);
  }

  if (estVide(nda)) {
    avertissements.push('Numéro de déclaration d\'activité absent (organisme.nda).');
  } else if (!ndaValide(nda)) {
    avertissements.push(`Numéro de déclaration d'activité mal formé (organisme.nda) : « ${String(nda)} ». Attendu : 11 chiffres.`);
  }

  if (lire(profil, 'organisme.qualiopi.certifie') !== true) {
    avertissements.push('Qualiopi non certifié (organisme.qualiopi.certifie) : la certification conditionne tout financement par un OPCO.');
  }

  if (estVide(telephone)) {
    avertissements.push('Téléphone du contact absent (contact.telephone).');
  }

  // Civilité : les formulaires ne connaissent que « M. » et « Mme ». Les écritures usuelles sont ramenées à l'une
  // des deux par normaliserCivilite : elles ne sont pas signalées. Une civilité absente figure dans les champs à compléter.
  for (const [chemin, qui] of [['contact.civilite', 'du contact'], ['representantLegal.civilite', 'du représentant légal']]) {
    const civilite = lire(profil, chemin);
    if (estVide(civilite) || normaliserCivilite(civilite) !== null) continue;
    avertissements.push(
      `Civilité ${qui} non reconnue (${chemin}) : « ${String(civilite)} ». Écrivez "M." ou "Mme" : `
      + 'avec une autre écriture, la civilité ne sera cochée dans aucun formulaire.',
    );
  }

  return { erreurs, avertissements };
}

/**
 * Parmi les chemins demandés, renvoie ceux qui sont absents, null ou vides
 * (chaîne vide ou faite d'espaces, tableau vide). false et 0 ne sont pas vides.
 */
export function champsManquants(profil: unknown, chemins: unknown): string[] {
  const manquants: string[] = [];
  if (!Array.isArray(chemins)) return manquants;
  for (const chemin of chemins) {
    if (typeof chemin !== 'string' || chemin === '') continue;
    if (estVide(lire(profil, chemin)) && !manquants.includes(chemin)) manquants.push(chemin);
  }
  return manquants;
}
