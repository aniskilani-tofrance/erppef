// Mémoire courte du dernier remplissage d'un onglet (chrome.storage.session, effacée à la fermeture du navigateur) :
// le popup se ferme dès que la personne clique dans la page ; quand elle le rouvre pour dire « J'ai terminé cette étape »,
// il retrouve l'OPCO, l'étape et le bilan. Aucune valeur saisie n'y est gardée : seulement des sélecteurs et des comptes.
// Logique pure.

export const DUREE_SUIVI_MS = 12 * 60 * 60 * 1000;

export function cleSuivi(tabId) {
  return `suivi:${Number(tabId)}`;
}

const sansDoublon = (liste) => [...new Set(Array.isArray(liste) ? liste.filter((s) => typeof s === 'string') : [])];

/**
 * Entrée enregistrée après un remplissage. `maintenant` : horodatage en millisecondes.
 * @param {{ plan: import('./plan.js').PlanValide, bilan: any, ecartes?: import('./plan.js').Ecart[], declencheurRefuse?: string, maintenant: number }} donnees
 */
export function entreeSuivi({ plan, bilan, ecartes = [], declencheurRefuse = '', maintenant }) {
  const details = Array.isArray(bilan?.details) ? bilan.details : [];
  const raisons = (resultat) =>
    details
      .filter((d) => d && d.resultat === resultat && typeof d.selecteur === 'string')
      .map((d) => ({ selecteur: d.selecteur, raison: typeof d.raison === 'string' ? d.raison : '' }));
  return {
    version: 1,
    date: Number(maintenant),
    opco: { id: plan.opco.id, nom: plan.opco.nom },
    etape: { id: plan.etape.id, titre: plan.etape.titre },
    captcha: plan.captcha === true,
    declencheurNom: plan.declencheur?.nom ?? '',
    declencheurRefuse: String(declencheurRefuse || ''),
    aFaireParVous: [...plan.aFaireParVous],
    manquants: [...plan.manquants],
    bilan: {
      remplis: sansDoublon(bilan?.remplis),
      introuvables: raisons('introuvable'),
      refuses: [...raisons('refuse'), ...ecartes.map((e) => ({ selecteur: String(e.selecteur), raison: String(e.raison) }))],
      declencheur: bilan?.declencheur && typeof bilan.declencheur === 'object'
        ? { etat: String(bilan.declencheur.etat), raison: String(bilan.declencheur.raison ?? '') }
        : null,
      arret: typeof bilan?.arret === 'string' ? bilan.arret : null,
      envoisBloques: Number.isInteger(bilan?.envoisBloques) ? bilan.envoisBloques : 0,
      gardeRetire: bilan?.gardeRetire !== false,
    },
    termine: false,
  };
}

/** Vrai si l'entrée est lisible et récente. */
export function entreeValide(entree, maintenant) {
  return (
    entree !== null &&
    typeof entree === 'object' &&
    entree.version === 1 &&
    typeof entree.opco?.id === 'string' &&
    typeof entree.etape?.id === 'string' &&
    Number.isFinite(entree.date) &&
    maintenant - entree.date >= 0 &&
    maintenant - entree.date < DUREE_SUIVI_MS
  );
}
