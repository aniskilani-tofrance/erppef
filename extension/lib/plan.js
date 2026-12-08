// Revalidation, côté extension, du plan de remplissage reçu de l'ERP (GET /api/opco/extension/plan).
// Rien n'est injecté dans la page sans passer par `validerPlan`, puis par `planPourInjection`.
// Logique pure, sans accès au navigateur.

import { raisonDeclencheurRefuse, raisonInterdiction } from './champs.js';
import { HOTES_FORMULAIRES, estNomHote, raisonPageRefusee } from './hotes.js';
import { libelleChemin } from './messages.js';

/**
 * @typedef {{ selecteur: string, type: string, valeur: string | true, libelle?: string }} ActionPlan
 * @typedef {{
 *   opco: { id: string, nom: string },
 *   etape: { id: string, titre: string },
 *   hotesAutorises: string[],
 *   captcha: boolean,
 *   declencheur: { role: string, nom: string } | null,
 *   actions: ActionPlan[],
 *   aFaireParVous: string[],
 *   manquants: string[],
 * }} PlanValide
 * @typedef {{ selecteur: string, raison: string }} Ecart
 * @typedef {{ ok: true, plan: PlanValide, ecartes: Ecart[], declencheurRefuse: string } | { ok: false, erreur: string }} ResultatValidation
 */

export const LIMITES = Object.freeze({ actions: 60, valeur: 5000, texte: 500, lignes: 40, libelle: 120, nom: 200 });

const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const texteNonVide = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;

function listeDeTextes(valeur) {
  if (!Array.isArray(valeur)) return [];
  return valeur
    .filter((t) => typeof t === 'string')
    .map((t) => t.trim())
    .filter((t) => t !== '')
    .map((t) => (t.length > LIMITES.texte ? `${t.slice(0, LIMITES.texte - 1)}…` : t))
    .slice(0, LIMITES.lignes);
}

/**
 * Revalide la réponse de l'ERP avant toute injection dans l'onglet dont l'adresse est `urlOnglet`.
 *
 * → { ok: true, plan, ecartes, declencheurRefuse } ou { ok: false, erreur }
 *   - `plan` : { opco: { id, nom }, etape: { id, titre }, hotesAutorises, captcha, declencheur, actions, aFaireParVous, manquants },
 *     réduit aux seules clés connues ;
 *   - `ecartes` : [{ selecteur, raison }] actions retirées du plan (mot de passe, case, CAPTCHA, envoi, cadre, type inconnu,
 *     valeur absente) : elles ne sont jamais envoyées à la page ;
 *   - `declencheurRefuse` : raison si le déclencheur décrit a été refusé (il est alors retiré du plan), sinon ''.
 *
 * Refus complet si : la réponse n'est pas un plan, un hôte de `hotesAutorises` est mal écrit ou ne fait pas partie des hôtes
 * connus (`hotesConnus`, par défaut ceux du contrat), ou l'adresse de l'onglet n'est pas sur l'un de ces hôtes en https.
 */
/**
 * @param {unknown} reponse
 * @param {string} urlOnglet
 * @param {{ hotesConnus?: readonly string[] }} [options]
 * @returns {ResultatValidation}
 */
export function validerPlan(reponse, urlOnglet, { hotesConnus = HOTES_FORMULAIRES } = {}) {
  /** @param {string} erreur @returns {{ ok: false, erreur: string }} */
  const refus = (erreur) => ({ ok: false, erreur });
  if (!estObjet(reponse) || reponse.ok !== true) return refus("La réponse de l'ERP n'est pas un plan de remplissage.");

  const { opco, etape } = reponse;
  if (!estObjet(opco) || !texteNonVide(opco.id, LIMITES.libelle) || !texteNonVide(opco.nom, LIMITES.libelle)) {
    return refus("Plan incomplet : l'OPCO n'est pas précisé.");
  }
  if (!estObjet(etape) || !texteNonVide(etape.id, LIMITES.libelle) || !texteNonVide(etape.titre, LIMITES.texte)) {
    return refus("Plan incomplet : l'étape n'est pas précisée.");
  }

  // Hôtes : liste non vide de noms d'hôte seuls, tous connus de l'extension.
  if (!Array.isArray(reponse.hotesAutorises) || reponse.hotesAutorises.length === 0) {
    return refus('Plan incomplet : aucun hôte autorisé.');
  }
  const hotesAutorises = [];
  for (const brut of reponse.hotesAutorises) {
    const hote = typeof brut === 'string' ? brut.trim().toLowerCase() : '';
    if (!estNomHote(hote)) return refus(`Plan refusé : hôte mal écrit (${String(brut)}).`);
    if (!hotesConnus.includes(hote)) return refus(`Plan refusé : l'hôte ${hote} ne fait pas partie des formulaires pris en charge par l'extension.`);
    if (!hotesAutorises.includes(hote)) hotesAutorises.push(hote);
  }

  // L'onglet doit être sur l'un de ces hôtes, en https (http seulement sur la boucle locale, pour les tests).
  const pageRefusee = raisonPageRefusee(urlOnglet, hotesAutorises);
  if (pageRefusee) return refus(`Cette page ne correspond pas au formulaire prévu (${pageRefusee}). Rien ne sera rempli.`);

  // Déclencheur : null, ou un bouton (ou lien) au nom qui ne ressemble pas à un envoi.
  let declencheur = null;
  let declencheurRefuse = '';
  if (reponse.declencheur !== null && reponse.declencheur !== undefined) {
    declencheurRefuse = raisonDeclencheurRefuse(reponse.declencheur) ?? '';
    if (!declencheurRefuse) declencheur = { role: reponse.declencheur.role, nom: reponse.declencheur.nom.trim() };
  }

  if (!Array.isArray(reponse.actions)) return refus('Plan incomplet : la liste des champs est absente.');
  const actions = [];
  const ecartes = [];
  for (const brute of reponse.actions) {
    const selecteur = typeof brute?.selecteur === 'string' ? brute.selecteur : '';
    const ecarter = (raison) => ecartes.push({ selecteur, raison });
    const interdit = raisonInterdiction(brute);
    if (interdit) {
      ecarter(interdit);
      continue;
    }
    if (selecteur.length > LIMITES.texte) {
      ecarter('sélecteur trop long');
      continue;
    }
    if (actions.length >= LIMITES.actions) {
      ecarter('trop de champs dans le plan');
      continue;
    }
    const action = { selecteur, type: brute.type, valeur: true };
    if (brute.type !== 'radio') {
      let valeur = brute.valeur;
      if (typeof valeur === 'number' && Number.isFinite(valeur)) valeur = String(valeur);
      if (typeof valeur !== 'string' || valeur.trim() === '') {
        ecarter('valeur absente');
        continue;
      }
      valeur = valeur.trim();
      if (valeur.length > LIMITES.valeur) {
        ecarter('valeur trop longue');
        continue;
      }
      action.valeur = valeur;
    }
    if (texteNonVide(brute.libelle, LIMITES.libelle)) action.libelle = brute.libelle.trim();
    actions.push(action);
  }

  return {
    ok: true,
    plan: {
      opco: { id: opco.id.trim(), nom: opco.nom.trim() },
      etape: { id: etape.id.trim(), titre: etape.titre.trim() },
      hotesAutorises,
      captcha: reponse.captcha === true,
      declencheur,
      actions,
      aFaireParVous: listeDeTextes(reponse.aFaireParVous),
      manquants: listeDeTextes(reponse.manquants),
    },
    ecartes,
    declencheurRefuse,
  };
}

/**
 * Seul objet transmis au script injecté (`remplir`) : construit clé par clé à partir d'un plan validé.
 * Il ne contient ni le jeton, ni l'adresse de l'ERP, ni rien d'autre que ce qui sert à remplir et au bandeau.
 */
/** @param {PlanValide} plan */
export function planPourInjection(plan) {
  return {
    opco: { nom: String(plan.opco.nom) },
    etape: { titre: String(plan.etape.titre) },
    hotesAutorises: plan.hotesAutorises.map(String),
    captcha: plan.captcha === true,
    declencheur: plan.declencheur ? { role: String(plan.declencheur.role), nom: String(plan.declencheur.nom) } : null,
    actions: plan.actions.map((a) => ({ selecteur: String(a.selecteur), type: String(a.type), valeur: a.type === 'radio' ? true : String(a.valeur) })),
    aFaireParVous: plan.aFaireParVous.map(String),
    manquants: plan.manquants.map(libelleChemin),
  };
}
