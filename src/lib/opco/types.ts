// Types du module OPCO (logique pure). Portage de l'outil opco-parleremploi : mêmes formes de données,
// typées. Aucune dépendance à Supabase ni à Next.

// ── Profil d'un organisme ────────────────────────────────────────────────────

/** Valeur facultative du profil : absente, null (à compléter) ou renseignée. */
type Champ<T> = T | null | undefined;

export type Adresse = {
  ligne1?: Champ<string>;
  codePostal?: Champ<string>;
  ville?: Champ<string>;
  departement?: Champ<string>;
  region?: Champ<string>;
};

export type Qualiopi = {
  certifie?: Champ<boolean>;
  categories?: Champ<string[]>;
  valableJusquau?: Champ<string>;
  numeroCertificat?: Champ<string>;
  certificateur?: Champ<string>;
  valableDepuis?: Champ<string>;
};

export type Activites = {
  formationContinue?: Champ<boolean>;
  apprentissage?: Champ<boolean>;
};

export type Organisme = {
  denomination?: Champ<string>;
  formeJuridique?: Champ<string>;
  siren?: Champ<string>;
  siret?: Champ<string>;
  nda?: Champ<string>;
  naf?: Champ<string>;
  dateCreation?: Champ<string>;
  adresse?: Champ<Adresse>;
  qualiopi?: Champ<Qualiopi>;
  activites?: Champ<Activites>;
};

export type Personne = {
  civilite?: Champ<string>;
  prenom?: Champ<string>;
  nom?: Champ<string>;
  fonction?: Champ<string>;
};

export type Contact = Personne & {
  email?: Champ<string>;
  telephone?: Champ<string>;
};

/** Ce que la personne a déjà fait auprès d'un OPCO avant d'utiliser l'outil (repris dans l'état). */
export type DejaFait = {
  statut?: Champ<Statut>;
  date?: Champ<string>;
  note?: Champ<string>;
};

/**
 * Profil d'un organisme : même forme que `profils/exemple.json` de l'outil. Dans l'ERP, il est rangé sans `id`
 * (`opco_profiles.data`) ; `id` reste accepté pour les fonctions qui en ont besoin (voir `initialiserEtat`).
 */
export type Profil = {
  id?: Champ<string>;
  organisme?: Champ<Organisme>;
  representantLegal?: Champ<Personne>;
  contact?: Champ<Contact>;
  dejaFait?: Champ<Record<string, DejaFait | null>>;
  sources?: Champ<Record<string, string>>;
};

/** Profil tel qu'une fonction tolérante peut le recevoir (les adaptateurs supportent un profil absent). */
export type ProfilLu = Profil | null | undefined;

// ── Adaptateurs OPCO ─────────────────────────────────────────────────────────

export type IdOpco =
  | 'atlas' | 'akto' | 'opco2i' | 'opcommerce' | 'mobilites' | 'ocapiat'
  | 'constructys' | 'opcoep' | 'afdas' | 'uniformation' | 'sante';

export type Statut =
  | 'a-faire'
  | 'en-cours'
  | 'compte-cree'
  | 'rattachement-demande'
  | 'demande-envoyee'
  | 'attente-validation'
  | 'attente-courrier'
  | 'actif'
  | 'sans-objet'
  | 'bloque';

export type Groupe = 'en-ligne' | 'contact' | 'aucun';
export type NiveauPreuve = 'ecran' | 'utilisateur' | 'non-confirme';
export type Acteur = 'outil' | 'humain' | 'opco';
export type TypeChamp = 'texte' | 'select' | 'select-prefixe' | 'radio';
export type Canal = 'formulaire' | 'email' | 'telephone';

export type ChampFormulaire = {
  selecteur: string;
  type: TypeChamp;
  /** Chemin du profil (liste blanche : organisme, representantLegal, contact). */
  source?: string;
  /** Valeur littérale. */
  valeur?: string;
  /** Identifiant d'un modèle de message dont le corps rendu remplit le champ. */
  message?: string;
  /** Radio cochée seulement si la valeur du profil à `chemin` vaut `egal`. */
  si?: { chemin: string; egal: string };
};

/** Bouton ou lien à cliquer pour ouvrir le formulaire : jamais un bouton d'envoi. */
export type Declencheur = { role: 'button' | 'link'; nom: string };

export type Formulaire = {
  url: string;
  hotesAutorises: string[];
  captcha: boolean;
  declencheur?: Declencheur;
  champs: ChampFormulaire[];
  aFaireParVous: string[];
};

export type MessageEtape = { modele: string; canal: Canal; destinataire: string };

export type Attente = { delaiJours: number; relance: string };

export type Etape = {
  id: string;
  titre: string;
  acteur: Acteur;
  description: string;
  confirme: boolean;
  requis: string[];
  statutApres: Statut;
  formulaire?: Formulaire;
  message?: MessageEtape;
  attente?: Attente;
};

export type Applicabilite = { oui: boolean; raison: string };

export type Adaptateur = {
  id: IdOpco;
  nom: string;
  groupe: Groupe;
  /** `url` vaut null quand l'adresse du portail n'a pas été relevée. */
  portail: { nom: string; url: string | null };
  resume: string;
  preuve: { niveau: NiveauPreuve; date: string; source: string; limites: string };
  contacts: { telephone?: string; email?: string; formulaire?: string; horaires?: string };
  applicable: (profil?: ProfilLu) => Applicabilite;
  etapes: Etape[];
};

// ── État d'avancement ────────────────────────────────────────────────────────

export type TypeEvenement = 'etape-faite' | 'statut' | 'relance';

export type Evenement = {
  date: string;
  type: TypeEvenement;
  /** Étape faite (`etape-faite`) ou attente relancée (`relance`). */
  etape?: string;
  /** Statut fixé (`statut`). */
  statut?: Statut;
  note: string;
  /** Présent quand l'événement est déduit du profil, pas noté par la personne. */
  auto?: 'dejaFait' | 'applicable';
};

export type EtatOpco = {
  statut: Statut;
  depuis: string;
  etapesFaites: string[];
  evenements: Evenement[];
};

/** `profil` : identifiant du profil (dans l'ERP, l'identifiant de l'organisation). */
export type Etat = {
  profil: string;
  majLe: string;
  opco: Record<string, EtatOpco>;
};

export type GenreAvis =
  | 'dejafait-repris'
  | 'dejafait-retire'
  | 'devenu-sans-objet'
  | 'redevenu-applicable'
  | 'dejafait-a-confirmer'
  | 'sans-objet-a-confirmer';

/** Changement ou contradiction signalé par `synchroniserEtat`. */
export type Avis = {
  opcoId: string;
  nom: string;
  genre: GenreAvis;
  modifie: boolean;
  statut: Statut;
  statutAvant?: Statut;
  statutProfil?: Statut;
  raison?: string;
  /** Suite de la ligne de commande de l'outil à lancer pour confirmer (ex. « statut akto actif »). */
  commande?: string;
};

export type ProchaineAction = {
  opcoId: string;
  nom: string;
  statut: Statut;
  etape: Etape;
  acteur: Acteur;
  /** Chemins du profil manquants pour cette étape. */
  bloquePar: string[];
  enRetard: boolean;
};

/** Attente dépassée (`relancesDues`). `depuis` : dernière relance notée, sinon la demande d'origine. */
export type Relance = {
  opcoId: string;
  nom: string;
  etape: Etape;
  depuis: string;
  joursEcoules: number;
  delaiJours: number;
  relance: string;
  demandeLe: string;
  derniereRelance: string | null;
  nombreRelances: number;
};

// ── Remplissage ──────────────────────────────────────────────────────────────

/** Une saisie à faire dans la page. Une radio porte `valeur: true` (cocher). */
export type Action = { selecteur: string; type: TypeChamp; valeur: string | true };

export type ChampIgnore = { selecteur: string; raison: string };

export type PlanRemplissage = {
  actions: Action[];
  ignores: ChampIgnore[];
  manquants: string[];
  aFaireParVous: string[];
};

/** Réponse de `GET /api/opco/extension/plan` (sans `ok`), voir docs/opco/CONTRAT.md. */
export type PlanExtension = {
  opco: { id: string; nom: string };
  etape: { id: string; titre: string };
  hotesAutorises: string[];
  captcha: boolean;
  declencheur: Declencheur | null;
  actions: Action[];
  aFaireParVous: string[];
  manquants: string[];
};
