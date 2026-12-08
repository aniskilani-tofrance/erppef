// Registre des 11 adaptateurs OPCO et contrôle de leur structure. Portage de src/opco/index.js de l'outil
// opco-parleremploi.
//
// Les règles de sécurité ne sont pas recopiées ici : validerAdaptateur interroge celles que le plan de remplissage
// applique (plan-remplissage.ts) et la liste blanche des chemins du profil (profil.ts). Un adaptateur accepté
// ici ne décrit donc rien que le remplissage refusera ensuite. Aucun de ces modules n'importe celui-ci : pas de cycle.

import { STATUTS } from "../etat";
import { applicabilite } from "../messages";
import { estChampInterdit, nomRessembleAUnEnvoi } from "../plan-remplissage";
import { cheminProfilAutorise } from "../profil";
import type { Acteur, Adaptateur, Etape, NiveauPreuve, ProfilLu } from "../types";

import akto from "./akto";
import opco2i from "./opco2i";
import atlas from "./atlas";
import opcommerce from "./opcommerce";
import mobilites from "./mobilites";
import ocapiat from "./ocapiat";
import constructys from "./constructys";
import opcoep from "./opcoep";
import afdas from "./afdas";
import uniformation from "./uniformation";
import sante from "./sante";

/** Réponse normalisée de `applicable(profil)` : `raison` est une mise en garde quand `oui` reste vrai. */
export { applicabilite };

// Ordre d'action conseillé (procedures-opco.md, « Ordre d'action conseillé »).
export const adaptateurs: readonly Adaptateur[] = [
  akto,
  opco2i,
  atlas,
  opcommerce,
  mobilites,
  ocapiat,
  constructys,
  opcoep,
  afdas,
  uniformation,
  sante,
];

export function trouver(id: unknown): Adaptateur | undefined {
  return adaptateurs.find((a) => a.id === id);
}

/** Libellés des niveaux de preuve (tableau de bord de l'outil). */
export const LIBELLES_PREUVE: Readonly<Record<NiveauPreuve, string>> = Object.freeze({
  ecran: 'Confirmé à l’écran',
  utilisateur: 'Confirmé par vous',
  'non-confirme': 'Non confirmé',
});

/** Qui agit à une étape (tableau de bord de l'outil). */
export const LIBELLES_ACTEUR: Readonly<Record<Acteur, string>> = Object.freeze({
  outil: 'Vous, avec l’assistant',
  humain: 'Vous',
  opco: 'L’OPCO (attente)',
});

// ---------------------------------------------------------------------------
// Requis d'une étape pour un profil donné
// ---------------------------------------------------------------------------

// « requis » est une liste fixe : elle contient tout ce que l'étape PEUT demander. Certains chemins ne servent
// que sous condition. Le bloc d'identification des messages n'écrit les catégories Qualiopi et la date de validité
// du certificat que si le profil déclare la certification (organisme.qualiopi.certifie === true).
const REQUIS_SOUS_CONDITION: { chemins: string[]; utile: (profil: ProfilLu) => boolean }[] = [
  {
    chemins: ['organisme.qualiopi.categories', 'organisme.qualiopi.valableJusquau'],
    utile: (profil) => profil?.organisme?.qualiopi?.certifie === true,
  },
];

/**
 * Chemins du profil réellement nécessaires à une étape pour CE profil : `etape.requis`, moins les chemins
 * qui ne servent pas dans la situation du profil (ex. détails du certificat Qualiopi d'un organisme non certifié).
 * PURE. → string[] (nouvelle liste, dans l'ordre de `etape.requis`)
 */
export function requisPour(etape: Pick<Etape, 'requis'> | { requis?: unknown } | null | undefined, profil: ProfilLu): string[] {
  const requis: unknown = etape?.requis;
  const liste = Array.isArray(requis) ? (requis as string[]) : [];
  const ecartes = new Set<string>();
  for (const { chemins, utile } of REQUIS_SOUS_CONDITION) {
    if (!utile(profil)) chemins.forEach((chemin) => ecartes.add(chemin));
  }
  return liste.filter((chemin) => !ecartes.has(chemin));
}

// ---------------------------------------------------------------------------
// Valeurs autorisées par le contrat
// ---------------------------------------------------------------------------

const IDS = [
  'atlas', 'akto', 'opco2i', 'opcommerce', 'mobilites', 'ocapiat',
  'constructys', 'opcoep', 'afdas', 'uniformation', 'sante',
];
const GROUPES = ['en-ligne', 'contact', 'aucun'];
const NIVEAUX_PREUVE = ['ecran', 'utilisateur', 'non-confirme'];
const ACTEURS = ['outil', 'humain', 'opco'];
const TYPES_CHAMP = ['texte', 'select', 'select-prefixe', 'radio'];
const CANAUX = ['formulaire', 'email', 'telephone'];
const STATUTS_CONTRAT: readonly unknown[] = STATUTS;
const CLES_ADAPTATEUR = ['id', 'nom', 'groupe', 'portail', 'resume', 'preuve', 'contacts', 'applicable', 'etapes'];
const CLES_PORTAIL = ['nom', 'url'];
const CLES_PREUVE = ['niveau', 'date', 'source', 'limites'];
const CLES_CONTACTS = ['telephone', 'email', 'formulaire', 'horaires'];
const CLES_ETAPE = [
  'id', 'titre', 'acteur', 'description', 'confirme', 'requis', 'statutApres',
  'formulaire', 'message', 'attente',
];
const CLES_FORMULAIRE = ['url', 'hotesAutorises', 'captcha', 'declencheur', 'champs', 'aFaireParVous'];
const CLES_DECLENCHEUR = ['role', 'nom'];
const CLES_CHAMP = ['selecteur', 'type', 'source', 'valeur', 'message', 'si'];
const CLES_SI = ['chemin', 'egal'];
const CLES_MESSAGE = ['modele', 'canal', 'destinataire'];
const CLES_ATTENTE = ['delaiJours', 'relance'];

// Sélecteurs qui ne doivent jamais figurer dans « champs » (règles de sécurité 1 à 4 du contrat).
const MOTIFS_INTERDITS = [
  { motif: /password|passwd|pwd|mot[-_ ]?de[-_ ]?passe|mdp/i, quoi: 'un mot de passe' },
  { motif: /captcha|turnstile/i, quoi: 'un CAPTCHA' },
  {
    motif: /checkbox|cgu|rgpd|gdpr|consent|accept|conditions|terms|validation|opt[-_]?in/i,
    quoi: 'une case de consentement ou de validation',
  },
  { motif: /submit|button|bouton|btn|envoyer|soumettre/i, quoi: "un bouton d'envoi" },
];

// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------

type Objet = Record<string, unknown>;

function estObjet(v: unknown): v is Objet {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function estTexte(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function hoteDe(url: unknown): string | null {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' ? u.hostname : null;
  } catch {
    return null;
  }
}

function estUrlHttps(v: unknown): boolean {
  return typeof v === 'string' && hoteDe(v) !== null;
}

// Chemin du profil lisible par l'outil : même liste blanche que le remplissage et que le rendu des messages.
function estCheminProfil(v: unknown): boolean {
  return cheminProfilAutorise(v);
}

const CHEMIN_ATTENDU =
  'chemin du profil attendu (rubriques organisme, representantLegal ou contact, jamais un mot de passe ni un code secret)';

function clesInconnues(objet: Objet, clesPermises: string[], ou: string, erreurs: string[]) {
  for (const cle of Object.keys(objet)) {
    if (!clesPermises.includes(cle)) erreurs.push(`${ou} : clé inconnue « ${cle} »`);
  }
}

function exigerTexte(objet: Objet, cle: string, ou: string, erreurs: string[]) {
  if (!estTexte(objet[cle])) erreurs.push(`${ou}.${cle} : texte non vide attendu`);
}

function exigerParmi(objet: Objet, cle: string, valeurs: readonly unknown[], ou: string, erreurs: string[]) {
  if (!valeurs.includes(objet[cle])) {
    erreurs.push(`${ou}.${cle} : valeur « ${String(objet[cle])} » non autorisée (attendu : ${valeurs.join(', ')})`);
  }
}

function motifInterdit(selecteur: string): string | null {
  for (const { motif, quoi } of MOTIFS_INTERDITS) {
    if (motif.test(selecteur)) return quoi;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Contrôles par niveau
// ---------------------------------------------------------------------------

function validerChamp(champ: unknown, ou: string, erreurs: string[]) {
  if (!estObjet(champ)) {
    erreurs.push(`${ou} : objet attendu`);
    return;
  }
  clesInconnues(champ, CLES_CHAMP, ou, erreurs);
  exigerTexte(champ, 'selecteur', ou, erreurs);
  exigerParmi(champ, 'type', TYPES_CHAMP, ou, erreurs);

  if (typeof champ.selecteur === 'string') {
    const quoi = motifInterdit(champ.selecteur);
    if (quoi) {
      erreurs.push(`${ou} : le sélecteur « ${champ.selecteur} » vise ${quoi} ; cet élément va dans aFaireParVous, pas dans champs`);
    } else if (TYPES_CHAMP.includes(champ.type as string) && estChampInterdit({ selecteur: champ.selecteur, type: champ.type })) {
      // Même verdict que le remplissage : un champ qu'il laisserait de côté n'a pas sa place ici.
      erreurs.push(`${ou} : l'assistant ne touchera pas au sélecteur « ${champ.selecteur} » (règles de sécurité) ; cet élément va dans aFaireParVous, pas dans champs`);
    }
  }

  const origines = ['source', 'valeur', 'message'].filter((cle) => champ[cle] !== undefined);

  if (champ.type === 'radio') {
    // Radio conditionnelle : la condition « si » tient lieu d'origine de valeur.
    if (!estObjet(champ.si)) {
      erreurs.push(`${ou} : un champ radio doit porter une condition si: { chemin, egal }`);
    } else {
      clesInconnues(champ.si, CLES_SI, `${ou}.si`, erreurs);
      if (!estCheminProfil(champ.si.chemin)) erreurs.push(`${ou}.si.chemin : ${CHEMIN_ATTENDU}`);
      if (!estTexte(champ.si.egal)) erreurs.push(`${ou}.si.egal : texte non vide attendu`);
    }
    if (origines.length > 0) {
      erreurs.push(`${ou} : un champ radio conditionnel ne porte ni source, ni valeur, ni message`);
    }
    return;
  }

  if (champ.si !== undefined) erreurs.push(`${ou} : la condition si est réservée aux champs radio`);
  if (origines.length !== 1) {
    erreurs.push(`${ou} : exactement une origine de valeur attendue (source, valeur ou message), ${origines.length} trouvée(s)`);
  }
  if (champ.source !== undefined && !estCheminProfil(champ.source)) {
    erreurs.push(`${ou}.source : ${CHEMIN_ATTENDU}`);
  }
  if (champ.valeur !== undefined && !estTexte(champ.valeur)) {
    erreurs.push(`${ou}.valeur : texte non vide attendu`);
  }
  if (champ.message !== undefined) {
    if (!estTexte(champ.message)) erreurs.push(`${ou}.message : identifiant de modèle attendu`);
    if (champ.type !== 'texte') erreurs.push(`${ou}.message : un modèle de message ne remplit qu'un champ de type texte`);
  }
}

function validerFormulaire(f: unknown, ou: string, erreurs: string[]) {
  if (!estObjet(f)) {
    erreurs.push(`${ou} : objet attendu`);
    return;
  }
  clesInconnues(f, CLES_FORMULAIRE, ou, erreurs);

  const hote = hoteDe(f.url);
  if (hote === null) erreurs.push(`${ou}.url : adresse https valide attendue`);

  if (!Array.isArray(f.hotesAutorises) || f.hotesAutorises.length === 0) {
    erreurs.push(`${ou}.hotesAutorises : liste non vide de noms d'hôte attendue`);
  } else {
    const hotes = f.hotesAutorises as unknown[];
    hotes.forEach((h, i) => {
      if (typeof h !== 'string' || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h)) {
        erreurs.push(`${ou}.hotesAutorises[${i}] : nom d'hôte seul attendu (sans protocole ni chemin)`);
      }
    });
    if (new Set(hotes).size !== hotes.length) {
      erreurs.push(`${ou}.hotesAutorises : doublon`);
    }
    if (hote !== null && !hotes.includes(hote)) {
      erreurs.push(`${ou}.hotesAutorises : l'hôte de l'adresse du formulaire (${hote}) n'y figure pas`);
    }
  }

  if (typeof f.captcha !== 'boolean') erreurs.push(`${ou}.captcha : booléen attendu`);

  if (f.declencheur !== undefined) {
    const oud = `${ou}.declencheur`;
    if (!estObjet(f.declencheur)) {
      erreurs.push(`${oud} : objet attendu`);
    } else {
      clesInconnues(f.declencheur, CLES_DECLENCHEUR, oud, erreurs);
      exigerParmi(f.declencheur, 'role', ['button', 'link'], oud, erreurs);
      exigerTexte(f.declencheur, 'nom', oud, erreurs);
      // Même filtre que le remplissage (nomRessembleAUnEnvoi) : envoi, validation, acceptation, connexion.
      if (typeof f.declencheur.nom === 'string' && nomRessembleAUnEnvoi(f.declencheur.nom)) {
        erreurs.push(`${oud}.nom : « ${f.declencheur.nom} » ressemble à un bouton d'envoi, de validation ou de connexion ; un déclencheur n'en est jamais un`);
      }
    }
  }

  if (!Array.isArray(f.champs)) {
    erreurs.push(`${ou}.champs : tableau attendu (éventuellement vide)`);
  } else {
    const vus = new Set<string>();
    (f.champs as unknown[]).forEach((champ, i) => {
      const ouc = `${ou}.champs[${i}]`;
      validerChamp(champ, ouc, erreurs);
      if (estObjet(champ) && typeof champ.selecteur === 'string') {
        if (vus.has(champ.selecteur)) erreurs.push(`${ouc} : sélecteur « ${champ.selecteur} » en double`);
        vus.add(champ.selecteur);
      }
    });
  }

  if (!Array.isArray(f.aFaireParVous) || f.aFaireParVous.length === 0 || !f.aFaireParVous.every(estTexte)) {
    erreurs.push(`${ou}.aFaireParVous : liste non vide de textes attendue (l'envoi revient toujours à la personne)`);
  }
}

function validerMessage(m: unknown, ou: string, erreurs: string[]) {
  if (!estObjet(m)) {
    erreurs.push(`${ou} : objet attendu`);
    return;
  }
  clesInconnues(m, CLES_MESSAGE, ou, erreurs);
  exigerTexte(m, 'modele', ou, erreurs);
  exigerParmi(m, 'canal', CANAUX, ou, erreurs);
  exigerTexte(m, 'destinataire', ou, erreurs);
  if (!estTexte(m.destinataire)) return;
  if (m.canal === 'formulaire' && !estUrlHttps(m.destinataire)) {
    erreurs.push(`${ou}.destinataire : adresse https attendue pour le canal formulaire`);
  }
  if (m.canal === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.destinataire)) {
    erreurs.push(`${ou}.destinataire : adresse e-mail attendue pour le canal email`);
  }
  if (m.canal === 'telephone' && !/^\+?\d[\d ]{7,}$/.test(m.destinataire)) {
    erreurs.push(`${ou}.destinataire : numéro de téléphone attendu pour le canal telephone`);
  }
}

function validerAttente(t: unknown, ou: string, erreurs: string[]) {
  if (!estObjet(t)) {
    erreurs.push(`${ou} : objet attendu`);
    return;
  }
  clesInconnues(t, CLES_ATTENTE, ou, erreurs);
  if (!Number.isInteger(t.delaiJours) || (t.delaiJours as number) <= 0) {
    erreurs.push(`${ou}.delaiJours : nombre entier de jours strictement positif attendu`);
  }
  exigerTexte(t, 'relance', ou, erreurs);
}

function validerEtape(etape: unknown, ou: string, erreurs: string[]) {
  if (!estObjet(etape)) {
    erreurs.push(`${ou} : objet attendu`);
    return;
  }
  clesInconnues(etape, CLES_ETAPE, ou, erreurs);

  if (typeof etape.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(etape.id)) {
    erreurs.push(`${ou}.id : identifiant en minuscules, chiffres et tirets attendu`);
  }
  exigerTexte(etape, 'titre', ou, erreurs);
  exigerParmi(etape, 'acteur', ACTEURS, ou, erreurs);
  exigerTexte(etape, 'description', ou, erreurs);
  if (typeof etape.confirme !== 'boolean') erreurs.push(`${ou}.confirme : booléen attendu`);

  if (!Array.isArray(etape.requis)) {
    erreurs.push(`${ou}.requis : tableau de chemins du profil attendu (éventuellement vide)`);
  } else {
    const requis = etape.requis as unknown[];
    requis.forEach((chemin, i) => {
      if (!estCheminProfil(chemin)) erreurs.push(`${ou}.requis[${i}] : ${CHEMIN_ATTENDU}`);
    });
    if (new Set(requis).size !== requis.length) erreurs.push(`${ou}.requis : doublon`);
  }
  exigerParmi(etape, 'statutApres', STATUTS_CONTRAT, ou, erreurs);

  const aFormulaire = etape.formulaire !== undefined;
  const aMessage = etape.message !== undefined;
  const aAttente = etape.attente !== undefined;

  if (aFormulaire) validerFormulaire(etape.formulaire, `${ou}.formulaire`, erreurs);
  if (aMessage) validerMessage(etape.message, `${ou}.message`, erreurs);
  if (aAttente) validerAttente(etape.attente, `${ou}.attente`, erreurs);

  if (etape.acteur === 'outil' && !aFormulaire && !aMessage) {
    erreurs.push(`${ou} : une étape « outil » porte un formulaire ou un message`);
  }
  if (etape.acteur !== 'outil' && (aFormulaire || aMessage)) {
    erreurs.push(`${ou} : formulaire et message sont réservés aux étapes « outil »`);
  }
  if (etape.acteur === 'opco' && !aAttente) {
    erreurs.push(`${ou} : une étape « opco » porte une attente { delaiJours, relance }`);
  }
  if (etape.acteur !== 'opco' && aAttente) {
    erreurs.push(`${ou} : attente est réservée aux étapes « opco »`);
  }

  // Un champ rempli par un modèle et le message de l'étape désignent le même modèle.
  if (aFormulaire && aMessage && estObjet(etape.formulaire) && Array.isArray(etape.formulaire.champs) && estObjet(etape.message)) {
    for (const champ of etape.formulaire.champs as unknown[]) {
      if (estObjet(champ) && champ.message !== undefined && champ.message !== etape.message.modele) {
        erreurs.push(`${ou} : le champ « ${String(champ.selecteur)} » utilise le modèle « ${String(champ.message)} », différent de message.modele « ${String(etape.message.modele)} »`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// validerAdaptateur
// ---------------------------------------------------------------------------

/** Erreurs de structure d'un adaptateur (vide s'il est conforme au contrat). */
export function validerAdaptateur(a: unknown): string[] {
  const erreurs: string[] = [];
  if (!estObjet(a)) return ['adaptateur : objet attendu'];

  const ou = typeof a.id === 'string' && a.id !== '' ? a.id : 'adaptateur';
  clesInconnues(a, CLES_ADAPTATEUR, ou, erreurs);

  exigerParmi(a, 'id', IDS, ou, erreurs);
  exigerTexte(a, 'nom', ou, erreurs);
  exigerParmi(a, 'groupe', GROUPES, ou, erreurs);
  exigerTexte(a, 'resume', ou, erreurs);

  if (!estObjet(a.portail)) {
    erreurs.push(`${ou}.portail : objet { nom, url } attendu`);
  } else {
    clesInconnues(a.portail, CLES_PORTAIL, `${ou}.portail`, erreurs);
    exigerTexte(a.portail, 'nom', `${ou}.portail`, erreurs);
    // url vaut null quand l'adresse du portail n'a pas été relevée (aucune adresse inventée).
    if (a.portail.url !== null && !estUrlHttps(a.portail.url)) {
      erreurs.push(`${ou}.portail.url : adresse https attendue, ou null si elle n'a pas été relevée`);
    }
  }

  if (!estObjet(a.preuve)) {
    erreurs.push(`${ou}.preuve : objet { niveau, date, source, limites } attendu`);
  } else {
    clesInconnues(a.preuve, CLES_PREUVE, `${ou}.preuve`, erreurs);
    exigerParmi(a.preuve, 'niveau', NIVEAUX_PREUVE, `${ou}.preuve`, erreurs);
    if (typeof a.preuve.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(a.preuve.date)) {
      erreurs.push(`${ou}.preuve.date : date AAAA-MM-JJ attendue`);
    }
    if (!estUrlHttps(a.preuve.source)) erreurs.push(`${ou}.preuve.source : adresse https attendue`);
    if (typeof a.preuve.limites !== 'string') erreurs.push(`${ou}.preuve.limites : texte attendu`);
  }

  if (!estObjet(a.contacts)) {
    erreurs.push(`${ou}.contacts : objet attendu (éventuellement vide)`);
  } else {
    const contacts = a.contacts;
    clesInconnues(contacts, CLES_CONTACTS, `${ou}.contacts`, erreurs);
    for (const cle of CLES_CONTACTS) {
      if (contacts[cle] !== undefined && !estTexte(contacts[cle])) {
        erreurs.push(`${ou}.contacts.${cle} : texte non vide attendu`);
      }
    }
    if (contacts.formulaire !== undefined && estTexte(contacts.formulaire) && !estUrlHttps(contacts.formulaire)) {
      erreurs.push(`${ou}.contacts.formulaire : adresse https attendue`);
    }
  }

  if (typeof a.applicable !== 'function') {
    erreurs.push(`${ou}.applicable : fonction attendue`);
  } else {
    // La fonction est pure : on vérifie qu'elle supporte un profil vide et rend la bonne forme.
    try {
      const r: unknown = a.applicable({});
      if (!estObjet(r) || typeof r.oui !== 'boolean' || typeof r.raison !== 'string') {
        erreurs.push(`${ou}.applicable : doit renvoyer { oui: booléen, raison: texte }`);
      } else if (r.oui === false && r.raison.trim() === '') {
        erreurs.push(`${ou}.applicable : une raison est attendue quand oui vaut false`);
      }
    } catch (e) {
      erreurs.push(`${ou}.applicable : lève une erreur sur un profil vide (${(e as Error).message})`);
    }
  }

  if (!Array.isArray(a.etapes)) {
    erreurs.push(`${ou}.etapes : tableau attendu`);
  } else {
    const etapes = a.etapes as unknown[];
    const ids = new Set<string>();
    etapes.forEach((etape, i) => {
      const oue = `${ou}.etapes[${i}]`;
      validerEtape(etape, oue, erreurs);
      if (estObjet(etape) && typeof etape.id === 'string') {
        if (ids.has(etape.id)) erreurs.push(`${oue}.id : « ${etape.id} » est déjà utilisé dans cet adaptateur`);
        ids.add(etape.id);
      }
    });
    // Une attente démarre à la date de l'étape précédente : elle ne peut pas ouvrir le parcours.
    const premiere = etapes[0];
    if (estObjet(premiere) && premiere.acteur === 'opco') {
      erreurs.push(`${ou}.etapes[0] : une étape d'attente ne peut pas être la première`);
    }
  }

  return erreurs;
}
