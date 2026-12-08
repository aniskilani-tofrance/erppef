// Préremplissage du profil à partir de l'API publique « Recherche d'entreprises »
// (https://recherche-entreprises.api.gouv.fr, réponse de GET /search?q=<siret>, schéma relevé dans sa
// documentation OpenAPI). Seul le SIRET est transmis ; à appeler côté serveur.
//
// `versProfil` est pure et tolère tout champ absent : ce qui n'est pas dans la réponse n'est pas inventé.

import { siretValide } from "./profil";
import type { Organisme, Personne } from "./types";

export const URL_RECHERCHE_ENTREPRISES = 'https://recherche-entreprises.api.gouv.fr/search';

/** Champs du profil que la réponse de l'API permet de remplir (seuls les champs trouvés sont présents). */
export type ProfilDepuisApi = {
  organisme: Pick<Organisme, 'denomination' | 'siren' | 'siret' | 'naf' | 'formeJuridique'> & {
    adresse?: { ligne1?: string; codePostal?: string; ville?: string; departement?: string; region?: string };
  };
  representantLegal?: Pick<Personne, 'prenom' | 'nom' | 'fonction'>;
};

// Codes de région de l'INSEE (l'API renvoie `siege.region` sous forme de code, ex. « 11 »).
const REGIONS: Readonly<Record<string, string>> = Object.freeze({
  '01': 'Guadeloupe',
  '02': 'Martinique',
  '03': 'Guyane',
  '04': 'La Réunion',
  '06': 'Mayotte',
  '11': 'Île-de-France',
  '24': 'Centre-Val de Loire',
  '27': 'Bourgogne-Franche-Comté',
  '28': 'Normandie',
  '32': 'Hauts-de-France',
  '44': 'Grand Est',
  '52': 'Pays de la Loire',
  '53': 'Bretagne',
  '75': 'Nouvelle-Aquitaine',
  '76': 'Occitanie',
  '84': 'Auvergne-Rhône-Alpes',
  '93': "Provence-Alpes-Côte d'Azur",
  '94': 'Corse',
});

// Catégories juridiques de l'INSEE les plus courantes pour un organisme de formation (`nature_juridique`).
// Un code absent de cette liste n'est pas traduit : la forme juridique reste à compléter.
const FORMES_JURIDIQUES: Readonly<Record<string, string>> = Object.freeze({
  '1000': 'Entrepreneur individuel',
  '5498': 'EURL',
  '5499': 'SARL',
  '5710': 'SAS',
  '5720': 'SASU',
  '9220': 'Association déclarée',
});

type Objet = Record<string, unknown>;

function objet(valeur: unknown): Objet | undefined {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur) ? (valeur as Objet) : undefined;
}

function texte(valeur: unknown): string | undefined {
  if (typeof valeur !== 'string') return undefined;
  const propre = valeur.replace(/\s+/g, ' ').trim();
  return propre === '' ? undefined : propre;
}

// « 1 PLACE X 93400 SAINT-OUEN-SUR-SEINE » → « 1 PLACE X » : l'adresse complète de l'API se termine par le code postal
// et la commune, rangés à part dans le profil. Sans cette fin reconnue, l'adresse est reconstituée à partir de la voie.
function ligneAdresse(siege: Objet, codePostal: string | undefined, ville: string | undefined): string | undefined {
  const complete = texte(siege.adresse);
  if (complete && codePostal && ville) {
    const fin = ` ${codePostal} ${ville}`.toLowerCase();
    if (complete.toLowerCase().endsWith(fin)) {
      const debut = complete.slice(0, complete.length - fin.length).replace(/[\s,]+$/, '');
      if (debut !== '') return debut;
    }
  }
  const voie = [siege.numero_voie, siege.indice_repetition, siege.type_voie, siege.libelle_voie]
    .map(texte)
    .filter((morceau): morceau is string => morceau !== undefined)
    .join(' ');
  return texte(voie) ?? (codePostal || ville ? undefined : complete);
}

function personnePhysique(dirigeant: Objet): boolean {
  const type = texte(dirigeant.type_dirigeant)?.toLowerCase();
  if (type !== undefined) return type === 'personne physique';
  // Type absent : une personne morale porte une dénomination ou un SIREN.
  return dirigeant.denomination === undefined && dirigeant.siren === undefined && texte(dirigeant.nom) !== undefined;
}

/**
 * Transforme une réponse de `GET /search?q=<siret>` en champs partiels du profil. → null si aucun résultat.
 * Si `siret` est donné, le résultat retenu est l'unité légale dont le SIREN ouvre ce SIRET ; sinon le premier.
 * Champs repris quand ils sont présents : dénomination (`nom_complet`), SIREN, SIRET du siège, adresse du siège
 * (voie, code postal, commune, département, région traduite de son code INSEE), NAF (`activite_principale`), forme
 * juridique (code `nature_juridique` traduit pour les formes courantes), et le premier dirigeant personne physique
 * comme représentant légal (premier prénom, nom, qualité). La civilité n'est pas fournie par l'API.
 */
export function versProfil(reponse: unknown, siret?: string): ProfilDepuisApi | null {
  const resultats = objet(reponse)?.results;
  if (!Array.isArray(resultats) || resultats.length === 0) return null;
  const candidats = resultats.map(objet).filter((r): r is Objet => r !== undefined);
  const siren = typeof siret === 'string' ? siret.slice(0, 9) : undefined;
  const resultat = (siren ? candidats.find((r) => r.siren === siren) : undefined) ?? candidats[0];
  if (!resultat) return null;

  const organisme: ProfilDepuisApi['organisme'] = {};
  const denomination = texte(resultat.nom_complet) ?? texte(resultat.nom_raison_sociale);
  if (denomination) organisme.denomination = denomination;
  const sirenTrouve = texte(resultat.siren);
  if (sirenTrouve) organisme.siren = sirenTrouve;
  const naf = texte(resultat.activite_principale);
  if (naf) organisme.naf = naf;
  const codeForme = texte(resultat.nature_juridique);
  if (codeForme && Object.hasOwn(FORMES_JURIDIQUES, codeForme)) organisme.formeJuridique = FORMES_JURIDIQUES[codeForme];

  const siege = objet(resultat.siege);
  if (siege) {
    const siretSiege = texte(siege.siret);
    if (siretSiege) organisme.siret = siretSiege;
    const codePostal = texte(siege.code_postal);
    const ville = texte(siege.libelle_commune);
    const adresse: NonNullable<ProfilDepuisApi['organisme']['adresse']> = {};
    const ligne1 = ligneAdresse(siege, codePostal, ville);
    if (ligne1) adresse.ligne1 = ligne1;
    if (codePostal) adresse.codePostal = codePostal;
    if (ville) adresse.ville = ville;
    const departement = texte(siege.departement);
    if (departement) adresse.departement = departement;
    const codeRegion = texte(siege.region);
    if (codeRegion && Object.hasOwn(REGIONS, codeRegion)) adresse.region = REGIONS[codeRegion];
    if (Object.keys(adresse).length > 0) organisme.adresse = adresse;
  }

  const profil: ProfilDepuisApi = { organisme };
  const dirigeants = Array.isArray(resultat.dirigeants) ? resultat.dirigeants.map(objet) : [];
  const dirigeant = dirigeants.find((d): d is Objet => d !== undefined && personnePhysique(d));
  if (dirigeant) {
    const representant: NonNullable<ProfilDepuisApi['representantLegal']> = {};
    const prenom = texte(dirigeant.prenoms)?.split(' ')[0];
    if (prenom) representant.prenom = prenom;
    const nom = texte(dirigeant.nom);
    if (nom) representant.nom = nom;
    const fonction = texte(dirigeant.qualite);
    if (fonction) representant.fonction = fonction;
    if (Object.keys(representant).length > 0) profil.representantLegal = representant;
  }
  return profil;
}

export type ResultatRecherche =
  | { ok: true; donnees: ProfilDepuisApi }
  | { ok: false; erreur: string };

/**
 * Cherche une entreprise par son SIRET dans l'API publique et renvoie les champs du profil trouvés.
 * Le SIRET est contrôlé (14 chiffres, clé de Luhn) avant tout appel ; rien d'autre que lui n'est transmis
 * (ni en-tête, ni identifiant, ni autre donnée du profil). Ne lève pas : `{ ok: false, erreur }` en français.
 */
export async function chercherParSiret(
  siret: unknown,
  fetchImpl: (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> = fetch,
): Promise<ResultatRecherche> {
  const compact = typeof siret === 'string' ? siret.replace(/\s+/g, '') : siret;
  if (!siretValide(compact)) {
    return { ok: false, erreur: 'SIRET invalide : 14 chiffres attendus, avec une clé de contrôle juste.' };
  }
  let reponse;
  try {
    reponse = await fetchImpl(`${URL_RECHERCHE_ENTREPRISES}?q=${compact}`);
  } catch {
    return { ok: false, erreur: 'Le service public de recherche d\'entreprises est injoignable pour le moment.' };
  }
  if (!reponse.ok) {
    return { ok: false, erreur: `Le service public de recherche d'entreprises a répondu par une erreur (code ${reponse.status}).` };
  }
  let corps: unknown;
  try {
    corps = await reponse.json();
  } catch {
    return { ok: false, erreur: 'Réponse illisible du service public de recherche d\'entreprises.' };
  }
  const donnees = versProfil(corps, compact);
  if (!donnees) return { ok: false, erreur: 'Aucune entreprise trouvée pour ce SIRET.' };
  return { ok: true, donnees };
}
