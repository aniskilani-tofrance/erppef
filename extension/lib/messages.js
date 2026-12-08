// Textes montrés à la personne (popup, options, bandeau). Logique pure, en français.

export const RAPPEL_SECURITE =
  "L'extension ne clique jamais sur le bouton d'envoi, ne saisit aucun mot de passe, ne coche aucune case et ne touche à aucun CAPTCHA. " +
  'Relisez chaque champ, complétez ce qui manque, puis validez vous-même.';

const LIBELLES_CHEMINS = Object.freeze({
  'organisme.denomination': "Dénomination de l'organisme",
  'organisme.formeJuridique': 'Forme juridique',
  'organisme.siren': 'SIREN',
  'organisme.siret': 'SIRET',
  'organisme.nda': "Numéro de déclaration d'activité",
  'organisme.naf': 'Code NAF',
  'organisme.dateCreation': 'Date de création',
  'organisme.adresse.ligne1': 'Adresse',
  'organisme.adresse.codePostal': 'Code postal',
  'organisme.adresse.ville': 'Ville',
  'organisme.adresse.departement': 'Département',
  'organisme.adresse.region': 'Région',
  'organisme.qualiopi.certifie': 'Certification Qualiopi',
  'organisme.qualiopi.categories': 'Catégories Qualiopi',
  'organisme.qualiopi.valableJusquau': 'Fin de validité Qualiopi',
  'organisme.activites.formationContinue': 'Activité de formation continue',
  'organisme.activites.apprentissage': "Activité d'apprentissage",
  'representantLegal.civilite': 'Civilité du représentant légal',
  'representantLegal.prenom': 'Prénom du représentant légal',
  'representantLegal.nom': 'Nom du représentant légal',
  'representantLegal.fonction': 'Fonction du représentant légal',
  'contact.civilite': 'Civilité du contact',
  'contact.prenom': 'Prénom du contact',
  'contact.nom': 'Nom du contact',
  'contact.fonction': 'Fonction du contact',
  'contact.email': 'E-mail du contact',
  'contact.telephone': 'Téléphone du contact',
});

/** Libellé lisible d'un chemin du profil (« contact.email » → « E-mail du contact »), ou le chemin lui-même. */
export function libelleChemin(chemin) {
  const texte = String(chemin ?? '');
  return Object.hasOwn(LIBELLES_CHEMINS, texte) ? LIBELLES_CHEMINS[texte] : texte;
}

/** « 1 champ rempli », « 3 champs remplis », « aucun champ rempli ». */
export function pluriel(n, singulier, plurielForme) {
  if (n === 0) return `aucun ${singulier}`;
  return `${n} ${n > 1 ? plurielForme : singulier}`;
}

/** Une ligne de bilan : « 4 champs remplis · 1 introuvable · aucun refusé ». */
export function texteBilan(bilan) {
  const n = (liste) => (Array.isArray(liste) ? liste.length : 0);
  return [
    pluriel(n(bilan?.remplis), 'champ rempli', 'champs remplis'),
    pluriel(n(bilan?.introuvables), 'introuvable', 'introuvables'),
    pluriel(n(bilan?.refuses), 'refusé', 'refusés'),
  ].join(' · ');
}

/** Message affiché quand la page a tenté d'envoyer son formulaire pendant le remplissage. */
export function messageEnvoiBloque(n) {
  return `la page a tenté d'envoyer le formulaire pendant que l'extension travaillait (${n} tentative${n > 1 ? 's' : ''}) : envoi bloqué, rien n'est parti`;
}

/**
 * Alertes à montrer après un remplissage (popup), dans le même esprit que le bandeau de l'outil.
 * `declencheurNom` : nom du bouton que l'extension devait cliquer, s'il y en avait un.
 */
export function alertesBilan(bilan, { captcha = false, declencheurNom = '', declencheurRefuse = '' } = {}) {
  const alertes = [];
  const envois = Number.isInteger(bilan?.envoisBloques) ? bilan.envoisBloques : 0;
  if (envois > 0) {
    alertes.push(
      `Attention : ${messageEnvoiBloque(envois)}. L'extension s'est arrêtée là. ` +
        'Vérifiez chaque champ, complétez ce qui manque, puis envoyez vous-même quand tout est prêt.',
    );
  } else if (bilan?.arret) {
    alertes.push(`Remplissage arrêté : ${bilan.arret}. Rien d'autre n'a été saisi par l'extension : complétez vous-même.`);
  }
  if (bilan?.gardeRetire === false) {
    alertes.push("La protection contre les envois posée par l'extension n'a pas pu être retirée de cette page : rechargez la page avant d'envoyer.");
  }
  if (captcha === true) {
    alertes.push("Cette page contient un CAPTCHA : c'est à vous de le passer. L'extension n'y touche pas.");
  }
  if (declencheurRefuse) {
    alertes.push(`Le bouton d'ouverture prévu n'a pas été utilisé (${declencheurRefuse}) : ouvrez le formulaire vous-même.`);
  } else if (declencheurNom && bilan?.declencheur && bilan.declencheur.etat !== 'clique') {
    alertes.push(`Le bouton « ${declencheurNom} » n'a pas été cliqué par l'extension (${bilan.declencheur.raison}) : cliquez-le vous-même.`);
  }
  return alertes;
}

/** Présentation d'une action du plan : type lisible et valeur résumée (jamais plus de `max` caractères). */
export function resumerAction(action, max = 70) {
  const type = action?.type;
  const brute = typeof action?.valeur === 'string' ? action.valeur.replace(/\s+/g, ' ').trim() : '';
  const court = brute.length > max ? `${brute.slice(0, max - 1)}…` : brute;
  if (type === 'radio') return { type: 'Choix', valeur: 'sélectionné' };
  if (type === 'select') return { type: 'Liste', valeur: court };
  if (type === 'select-prefixe') return { type: 'Liste', valeur: `option commençant par « ${court} »` };
  return { type: 'Texte', valeur: court };
}

/** Note enregistrée dans l'ERP quand la personne déclare l'étape terminée : aucune donnée de l'organisme. */
export function noteEtape(resume) {
  const n = Array.isArray(resume?.remplis) ? resume.remplis.length : 0;
  if (!resume) return "Étape déclarée terminée depuis l'extension Chrome.";
  return `Étape préremplie avec l'extension Chrome (${pluriel(n, 'champ rempli', 'champs remplis')}), puis terminée par la personne.`;
}

/**
 * Message d'erreur affiché pour un appel à l'ERP qui a échoué (voir lib/api.js).
 * → { titre, texte, versOptions } ; `versOptions` : proposer d'ouvrir les options.
 */
export function messageErreurApi(resultat) {
  const erreur = typeof resultat?.erreur === 'string' && resultat.erreur.trim() !== '' ? resultat.erreur.trim() : '';
  switch (resultat?.type) {
    case 'configuration':
      return { titre: "L'extension n'est pas encore reliée à l'ERP", texte: erreur || 'Ouvrez les options pour saisir votre jeton.', versOptions: true };
    case 'auth':
      return {
        titre: 'Jeton refusé',
        texte:
          "L'ERP ne reconnaît pas votre jeton : il est absent, inconnu ou a été révoqué. " +
          "Créez-en un nouveau dans l'ERP (page /opco/extension), puis enregistrez-le dans les options.",
        versOptions: true,
      };
    case 'reseau':
      return {
        titre: "Impossible de joindre l'ERP",
        texte: erreur || "Vérifiez votre connexion Internet et l'adresse de l'ERP dans les options, puis réessayez.",
        versOptions: true,
      };
    case 'format':
      return {
        titre: "Réponse inattendue de l'ERP",
        texte: erreur || "L'ERP a répondu dans un format que l'extension ne comprend pas. Vérifiez l'adresse de l'ERP dans les options.",
        versOptions: true,
      };
    case 'http':
      return { titre: "L'ERP a répondu par une erreur", texte: erreur || 'Réessayez dans un instant.', versOptions: false };
    case 'metier':
      return { titre: "L'ERP n'a pas pu répondre", texte: erreur || 'Réessayez dans un instant.', versOptions: false };
    default:
      return { titre: 'Erreur', texte: erreur || "Quelque chose s'est mal passé. Réessayez dans un instant.", versOptions: false };
  }
}
