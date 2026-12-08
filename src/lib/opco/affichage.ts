// Logique d'affichage du module OPCO (écrans de l'ERP). Fonctions pures, sans Supabase ni Next :
// elles ne font que préparer ce que les pages montrent, à partir des fonctions métier de src/lib/opco/.
// Aucune règle métier n'est recodée ici : statuts, étapes, relances et requis viennent de etat.ts,
// adaptateurs/index.ts, messages.ts et profil.ts. Testées dans tests/opco/affichage.test.ts.

import type { OrgKind } from "@/lib/org-kind";
import { applicabilite, requisPour } from "./adaptateurs";
import { FAMILLE_STATUT, joursEntre, LIBELLES_STATUT, prochaineEtape, relancesDues, statutFige } from "./etat";
import { formaterDate } from "./messages";
import { champsManquants, LIBELLES_CHAMP, lire } from "./profil";
import type { ProfilDepuisApi } from "./recherche-entreprises";
import type { Adaptateur, Avis, Etape, Etat, Evenement, Formulaire, Profil, ProfilLu, Statut } from "./types";

export type Famille = (typeof FAMILLE_STATUT)[Statut];

// ── Accès ────────────────────────────────────────────────────────────────────

/**
 * Où renvoyer une personne qui n'a pas accès au module (admin et coordination seulement), ou null si elle y a accès.
 * Une organisation interne repart au tableau de bord de l'ERP ; un organisme client, qui n'a que ce module, à son compte.
 */
export function destinationSiRefuse(role: string, orgKind: OrgKind): string | null {
  if (role === "admin" || role === "coordinator") return null;
  return orgKind === "opco_client" ? "/compte" : "/dashboard";
}

// ── Couleurs des statuts (thème clair et sombre) ─────────────────────────────

export const CLASSES_FAMILLE: Readonly<Record<Famille, { pastille: string; point: string }>> = Object.freeze({
  actif: {
    pastille: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    point: "bg-emerald-500",
  },
  attente: {
    pastille: "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
    point: "bg-sky-500",
  },
  "a-faire": {
    pastille: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    point: "bg-amber-500",
  },
  neutre: {
    pastille: "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300",
    point: "bg-zinc-400",
  },
  alerte: {
    pastille: "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300",
    point: "bg-red-500",
  },
});

// ── Synthèse du tableau de bord ──────────────────────────────────────────────

export type Synthese = {
  actifs: number;
  attente: number;
  aFaire: number;
  bloques: number;
  relances: number;
  /** OPCO suivis : tous sauf les « sans objet ». */
  suivis: number;
};

/** Les quatre tuiles du tableau de bord, d'après FAMILLE_STATUT et relancesDues. */
export function synthese(etat: Etat, adaptateurs: readonly Adaptateur[], aujourdHui: string): Synthese {
  const s: Synthese = { actifs: 0, attente: 0, aFaire: 0, bloques: 0, relances: 0, suivis: 0 };
  for (const a of adaptateurs) {
    const statut = etat.opco[a.id]?.statut ?? "a-faire";
    const famille = FAMILLE_STATUT[statut];
    if (famille === "neutre") continue;
    s.suivis += 1;
    if (famille === "actif") s.actifs += 1;
    else if (famille === "attente") s.attente += 1;
    else if (famille === "alerte") s.bloques += 1;
    else s.aFaire += 1;
  }
  s.relances = relancesDues(etat, adaptateurs, aujourdHui).length;
  return s;
}

// ── Bouton principal d'une carte ─────────────────────────────────────────────

export type ActionPrincipale =
  | { genre: "extension"; url: string; libelle: string }
  | { genre: "message"; libelle: string }
  | { genre: "fiche"; libelle: string };

/**
 * Un seul bouton principal par OPCO : « Préremplir avec l'extension » si l'étape a un formulaire,
 * « Voir la demande » si elle produit un message, sinon « Ouvrir la fiche ».
 */
export function actionPrincipale(etape: Etape | null | undefined): ActionPrincipale {
  if (etape?.formulaire) return { genre: "extension", url: etape.formulaire.url, libelle: "Préremplir avec l’extension" };
  if (etape?.message) return { genre: "message", libelle: "Voir la demande" };
  return { genre: "fiche", libelle: "Ouvrir la fiche" };
}

// ── Jauge de complétude du profil ────────────────────────────────────────────

export type Jauge = { total: number; presents: number; pourcentage: number; manquants: string[] };

/**
 * Part des champs du profil requis par les étapes qui restent à faire (requisPour), qui sont renseignés.
 * Sont écartés : les OPCO qui ne s'appliquent pas au profil, ceux dont le compte est actif, et ceux qu'on a passés
 * à la main en « Sans objet ». Les étapes déjà faites ne comptent pas.
 */
export function jaugeCompletude(etat: Etat | null | undefined, adaptateurs: readonly Adaptateur[], profil: ProfilLu): Jauge {
  const requis: string[] = [];
  for (const a of adaptateurs) {
    if (!applicabilite(a, profil).oui) continue;
    const entree = etat?.opco[a.id];
    if (entree?.statut === "actif") continue;
    if (entree?.statut === "sans-objet" && etat && statutFige(etat, a)) continue;
    const faites = entree?.etapesFaites ?? [];
    for (const etape of a.etapes) {
      if (faites.includes(etape.id)) continue;
      for (const chemin of requisPour(etape, profil)) if (!requis.includes(chemin)) requis.push(chemin);
    }
  }
  const manquants = champsManquants(profil, requis);
  const presents = requis.length - manquants.length;
  const pourcentage = requis.length === 0 ? 100 : Math.round((presents / requis.length) * 100);
  return { total: requis.length, presents, pourcentage, manquants };
}

// ── Liens ────────────────────────────────────────────────────────────────────

/** Lien « mailto: » avec objet et corps encodés (retours à la ligne en CRLF, comme le veut la RFC 6068). */
export function lienMailto(destinataire: string, objet: string, corps: string): string {
  const encoder = (t: string) => encodeURIComponent(t.replace(/\r?\n/g, "\r\n"));
  const params: string[] = [];
  if (objet) params.push(`subject=${encoder(objet)}`);
  if (corps) params.push(`body=${encoder(corps)}`);
  return `mailto:${destinataire.trim()}${params.length ? `?${params.join("&")}` : ""}`;
}

/** Lien « tel: » : chiffres et « + » seulement. */
export function lienTel(numero: string): string {
  return `tel:${numero.replace(/[^\d+]/g, "")}`;
}

// ── Texte des messages ───────────────────────────────────────────────────────

export type Segment = { texte: string; aCompleter: boolean };

/** Découpe un message rendu pour mettre en évidence les « [à compléter : …] ». */
export function segmentsACompleter(texte: string): Segment[] {
  const segments: Segment[] = [];
  let position = 0;
  for (const m of texte.matchAll(/\[à compléter : [^\]\n]*\]/g)) {
    const index = m.index ?? 0;
    if (index > position) segments.push({ texte: texte.slice(position, index), aCompleter: false });
    segments.push({ texte: m[0], aCompleter: true });
    position = index + m[0].length;
  }
  if (position < texte.length) segments.push({ texte: texte.slice(position), aCompleter: false });
  return segments;
}

/** Libellé français d'un chemin du profil (le chemin lui-même s'il n'a pas de libellé). */
export function libelleChamp(chemin: string): string {
  return LIBELLES_CHAMP[chemin] ?? chemin;
}

// ── Formulaire d'une étape : ce que l'extension remplira ─────────────────────

export type ChampPrevu = { cle: string; libelle: string; valeur: string | null; fois: number };

function enClair(valeur: unknown): string | null {
  if (valeur === undefined || valeur === null) return null;
  if (typeof valeur === "string") {
    const t = valeur.trim();
    return t === "" ? null : formaterDate(t);
  }
  if (typeof valeur === "boolean") return valeur ? "oui" : "non";
  if (typeof valeur === "number") return String(valeur);
  if (Array.isArray(valeur)) {
    const morceaux = valeur.map(enClair).filter((m): m is string => m !== null);
    return morceaux.length ? morceaux.join(", ") : null;
  }
  return null;
}

/**
 * Champs que l'extension remplira, avec la valeur du profil (null si elle manque). Un même chemin du profil
 * n'apparaît qu'une fois (`fois` compte les saisies, ex. e-mail à confirmer) ; une radio conditionnelle se lit
 * comme son chemin ; un champ rempli par un modèle de message renvoie au message de l'étape.
 */
export function champsPrevus(formulaire: Pick<Formulaire, "champs">, profil: ProfilLu): ChampPrevu[] {
  const liste: ChampPrevu[] = [];
  const ajouter = (cle: string, libelle: string, valeur: string | null) => {
    const deja = liste.find((c) => c.cle === cle);
    if (deja) deja.fois += 1;
    else liste.push({ cle, libelle, valeur, fois: 1 });
  };
  for (const champ of formulaire.champs) {
    const chemin = champ.type === "radio" ? champ.si?.chemin : champ.source;
    if (chemin) ajouter(chemin, libelleChamp(chemin), enClair(lire(profil, chemin)));
    else if (champ.message) ajouter(`message:${champ.message}`, "Texte de la demande", "rédigé à partir de votre profil (ci-dessous)");
    else if (champ.valeur) ajouter(`valeur:${champ.selecteur}`, "Choix imposé par le formulaire", champ.valeur);
  }
  return liste;
}

// ── Attente et relance ───────────────────────────────────────────────────────

export type SuiviAttente = {
  etape: Etape;
  demandeLe: string;
  depuis: string;
  derniereRelance: string | null;
  nombreRelances: number;
  delaiJours: number;
  joursEcoules: number;
  /** Premier jour où la relance est due. */
  relanceLe: string;
  due: boolean;
  consigne: string;
};

/** « AAAA-MM-JJ » + n jours. */
export function ajouterJours(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Date assez lointaine pour que toute attente y soit dépassée : relancesDues donne alors les repères de chacune.
const HORIZON = "9999-12-31";

/**
 * Où en est l'attente de la prochaine étape (acteur « opco ») : depuis quand, délai, relance due ou non.
 * Les repères viennent de relancesDues (calculés à l'horizon pour les obtenir même avant l'échéance) ;
 * « due » est la réponse de relancesDues pour aujourd'hui. null si la prochaine étape n'est pas une attente.
 */
export function suiviAttente(etat: Etat, adaptateur: Adaptateur, aujourdHui: string): SuiviAttente | null {
  const etape = prochaineEtape(etat, adaptateur);
  if (!etape || etape.acteur !== "opco" || !etape.attente) return null;
  const reperes = relancesDues(etat, [adaptateur], HORIZON)[0];
  if (!reperes) return null;
  const due = relancesDues(etat, [adaptateur], aujourdHui).length > 0;
  return {
    etape,
    demandeLe: reperes.demandeLe,
    depuis: reperes.depuis,
    derniereRelance: reperes.derniereRelance,
    nombreRelances: reperes.nombreRelances,
    delaiJours: reperes.delaiJours,
    joursEcoules: joursEntre(reperes.depuis, aujourdHui),
    relanceLe: ajouterJours(reperes.depuis, reperes.delaiJours + 1),
    due,
    consigne: reperes.relance,
  };
}

// ── Historique ───────────────────────────────────────────────────────────────

export function libelleEvenement(evenement: Evenement, adaptateur: Pick<Adaptateur, "etapes">): { titre: string; origine: string | null } {
  const titreEtape = (id?: string) => adaptateur.etapes.find((e) => e.id === id)?.titre ?? id ?? "";
  let titre: string;
  if (evenement.type === "etape-faite") titre = `Étape faite : ${titreEtape(evenement.etape)}`;
  else if (evenement.type === "statut") titre = `Statut : ${evenement.statut ? LIBELLES_STATUT[evenement.statut] : "inconnu"}`;
  else titre = evenement.etape ? `Relance (${titreEtape(evenement.etape)})` : "Relance";
  const origine = evenement.auto === "dejaFait" ? "Repris du profil (« déjà fait »)"
    : evenement.auto === "applicable" ? "Déduit du profil"
      : null;
  return { titre, origine };
}

// ── Avis de synchronisation ──────────────────────────────────────────────────

const libelle = (s?: Statut) => (s ? `« ${LIBELLES_STATUT[s]} »` : "");

/** Phrase d'un avis de synchronisation avec le profil. */
export function texteAvis(avis: Avis): string {
  switch (avis.genre) {
    case "dejafait-repris":
      return `${avis.nom} : statut repris de votre profil, ${libelle(avis.statutAvant)} devient ${libelle(avis.statut)}.`;
    case "dejafait-retire":
      return `${avis.nom} : l’indication « déjà fait » a été retirée du profil, le statut revient à ${libelle(avis.statut)}.`;
    case "devenu-sans-objet":
      return `${avis.nom} : ne concerne plus votre organisme d’après le profil.${avis.raison ? ` ${avis.raison}` : ""}`;
    case "redevenu-applicable":
      return `${avis.nom} : concerne de nouveau votre organisme d’après le profil, statut ${libelle(avis.statut)}.`;
    case "dejafait-a-confirmer":
      return `${avis.nom} : votre profil indique ${libelle(avis.statutProfil)}, le suivi indique ${libelle(avis.statut)}. À confirmer.`;
    case "sans-objet-a-confirmer":
      return `${avis.nom} : d’après le profil, cet OPCO ne concerne pas votre organisme, mais un suivi est en cours.${avis.raison ? ` ${avis.raison}` : ""}`;
  }
}

/** Statut à proposer pour régler une contradiction signalée, ou null s'il n'y a rien à confirmer. */
export function statutPropose(avis: Avis): Statut | null {
  if (avis.genre === "dejafait-a-confirmer") return avis.statutProfil ?? null;
  if (avis.genre === "sans-objet-a-confirmer") return "sans-objet";
  return null;
}

/** Pourquoi un OPCO est « sans objet » : raison de l'adaptateur, sinon la note du dernier statut posé. */
export function raisonSansObjet(etat: Etat, adaptateur: Adaptateur, profil: ProfilLu): string {
  const a = applicabilite(adaptateur, profil);
  if (!a.oui && a.raison) return a.raison;
  const evenements = etat.opco[adaptateur.id]?.evenements ?? [];
  const dernier = [...evenements].reverse().find((e) => e.type === "statut" && e.statut === "sans-objet");
  return dernier?.note?.trim() || "Marqué « Sans objet » à la main.";
}

// ── Formulaire du profil ─────────────────────────────────────────────────────

/** Copie du profil où `chemin` (« organisme.adresse.ville ») vaut `valeur` ; les rubriques manquantes sont créées. */
export function avecValeur(profil: Profil, chemin: string, valeur: unknown): Profil {
  const cles = chemin.split(".");
  const copie = structuredClone(profil) as Record<string, unknown>;
  let courant = copie;
  for (const cle of cles.slice(0, -1)) {
    const suivant = courant[cle];
    if (suivant === null || typeof suivant !== "object" || Array.isArray(suivant)) courant[cle] = {};
    courant = courant[cle] as Record<string, unknown>;
  }
  courant[cles[cles.length - 1]] = valeur;
  return copie as Profil;
}

function estVide(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);
}

// Feuilles (chemin, valeur) d'un objet de valeurs simples.
function feuilles(objet: unknown, prefixe = ""): [string, unknown][] {
  if (objet === null || typeof objet !== "object" || Array.isArray(objet)) return [[prefixe, objet]];
  return Object.entries(objet as Record<string, unknown>).flatMap(([cle, v]) => feuilles(v, prefixe ? `${prefixe}.${cle}` : cle));
}

export type Fusion = { profil: Profil; remplis: string[]; conserves: string[] };

/**
 * Ajoute au profil les champs trouvés par l'API publique, sans écraser ce que la personne a déjà saisi.
 * `remplis` : chemins remplis ; `conserves` : chemins déjà saisis, d'une autre valeur, laissés tels quels.
 */
export function fusionnerSansEcraser(profil: Profil, donnees: ProfilDepuisApi): Fusion {
  let resultat = profil;
  const remplis: string[] = [];
  const conserves: string[] = [];
  for (const [chemin, valeur] of feuilles(donnees)) {
    if (estVide(valeur)) continue;
    const actuel = lire(resultat, chemin);
    if (estVide(actuel)) {
      resultat = avecValeur(resultat, chemin, valeur);
      remplis.push(chemin);
    } else if (String(actuel).trim() !== String(valeur).trim()) {
      conserves.push(chemin);
    }
  }
  return { profil: resultat, remplis, conserves };
}

/** Profil prêt à enregistrer : textes nettoyés, champs vides à null, catégories vides retirées. */
export function videsEnNull(profil: Profil): Profil {
  const nettoyer = (v: unknown): unknown => {
    if (typeof v === "string") return v.trim() === "" ? null : v.trim();
    if (Array.isArray(v)) return v.map(nettoyer).filter((x) => x !== null);
    if (v !== null && typeof v === "object") {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, nettoyer(x)]));
    }
    return v;
  };
  return nettoyer(profil) as Profil;
}

export type MessageChamp = { niveau: "erreur" | "avertissement"; texte: string };

const MOTIF_CHEMIN = /\s*\(((?:organisme|representantLegal|contact)\.[A-Za-z.]+)\)/;

/** Message de validerProfil allégé pour un écran : sans le chemin technique ni la consigne propre au fichier JSON. */
export function nettoyerMessage(message: string): string {
  return message.replace(MOTIF_CHEMIN, "").replace(", entre guillemets,", ",");
}

/**
 * Range les messages de validerProfil sous le champ qu'ils concernent (chemin cité entre parenthèses ;
 * l'écart SIREN / SIRET va sous le SIREN). Ce qui ne se rattache à aucun champ reste dans `generaux`.
 */
export function rattacherMessages(resultat: { erreurs: string[]; avertissements: string[] }): {
  parChamp: Record<string, MessageChamp[]>;
  generaux: MessageChamp[];
} {
  const parChamp: Record<string, MessageChamp[]> = {};
  const generaux: MessageChamp[] = [];
  const ranger = (niveau: MessageChamp["niveau"], message: string) => {
    const chemin = MOTIF_CHEMIN.exec(message)?.[1] ?? (/\bSIREN\b/.test(message) ? "organisme.siren" : null);
    const m = { niveau, texte: nettoyerMessage(message) };
    if (chemin) (parChamp[chemin] ??= []).push(m);
    else generaux.push(m);
  };
  resultat.erreurs.forEach((e) => ranger("erreur", e));
  resultat.avertissements.forEach((a) => ranger("avertissement", a));
  return { parChamp, generaux };
}

// ── Extension ────────────────────────────────────────────────────────────────

/** Formulaires que l'extension sait préremplir, OPCO par OPCO (d'après les étapes des adaptateurs). */
export function formulairesPrisEnCharge(adaptateurs: readonly Adaptateur[]): { opcoId: string; nom: string; hotes: string[] }[] {
  return adaptateurs
    .map((a) => ({
      opcoId: a.id,
      nom: a.nom,
      hotes: [...new Set(a.etapes.flatMap((e) => (e.formulaire ? e.formulaire.hotesAutorises : [])))],
    }))
    .filter((f) => f.hotes.length > 0);
}
