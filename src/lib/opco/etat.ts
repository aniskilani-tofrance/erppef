// État d'avancement par OPCO : création, synchronisation avec le profil, notes et calcul des prochaines actions.
// Portage de src/etat.js de l'outil opco-parleremploi (sans la lecture ni l'écriture de fichier : dans l'ERP,
// l'état se reconstruit à partir des tables opco_progress et opco_events).
// Fonctions pures : la date du jour est toujours passée en paramètre (« AAAA-MM-JJ »). Aucun accès réseau.

import { champsManquants, idProfilValide, REGLE_ID_PROFIL } from "./profil";
import type {
  Adaptateur, Applicabilite, Avis, Etape, Etat, EtatOpco, Evenement, ProchaineAction, ProfilLu, Relance, Statut,
} from "./types";

export const STATUTS: readonly Statut[] = Object.freeze([
  'a-faire',
  'en-cours',
  'compte-cree',
  'rattachement-demande',
  'demande-envoyee',
  'attente-validation',
  'attente-courrier',
  'actif',
  'sans-objet',
  'bloque',
] as const);

/** Libellés des statuts en français (repris du tableau de bord de l'outil). */
export const LIBELLES_STATUT: Readonly<Record<Statut, string>> = Object.freeze({
  'a-faire': 'À faire',
  'en-cours': 'En cours',
  'compte-cree': 'Compte créé',
  'rattachement-demande': 'Rattachement demandé',
  'demande-envoyee': 'Demande envoyée',
  'attente-validation': 'En attente de validation',
  'attente-courrier': 'En attente du courrier',
  actif: 'Actif',
  'sans-objet': 'Sans objet',
  bloque: 'Bloqué',
});

/** Famille d'un statut (synthèse et couleur des pastilles du tableau de bord de l'outil). */
export const FAMILLE_STATUT: Readonly<Record<Statut, 'a-faire' | 'attente' | 'actif' | 'neutre' | 'alerte'>> = Object.freeze({
  'a-faire': 'a-faire',
  'en-cours': 'a-faire',
  'compte-cree': 'a-faire',
  'rattachement-demande': 'attente',
  'demande-envoyee': 'attente',
  'attente-validation': 'attente',
  'attente-courrier': 'attente',
  actif: 'actif',
  'sans-objet': 'neutre',
  bloque: 'alerte',
});

// Statuts pour lesquels il n'y a plus rien à faire.
const STATUTS_TERMINAUX: readonly string[] = ['actif', 'sans-objet'];

// Statuts qui ne désignent aucune étape précise : repris de « dejaFait », ils ne cochent rien.
// (« en-cours » est aussi le statutApres d'étapes tardives chez plusieurs OPCO : le déduire cocherait
// des étapes jamais faites, attente comprise.)
const STATUTS_GENERIQUES: readonly string[] = ['a-faire', 'en-cours', 'bloque', 'sans-objet'];

// Statuts qu'une note d'étape ne modifie jamais quand ils ont été posés par la personne.
const STATUTS_FIGES: readonly string[] = ['actif', 'bloque', 'sans-objet'];

const MOTIF_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

// « AAAA-MM-JJ » → millisecondes UTC, ou NaN si ce n'est pas une date réelle du calendrier.
function versTempsUTC(date: unknown): number {
  if (typeof date !== 'string') return NaN;
  const m = MOTIF_DATE.exec(date);
  if (!m) return NaN;
  const annee = Number(m[1]);
  const mois = Number(m[2]);
  const jour = Number(m[3]);
  const t = Date.UTC(annee, mois - 1, jour);
  const d = new Date(t);
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) return NaN;
  return t;
}

function exigerDate(date: unknown, nom: string): string {
  if (Number.isNaN(versTempsUTC(date))) {
    throw new Error(`Date invalide pour « ${nom} » : ${JSON.stringify(date)}. Format attendu : AAAA-MM-JJ.`);
  }
  return date as string;
}

function exigerStatut(statut: unknown, contexte?: string): Statut {
  if (!(STATUTS as readonly unknown[]).includes(statut)) {
    throw new Error(`Statut inconnu${contexte ? ` (${contexte})` : ''} : ${JSON.stringify(statut)}. Statuts possibles : ${STATUTS.join(', ')}.`);
  }
  return statut as Statut;
}

function exigerIdProfil(profilId: unknown): string {
  if (!idProfilValide(profilId)) {
    throw new Error(`Identifiant de profil invalide : ${JSON.stringify(profilId)} (${REGLE_ID_PROFIL}).`);
  }
  return profilId;
}

function etapesDe(adaptateur: Pick<Adaptateur, 'etapes'> | null | undefined): Etape[] {
  return Array.isArray(adaptateur && adaptateur.etapes) ? adaptateur!.etapes : [];
}

function etapesFaitesDe(entree: Partial<EtatOpco> | null | undefined): string[] {
  return Array.isArray(entree && entree.etapesFaites) ? entree!.etapesFaites! : [];
}

function evenementsDe(entree: Partial<EtatOpco> | null | undefined): Evenement[] {
  return Array.isArray(entree && entree.evenements) ? entree!.evenements! : [];
}

function entreeDe(etat: Etat | null | undefined, opcoId: string): EtatOpco | undefined {
  return etat && etat.opco ? etat.opco[opcoId] : undefined;
}

function plusRecente(a: unknown, b: string): string {
  if (Number.isNaN(versTempsUTC(a))) return b;
  return versTempsUTC(b) > versTempsUTC(a) ? b : (a as string);
}

function applicabiliteDe(adaptateur: Partial<Adaptateur> | null | undefined, profil: unknown): Applicabilite {
  if (!adaptateur || typeof adaptateur.applicable !== 'function') return { oui: true, raison: '' };
  const reponse = adaptateur.applicable(profil as ProfilLu) as Partial<Applicabilite> | null | undefined;
  return {
    oui: !(reponse && reponse.oui === false),
    raison: reponse && typeof reponse.raison === 'string' ? reponse.raison : '',
  };
}

/** Nombre de jours entiers de a à b (négatif si b précède a), dates « AAAA-MM-JJ ». */
export function joursEntre(a: string, b: string): number {
  const ta = versTempsUTC(exigerDate(a, 'début'));
  const tb = versTempsUTC(exigerDate(b, 'fin'));
  return Math.round((tb - ta) / MS_PAR_JOUR);
}

// ---------------------------------------------------------------------------------------------
// Ce que le profil dit d'un OPCO
// ---------------------------------------------------------------------------------------------

type Reprise = { statut: Statut; date: string; dateDonnee: boolean; note: string; faites: string[] };

// Lecture de profil.dejaFait.<opcoId> : null s'il n'y a rien à reprendre ; lève si le statut ou la date sont invalides.
// Étapes considérées comme faites : jusqu'à la première dont statutApres vaut le statut repris, incluse ;
// « actif » les coche toutes ; un statut générique (à faire, en cours, bloqué, sans objet) n'en coche aucune.
function repriseDe(profil: ProfilLu, adaptateur: Adaptateur, aujourdHui: string): Reprise | null {
  const dejaFait = profil && profil.dejaFait ? (profil.dejaFait as Record<string, unknown>) : undefined;
  const repris = dejaFait ? dejaFait[adaptateur.id] as { statut?: unknown; date?: unknown; note?: unknown } | null | undefined : undefined;
  if (!repris || typeof repris !== 'object' || repris.statut === undefined || repris.statut === null) return null;
  const statut = exigerStatut(repris.statut, `dejaFait.${adaptateur.id}.statut du profil`);
  const dateDonnee = !(repris.date === undefined || repris.date === null);
  const date = dateDonnee ? exigerDate(repris.date, `dejaFait.${adaptateur.id}.date`) : aujourdHui;
  const note = typeof repris.note === 'string' ? repris.note : '';
  const etapes = etapesDe(adaptateur);
  let dernier = -1;
  if (statut === 'actif') dernier = etapes.length - 1;
  else if (!STATUTS_GENERIQUES.includes(statut)) dernier = etapes.findIndex((e) => e.statutApres === statut);
  const faites = etapes.slice(0, dernier + 1).map((e) => e.id);
  return { statut, date, dateDonnee, note, faites };
}

// Fabrique l'entrée d'un OPCO : reprise de profil.dejaFait, sinon « sans-objet » si non applicable, sinon « a-faire ».
// Les événements déduits du profil portent « auto » : ils disent que la personne n'a encore rien noté elle-même,
// ce qui permet à synchroniserEtat de suivre le profil sans jamais écraser une note.
function creerEntree(profil: ProfilLu, adaptateur: Adaptateur, aujourdHui: string): EtatOpco {
  const reprise = repriseDe(profil, adaptateur, aujourdHui);
  if (reprise) {
    const { statut, date, note, faites } = reprise;
    const evenements: Evenement[] = faites.length > 0
      ? faites.map((id) => ({ date, type: 'etape-faite', etape: id, note, auto: 'dejaFait' }))
      : [{ date, type: 'statut', statut, note, auto: 'dejaFait' }];
    return { statut, depuis: date, etapesFaites: faites, evenements };
  }

  const applicabilite = applicabiliteDe(adaptateur, profil);
  if (!applicabilite.oui) {
    return {
      statut: 'sans-objet',
      depuis: aujourdHui,
      etapesFaites: [],
      evenements: [{ date: aujourdHui, type: 'statut', statut: 'sans-objet', note: applicabilite.raison, auto: 'applicable' }],
    };
  }

  return { statut: 'a-faire', depuis: aujourdHui, etapesFaites: [], evenements: [] };
}

// Raison donnée par l'adaptateur quand il ne s'applique pas, pour un profil vide : sert à reconnaître,
// dans un état écrit avant l'apparition de « auto », le « sans-objet » posé automatiquement.
function raisonSansObjetParDefaut(adaptateur: Adaptateur): string {
  try {
    const reponse = applicabiliteDe(adaptateur, {});
    return reponse.oui ? '' : reponse.raison;
  } catch {
    return '';
  }
}

// D'où vient un événement déduit du profil : 'dejaFait', 'applicable', ou null s'il a été noté par la personne.
function origineAuto(evenement: Evenement | null | undefined, adaptateur: Adaptateur): 'dejaFait' | 'applicable' | null {
  if (!evenement || typeof evenement !== 'object') return null;
  if (evenement.auto === 'dejaFait' || evenement.auto === 'applicable') return evenement.auto;
  if (evenement.auto === undefined && evenement.type === 'statut' && evenement.statut === 'sans-objet'
    && typeof evenement.note === 'string' && evenement.note !== '' && evenement.note === raisonSansObjetParDefaut(adaptateur)) {
    return 'applicable';
  }
  return null;
}

// Vrai tant que la personne n'a rien noté pour cet OPCO : tout ce que l'entrée contient vient du profil.
function entreeIntacte(entree: EtatOpco, adaptateur: Adaptateur): boolean {
  const evenements = evenementsDe(entree);
  if (!evenements.every((e) => origineAuto(e, adaptateur) !== null)) return false;
  const deduites = evenements.filter((e) => e.type === 'etape-faite').map((e) => e.etape);
  return etapesFaitesDe(entree).every((id) => deduites.includes(id));
}

// Vrai si le « sans-objet » de l'entrée a été posé automatiquement (adaptateur non applicable au profil).
function sansObjetAutomatique(entree: EtatOpco | undefined, adaptateur: Adaptateur): boolean {
  if (!entree || entree.statut !== 'sans-objet' || !entreeIntacte(entree, adaptateur)) return false;
  const evenements = evenementsDe(entree);
  return evenements.length === 0 || origineAuto(evenements[evenements.length - 1], adaptateur) === 'applicable';
}

/**
 * Vrai si le statut de l'OPCO a été fixé par la personne à « actif », « bloque » ou « sans-objet » :
 * noter une étape ne le modifie alors pas. Le « sans-objet » posé automatiquement n'est pas concerné.
 */
export function statutFige(etat: Etat | null | undefined, adaptateur: Adaptateur): boolean {
  const entree = entreeDe(etat, adaptateur.id);
  if (!entree || !STATUTS_FIGES.includes(entree.statut)) return false;
  return !sansObjetAutomatique(entree, adaptateur);
}

/**
 * Crée l'état d'un profil : une entrée par adaptateur.
 * « sans-objet » si applicable(profil).oui === false ; reprend profil.dejaFait (qui l'emporte sur « sans-objet »).
 * L'identifiant de l'état est `profilId` s'il est donné (dans l'ERP : l'identifiant de l'organisation, le profil
 * n'ayant pas d'`id`), sinon `profil.id`. Lève s'il ne suit pas la règle des identifiants.
 */
export function initialiserEtat(
  profil: ProfilLu,
  adaptateurs: readonly Adaptateur[],
  aujourdHui: string,
  { profilId }: { profilId?: string } = {},
): Etat {
  exigerDate(aujourdHui, 'aujourdHui');
  const id = exigerIdProfil(profilId ?? (profil && profil.id));
  const opco: Record<string, EtatOpco> = {};
  for (const adaptateur of adaptateurs || []) {
    opco[adaptateur.id] = creerEntree(profil, adaptateur, aujourdHui);
  }
  return { profil: id, majLe: aujourdHui, opco };
}

function memesEtapes(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

// Rapproche une entrée existante de ce que dit le profil. Renvoie true si l'entrée a été modifiée.
function rapprocherEntree(etat: Etat, profil: ProfilLu, adaptateur: Adaptateur, aujourdHui: string, avis: Avis[] | undefined): boolean {
  const id = adaptateur.id;
  const entree = etat.opco[id];
  const nom = adaptateur.nom || id;
  const signaler = (genre: Avis['genre'], complement: Omit<Avis, 'opcoId' | 'nom' | 'genre'>) => {
    if (Array.isArray(avis)) avis.push({ opcoId: id, nom, genre, ...complement });
  };
  if (entree === null || typeof entree !== 'object') {
    etat.opco[id] = creerEntree(profil, adaptateur, aujourdHui);
    return true;
  }
  const reprise = repriseDe(profil, adaptateur, aujourdHui); // lève si dejaFait est invalide : l'erreur n'est jamais tue
  const applicabilite = applicabiliteDe(adaptateur, profil);
  const faites = etapesFaitesDe(entree);

  if (entreeIntacte(entree, adaptateur)) {
    // Rien n'a été noté par la personne : l'entrée suit le profil.
    const voulue = creerEntree(profil, adaptateur, aujourdHui);
    const identique = voulue.statut === entree.statut && memesEtapes(voulue.etapesFaites, faites)
      && !(reprise && reprise.dateDonnee && entree.depuis !== reprise.date);
    if (identique) return false;
    const venaitDeDejaFait = evenementsDe(entree).some((e) => origineAuto(e, adaptateur) === 'dejaFait');
    if (reprise) {
      signaler('dejafait-repris', { modifie: true, statut: voulue.statut, statutAvant: entree.statut });
    } else if (venaitDeDejaFait) {
      signaler('dejafait-retire', { modifie: true, statut: voulue.statut, statutAvant: entree.statut });
    } else if (voulue.statut === 'sans-objet') {
      signaler('devenu-sans-objet', { modifie: true, statut: voulue.statut, statutAvant: entree.statut, raison: applicabilite.raison });
      voulue.evenements = [...evenementsDe(entree), ...voulue.evenements];
    } else {
      signaler('redevenu-applicable', { modifie: true, statut: voulue.statut, statutAvant: entree.statut });
      voulue.evenements = [
        ...evenementsDe(entree),
        { date: aujourdHui, type: 'statut', statut: voulue.statut, note: 'De nouveau applicable d\'après le profil.', auto: 'applicable' },
      ];
    }
    etat.opco[id] = voulue;
    return true;
  }

  // La personne a noté quelque chose : on ne touche à rien, on signale seulement une contradiction avec le profil.
  if (reprise) {
    // Le profil est « en avance » sur le suivi s'il annonce des étapes qui n'y sont pas cochées, ou un compte actif
    // que le suivi ne dit pas actif (même quand toutes les étapes sont cochées : la dernière peut ne pas mener à « actif »).
    const manquantes = reprise.faites.filter((etapeId) => !faites.includes(etapeId));
    if (entree.statut !== reprise.statut && (manquantes.length > 0 || reprise.statut === 'actif')) {
      signaler('dejafait-a-confirmer', {
        modifie: false, statut: entree.statut, statutProfil: reprise.statut, commande: `statut ${id} ${reprise.statut}`,
      });
    }
  } else if (!applicabilite.oui && !STATUTS_TERMINAUX.includes(entree.statut)) {
    signaler('sans-objet-a-confirmer', {
      modifie: false, statut: entree.statut, raison: applicabilite.raison, commande: `statut ${id} sans-objet`,
    });
  }
  return false;
}

/**
 * Met l'état en accord avec le profil, sans jamais écraser ce que la personne a noté.
 *  - Ajoute les OPCO qui n'y figurent pas encore.
 *  - Pour un OPCO où rien n'a été noté à la main : reprend un « dejaFait » ajouté ou modifié après coup,
 *    passe à « sans-objet » si applicable(profil).oui est devenu faux, revient à « a-faire » s'il est redevenu vrai.
 *  - Pour un OPCO où quelque chose a été noté (étape, statut, relance) : ne change rien et signale la contradiction.
 * Modifie l'état reçu et le renvoie. majLe n'est mis à jour que si quelque chose a changé.
 * `avis` (facultatif) reçoit un objet par changement ou contradiction.
 */
export function synchroniserEtat(
  etat: Etat,
  profil: ProfilLu,
  adaptateurs: readonly Adaptateur[],
  aujourdHui: string,
  { avis }: { avis?: Avis[] } = {},
): Etat {
  exigerDate(aujourdHui, 'aujourdHui');
  if (etat === null || typeof etat !== 'object') {
    throw new Error('État absent : utilisez initialiserEtat pour le créer.');
  }
  if (etat.opco === undefined || etat.opco === null) etat.opco = {};
  let change = false;
  for (const adaptateur of adaptateurs || []) {
    if (!Object.hasOwn(etat.opco, adaptateur.id)) {
      etat.opco[adaptateur.id] = creerEntree(profil, adaptateur, aujourdHui);
      change = true;
    } else if (rapprocherEntree(etat, profil, adaptateur, aujourdHui, avis)) {
      change = true;
    }
  }
  if (change) etat.majLe = aujourdHui;
  return etat;
}

/**
 * Étapes placées avant l'étape donnée et qui ne sont pas notées faites (dans l'ordre de l'adaptateur).
 * Sert à avertir avant de noter une étape « au milieu » : l'attente qui suit ne serait pas surveillée.
 */
export function etapesAnterieuresNonFaites(etat: Etat | null | undefined, adaptateur: Adaptateur, etapeId: string): Etape[] {
  const etapes = etapesDe(adaptateur);
  const index = etapes.findIndex((e) => e.id === etapeId);
  if (index <= 0) return [];
  const faites = etapesFaitesDe(entreeDe(etat, adaptateur.id));
  return etapes.slice(0, index).filter((e) => !faites.includes(e.id));
}

/**
 * Marque une étape comme faite, applique son statutApres et ajoute l'événement.
 * Lève une erreur si l'étape n'existe pas dans l'adaptateur. Sans effet si l'étape est déjà notée.
 * Le statut ne recule jamais :
 *  - statutApres n'est appliqué que si l'étape notée est la plus avancée des étapes faites ;
 *  - un statut fixé à la main à « actif », « bloque » ou « sans-objet » est conservé (l'étape est cochée,
 *    l'événement ajouté, le statut ne bouge pas). Seul le « sans-objet » posé automatiquement cède la place.
 * Modifie l'état reçu et le renvoie.
 */
export function noterEtape(
  etat: Etat,
  adaptateur: Adaptateur,
  etapeId: string,
  { date, note = '' }: { date?: string; note?: string | null } = {},
): Etat {
  if (etat === null || typeof etat !== 'object') throw new Error('État absent : impossible de noter une étape.');
  const etapes = etapesDe(adaptateur);
  const index = etapes.findIndex((e) => e.id === etapeId);
  if (index === -1) {
    const connues = etapes.map((e) => e.id).join(', ') || 'aucune';
    throw new Error(`Étape inconnue pour ${adaptateur.nom || adaptateur.id} : ${JSON.stringify(etapeId)}. Étapes possibles : ${connues}.`);
  }
  const jour = exigerDate(date, 'date');
  const etape = etapes[index];
  if (etape.statutApres !== undefined && etape.statutApres !== null) {
    exigerStatut(etape.statutApres, `statutApres de l'étape ${etapeId}`);
  }

  if (etat.opco === undefined || etat.opco === null) etat.opco = {};
  if (!Object.hasOwn(etat.opco, adaptateur.id)) {
    etat.opco[adaptateur.id] = { statut: 'a-faire', depuis: jour, etapesFaites: [], evenements: [] };
  }
  const entree = etat.opco[adaptateur.id];
  if (!Array.isArray(entree.etapesFaites)) entree.etapesFaites = [];
  if (!Array.isArray(entree.evenements)) entree.evenements = [];

  if (entree.etapesFaites.includes(etapeId)) return etat;

  // À évaluer avant d'ajouter l'événement : c'est lui qui fait de l'entrée une entrée « notée à la main ».
  const fige = statutFige(etat, adaptateur);
  const sortDeSansObjet = entree.statut === 'sans-objet' && !fige;
  const dejaPlusLoin = entree.etapesFaites.some((id) => etapes.findIndex((e) => e.id === id) > index);
  entree.etapesFaites.push(etapeId);
  entree.evenements.push({ date: jour, type: 'etape-faite', etape: etapeId, note: typeof note === 'string' ? note : '' });

  if (!dejaPlusLoin && !fige) {
    let nouveau = entree.statut;
    if (etape.statutApres !== undefined && etape.statutApres !== null) nouveau = etape.statutApres;
    else if (entree.statut === 'a-faire' || entree.statut === undefined || sortDeSansObjet) nouveau = 'en-cours';
    if (nouveau !== entree.statut) {
      entree.statut = nouveau;
      entree.depuis = jour;
    }
  }

  etat.majLe = plusRecente(etat.majLe, jour);
  return etat;
}

/**
 * Fixe un statut à la main et ajoute l'événement. Lève une erreur si le statut est inconnu
 * ou si l'OPCO ne figure pas dans l'état. Modifie l'état reçu et le renvoie.
 */
export function noterStatut(
  etat: Etat,
  opcoId: string,
  statut: Statut | string,
  { date, note = '' }: { date?: string; note?: string | null } = {},
): Etat {
  if (etat === null || typeof etat !== 'object') throw new Error('État absent : impossible de fixer un statut.');
  const valide = exigerStatut(statut);
  const jour = exigerDate(date, 'date');
  if (!etat.opco || !Object.hasOwn(etat.opco, opcoId)) {
    const connus = etat.opco ? Object.keys(etat.opco).join(', ') : '';
    throw new Error(`OPCO inconnu dans l'état : ${JSON.stringify(opcoId)}. OPCO suivis : ${connus || 'aucun'}.`);
  }
  const entree = etat.opco[opcoId];
  if (!Array.isArray(entree.etapesFaites)) entree.etapesFaites = [];
  if (!Array.isArray(entree.evenements)) entree.evenements = [];
  entree.statut = valide;
  entree.depuis = jour;
  entree.evenements.push({ date: jour, type: 'statut', statut: valide, note: typeof note === 'string' ? note : '' });
  etat.majLe = plusRecente(etat.majLe, jour);
  return etat;
}

/**
 * Première étape de l'adaptateur qui n'est pas notée faite, ou null.
 * Renvoie aussi null quand l'OPCO est « actif » ou « sans-objet » : il n'y a plus rien à faire.
 */
export function prochaineEtape(etat: Etat | null | undefined, adaptateur: Pick<Adaptateur, 'id' | 'etapes'>): Etape | null {
  const entree = entreeDe(etat, adaptateur.id);
  if (entree && STATUTS_TERMINAUX.includes(entree.statut)) return null;
  const faites = etapesFaitesDe(entree);
  return etapesDe(adaptateur).find((e) => !faites.includes(e.id)) || null;
}

/**
 * Enregistre une relance faite par la personne pendant une attente : le délai repart de cette date.
 * Lève une erreur si la prochaine étape de l'OPCO n'est pas une attente (acteur « opco »).
 * Le statut ne change pas. Modifie l'état reçu et le renvoie.
 */
export function noterRelance(
  etat: Etat,
  adaptateur: Adaptateur,
  { date, note = '' }: { date?: string; note?: string | null } = {},
): Etat {
  if (etat === null || typeof etat !== 'object') throw new Error('État absent : impossible de noter une relance.');
  const jour = exigerDate(date, 'date');
  const nom = adaptateur.nom || adaptateur.id;
  const etape = prochaineEtape(etat, adaptateur);
  if (!etape || etape.acteur !== 'opco') {
    const situation = etape ? `la prochaine étape, « ${etape.titre || etape.id} », n'est pas une attente` : 'aucune étape n\'est en attente';
    throw new Error(`${nom} : pas de relance à noter, ${situation}. Une relance se note quand c'est à l'OPCO de répondre.`);
  }
  if (etat.opco === undefined || etat.opco === null) etat.opco = {};
  if (!Object.hasOwn(etat.opco, adaptateur.id)) {
    etat.opco[adaptateur.id] = { statut: 'a-faire', depuis: jour, etapesFaites: [], evenements: [] };
  }
  const entree = etat.opco[adaptateur.id];
  if (!Array.isArray(entree.evenements)) entree.evenements = [];
  entree.evenements.push({ date: jour, type: 'relance', etape: etape.id, note: typeof note === 'string' ? note : '' });
  etat.majLe = plusRecente(etat.majLe, jour);
  return etat;
}

type Reperes = { demandeLe: string; depuis: string; derniereRelance: string | null; nombreRelances: number };

// Repères d'une attente :
//  - demandeLe : date de l'événement « etape-faite » de l'étape précédente (le plus récent s'il y en a plusieurs) ;
//    à défaut (attente en première position), date du statut courant ;
//  - depuis : date d'où court le délai, c'est-à-dire la dernière relance notée depuis la demande, sinon demandeLe.
function reperesAttente(entree: EtatOpco | undefined, adaptateur: Adaptateur, etape: Etape): Reperes | null {
  const etapes = etapesDe(adaptateur);
  const index = etapes.findIndex((e) => e.id === etape.id);
  let demandeLe: string | null = null;
  if (index > 0) {
    const precedente = etapes[index - 1].id;
    for (const evenement of evenementsDe(entree)) {
      if (evenement && evenement.type === 'etape-faite' && evenement.etape === precedente
        && !Number.isNaN(versTempsUTC(evenement.date))) {
        demandeLe = demandeLe === null ? evenement.date : plusRecente(demandeLe, evenement.date);
      }
    }
  }
  if (demandeLe === null) demandeLe = entree && !Number.isNaN(versTempsUTC(entree.depuis)) ? entree.depuis : null;
  if (demandeLe === null) return null;

  let derniereRelance: string | null = null;
  let nombreRelances = 0;
  for (const evenement of evenementsDe(entree)) {
    if (!evenement || evenement.type !== 'relance') continue;
    if (evenement.etape !== undefined && evenement.etape !== etape.id) continue;
    if (Number.isNaN(versTempsUTC(evenement.date)) || versTempsUTC(evenement.date) < versTempsUTC(demandeLe)) continue;
    nombreRelances += 1;
    derniereRelance = derniereRelance === null ? evenement.date : plusRecente(derniereRelance, evenement.date);
  }
  return { demandeLe, depuis: derniereRelance === null ? demandeLe : derniereRelance, derniereRelance, nombreRelances };
}

// Mesure d'une étape d'attente : null si ce n'en est pas une ou si le départ est inconnu.
// Une attente est dépassée quand le nombre de jours écoulés est strictement supérieur au délai.
function mesurerAttente(entree: EtatOpco | undefined, adaptateur: Adaptateur, etape: Etape, aujourdHui: string) {
  if (!etape || etape.acteur !== 'opco') return null;
  const delaiJours = etape.attente ? etape.attente.delaiJours : undefined;
  if (typeof delaiJours !== 'number' || !Number.isFinite(delaiJours)) return null;
  const reperes = reperesAttente(entree, adaptateur, etape);
  if (reperes === null) return null;
  const joursEcoules = joursEntre(reperes.depuis, aujourdHui);
  return { ...reperes, joursEcoules, delaiJours, depassee: joursEcoules > delaiJours };
}

/**
 * Prochaine action de chaque OPCO qui en a une, dans l'ordre des adaptateurs.
 * `requisPour` (facultatif) : fonction (etape, profil) → chemins réellement nécessaires pour ce profil
 * (voir adaptateurs/index.ts) ; sans elle, `etape.requis` est pris tel quel.
 */
export function prochainesActions(
  etat: Etat | null | undefined,
  adaptateurs: readonly Adaptateur[],
  profil: ProfilLu,
  aujourdHui: string,
  { requisPour }: { requisPour?: (etape: Etape, profil: ProfilLu) => unknown } = {},
): ProchaineAction[] {
  exigerDate(aujourdHui, 'aujourdHui');
  const requisDe = (etape: Etape): unknown[] => {
    const requis = typeof requisPour === 'function' ? requisPour(etape, profil) : etape.requis;
    return Array.isArray(requis) ? requis : [];
  };
  const actions: ProchaineAction[] = [];
  for (const adaptateur of adaptateurs || []) {
    const etape = prochaineEtape(etat, adaptateur);
    if (!etape) continue;
    const entree = entreeDe(etat, adaptateur.id);
    const attente = mesurerAttente(entree, adaptateur, etape, aujourdHui);
    actions.push({
      opcoId: adaptateur.id,
      nom: adaptateur.nom,
      statut: entree && entree.statut ? entree.statut : 'a-faire',
      etape,
      acteur: etape.acteur,
      bloquePar: champsManquants(profil, requisDe(etape)),
      enRetard: attente !== null && attente.depassee,
    });
  }
  return actions;
}

/**
 * Étapes d'attente (acteur « opco ») en cours dont le délai est dépassé.
 * `depuis` est la date d'où court le délai : la dernière relance notée, sinon la demande d'origine (`demandeLe`).
 */
export function relancesDues(etat: Etat | null | undefined, adaptateurs: readonly Adaptateur[], aujourdHui: string): Relance[] {
  exigerDate(aujourdHui, 'aujourdHui');
  const relances: Relance[] = [];
  for (const adaptateur of adaptateurs || []) {
    const etape = prochaineEtape(etat, adaptateur);
    if (!etape) continue;
    const entree = entreeDe(etat, adaptateur.id);
    const attente = mesurerAttente(entree, adaptateur, etape, aujourdHui);
    if (attente === null || !attente.depassee) continue;
    relances.push({
      opcoId: adaptateur.id,
      nom: adaptateur.nom,
      etape,
      depuis: attente.depuis,
      joursEcoules: attente.joursEcoules,
      delaiJours: attente.delaiJours,
      relance: etape.attente && typeof etape.attente.relance === 'string' ? etape.attente.relance : '',
      demandeLe: attente.demandeLe,
      derniereRelance: attente.derniereRelance,
      nombreRelances: attente.nombreRelances,
    });
  }
  return relances;
}
