// Appels à l'API de l'ERP (contrat du module OPCO, lot B). Le jeton ne sert qu'ici, dans le popup et les options :
// il n'est jamais transmis à une page web ni au script injecté.
// `fetchImpl` permet de tester sans réseau.

import { normaliserBase } from './hotes.js';

export const DELAI_API_MS = 15000;

/**
 * Appelle l'ERP. → { ok: true, donnees } ou { ok: false, type, statut, erreur }
 * type : 'configuration' (adresse ou jeton absent), 'reseau', 'auth' (401), 'http' (autre statut d'erreur),
 *        'format' (réponse illisible ou redirection), 'metier' ({ ok: false, erreur } renvoyé par l'ERP).
 */
/**
 * @param {{ base: string, jeton: string, chemin: string, methode?: string, corps?: unknown, fetchImpl?: Function, delaiMs?: number }} demande
 * @returns {Promise<{ ok: true, donnees: any } | { ok: false, type: string, statut: number, erreur: string }>}
 */
export async function appelerErp({ base, jeton, chemin, methode = 'GET', corps, fetchImpl, delaiMs = DELAI_API_MS }) {
  const verifiee = normaliserBase(base);
  if (!verifiee.ok) return { ok: false, type: 'configuration', statut: 0, erreur: verifiee.erreur };
  if (typeof jeton !== 'string' || jeton.trim() === '') {
    return { ok: false, type: 'configuration', statut: 0, erreur: 'Aucun jeton enregistré : ouvrez les options pour en saisir un.' };
  }
  const appeler = fetchImpl ?? globalThis.fetch?.bind(globalThis);
  if (typeof appeler !== 'function') return { ok: false, type: 'reseau', statut: 0, erreur: 'Aucun accès réseau disponible.' };

  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), delaiMs);
  let reponse;
  try {
    reponse = await appeler(`${verifiee.base}${chemin}`, {
      method: methode,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${jeton.trim()}`,
        ...(corps !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(corps !== undefined ? { body: JSON.stringify(corps) } : {}),
      // Jamais de cookie de session de l'ERP : seul le jeton authentifie l'extension.
      credentials: 'omit',
      cache: 'no-store',
      // Une redirection (vers une page de connexion, par exemple) n'est pas suivie : elle est signalée.
      redirect: 'manual',
      signal: controleur.signal,
    });
  } catch (erreur) {
    const delai = erreur?.name === 'AbortError';
    return {
      ok: false,
      type: 'reseau',
      statut: 0,
      erreur: delai
        ? `L'ERP n'a pas répondu à temps (${Math.round(delaiMs / 1000)} secondes). Réessayez dans un instant.`
        : `Impossible de joindre l'ERP à l'adresse ${verifiee.base}. Vérifiez votre connexion Internet et l'adresse de l'ERP dans les options.`,
    };
  } finally {
    clearTimeout(minuterie);
  }

  const statut = Number(reponse?.status) || 0;
  if (reponse?.type === 'opaqueredirect' || (statut >= 300 && statut < 400)) {
    return {
      ok: false,
      type: 'format',
      statut,
      erreur: "L'ERP a renvoyé vers une autre page au lieu de répondre. Vérifiez l'adresse de l'ERP dans les options.",
    };
  }
  if (statut === 401) return { ok: false, type: 'auth', statut, erreur: '' };

  let donnees = null;
  try {
    donnees = await reponse.json();
  } catch {
    donnees = null;
  }
  const erreurErp = typeof donnees?.erreur === 'string' && donnees.erreur.trim() !== '' ? donnees.erreur.trim() : '';
  if (statut < 200 || statut >= 300) {
    return { ok: false, type: 'http', statut, erreur: erreurErp || `L'ERP a répondu par une erreur (code ${statut}). Réessayez dans un instant.` };
  }
  if (donnees === null || typeof donnees !== 'object' || Array.isArray(donnees)) {
    return { ok: false, type: 'format', statut, erreur: "L'ERP a répondu dans un format inattendu. Vérifiez l'adresse de l'ERP dans les options." };
  }
  if (donnees.ok !== true) return { ok: false, type: 'metier', statut, erreur: erreurErp };
  return { ok: true, donnees };
}

/** GET /api/opco/extension/moi → { organisme: { nom }, utilisateur: { email } } */
/** @param {{ base: string, jeton: string, fetchImpl?: Function }} demande */
export function lireMoi({ base, jeton, fetchImpl }) {
  return appelerErp({ base, jeton, fetchImpl, chemin: '/api/opco/extension/moi' });
}

/** GET /api/opco/extension/plan?url=… : `adresse` est déjà réduite à l'origine et au chemin (voir adressePourApi). */
/** @param {{ base: string, jeton: string, adresse: string, fetchImpl?: Function }} demande */
export function lirePlan({ base, jeton, adresse, fetchImpl }) {
  const parametres = new URLSearchParams({ url: String(adresse) });
  return appelerErp({ base, jeton, fetchImpl, chemin: `/api/opco/extension/plan?${parametres.toString()}` });
}

/** POST /api/opco/extension/etape { opcoId, etapeId, note } : marque l'étape faite. */
/** @param {{ base: string, jeton: string, opcoId: string, etapeId: string, note?: string, fetchImpl?: Function }} demande */
export function noterEtapeFaite({ base, jeton, opcoId, etapeId, note, fetchImpl }) {
  return appelerErp({
    base,
    jeton,
    fetchImpl,
    chemin: '/api/opco/extension/etape',
    methode: 'POST',
    corps: { opcoId: String(opcoId), etapeId: String(etapeId), note: String(note ?? '') },
  });
}

/** Jeton saisi dans les options → { ok: true, jeton } ou { ok: false, erreur }. */
export function normaliserJeton(saisie) {
  const jeton = typeof saisie === 'string' ? saisie.trim() : '';
  if (jeton === '') return { ok: false, erreur: 'Collez le jeton créé dans l’ERP.' };
  if (/\s/.test(jeton)) return { ok: false, erreur: 'Le jeton ne doit pas contenir d’espace : recopiez-le en entier, sans retour à la ligne.' };
  if (jeton.length < 16 || jeton.length > 512) return { ok: false, erreur: 'Ce texte ne ressemble pas à un jeton : recopiez-le en entier depuis l’ERP.' };
  if (!/^[\x21-\x7e]+$/.test(jeton)) return { ok: false, erreur: 'Le jeton contient des caractères inattendus : recopiez-le depuis l’ERP.' };
  return { ok: true, jeton };
}
