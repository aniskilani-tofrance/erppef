// Hôtes : formulaires OPCO pris en charge (contrat du module OPCO, lot B), adresse de l'ERP, contrôles d'adresse.
// Logique pure, sans accès au navigateur.

/** Adresse de l'ERP utilisée tant que la personne n'en a pas saisi une autre dans les options. */
export const ERP_PAR_DEFAUT = 'https://pef-erp.vercel.app';

/** Hôtes de la boucle locale : seuls hôtes où une page en http (non chiffrée) peut être remplie (tests). */
export const HOTES_LOCAUX = Object.freeze(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Formulaires pris en charge, par OPCO. Noms et hôtes repris des adaptateurs de l'outil opco-auto
 * et de la liste des hôtes fixée par le contrat. Les autres OPCO n'ont pas de formulaire préremplissable.
 */
export const OPCO_PRIS_EN_CHARGE = Object.freeze([
  Object.freeze({ id: 'atlas', nom: 'Atlas', hotes: Object.freeze(['myatlas.opco-atlas.fr']) }),
  Object.freeze({ id: 'mobilites', nom: 'OPCO Mobilités', hotes: Object.freeze(['sso.opcomobilites.fr']) }),
  Object.freeze({ id: 'opcommerce', nom: "L'Opcommerce", hotes: Object.freeze(['auth.lopcommerce.com', 'auth0.lopcommerce.com']) }),
  Object.freeze({ id: 'ocapiat', nom: 'OCAPIAT', hotes: Object.freeze(['moncompte.ocapiat.fr']) }),
  Object.freeze({ id: 'opco2i', nom: 'OPCO 2i', hotes: Object.freeze(['portail.opco2i.fr']) }),
  Object.freeze({ id: 'opcoep', nom: 'OPCO EP', hotes: Object.freeze(['id.opcoep.fr']) }),
]);

/** Tous les hôtes de formulaires du contrat (ce sont aussi les `host_permissions` du manifeste, avec l'ERP). */
export const HOTES_FORMULAIRES = Object.freeze(OPCO_PRIS_EN_CHARGE.flatMap((o) => o.hotes));

const RE_NOM_HOTE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

function analyser(url) {
  try {
    return new URL(String(url));
  } catch {
    return null;
  }
}

/** Liste d'hôtes nettoyée : chaînes seulement, en minuscules, sans espaces autour, sans vides. */
export function normaliserHotes(hotesAutorises) {
  if (!Array.isArray(hotesAutorises)) return [];
  return hotesAutorises
    .filter((hote) => typeof hote === 'string')
    .map((hote) => hote.trim().toLowerCase())
    .filter((hote) => hote !== '');
}

/** Vrai si la chaîne est un nom d'hôte seul (ni protocole, ni port, ni chemin, ni joker), ou un hôte local. */
export function estNomHote(hote) {
  if (typeof hote !== 'string') return false;
  if (HOTES_LOCAUX.includes(hote)) return true;
  return hote.length <= 253 && RE_NOM_HOTE.test(hote);
}

/** Nom d'hôte (en minuscules) d'une adresse, ou '' si elle est illisible. */
export function hoteDe(url) {
  return analyser(url)?.hostname.toLowerCase() ?? '';
}

/**
 * Vrai si l'URL est en http(s) et que son nom d'hôte est exactement l'un des hôtes autorisés.
 * Aucun joker, aucun sous-domaine implicite.
 */
export function hoteAutorise(url, hotesAutorises) {
  const hotes = normaliserHotes(hotesAutorises);
  if (hotes.length === 0) return false;
  const cible = analyser(url);
  if (!cible) return false;
  if (cible.protocol !== 'https:' && cible.protocol !== 'http:') return false;
  if (cible.username !== '' || cible.password !== '') return false;
  return hotes.includes(cible.hostname.toLowerCase());
}

/** Raison pour laquelle la page affichée ne doit pas être remplie, ou null. */
export function raisonPageRefusee(url, hotesAutorises) {
  if (!hoteAutorise(url, hotesAutorises)) {
    const hote = hoteDe(url);
    return `hôte non autorisé : ${hote || String(url)}`;
  }
  const cible = new URL(String(url));
  if (cible.protocol !== 'https:' && !HOTES_LOCAUX.includes(cible.hostname.toLowerCase())) {
    return `connexion non chiffrée vers ${cible.hostname}`;
  }
  return null;
}

/** OPCO dont un formulaire est pris en charge à cette adresse (https seulement), ou null. */
export function opcoPourUrl(url) {
  const cible = analyser(url);
  if (!cible || cible.protocol !== 'https:' || cible.username !== '' || cible.password !== '') return null;
  const hote = cible.hostname.toLowerCase();
  return OPCO_PRIS_EN_CHARGE.find((o) => o.hotes.includes(hote)) ?? null;
}

/**
 * Adresse envoyée à l'ERP pour trouver le plan : origine et chemin seulement.
 * Ni paramètres ni fragment : ils peuvent porter un jeton de session du portail OPCO.
 */
export function adressePourApi(url) {
  const cible = analyser(url);
  if (!cible || (cible.protocol !== 'https:' && cible.protocol !== 'http:')) return '';
  return `${cible.origin}${cible.pathname}`;
}

/**
 * Adresse de l'ERP saisie dans les options → { ok: true, base } (origine seule, sans barre finale)
 * ou { ok: false, erreur }. https obligatoire, sauf sur la boucle locale (développement).
 */
export function normaliserBase(saisie) {
  const texte = typeof saisie === 'string' ? saisie.trim() : '';
  if (texte === '') return { ok: false, erreur: "Indiquez l'adresse de l'ERP, par exemple https://pef-erp.vercel.app." };
  const cible = analyser(texte);
  if (!cible || (cible.protocol !== 'https:' && cible.protocol !== 'http:')) {
    return { ok: false, erreur: "Adresse illisible : elle doit commencer par https://, par exemple https://pef-erp.vercel.app." };
  }
  if (cible.username !== '' || cible.password !== '') {
    return { ok: false, erreur: "L'adresse de l'ERP ne doit contenir ni identifiant ni mot de passe." };
  }
  if (cible.protocol === 'http:' && !HOTES_LOCAUX.includes(cible.hostname.toLowerCase())) {
    return { ok: false, erreur: "Connexion non chiffrée refusée : l'adresse de l'ERP doit commencer par https://." };
  }
  if ((cible.pathname !== '/' && cible.pathname !== '') || cible.search !== '' || cible.hash !== '') {
    return { ok: false, erreur: "Indiquez seulement l'adresse du site, sans chemin, par exemple https://pef-erp.vercel.app." };
  }
  return { ok: true, base: cible.origin };
}

/** Lien absolu vers une page de l'ERP (chemin commençant par « / »). */
export function lienErp(base, chemin) {
  const verifiee = normaliserBase(base);
  const origine = verifiee.ok ? verifiee.base : ERP_PAR_DEFAUT;
  return `${origine}${chemin.startsWith('/') ? chemin : `/${chemin}`}`;
}
