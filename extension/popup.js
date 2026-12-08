// Popup de l'extension : reconnaît la page OPCO affichée, demande le plan à l'ERP, le revalide, le montre,
// préremplit la page au clic de la personne, puis note l'étape faite quand elle le déclare.
//
// Le jeton reste ici (chrome.storage.local) : il n'est jamais transmis à la page ni au script injecté.
// Tout l'affichage est construit avec createElement et textContent : aucun texte n’est interprété comme du HTML.

import { lireLibelles, remplir } from './remplir.js';
import { lireMoi, lirePlan, noterEtapeFaite } from './lib/api.js';
import { ERP_PAR_DEFAUT, OPCO_PRIS_EN_CHARGE, adressePourApi, lienErp, normaliserBase, opcoPourUrl } from './lib/hotes.js';
import { RAPPEL_SECURITE, alertesBilan, libelleChemin, messageErreurApi, noteEtape, resumerAction, texteBilan } from './lib/messages.js';
import { planPourInjection, validerPlan } from './lib/plan.js';
import { cleSuivi, entreeSuivi, entreeValide } from './lib/suivi.js';

const contenu = document.getElementById('contenu');
const etat = {
  base: ERP_PAR_DEFAUT,
  jeton: '',
  onglet: null,
  reponsePlan: null,
  verifie: null,
  libelles: {},
};

// ------------------------------------------------------------------------------------------------
// Construction de l'affichage
// ------------------------------------------------------------------------------------------------

/** Élément HTML : h('p', { classe: 'note' }, 'texte', autreElement). Les chaînes deviennent des nœuds texte. */
function h(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle === 'classe') el.className = valeur;
    else if (cle === 'surClic') el.addEventListener('click', valeur);
    else if (cle === 'href') {
      const url = new URL(String(valeur));
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('lien non http(s)');
      el.href = url.href;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    } else if (cle === 'disabled' || cle === 'open') el[cle] = Boolean(valeur);
    else el.setAttribute(cle, String(valeur));
  }
  for (const enfant of enfants.flat()) {
    if (enfant === null || enfant === undefined || enfant === false) continue;
    el.append(enfant instanceof Node ? enfant : document.createTextNode(String(enfant)));
  }
  return el;
}

function afficher(...elements) {
  contenu.replaceChildren(...elements.flat().filter(Boolean));
  contenu.scrollTop = 0;
}

function ouvrirOptions() {
  chrome.runtime.openOptionsPage();
}

function lienTableau(texte = 'Ouvrir le tableau de bord OPCO') {
  return h('a', { href: lienErp(etat.base, '/opco') }, texte);
}

function boutonOptions(texte = 'Ouvrir les options') {
  return h('button', { type: 'button', classe: 'secondaire', surClic: ouvrirOptions }, texte);
}

function ecranChargement(texte) {
  afficher(h('p', { classe: 'chargement' }, texte));
}

function libelleDe(selecteur) {
  return etat.libelles[selecteur] || null;
}

function celluleLibelle(selecteur) {
  const libelle = libelleDe(selecteur);
  return libelle ? h('span', { classe: 'libelle', title: selecteur }, libelle) : h('span', { classe: 'libelle' }, h('code', {}, selecteur));
}

function listeAvecRaisons(lignes, marque = '') {
  return h(
    'ul',
    { classe: 'champs' },
    lignes.map(({ selecteur, raison }) => {
      const libelle = libelleDe(selecteur);
      return h(
        'li',
        { classe: libelle || marque ? null : 'pleine-largeur' },
        celluleLibelle(selecteur),
        libelle || marque ? h('span', { classe: marque ? 'valeur marque' : 'valeur' }, marque) : null,
        raison ? h('span', { classe: 'raison' }, raison) : null,
      );
    }),
  );
}

function listeAFaire(lignes, titre = 'À faire par vous') {
  if (!lignes || lignes.length === 0) return null;
  return [h('h2', {}, titre), h('ol', { classe: 'etapes' }, lignes.map((t) => h('li', {}, t)))];
}

// ------------------------------------------------------------------------------------------------
// Écrans
// ------------------------------------------------------------------------------------------------

function ecranAccueil() {
  afficher(
    h('h1', {}, 'Bienvenue'),
    h('p', { classe: 'sous-titre' }, "Reliez l'extension à l'ERP pour préremplir les formulaires de création de compte des OPCO avec les données de votre organisme."),
    h(
      'div',
      { classe: 'carte' },
      h(
        'ol',
        { classe: 'etapes' },
        h('li', {}, 'Créez un jeton personnel dans l’ERP : ', h('a', { href: lienErp(etat.base, '/opco/extension') }, 'page Extension du module OPCO'), '.'),
        h('li', {}, 'Collez-le dans les options de l’extension.'),
        h('li', {}, 'Ouvrez le formulaire de l’OPCO, puis cliquez sur l’icône de l’extension.'),
      ),
    ),
    h('button', { type: 'button', classe: 'principal', surClic: ouvrirOptions }, 'Ouvrir les options'),
    h('p', { classe: 'rappel' }, RAPPEL_SECURITE),
  );
}

function ecranErreur(resultat, { reessayer = true } = {}) {
  const { titre, texte, versOptions } = messageErreurApi(resultat);
  afficher(
    h('div', { classe: 'erreur', role: 'alert' }, h('strong', {}, titre), h('p', {}, texte)),
    versOptions ? boutonOptions() : null,
    reessayer ? h('button', { type: 'button', classe: 'secondaire', surClic: demarrer }, 'Réessayer') : null,
  );
}

function ecranMessage(titre, texte, classe = 'alerte') {
  afficher(h('div', { classe, role: 'alert' }, h('strong', {}, titre), h('p', {}, texte)), h('button', { type: 'button', classe: 'secondaire', surClic: demarrer }, 'Recommencer'));
}

function blocSuiviAutreEtape(suivi) {
  if (!suivi) return null;
  return h(
    'div',
    { classe: 'carte' },
    h('p', { classe: 'discret' }, 'Dernière étape préremplie dans cet onglet :'),
    h('p', {}, h('strong', {}, suivi.opco.nom), ' · ', suivi.etape.titre),
    h('button', { type: 'button', classe: 'lien', surClic: () => ecranBilan(suivi, { peutRecommencer: false }) }, 'Voir le bilan et la noter terminée'),
  );
}

function ecranNonReconnu(suivi) {
  afficher(
    blocSuiviAutreEtape(suivi),
    h('h1', {}, 'Page non reconnue'),
    h('p', { classe: 'sous-titre' }, "Cette page n'est pas un formulaire OPCO que l'extension sait préremplir."),
    h('h2', {}, 'OPCO pris en charge'),
    h(
      'ul',
      { classe: 'opcos' },
      OPCO_PRIS_EN_CHARGE.map((o) => h('li', {}, h('strong', {}, o.nom), h('span', { classe: 'discret' }, o.hotes.join(', ')))),
    ),
    h('p', { classe: 'discret' }, "Ouvrez le formulaire de création de compte de l'un de ces OPCO, puis cliquez à nouveau sur l'icône de l'extension. Les autres OPCO se suivent depuis l'ERP."),
    h('p', {}, lienTableau()),
  );
}

function ecranPlanIndisponible(opco, erreur, suivi) {
  afficher(
    blocSuiviAutreEtape(suivi),
    h('h1', {}, opco.nom),
    h('div', { classe: 'note' }, h('strong', {}, "Rien à préremplir sur cette page"), h('p', {}, erreur || "L'ERP ne connaît pas de formulaire à préremplir à cette adresse.")),
    h('p', { classe: 'discret' }, "Ouvrez la page du formulaire indiquée dans le tableau de bord, puis cliquez à nouveau sur l'icône de l'extension."),
    h('p', {}, lienTableau()),
  );
}

function ecranPlanRefuse(opco, erreur) {
  afficher(
    h('h1', {}, opco?.nom ?? 'Plan refusé'),
    h('div', { classe: 'erreur', role: 'alert' }, h('strong', {}, "L'extension ne remplira pas cette page"), h('p', {}, erreur)),
    h('p', {}, lienTableau()),
  );
}

function ecranPlan(verifie, suivi) {
  const { plan, ecartes, declencheurRefuse } = verifie;
  const aRemplir = plan.actions.length > 0 || plan.declencheur !== null;
  const bouton = h('button', { type: 'button', classe: 'principal', disabled: !aRemplir, surClic: () => preremplir(bouton) }, 'Préremplir cette page');

  afficher(
    suivi && (suivi.opco.id !== plan.opco.id || suivi.etape.id !== plan.etape.id) ? blocSuiviAutreEtape(suivi) : null,
    h('h1', {}, plan.opco.nom),
    h('p', { classe: 'sous-titre' }, plan.etape.titre),
    plan.declencheur ? h('div', { classe: 'note' }, `L'extension cliquera d'abord sur « ${plan.declencheur.nom} » pour ouvrir le formulaire.`) : null,
    declencheurRefuse ? h('div', { classe: 'alerte' }, `Bouton d'ouverture écarté (${declencheurRefuse}) : vous l'ouvrirez vous-même.`) : null,
    plan.captcha ? h('div', { classe: 'alerte' }, 'Cette page contient un CAPTCHA : vous le passerez vous-même, l’extension n’y touche pas.') : null,
    plan.actions.length > 0
      ? [
          h('h2', {}, `Champs qui seront remplis (${plan.actions.length})`),
          h(
            'ul',
            { classe: 'champs' },
            plan.actions.map((action) => {
              const { valeur } = resumerAction(action);
              return h(
                'li',
                {},
                action.libelle ? h('span', { classe: 'libelle' }, action.libelle) : celluleLibelle(action.selecteur),
                h('span', { classe: 'valeur', title: typeof action.valeur === 'string' ? action.valeur : null }, valeur),
              );
            }),
          ),
        ]
      : h('p', { classe: 'discret' }, aRemplir ? "Aucun champ à remplir sur cette page : l'extension ouvrira seulement le formulaire." : "Aucun champ à remplir sur cette page."),
    plan.manquants.length > 0
      ? [
          h('h2', {}, 'Absent de votre profil dans l’ERP'),
          h('div', { classe: 'alerte' }, h('ul', { classe: 'etapes' }, plan.manquants.map((m) => h('li', {}, libelleChemin(m)))), h('p', {}, 'Ces champs resteront vides : complétez le profil dans l’ERP ou saisissez-les vous-même. ', lienTableau('Tableau de bord OPCO'))),
        ]
      : null,
    ecartes.length > 0 ? [h('h2', {}, 'Laissés de côté par sécurité'), listeAvecRaisons(ecartes)] : null,
    plan.aFaireParVous.length > 0 ? h('details', {}, h('summary', {}, `Ensuite, à faire par vous (${plan.aFaireParVous.length})`), h('ol', { classe: 'etapes' }, plan.aFaireParVous.map((t) => h('li', {}, t)))) : null,
    h('p', { classe: 'rappel' }, RAPPEL_SECURITE),
    h('div', { classe: 'actions' }, bouton),
  );
}

function ecranBilan(entree, { peutRecommencer }) {
  const b = entree.bilan;
  const compte = { remplis: b.remplis, introuvables: b.introuvables, refuses: b.refuses };
  const alertes = alertesBilan(b, { captcha: entree.captcha, declencheurNom: entree.declencheurNom, declencheurRefuse: entree.declencheurRefuse });
  const sansSouci = alertes.length === 0 && b.introuvables.length === 0 && b.refuses.length === 0;
  const statut = h('p', { role: 'status', classe: 'erreur' });
  statut.hidden = true;
  const boutonTermine = h('button', { type: 'button', classe: 'principal', surClic: () => terminer(entree, boutonTermine, statut) }, "J'ai terminé cette étape");

  afficher(
    h('h1', {}, entree.opco.nom),
    h('p', { classe: 'sous-titre' }, entree.etape.titre),
    h('p', { classe: `bilan ${sansSouci ? 'ok' : 'attention'}` }, texteBilan(compte)),
    alertes.map((a) => h('div', { classe: 'alerte' }, a)),
    b.declencheur?.etat === 'clique' && entree.declencheurNom ? h('p', { classe: 'discret' }, `Bouton « ${entree.declencheurNom} » cliqué pour ouvrir le formulaire.`) : null,
    b.remplis.length > 0 ? [h('h2', {}, `Remplis (${b.remplis.length})`), listeAvecRaisons(b.remplis.map((selecteur) => ({ selecteur, raison: '' })), '✓ rempli')] : null,
    b.introuvables.length > 0 ? [h('h2', {}, `Introuvables : à saisir vous-même (${b.introuvables.length})`), listeAvecRaisons(b.introuvables)] : null,
    b.refuses.length > 0 ? [h('h2', {}, `Refusés par sécurité : à vérifier (${b.refuses.length})`), listeAvecRaisons(b.refuses)] : null,
    entree.manquants.length > 0 ? [h('h2', {}, 'Absent de votre profil'), h('ul', { classe: 'etapes' }, entree.manquants.map((m) => h('li', {}, libelleChemin(m))))] : null,
    listeAFaire(entree.aFaireParVous),
    h('p', { classe: 'rappel' }, RAPPEL_SECURITE),
    peutRecommencer ? h('button', { type: 'button', classe: 'secondaire', surClic: demarrerSansSuivi }, 'Préremplir à nouveau') : null,
    h(
      'div',
      { classe: 'actions' },
      statut,
      boutonTermine,
      h('p', { classe: 'discret' }, "Seulement quand vous avez vous-même envoyé le formulaire : l'étape sera notée comme faite dans l'ERP."),
    ),
  );
}

function ecranTermine(entree) {
  afficher(
    h('div', { classe: 'succes', role: 'status' }, h('strong', {}, 'Étape notée dans l’ERP'), h('p', {}, `${entree.opco.nom} · ${entree.etape.titre}`)),
    h('p', {}, 'Retrouvez la suite des démarches dans le tableau de bord.'),
    h('p', {}, lienTableau()),
  );
}

// ------------------------------------------------------------------------------------------------
// Actions
// ------------------------------------------------------------------------------------------------

async function lireSuivi(tabId) {
  if (!Number.isInteger(tabId)) return null;
  const cle = cleSuivi(tabId);
  const lu = await chrome.storage.session.get(cle);
  const entree = lu?.[cle];
  if (entreeValide(entree, Date.now()) && !entree.termine) return entree;
  if (entree) await chrome.storage.session.remove(cle);
  return null;
}

async function lireLibellesOnglet(tabId, plan) {
  const selecteurs = plan.actions.map((a) => a.selecteur);
  if (selecteurs.length === 0) return {};
  try {
    // Lecture seule, dans le monde isolé de l'extension : rien n'est posé dans la page.
    const [resultat] = await chrome.scripting.executeScript({ target: { tabId }, func: lireLibelles, args: [selecteurs, plan.hotesAutorises] });
    const libelles = resultat?.result?.ok ? resultat.result.libelles : [];
    const table = {};
    selecteurs.forEach((s, i) => {
      if (typeof libelles[i] === 'string' && libelles[i] !== '') table[s] = libelles[i];
    });
    return table;
  } catch {
    return {};
  }
}

async function preremplir(bouton) {
  bouton.disabled = true;
  bouton.textContent = 'Préremplissage en cours…';
  let onglet;
  try {
    onglet = await chrome.tabs.get(etat.onglet.id);
  } catch {
    ecranMessage("L'onglet n'est plus disponible", "Rouvrez le formulaire, puis cliquez à nouveau sur l'icône de l'extension.");
    return;
  }
  // Revalidation juste avant d'agir : l'onglet a pu changer d'adresse depuis l'ouverture du popup.
  const verifie = validerPlan(etat.reponsePlan, onglet.url);
  if (!verifie.ok) {
    ecranPlanRefuse(etat.verifie?.plan?.opco, verifie.erreur);
    return;
  }
  let resultats;
  try {
    resultats = await chrome.scripting.executeScript({
      target: { tabId: onglet.id },
      world: 'MAIN',
      func: remplir,
      args: [planPourInjection(verifie.plan)],
    });
  } catch (erreur) {
    ecranMessage("L'extension n'a pas pu agir dans cette page", `${String(erreur?.message ?? erreur)}. Rechargez la page, puis réessayez.`, 'erreur');
    return;
  }
  const bilan = resultats?.[0]?.result;
  if (!bilan || typeof bilan !== 'object' || !Array.isArray(bilan.remplis)) {
    ecranMessage(
      'La page a changé pendant le préremplissage',
      "Rien n'a été rempli sur la nouvelle page. Vérifiez les champs de la page affichée, puis rouvrez l'extension si besoin.",
    );
    return;
  }
  const entree = entreeSuivi({ plan: verifie.plan, bilan, ecartes: verifie.ecartes, declencheurRefuse: verifie.declencheurRefuse, maintenant: Date.now() });
  entree.libelles = { ...etat.libelles };
  await chrome.storage.session.set({ [cleSuivi(onglet.id)]: entree });
  ecranBilan(entree, { peutRecommencer: true });
}

async function terminer(entree, bouton, statut) {
  bouton.disabled = true;
  bouton.textContent = 'Enregistrement…';
  statut.hidden = true;
  const resultat = await noterEtapeFaite({
    base: etat.base,
    jeton: etat.jeton,
    opcoId: entree.opco.id,
    etapeId: entree.etape.id,
    note: noteEtape(entree.bilan),
  });
  if (!resultat.ok) {
    const { titre, texte } = messageErreurApi(resultat);
    statut.textContent = `${titre} : ${texte}`;
    statut.hidden = false;
    bouton.disabled = false;
    bouton.textContent = "J'ai terminé cette étape";
    return;
  }
  if (Number.isInteger(etat.onglet?.id)) await chrome.storage.session.remove(cleSuivi(etat.onglet.id));
  ecranTermine(entree);
}

function afficherOrganisme(donnees) {
  const nom = typeof donnees?.organisme?.nom === 'string' ? donnees.organisme.nom : '';
  const email = typeof donnees?.utilisateur?.email === 'string' ? donnees.utilisateur.email : '';
  document.getElementById('organisme').textContent = [nom, email].filter(Boolean).join(' · ');
}

async function lireReglages() {
  const lu = await chrome.storage.local.get({ base: ERP_PAR_DEFAUT, jeton: '' });
  const base = normaliserBase(lu.base);
  etat.base = base.ok ? base.base : ERP_PAR_DEFAUT;
  etat.jeton = typeof lu.jeton === 'string' ? lu.jeton : '';
  document.getElementById('lien-tableau').href = lienErp(etat.base, '/opco');
}

async function demarrerSansSuivi() {
  if (Number.isInteger(etat.onglet?.id)) await chrome.storage.session.remove(cleSuivi(etat.onglet.id));
  await demarrer();
}

async function demarrer() {
  ecranChargement('Chargement…');
  await lireReglages();
  if (!etat.jeton) {
    ecranAccueil();
    return;
  }

  const [onglet] = await chrome.tabs.query({ active: true, currentWindow: true });
  etat.onglet = onglet ?? null;
  etat.libelles = {};
  const suivi = await lireSuivi(onglet?.id);
  if (suivi?.libelles) etat.libelles = { ...suivi.libelles };
  const opco = onglet?.url ? opcoPourUrl(onglet.url) : null;

  // Page non reconnue : l'adresse de l'onglet n'est jamais envoyée à l'ERP.
  if (!opco) {
    ecranChargement("Connexion à l'ERP…");
    const moi = await lireMoi({ base: etat.base, jeton: etat.jeton });
    if (!moi.ok) {
      ecranErreur(moi);
      return;
    }
    afficherOrganisme(moi.donnees);
    ecranNonReconnu(suivi);
    return;
  }

  ecranChargement(`Recherche du formulaire ${opco.nom}…`);
  const [moi, reponse] = await Promise.all([
    lireMoi({ base: etat.base, jeton: etat.jeton }),
    lirePlan({ base: etat.base, jeton: etat.jeton, adresse: adressePourApi(onglet.url) }),
  ]);
  if (!moi.ok) {
    ecranErreur(moi);
    return;
  }
  afficherOrganisme(moi.donnees);
  if (!reponse.ok) {
    if (reponse.type !== 'metier') {
      ecranErreur(reponse);
      return;
    }
    if (suivi && suivi.opco.id === opco.id) {
      ecranBilan(suivi, { peutRecommencer: false });
      return;
    }
    ecranPlanIndisponible(opco, reponse.erreur, suivi);
    return;
  }

  const verifie = validerPlan(reponse.donnees, onglet.url);
  if (!verifie.ok) {
    ecranPlanRefuse(opco, verifie.erreur);
    return;
  }
  etat.reponsePlan = reponse.donnees;
  etat.verifie = verifie;
  if (suivi && suivi.opco.id === verifie.plan.opco.id && suivi.etape.id === verifie.plan.etape.id) {
    ecranBilan(suivi, { peutRecommencer: true });
    return;
  }
  etat.libelles = await lireLibellesOnglet(onglet.id, verifie.plan);
  ecranPlan(verifie, suivi);
}

document.getElementById('bouton-options').addEventListener('click', ouvrirOptions);
demarrer().catch((erreur) => {
  ecranMessage('Erreur inattendue', String(erreur?.message ?? erreur), 'erreur');
});
