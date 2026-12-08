// Modèles de messages : rendu des variables et préparation des demandes et des relances.
// Portage de src/messages.js de l'outil opco-parleremploi. Ce module ne fait que préparer du texte :
// il n'envoie rien, n'appelle aucun réseau, ne lit ni fichier ni horloge (toute date est passée en variable).
//
// Sens des imports : plan-remplissage.ts et adaptateurs/index.ts chargent ce module ; il n'importe que profil.ts.

import { MODELES } from "./modeles";
import { cheminProfilAutorise } from "./profil";
import type { Adaptateur, Applicabilite, Canal, Etape, ProfilLu } from "./types";

const MOTIF_VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
// Ce qui reste d'accolades dans le texte d'un modèle une fois les marqueurs valides retirés :
// « {{contact.prenom} », « {contact.nom}} », « { » ou « } » isolés. Jamais sur plusieurs lignes.
const MOTIF_ACCOLADES_RESTANTES = /\{+[^{}\n]*\}*|\}+/g;
const MOTIF_IDENTIFIANT = /^[a-z0-9][a-z0-9-]*$/i;
const MOTIF_DATE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
/** Début du libellé d'une variable de modèle que l'outil refuse de lire dans le profil (voir `rendre`). */
export const PREFIXE_NON_AUTORISEE = 'variable non autorisée';

/** Libellés des canaux d'envoi, tels que l'outil les écrit. */
export const LIBELLES_CANAL: Readonly<Record<Canal, string>> = Object.freeze({
  formulaire: 'formulaire en ligne',
  email: 'e-mail',
  telephone: 'téléphone',
});

/** Textes des modèles, par identifiant (Markdown avec en-tête « --- objet: … --- »). */
export type Modeles = Readonly<Record<string, string>>;
export type Variables = Readonly<Record<string, unknown>>;

// ---------------------------------------------------------------------------
// Lecture des valeurs
// ---------------------------------------------------------------------------

/** Lit un chemin pointé (« contact.prenom ») dans un objet, sans remonter la chaîne de prototypes. */
function lireChemin(objet: unknown, chemin: string): unknown {
  let courant: unknown = objet;
  for (const cle of String(chemin).split('.')) {
    if (courant === null || typeof courant !== 'object' || !Object.hasOwn(courant, cle)) return undefined;
    courant = (courant as Record<string, unknown>)[cle];
  }
  return courant;
}

/** « 2026-12-01 » → « 1er décembre 2026 ». Toute autre chaîne est rendue telle quelle. */
export function formaterDate(texte: string): string {
  const trouve = MOTIF_DATE_ISO.exec(texte);
  if (!trouve) return texte;
  const mois = Number(trouve[2]);
  const jour = Number(trouve[3]);
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return texte;
  return `${jour === 1 ? '1er' : jour} ${MOIS[mois - 1]} ${trouve[1]}`;
}

/** Met une valeur du profil sous forme de texte ; renvoie undefined si elle est absente ou vide. */
function enTexte(valeur: unknown): string | undefined {
  if (valeur === undefined || valeur === null) return undefined;
  if (typeof valeur === 'string') {
    const propre = valeur.trim();
    return propre === '' ? undefined : formaterDate(propre);
  }
  if (typeof valeur === 'number') return Number.isFinite(valeur) ? String(valeur) : undefined;
  if (typeof valeur === 'boolean') return valeur ? 'oui' : 'non';
  if (Array.isArray(valeur)) {
    const elements = valeur.map(enTexte).filter((element): element is string => element !== undefined);
    return elements.length > 0 ? elements.join(', ') : undefined;
  }
  return undefined;
}

type Contexte = {
  profil: unknown;
  variables: Variables;
  manquants: string[];
  aCompleter: (chemin: string) => string;
};

function creerContexte(profil: unknown, variables?: Variables | null): Contexte {
  const manquants: string[] = [];
  return {
    profil: profil ?? {},
    variables: variables ?? {},
    manquants,
    /** Note un chemin manquant (une seule fois) et renvoie le texte à afficher à sa place. */
    aCompleter(chemin: string) {
      if (!manquants.includes(chemin)) manquants.push(chemin);
      return `[à compléter : ${chemin}]`;
    },
  };
}

/** Valeur d'un chemin du profil, ou « [à compléter : chemin] ». */
function champ(contexte: Contexte, chemin: string): string {
  return enTexte(lireChemin(contexte.profil, chemin)) ?? contexte.aCompleter(chemin);
}

// ---------------------------------------------------------------------------
// Variables calculées
// ---------------------------------------------------------------------------

/** '73282932000074' → '732 829 320 00074' ; ce qui n'est pas un SIRET est rendu tel quel, une valeur absente vide. */
export function formaterSiret(siret: unknown): string {
  if (siret === undefined || siret === null) return '';
  const compact = String(siret).replace(/\s+/g, '');
  if (!/^\d{14}$/.test(compact)) return String(siret).trim();
  return `${compact.slice(0, 3)} ${compact.slice(3, 6)} ${compact.slice(6, 9)} ${compact.slice(9)}`;
}

function siretFormate(contexte: Contexte): string {
  const siret = enTexte(lireChemin(contexte.profil, 'organisme.siret'));
  return siret === undefined ? contexte.aCompleter('organisme.siret') : formaterSiret(siret);
}

function ligneQualiopi(contexte: Contexte): string {
  const certifie = lireChemin(contexte.profil, 'organisme.qualiopi.certifie');
  if (certifie === true) {
    return `${champ(contexte, 'organisme.qualiopi.categories')}, certificat valable jusqu'au ${champ(contexte, 'organisme.qualiopi.valableJusquau')}`;
  }
  if (certifie === false) return 'non certifié à ce jour';
  return contexte.aCompleter('organisme.qualiopi.certifie');
}

function construireBloc(contexte: Contexte): string {
  return [
    `Organisme : ${champ(contexte, 'organisme.denomination')}`,
    `SIRET : ${siretFormate(contexte)}`,
    `Numéro de déclaration d'activité : ${champ(contexte, 'organisme.nda')}`,
    `Certification Qualiopi : ${ligneQualiopi(contexte)}`,
    `Représentant légal : ${champ(contexte, 'representantLegal.prenom')} ${champ(contexte, 'representantLegal.nom')}, ${champ(contexte, 'representantLegal.fonction')}`,
    `Contact : ${champ(contexte, 'contact.prenom')} ${champ(contexte, 'contact.nom')}, ${champ(contexte, 'contact.email')}, ${champ(contexte, 'contact.telephone')}`,
    `Adresse du siège : ${champ(contexte, 'organisme.adresse.ligne1')}, ${champ(contexte, 'organisme.adresse.codePostal')} ${champ(contexte, 'organisme.adresse.ville')}`,
  ].join('\n');
}

function construireSignature(contexte: Contexte): string {
  return [
    `${champ(contexte, 'contact.prenom')} ${champ(contexte, 'contact.nom')}`,
    `${champ(contexte, 'contact.fonction')}, ${champ(contexte, 'organisme.denomination')}`,
  ].join('\n');
}

/**
 * Phrase de présentation de l'organisme. Elle n'affirme la certification Qualiopi que si le profil la déclare,
 * et ne dit rien du numéro de déclaration d'activité : les modèles le citent eux-mêmes par {{organisme.nda}}.
 */
function construirePresentation(contexte: Contexte): string {
  const denomination = champ(contexte, 'organisme.denomination');
  const certifie = lireChemin(contexte.profil, 'organisme.qualiopi.certifie');
  if (certifie === true) return `${denomination} est un organisme de formation certifié Qualiopi.`;
  const base = `${denomination} est un organisme de formation.`;
  if (certifie === false) return `${base} Nous ne sommes pas certifiés Qualiopi à ce jour.`;
  return `${base} Certification Qualiopi : ${contexte.aCompleter('organisme.qualiopi.certifie')}.`;
}

const VARIABLES_CALCULEES: Readonly<Record<string, (contexte: Contexte) => string>> = {
  siretFormate,
  blocIdentification: construireBloc,
  signature: construireSignature,
  presentationOrganisme: construirePresentation,
};

/** Bloc d'identification multi-lignes de l'organisme, avec « [à compléter : …] » là où le profil est vide. */
export function blocIdentification(profil: unknown): string {
  return construireBloc(creerContexte(profil));
}

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------

function resoudre(nom: string, contexte: Contexte): string {
  // 1. Variables passées par l'appelant (clé exacte, puis chemin pointé).
  const { variables } = contexte;
  const directe = Object.hasOwn(variables, nom) ? variables[nom] : lireChemin(variables, nom);
  const texteDirect = enTexte(directe);
  if (texteDirect !== undefined) return texteDirect;

  // 2. Variables calculées à partir du profil.
  if (Object.hasOwn(VARIABLES_CALCULEES, nom)) return VARIABLES_CALCULEES[nom](contexte);

  // 3. Chemin du profil, sinon mention à compléter. Même liste blanche que le remplissage (profil.ts) :
  //    seules les rubriques organisme, representantLegal et contact sont lues, jamais un nom évoquant un secret.
  //    Un nom sans point n'est pas un chemin du profil (ex. « dateDemande » non fournie) : rien n'est lu.
  if (!nom.includes('.')) return contexte.aCompleter(nom);
  if (!cheminProfilAutorise(nom)) return contexte.aCompleter(`${PREFIXE_NON_AUTORISEE} « ${nom} »`);
  return champ(contexte, nom);
}

/**
 * Remplace les variables {{…}} d'un texte.
 *
 * Ordre de résolution : `variables` (facultatif, complète le profil : par exemple { dateDemande: '2026-12-02' }),
 * puis variables calculées, puis chemins du profil. Une variable sans valeur est rendue « [à compléter : chemin] »
 * et listée une seule fois dans `manquants`. Les dates « AAAA-MM-JJ » sont écrites en toutes lettres.
 *
 * Liste blanche : un chemin du profil n'est lu que dans les rubriques organisme, representantLegal et contact,
 * et jamais si son nom évoque un mot de passe ou un secret. Toute autre variable pointée devient
 * « [à compléter : variable non autorisée « … »] » et figure dans `manquants`.
 *
 * Un marqueur mal formé du modèle (accolade oubliée ou en trop, marqueur vide) n'est jamais rendu comme du texte
 * ordinaire : il devient « [à compléter : marqueur mal formé « … »] ». Les valeurs sont insérées en une seule passe :
 * une valeur du profil qui contient des accolades les garde et n'est jamais relue comme une variable.
 */
export function rendre(texte: unknown, profil: unknown, variables?: Variables | null): { texte: string; manquants: string[] } {
  const contexte = creerContexte(profil, variables);
  const source = String(texte ?? '');
  const signalerMalForme = (fragment: string) => {
    const interieur = fragment.replace(/[{}[\]]/g, '').trim();
    return contexte.aCompleter(interieur === '' ? 'marqueur mal formé (accolade isolée)' : `marqueur mal formé « ${interieur} »`);
  };
  const litteral = (morceau: string) => morceau.replace(MOTIF_ACCOLADES_RESTANTES, signalerMalForme);
  let rendu = '';
  let position = 0;
  for (const trouve of source.matchAll(MOTIF_VARIABLE)) {
    const index = trouve.index ?? 0;
    rendu += litteral(source.slice(position, index));
    rendu += trouve[1] === '' ? contexte.aCompleter('marqueur mal formé (vide)') : resoudre(trouve[1], contexte);
    position = index + trouve[0].length;
  }
  rendu += litteral(source.slice(position));
  return { texte: rendu, manquants: contexte.manquants };
}

// ---------------------------------------------------------------------------
// Modèles
// ---------------------------------------------------------------------------

/** Sépare l'en-tête (entre lignes « --- ») du corps d'un modèle. */
function analyserModele(brut: string): { objet: string; corps: string } {
  const lignes = brut.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  const entete: Record<string, string> = {};
  let debutCorps = 0;
  if (lignes[0].trim() === '---') {
    const fin = lignes.findIndex((ligne, index) => index > 0 && ligne.trim() === '---');
    if (fin === -1) throw new Error('en-tête non refermé (ligne « --- » manquante)');
    for (const ligne of lignes.slice(1, fin)) {
      const separateur = ligne.indexOf(':');
      if (separateur === -1) continue;
      entete[ligne.slice(0, separateur).trim()] = ligne.slice(separateur + 1).trim();
    }
    debutCorps = fin + 1;
  }
  return {
    objet: entete.objet ?? '',
    corps: lignes.slice(debutCorps).join('\n').replace(/^\n+/, '').trimEnd(),
  };
}

/** Objet et corps bruts d'un modèle, variables non remplacées. Lève une erreur en français si le modèle manque. */
export function chargerModele(id: unknown, modeles: Modeles = MODELES): { objet: string; corps: string } {
  if (typeof id !== 'string' || !MOTIF_IDENTIFIANT.test(id)) {
    throw new Error(`Identifiant de modèle invalide : « ${String(id)} » (lettres, chiffres et tirets uniquement).`);
  }
  const brut = Object.hasOwn(modeles, id) ? modeles[id] : undefined;
  if (typeof brut !== 'string') {
    throw new Error(`Modèle de message « ${id} » introuvable.`);
  }
  try {
    return analyserModele(brut);
  } catch (erreur) {
    throw new Error(`Modèle de message « ${id} » mal formé : ${(erreur as Error).message}`, { cause: erreur });
  }
}

/**
 * Rend un modèle pour un profil → { objet, corps, manquants }.
 * `modeles` est facultatif (modèles livrés par défaut) ; `variables` aussi : le modèle « relance » attend { dateDemande }.
 */
export function rendreMessage(
  modeleId: unknown,
  profil: unknown,
  modeles: Modeles = MODELES,
  variables?: Variables | null,
): { objet: string; corps: string; manquants: string[] } {
  const modele = chargerModele(modeleId, modeles);
  const objet = rendre(modele.objet, profil, variables);
  const corps = rendre(modele.corps, profil, variables);
  const manquants = [...objet.manquants];
  for (const chemin of corps.manquants) {
    if (!manquants.includes(chemin)) manquants.push(chemin);
  }
  return { objet: objet.texte, corps: corps.texte, manquants };
}

// ---------------------------------------------------------------------------
// Demandes et relances, rendues en mémoire
// ---------------------------------------------------------------------------

/** Message produit par une étape : `etape.message`, ou à défaut le champ de formulaire qui porte un modèle. */
function messageDeLEtape(etape: Partial<Etape> | undefined): { modele: string; canal: Canal | null; destinataire: string | null } | null {
  const champMessage = etape?.formulaire?.champs?.find((c) => typeof c?.message === 'string');
  const modele = etape?.message?.modele ?? champMessage?.message;
  if (!modele) return null;
  return {
    modele,
    canal: etape?.message?.canal ?? (etape?.formulaire ? 'formulaire' : null),
    destinataire: etape?.message?.destinataire ?? etape?.formulaire?.url ?? null,
  };
}

/**
 * Réponse de `applicable(profil)`, normalisée : `oui` n'est faux que si l'adaptateur le dit explicitement ;
 * `raison`, quand `oui` reste vrai, est une mise en garde (ex. contact relevé pour une seule région).
 */
export function applicabilite(adaptateur: { applicable?: unknown } | null | undefined, profil: unknown): Applicabilite {
  const applicable = adaptateur?.applicable;
  if (typeof applicable !== 'function') return { oui: true, raison: '' };
  const reponse = applicable.call(adaptateur, profil) as Partial<Applicabilite> | null | undefined;
  return { oui: reponse?.oui !== false, raison: typeof reponse?.raison === 'string' ? reponse.raison.trim() : '' };
}

/** Demande prête à relire, puis à envoyer par la personne elle-même. */
export type MessageRendu = {
  opcoId: string;
  etapeId: string;
  /** Titre de l'étape. */
  titre: string;
  canal: Canal | null;
  /** Adresse e-mail, numéro de téléphone ou adresse du formulaire ; à vérifier si `miseEnGarde` n'est pas vide. */
  destinataire: string | null;
  objet: string;
  corps: string;
  manquants: string[];
  /** Raison donnée par `applicable(profil)` quand l'OPCO s'applique sous réserve ; chaîne vide sinon. */
  miseEnGarde: string;
  /** Description de l'étape (« À savoir avant d'envoyer »). */
  aSavoir: string;
  /** Vrai si l'étape repose sur une procédure non confirmée à l'écran. */
  nonConfirme: boolean;
};

/**
 * Rend chaque étape qui produit un message (demande par e-mail, texte d'un formulaire, trame d'appel).
 * Les OPCO sans objet pour ce profil (`applicable(profil).oui === false`) sont ignorés. Rien n'est envoyé.
 * Équivalent en mémoire de `ecrireMessages` de l'outil.
 */
export function messagesDuProfil(profil: ProfilLu, adaptateurs: readonly Adaptateur[], modeles: Modeles = MODELES): MessageRendu[] {
  const resultats: MessageRendu[] = [];
  for (const adaptateur of adaptateurs ?? []) {
    const { oui, raison } = applicabilite(adaptateur, profil);
    if (!oui) continue;
    for (const etape of adaptateur.etapes ?? []) {
      const message = messageDeLEtape(etape);
      if (!message) continue;
      let rendu;
      try {
        rendu = rendreMessage(message.modele, profil, modeles);
      } catch (erreur) {
        throw new Error(`${adaptateur.id}, étape « ${etape.id} » : ${(erreur as Error).message}`, { cause: erreur });
      }
      resultats.push({
        opcoId: adaptateur.id,
        etapeId: etape.id,
        titre: etape.titre ?? etape.id,
        canal: message.canal,
        destinataire: message.destinataire,
        objet: rendu.objet,
        corps: rendu.corps,
        manquants: rendu.manquants,
        miseEnGarde: raison,
        aSavoir: typeof etape.description === 'string' ? etape.description.trim() : '',
        nonConfirme: etape.confirme === false,
      });
    }
  }
  return resultats;
}

/** Contacts relevés pour un OPCO, en une ligne ; chaîne vide s'il n'y en a aucun. */
function contactsEnClair(contacts: Adaptateur['contacts'] | undefined): string {
  const morceaux: string[] = [];
  if (contacts?.email) morceaux.push(String(contacts.email));
  if (contacts?.telephone) morceaux.push(`${contacts.telephone}${contacts.horaires ? ` (${contacts.horaires})` : ''}`);
  if (contacts?.formulaire) morceaux.push(String(contacts.formulaire));
  return morceaux.join(' ; ');
}

/** Relance d'une attente dépassée, prête à relire puis à envoyer par la personne. */
export type MessageRelance = {
  opcoId: string;
  etapeId: string | null;
  /** « relance (titre de l'attente) ». */
  titre: string;
  /** Le canal est laissé au choix de la personne, selon le contact relevé. */
  canal: string;
  destinataire: string;
  objet: string;
  corps: string;
  manquants: string[];
  miseEnGarde: string;
  /** Repères à afficher : « Demande d'origine : … », « Dernière relance notée : … ». */
  precisions: string[];
  /** Consigne de relance de l'adaptateur (`attente.relance`). */
  aSavoir: string;
};

/**
 * Rend le message de relance d'une attente dépassée, à partir du modèle « relance ».
 * `dateDemande` est la date de la demande d'origine (« AAAA-MM-JJ », `demandeLe` de `relancesDues`), jamais celle
 * d'une relance précédente. Rien n'est envoyé. Équivalent en mémoire de `ecrireRelance` de l'outil.
 */
export function messageDeRelance(
  profil: ProfilLu,
  adaptateur: Pick<Adaptateur, 'id' | 'nom' | 'contacts' | 'applicable'>,
  etape: Pick<Etape, 'id' | 'titre'> | null | undefined,
  { dateDemande, derniereRelance, consigne }: { dateDemande?: string | null; derniereRelance?: string | null; consigne?: string | null } = {},
  modeles: Modeles = MODELES,
): MessageRelance {
  const rendu = rendreMessage('relance', profil, modeles, { dateDemande });
  const { raison } = applicabilite(adaptateur, profil);
  const precisions = [`Demande d'origine : ${dateDemande ? formaterDate(String(dateDemande)) : 'date inconnue'}`];
  if (derniereRelance) precisions.push(`Dernière relance notée : ${formaterDate(String(derniereRelance))}`);
  return {
    opcoId: adaptateur.id,
    etapeId: etape?.id ?? null,
    titre: `relance (${etape?.titre ?? etape?.id ?? 'attente'})`,
    canal: 'à votre choix, selon le contact indiqué',
    destinataire: contactsEnClair(adaptateur.contacts) || 'non relevé : reprenez le contact de votre demande',
    objet: rendu.objet,
    corps: rendu.corps,
    manquants: rendu.manquants,
    miseEnGarde: raison,
    precisions,
    aSavoir: typeof consigne === 'string' ? consigne.trim() : '',
  };
}
