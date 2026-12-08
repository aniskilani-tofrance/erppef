// Fonctions injectées dans l'onglet par chrome.scripting.executeScript (voir popup.js).
//
// Chrome les sérialise avec toString() : chacune est AUTONOME (aucune variable extérieure, aucun import) et ne reçoit
// que ses arguments. `remplir` reçoit le plan revalidé par le popup (lib/plan.js, planPourInjection), jamais le jeton.
//
// Protections reprises de l'outil opco-auto (src/assistant.js), toutes refaites ici, dans la page, sur l'élément réel :
//   1. jamais de mot de passe : aucun champ password n'est rempli (type réel, nom, autocomplete, et après écriture) ;
//   2. jamais de CAPTCHA : aucun élément d'un bloc CAPTCHA (frontière des composants comprise) ni d'un cadre n'est touché ;
//   3. jamais d'acceptation : aucune case à cocher n'est cochée ;
//   4. jamais d'envoi : aucun bouton d'envoi n'est cliqué, et tant que l'extension travaille un « garde d'envoi » annule
//      tout envoi de formulaire que la page déclencherait d'elle-même (événement submit annulé, form.submit() et
//      form.requestSubmit() neutralisés et comptés). L'outil ajoutait une ceinture réseau (navigations autres que GET) :
//      une extension sans permission réseau ne le peut pas ; elle la remplace par une ceinture dans la page (événement
//      « formdata » : le formulaire est détaché le temps que le navigateur renonce à l'envoi, puis remis en place, et la
//      cible des formulaires est ramenée sur la page). Le garde est retiré avant de rendre la main ;
//   5. liste blanche d'hôtes, contrôlée avant toute chose puis avant chaque geste ;
//   6. déclencheur limité à un <button type="button"> (ou sans type) ou à un lien <a>, hors formulaire, au nom exact.
//
// `remplir` est injectée dans le monde de la page (world: 'MAIN'), comme les fonctions de l'outil l'étaient par Playwright :
// c'est le seul moyen de neutraliser form.submit() tel que la page l'appelle. Le premier contrôle (cadre, hôte, protocole)
// n'emploie que des propriétés que la page ne peut pas falsifier (window.top, window.location) : sur un hôte refusé,
// rien n'est lu dans le plan au-delà des hôtes et des sélecteurs, et rien n'est posé dans la page.

/**
 * Remplit la page affichée selon le plan, puis rend la main.
 * plan : { opco: { nom }, etape: { titre }, hotesAutorises, captcha, declencheur, actions: [{ selecteur, type, valeur }],
 *          aFaireParVous, manquants }
 * options (tests) : { delaiMs, delaiDeclencheurMs, attenteChampsMs, attenteGardeMs, bandeau }
 * → { remplis, introuvables, refuses, details: [{ selecteur, resultat, raison }], declencheur: { etat, raison } | null,
 *     arret, envoisBloques, gardeRetire, bandeau, hote }
 */
export async function remplir(plan, options) {
  const CLE_GARDE = 'opco-erp.garde-envoi';
  const ID_BANDEAU = 'opco-erp-bandeau';
  const HOTES_LOCAUX = ['127.0.0.1', 'localhost', '[::1]'];
  const TYPES_PERMIS = ['texte', 'select', 'select-prefixe', 'radio'];
  // Copies des motifs de lib/champs.js (un test vérifie qu'elles sont identiques).
  const MOTIF_MOT_DE_PASSE = 'password|passwd|pwd|motdepasse|mdp|passphrase|onetimecode';
  const MOTIF_CAPTCHA = 'captcha|turnstile|sitekey|robot';
  const MOTIF_CONSENTEMENT =
    'cgu|cgv|cgg|rgpd|gdpr|consent|accept|agree|conditions|terms|privac|confidentialit|optin|validation|checkbox|caseacocher';
  const MOTIF_ENVOI = 'submit|button|btn|bouton|envoyer|envoi|soumettre|soumission|valider|send';
  const MOTIF_ENVOI_IDENTITE = 'submit|envoyer|envoi|soumettre|soumission|valider|send';
  const MOTIF_NON_MODIFIABLE = 'type=hidden|type=file|type=image|type=reset';
  const MOTIF_NOM_ENVOI =
    'envoyer|envoi|soumettre|soumission|submit|valid|inscription|sinscrire|inscris|continuer|poursuivre|suivant|confirm|accepte|approuve|autoris|' +
    'enregistrer|terminer|finaliser|transmettre|deposer|payer|connecter|connexion|creer|^ok$';
  const RAPPEL =
    "L'extension ne clique jamais sur le bouton d'envoi, ne saisit aucun mot de passe, ne coche aucune case et ne touche à aucun CAPTCHA. " +
    'Relisez chaque champ, complétez ce qui manque, puis validez vous-même.';

  const bilan = {
    remplis: [],
    introuvables: [],
    refuses: [],
    details: [],
    declencheur: null,
    arret: null,
    envoisBloques: 0,
    gardeRetire: true,
    bandeau: false,
    hote: '',
  };
  const brutes = plan !== null && typeof plan === 'object' && plan.actions && typeof plan.actions.length === 'number' ? plan.actions : [];
  const selecteurDe = (a) => (a !== null && typeof a === 'object' && typeof a.selecteur === 'string' ? a.selecteur : '');
  const noter = (selecteur, resultat, raison) => {
    const liste = resultat === 'rempli' ? bilan.remplis : resultat === 'introuvable' ? bilan.introuvables : bilan.refuses;
    liste.push(selecteur);
    bilan.details.push({ selecteur, resultat, raison: raison || '' });
  };
  const toutRefuser = (raison) => {
    bilan.arret = raison;
    for (let i = 0; i < brutes.length; i += 1) noter(selecteurDe(brutes[i]), 'refuse', raison);
    if (plan && plan.declencheur) bilan.declencheur = { etat: 'refuse', raison };
    return bilan;
  };

  // ---------------------------------------------------------------------------------------------
  // 1. Cadre, hôte et protocole, lus avec des propriétés non falsifiables. Rien n'est posé avant.
  // ---------------------------------------------------------------------------------------------
  if (window.top !== window) return toutRefuser('élément situé dans un cadre : rien n’est rempli');
  const hote = window.location.hostname;
  const protocole = window.location.protocol;
  bilan.hote = hote;
  const listeHotes = plan !== null && typeof plan === 'object' ? plan.hotesAutorises : null;
  let hoteConnu = false;
  if (listeHotes && typeof listeHotes.length === 'number') {
    for (let i = 0; i < listeHotes.length; i += 1) {
      if (typeof listeHotes[i] === 'string' && listeHotes[i] === hote) hoteConnu = true;
    }
  }
  if (!hoteConnu) return toutRefuser('hôte non autorisé : ' + hote);
  let local = false;
  for (let i = 0; i < HOTES_LOCAUX.length; i += 1) if (HOTES_LOCAUX[i] === hote) local = true;
  if (protocole !== 'https:' && !(protocole === 'http:' && local)) return toutRefuser('connexion non chiffrée vers ' + hote);
  const hotes = Array.prototype.slice.call(listeHotes).filter((h) => typeof h === 'string');

  // ---------------------------------------------------------------------------------------------
  // Outils
  // ---------------------------------------------------------------------------------------------
  const opts = options !== null && typeof options === 'object' ? options : {};
  const duree = (valeur, defaut) => (typeof valeur === 'number' && valeur >= 0 && valeur <= 60000 ? valeur : defaut);
  const delaiMs = duree(opts.delaiMs, 1500);
  const delaiDeclencheurMs = duree(opts.delaiDeclencheurMs, 5000);
  const attenteChampsMs = duree(opts.attenteChampsMs, 5000);
  const attenteGardeMs = duree(opts.attenteGardeMs, 400);
  const attendre = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms));
  const norm = (s) =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[\s\-_.'"’]/g, '');
  const propre = (s) =>
    String(s == null ? '' : s)
      .normalize('NFC')
      .replace(/\s+/g, ' ')
      .trim();
  const reMotDePasse = new RegExp(MOTIF_MOT_DE_PASSE);
  const reCaptcha = new RegExp(MOTIF_CAPTCHA);
  const reConsentement = new RegExp(MOTIF_CONSENTEMENT);
  const reEnvoi = new RegExp(MOTIF_ENVOI);
  const reNonModifiable = new RegExp(MOTIF_NON_MODIFIABLE);
  const reIdentite = new RegExp(MOTIF_MOT_DE_PASSE + '|' + MOTIF_CAPTCHA + '|' + MOTIF_CONSENTEMENT + '|' + MOTIF_ENVOI_IDENTITE);
  const reNomEnvoi = new RegExp(MOTIF_NOM_ENVOI);
  // Le conteneur affiché : la frontière d'un composant (shadow DOM) est traversée.
  const conteneur = (n) => n.parentElement || (n.parentNode && n.parentNode.host) || null;
  const marquesCaptcha = (n) =>
    n.hasAttribute('data-sitekey') ||
    reCaptcha.test(
      norm(
        [n.id, typeof n.className === 'string' ? n.className : '', n.getAttribute('name'), n.getAttribute('title'), n.getAttribute('aria-label')].join(' '),
      ),
    );
  const visible = (n) => {
    if (!n || !n.isConnected) return false;
    const r = n.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    if (typeof n.checkVisibility === 'function') return n.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
    const s = window.getComputedStyle(n);
    return s.display !== 'none' && s.visibility !== 'hidden';
  };
  // Racines où chercher : le document et les composants ouverts (shadow DOM), jamais les cadres.
  const racines = () => {
    const liste = [document];
    for (let i = 0; i < liste.length; i += 1) {
      const tous = liste[i].querySelectorAll('*');
      for (let j = 0; j < tous.length; j += 1) if (tous[j].shadowRoot) liste.push(tous[j].shadowRoot);
    }
    return liste;
  };
  const chercher = (selecteur) => {
    const trouves = [];
    const liste = racines();
    for (let i = 0; i < liste.length; i += 1) {
      const dedans = liste[i].querySelectorAll(selecteur);
      for (let j = 0; j < dedans.length; j += 1) if (trouves.indexOf(dedans[j]) === -1) trouves.push(dedans[j]);
    }
    return trouves;
  };
  const hoteToujoursPermis = () => {
    if (window.top !== window) return 'élément situé dans un cadre';
    const h = window.location.hostname;
    if (hotes.indexOf(h) === -1) return 'hôte non autorisé : ' + h;
    if (window.location.protocol !== 'https:' && !(window.location.protocol === 'http:' && HOTES_LOCAUX.indexOf(h) !== -1)) {
      return 'connexion non chiffrée vers ' + h;
    }
    return null;
  };
  const messageEnvoiBloque = (n) =>
    "la page a tenté d'envoyer le formulaire pendant que l'extension travaillait (" + n + ' tentative' + (n > 1 ? 's' : '') + ") : envoi bloqué, rien n'est parti";

  // Contrôle sur la description (sélecteur et type déclarés), comme lib/champs.js.
  const raisonInterdiction = (champ) => {
    if (champ === null || typeof champ !== 'object') return 'champ mal formé';
    const selecteur = champ.selecteur;
    const type = champ.type;
    if (typeof selecteur !== 'string' || selecteur.trim() === '') return 'sélecteur absent';
    const brut = selecteur.toLowerCase();
    const cibles = [norm(selecteur), norm(type)];
    if (cibles.some((c) => reMotDePasse.test(c))) return "mot de passe : à saisir par vous, l'extension n'y touche jamais";
    if (cibles.some((c) => reCaptcha.test(c))) return 'CAPTCHA : à passer par vous';
    if (cibles.some((c) => reConsentement.test(c))) return 'case de consentement ou de validation : à cocher par vous';
    if (cibles.some((c) => reEnvoi.test(c))) return "bouton d'envoi : à cliquer par vous";
    if (cibles.some((c) => reNonModifiable.test(c))) return "élément que l'extension ne modifie pas";
    if (brut.indexOf('>>') !== -1 || brut.indexOf('internal:') !== -1 || /frame/.test(brut)) return "élément dans un cadre : l'extension n'y entre pas";
    if (TYPES_PERMIS.indexOf(type) === -1) return 'type de champ non pris en charge : ' + String(type);
    return null;
  };

  // ---------------------------------------------------------------------------------------------
  // 2. Garde d'envoi. Posé avant le premier geste, retiré avant de rendre la main.
  // ---------------------------------------------------------------------------------------------
  const cle = Symbol.for(CLE_GARDE);
  if (window[cle]) return toutRefuser("un remplissage est déjà en cours dans cette page : rien n'est rempli");

  const prototype = window.HTMLFormElement.prototype;
  const garde = {
    tentatives: 0,
    pose: false,
    marque: {},
    submit: prototype.submit,
    requestSubmit: prototype.requestSubmit,
    FormData: window.FormData,
    formDataEnCours: 0,
    cibles: [], // [{ form, avait, valeur }] cibles d'origine des formulaires, rétablies au retrait
    detaches: [], // [{ form, parent, suivant }] formulaires détachés pour annuler un envoi
    racinesEcoutees: [], // composants (shadow DOM) : « submit » et « formdata » n'en sortent pas, on écoute aussi dedans
  };
  garde.surSubmit = function (evenement) {
    garde.tentatives += 1;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
  };
  garde.fauxSubmit = function submit() {
    garde.tentatives += 1;
  };
  garde.fauxRequestSubmit = function requestSubmit() {
    garde.tentatives += 1;
  };
  // new FormData(formulaire) déclenche aussi « formdata » : ce n'est pas un envoi, on ne le compte pas.
  garde.FormDataGarde = function FormData() {
    if (!new.target) throw new TypeError("Failed to construct 'FormData': Please use the 'new' operator.");
    garde.formDataEnCours += 1;
    try {
      return Reflect.construct(garde.FormData, Array.prototype.slice.call(arguments), new.target === garde.FormDataGarde ? garde.FormData : new.target);
    } finally {
      garde.formDataEnCours -= 1;
    }
  };
  garde.FormDataGarde.prototype = garde.FormData.prototype;
  // Ceinture : un envoi lancé avec une fonction submit() d'origine mise de côté par la page passe par « formdata ».
  // Le navigateur renonce à l'envoi d'un formulaire qui n'est plus dans le document à la sortie de cet événement :
  // on le détache, puis on le remet exactement à sa place.
  garde.reparer = function () {
    while (garde.detaches.length > 0) {
      const d = garde.detaches.shift();
      if (d.form.isConnected || !d.parent) continue;
      try {
        d.parent.insertBefore(d.form, d.suivant && d.suivant.parentNode === d.parent ? d.suivant : null);
      } catch {
        // parent disparu entre-temps : rien à remettre
      }
    }
  };
  garde.surFormdata = function (evenement) {
    if (garde.formDataEnCours > 0) return;
    const form = evenement.target;
    if (!form || !form.parentNode) return;
    garde.tentatives += 1;
    garde.detaches.push({ form, parent: form.parentNode, suivant: form.nextSibling });
    form.parentNode.removeChild(form);
    queueMicrotask(garde.reparer);
  };
  // Les formulaires visent la page elle-même pendant le travail (une cible « _blank » ou un cadre échapperait à la ceinture).
  garde.verrouillerCibles = function () {
    const liste = racines();
    for (let i = 0; i < liste.length; i += 1) {
      if (liste[i] !== document && garde.racinesEcoutees.indexOf(liste[i]) === -1) {
        liste[i].addEventListener('submit', garde.surSubmit, true);
        liste[i].addEventListener('formdata', garde.surFormdata, true);
        garde.racinesEcoutees.push(liste[i]);
      }
      const formulaires = liste[i].querySelectorAll('form');
      for (let j = 0; j < formulaires.length; j += 1) {
        const form = formulaires[j];
        if (garde.cibles.some((c) => c.form === form)) continue;
        garde.cibles.push({ form, avait: form.hasAttribute('target'), valeur: form.getAttribute('target') });
        form.setAttribute('target', '_self');
      }
    }
  };
  garde.poser = function () {
    window.addEventListener('submit', garde.surSubmit, true);
    window.addEventListener('formdata', garde.surFormdata, true);
    prototype.submit = garde.fauxSubmit;
    prototype.requestSubmit = garde.fauxRequestSubmit;
    window.FormData = garde.FormDataGarde;
    Object.defineProperty(window, cle, { value: garde.marque, configurable: true, enumerable: false, writable: false });
    garde.verrouillerCibles();
    garde.pose = true;
  };
  garde.present = function () {
    return garde.pose && window[cle] === garde.marque && prototype.submit === garde.fauxSubmit && prototype.requestSubmit === garde.fauxRequestSubmit;
  };
  garde.retirer = function () {
    let retire = true;
    try {
      garde.reparer();
      window.removeEventListener('submit', garde.surSubmit, true);
      window.removeEventListener('formdata', garde.surFormdata, true);
      for (let i = 0; i < garde.racinesEcoutees.length; i += 1) {
        garde.racinesEcoutees[i].removeEventListener('submit', garde.surSubmit, true);
        garde.racinesEcoutees[i].removeEventListener('formdata', garde.surFormdata, true);
      }
      garde.racinesEcoutees = [];
      if (prototype.submit === garde.fauxSubmit) prototype.submit = garde.submit;
      if (prototype.requestSubmit === garde.fauxRequestSubmit) prototype.requestSubmit = garde.requestSubmit;
      if (window.FormData === garde.FormDataGarde) window.FormData = garde.FormData;
      for (let i = 0; i < garde.cibles.length; i += 1) {
        const c = garde.cibles[i];
        if (c.form.getAttribute('target') !== '_self') continue; // la page l'a changée depuis : on n'y touche pas
        if (c.avait) c.form.setAttribute('target', c.valeur);
        else c.form.removeAttribute('target');
      }
      garde.cibles = [];
      if (window[cle] === garde.marque) delete window[cle];
      retire = prototype.submit === garde.submit && prototype.requestSubmit === garde.requestSubmit && !window[cle];
    } catch {
      retire = false;
    }
    garde.pose = false;
    return retire;
  };

  // ---------------------------------------------------------------------------------------------
  // 3. Un champ : contrôle du type réel et écriture, dans le même appel, sur le même élément.
  // ---------------------------------------------------------------------------------------------
  const appliquerChamp = (el, type, valeurBrute) => {
    let touche = false;
    const retour = (resultat, raison, arret) => ({ resultat, raison: raison || '', arret: arret === true, touche });
    const refuse = (raison, arret) => retour('refuse', raison, arret);
    const absent = (raison) => retour('introuvable', raison, false);

    const hoteRefuse = hoteToujoursPermis();
    if (hoteRefuse) return refuse(hoteRefuse, true);
    if (!garde.present()) return refuse("garde d'envoi absent : l'extension n'écrit rien sans lui");

    // Bloc CAPTCHA : l'élément ou l'un de ses conteneurs, jusqu'au formulaire exclu.
    for (let n = el; n && n.nodeType === 1; n = conteneur(n)) {
      const b = n.tagName.toLowerCase();
      if (n !== el && (b === 'form' || b === 'body' || b === 'html')) break;
      if (marquesCaptcha(n)) return refuse('élément situé dans un bloc CAPTCHA');
    }

    // Type réel de l'élément.
    const balise = el.tagName.toLowerCase();
    const typeAttribut = String(el.getAttribute('type') || '').toLowerCase().trim();
    const typeReel = balise === 'input' ? String(el.type || 'text').toLowerCase() : '';
    const role = String(el.getAttribute('role') || '').toLowerCase().trim();
    if (typeReel === 'password' || typeAttribut === 'password') return refuse('champ de mot de passe');
    if (balise === 'button' || role === 'button') return refuse('bouton');
    if (typeReel === 'submit' || typeReel === 'image' || typeReel === 'reset' || typeReel === 'button' || typeAttribut === 'submit') {
      return refuse("bouton d'envoi");
    }
    if (typeReel === 'checkbox' || role === 'checkbox' || role === 'switch') return refuse('case à cocher');
    if (reIdentite.test(norm([el.id, el.getAttribute('name'), el.getAttribute('autocomplete')].join(' ')))) {
      return refuse("l'élément réel est un mot de passe, un consentement ou un envoi");
    }

    if (type === 'texte') {
      const typesTexte = ['text', 'email', 'tel', 'search', 'url', 'number'];
      if (balise !== 'textarea' && !(balise === 'input' && typesTexte.indexOf(typeReel) !== -1)) {
        return refuse('type réel non autorisé : ' + (typeReel || balise));
      }
    } else if (type === 'select' || type === 'select-prefixe') {
      if (balise !== 'select') return refuse("l'élément n'est pas une liste déroulante : " + (typeReel || balise));
      if (el.multiple) return refuse('liste à choix multiples');
    } else if (type === 'radio') {
      if (!(balise === 'input' && typeReel === 'radio')) return refuse("l'élément n'est pas un bouton radio : " + (typeReel || balise));
    } else {
      return refuse('type de champ non pris en charge');
    }

    if (el.matches(':disabled')) return refuse('champ désactivé');
    if (el.readOnly === true) return refuse('champ en lecture seule');

    const signaler = () => {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      garde.reparer();
    };

    if (type === 'radio') {
      const etiquettes = el.labels ? Array.prototype.slice.call(el.labels) : [];
      if (!visible(el) && !etiquettes.some(visible)) return absent('élément masqué');
      touche = true;
      if (!el.checked) el.click();
      garde.reparer();
      if (!el.checked) return refuse("le bouton radio n'a pas pu être sélectionné");
      return retour('rempli');
    }

    if (!visible(el)) return absent('élément masqué');

    if (type === 'texte') {
      const valeur = String(valeurBrute);
      if (valeur === '') return refuse('valeur vide');
      if (typeof el.maxLength === 'number' && el.maxLength >= 0 && valeur.length > el.maxLength) {
        return refuse('valeur plus longue que la limite du champ (' + el.maxLength + ' caractères)');
      }
      const proto = balise === 'textarea' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const ecrire = Object.getOwnPropertyDescriptor(proto, 'value').set;
      touche = true;
      ecrire.call(el, valeur);
      signaler();
      // Contrôle après écriture : si la page a transformé le champ, on efface.
      if (String(el.type).toLowerCase() === 'password') {
        ecrire.call(el, '');
        return refuse('le champ est devenu un mot de passe');
      }
      if (String(el.value) === '') return refuse('valeur non acceptée par le champ');
      return retour('rempli');
    }

    // select et select-prefixe : choix par libellé, jamais par position.
    const cherche = propre(valeurBrute);
    if (cherche === '') return refuse('valeur vide');
    const optionsListe = Array.prototype.slice.call(el.options).filter((o) => !o.disabled);
    let candidates;
    if (type === 'select') {
      candidates = optionsListe.filter((o) => propre(o.text) === cherche);
      if (candidates.length === 0) candidates = optionsListe.filter((o) => String(o.value) === cherche);
      if (candidates.length === 0) candidates = optionsListe.filter((o) => propre(o.text).toLowerCase() === cherche.toLowerCase());
    } else {
      const prefixe = cherche.toLowerCase();
      candidates = optionsListe.filter((o) => {
        const libelle = propre(o.text).toLowerCase();
        if (libelle === prefixe) return true;
        return libelle.indexOf(prefixe) === 0 && !/[\p{L}\p{N}]/u.test(libelle.charAt(prefixe.length));
      });
    }
    if (candidates.length === 0) return absent('option « ' + cherche + ' » absente de la liste');
    if (candidates.length > 1) return refuse('plusieurs options correspondent à « ' + cherche + ' »');
    touche = true;
    candidates[0].selected = true;
    signaler();
    if (el.selectedOptions[0] !== candidates[0]) return refuse("l'option n'a pas pu être sélectionnée");
    return retour('rempli');
  };

  // ---------------------------------------------------------------------------------------------
  // 4. Déclencheur : le seul clic que l'extension s'autorise.
  // ---------------------------------------------------------------------------------------------
  let gestes = 0; // écritures et clics réellement faits par l'extension
  const roleDe = (el) => {
    const explicite = String(el.getAttribute('role') || '').toLowerCase().trim().split(/\s+/)[0];
    if (explicite) return explicite;
    const b = el.tagName.toLowerCase();
    if (b === 'button') return 'button';
    if (b === 'a' && el.hasAttribute('href')) return 'link';
    if (b === 'input') {
      const t = String(el.type || '').toLowerCase();
      if (t === 'button' || t === 'submit' || t === 'reset' || t === 'image') return 'button';
    }
    return '';
  };
  // Nom accessible, en approximation : aria-labelledby, aria-label, valeur ou texte alternatif d'une entrée, texte affiché.
  const nomAccessible = (el) => {
    const racine = el.getRootNode();
    const ids = String(el.getAttribute('aria-labelledby') || '').trim();
    if (ids) {
      const textes = ids
        .split(/\s+/)
        .map((id) => (racine.getElementById ? racine.getElementById(id) : document.getElementById(id)))
        .filter(Boolean)
        .map((n) => n.textContent);
      if (textes.length > 0) return propre(textes.join(' '));
    }
    const etiquette = propre(el.getAttribute('aria-label'));
    if (etiquette) return etiquette;
    if (el.tagName.toLowerCase() === 'input') {
      const t = String(el.type || '').toLowerCase();
      return propre(t === 'image' ? el.getAttribute('alt') : el.value);
    }
    return propre(el.textContent);
  };
  const masqueAuxAides = (el) => {
    for (let n = el; n && n.nodeType === 1; n = conteneur(n)) {
      if (n.hidden || n.getAttribute('aria-hidden') === 'true') return true;
      const s = window.getComputedStyle(n);
      if (s.display === 'none' || (n === el && s.visibility === 'hidden')) return true;
    }
    return false;
  };
  const candidatsDeclencheur = (role, nom) => {
    const attendu = propre(nom);
    const trouves = [];
    const liste = racines();
    for (let i = 0; i < liste.length; i += 1) {
      const tous = liste[i].querySelectorAll('*');
      for (let j = 0; j < tous.length; j += 1) {
        const el = tous[j];
        if (roleDe(el) !== role) continue;
        if (nomAccessible(el) !== attendu) continue;
        if (masqueAuxAides(el)) continue;
        trouves.push(el);
      }
    }
    return trouves;
  };

  const cliquerDeclencheur = async (declencheur) => {
    const role = declencheur && declencheur.role;
    const nom = declencheur && declencheur.nom;
    if (typeof nom !== 'string' || nom.trim() === '' || (role !== 'button' && role !== 'link')) {
      return { etat: 'refuse', raison: 'déclencheur mal décrit (rôle « button » ou « link » et nom attendus)' };
    }
    const n = norm(nom);
    if (reNomEnvoi.test(n) || reMotDePasse.test(n) || reCaptcha.test(n)) {
      return { etat: 'refuse', raison: '« ' + nom + " » ressemble à un bouton d'envoi, de validation ou de connexion" };
    }
    const hoteRefuse = hoteToujoursPermis();
    if (hoteRefuse) return { etat: 'refuse', raison: hoteRefuse };

    let candidats = candidatsDeclencheur(role, nom);
    const limite = Date.now() + delaiDeclencheurMs;
    while (candidats.length === 0 && Date.now() < limite) {
      await attendre(100);
      candidats = candidatsDeclencheur(role, nom);
    }
    if (candidats.length === 0) return { etat: 'introuvable', raison: 'bouton « ' + nom + ' » introuvable' };
    if (candidats.length > 1) return { etat: 'refuse', raison: candidats.length + " éléments s'appellent « " + nom + ' »' };
    const el = candidats[0];

    const refuse = (raison) => ({ etat: 'refuse', raison });
    const hoteRefuseEncore = hoteToujoursPermis();
    if (hoteRefuseEncore) return refuse(hoteRefuseEncore);
    if (!garde.present()) return refuse("garde d'envoi absent : l'extension ne clique rien sans lui");

    // Bloc CAPTCHA : l'élément ou n'importe lequel de ses conteneurs, frontière des composants comprise.
    const balisesAutour = [];
    for (let m = el; m && m.nodeType === 1; m = conteneur(m)) {
      const b = m.tagName.toLowerCase();
      if (b === 'body' || b === 'html') break;
      if (m !== el) balisesAutour.push(b);
      if (marquesCaptcha(m)) return refuse('élément situé dans un bloc CAPTCHA');
    }

    const balise = el.tagName.toLowerCase();
    const typeAttribut = el.hasAttribute('type') ? String(el.getAttribute('type')).toLowerCase().trim() : null;
    const roleAttribut = String(el.getAttribute('role') || '').toLowerCase().trim();

    // Jamais dans un formulaire, quels que soient la balise et le type : le clic pourrait l'envoyer.
    if (el.form || balisesAutour.indexOf('form') !== -1) return refuse("élément situé dans un formulaire : un déclencheur n'en fait jamais partie");
    // Jamais un libellé ni un élément lié à un champ : le cliquer cocherait une case ou activerait le champ.
    if (balise === 'label' || balisesAutour.indexOf('label') !== -1 || el.control || el.hasAttribute('for')) {
      return refuse('libellé associé à un champ ou à une case');
    }
    if (el.querySelector('input, select, textarea, button, label, form, iframe, object, embed')) return refuse('élément qui contient un champ');
    if (el.hasAttribute('aria-checked') || el.hasAttribute('aria-pressed') || el.hasAttribute('aria-selected')) {
      return refuse('case, interrupteur ou option : à actionner par vous');
    }

    if (balise === 'button') {
      if (typeAttribut !== null && typeAttribut !== 'button') return refuse("bouton d'envoi (type « " + typeAttribut + ' »)');
      if (roleAttribut !== '' && roleAttribut !== 'button') return refuse('bouton au rôle inattendu : ' + roleAttribut);
      if (el.hasAttribute('form') || el.hasAttribute('formaction')) return refuse('bouton lié à un formulaire');
    } else if (balise === 'a') {
      if (roleAttribut !== '' && roleAttribut !== 'link' && roleAttribut !== 'button') return refuse('lien au rôle inattendu : ' + roleAttribut);
      if (el.hasAttribute('download')) return refuse('lien de téléchargement');
      const href = el.getAttribute('href');
      if (href !== null && href !== '' && href.charAt(0) !== '#') {
        let cible;
        try {
          cible = new URL(href, window.location.href);
        } catch {
          return refuse('lien illisible');
        }
        if (cible.protocol !== 'https:' && cible.protocol !== 'http:') return refuse('lien non http(s)');
        if (hotes.indexOf(cible.hostname.toLowerCase()) === -1) return refuse('le lien mène vers un hôte non autorisé : ' + cible.hostname);
      }
    } else {
      return refuse('seuls un <button type="button"> ou un lien <a> peuvent servir de déclencheur (élément réel : <' + balise + '>)');
    }

    if (reIdentite.test(norm([el.id, el.getAttribute('name')].join(' ')))) {
      return refuse("l'élément réel ressemble à un envoi, un consentement ou un mot de passe");
    }
    // Nom exact : le texte affiché est, à la lettre, celui qui a été relevé.
    if (propre(el.textContent) !== propre(nom)) return refuse('le texte affiché ne correspond pas exactement à « ' + nom + ' »');
    if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return refuse('bouton désactivé');

    const r = el.getBoundingClientRect();
    const montre =
      r.width > 0 &&
      r.height > 0 &&
      (typeof el.checkVisibility !== 'function' || el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true }));
    if (!montre) return { etat: 'introuvable', raison: 'bouton masqué' };

    gestes += 1;
    el.click();
    garde.reparer();
    garde.verrouillerCibles();
    return { etat: 'clique', raison: '' };
  };

  // ---------------------------------------------------------------------------------------------
  // 5. Bandeau « À faire par vous », dans un shadow DOM, construit nœud par nœud (textContent), jamais à partir de HTML.
  // ---------------------------------------------------------------------------------------------
  const afficherBandeau = (c) => {
    const ancien = document.getElementById(ID_BANDEAU);
    if (ancien) ancien.remove();

    const hoteBandeau = document.createElement('div');
    hoteBandeau.id = ID_BANDEAU;
    hoteBandeau.setAttribute('role', 'region');
    hoteBandeau.setAttribute('aria-label', "Préremplissage OPCO de l'ERP");
    hoteBandeau.style.cssText = 'all:initial;display:block;position:fixed;top:0;left:0;right:0;z-index:2147483647;';
    const racine = hoteBandeau.attachShadow({ mode: 'open' });

    const css =
      ':host{all:initial}' +
      '.b{box-sizing:border-box;width:100%;max-height:45vh;overflow:auto;background:#123b33;color:#fff;' +
      'font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:10px 16px;box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
      '.t{display:flex;gap:12px;align-items:center;justify-content:space-between}' +
      '.t strong{font-size:15px}.o{display:flex;gap:8px}' +
      '.r{font:inherit;color:#123b33;background:#fff;border:0;border-radius:4px;padding:3px 10px;cursor:pointer}' +
      '.c{display:flex;flex-wrap:wrap;gap:6px 28px;margin-top:6px}' +
      '.s{min-width:220px;flex:1 1 220px}' +
      'h2{font-size:13px;margin:6px 0 2px;color:#ffd27a;font-weight:700}' +
      'ul{margin:0;padding-left:18px}li{margin:1px 0}' +
      'code{font:12px ui-monospace,Menlo,Consolas,monospace;background:rgba(255,255,255,.14);padding:0 4px;border-radius:3px}' +
      'p{margin:6px 0 0}.a{color:#ffd27a;font-weight:700}';
    try {
      const feuille = new CSSStyleSheet();
      feuille.replaceSync(css);
      racine.adoptedStyleSheets = [feuille];
    } catch {
      const style = document.createElement('style');
      style.textContent = css;
      racine.appendChild(style);
    }

    const creer = (balise, texte, classe) => {
      const n = document.createElement(balise);
      if (texte !== undefined) n.textContent = texte;
      if (classe) n.className = classe;
      return n;
    };
    const boite = creer('div', undefined, 'b');
    const tete = creer('div', undefined, 't');
    tete.appendChild(creer('strong', c.titre));
    const outils = creer('div', undefined, 'o');
    const reduire = creer('button', 'Réduire', 'r');
    reduire.type = 'button';
    const fermer = creer('button', 'Fermer', 'r');
    fermer.type = 'button';
    outils.appendChild(reduire);
    outils.appendChild(fermer);
    tete.appendChild(outils);
    boite.appendChild(tete);

    const corps = creer('div', undefined, 'c');
    const section = (titre, lignes, enCode) => {
      if (!lignes || lignes.length === 0) return;
      const s = creer('div', undefined, 's');
      s.appendChild(creer('h2', titre));
      const liste = creer('ul');
      lignes.forEach((ligne) => {
        const li = creer('li');
        if (enCode) li.appendChild(creer('code', ligne));
        else li.textContent = ligne;
        liste.appendChild(li);
      });
      s.appendChild(liste);
      corps.appendChild(s);
    };
    section('À faire par vous', c.aFaire, false);
    section('Champs introuvables ou masqués : à saisir vous-même', c.introuvables, true);
    section('Champs laissés de côté par sécurité : à vérifier vous-même', c.refuses, true);
    section('Informations absentes de votre profil dans l’ERP', c.manquants, false);
    boite.appendChild(corps);

    const pied = creer('div');
    pied.appendChild(creer('p', c.bilan));
    c.alertes.forEach((alerte) => pied.appendChild(creer('p', alerte, 'a')));
    pied.appendChild(creer('p', c.rappel));
    boite.appendChild(pied);
    racine.appendChild(boite);

    const ajuster = () => {
      const hauteur = hoteBandeau.isConnected ? hoteBandeau.getBoundingClientRect().height : 0;
      document.documentElement.style.setProperty('margin-top', hauteur + 'px', 'important');
    };
    reduire.addEventListener('click', () => {
      const replie = corps.style.display === 'none';
      corps.style.display = replie ? '' : 'none';
      pied.style.display = replie ? '' : 'none';
      reduire.textContent = replie ? 'Réduire' : 'Afficher';
      ajuster();
    });
    fermer.addEventListener('click', () => {
      hoteBandeau.remove();
      document.documentElement.style.removeProperty('margin-top');
    });
    (document.body || document.documentElement).appendChild(hoteBandeau);
    ajuster();
    return true;
  };

  // ---------------------------------------------------------------------------------------------
  // 6. Déroulé : garde posé, déclencheur, champs, garde retiré, bandeau.
  // ---------------------------------------------------------------------------------------------
  try {
    garde.poser();
  } catch {
    garde.retirer();
    return toutRefuser("garde d'envoi impossible à poser : l'extension n'écrit rien sans lui");
  }

  try {
    if (plan.declencheur) {
      try {
        bilan.declencheur = await cliquerDeclencheur(plan.declencheur);
      } catch (e) {
        bilan.declencheur = { etat: 'refuse', raison: 'clic impossible : ' + String((e && e.message) || e).split('\n')[0] };
      }
      if (garde.tentatives > 0) bilan.arret = messageEnvoiBloque(garde.tentatives);
    }

    // Les champs peuvent n'apparaître qu'un instant après le déclencheur.
    if (!bilan.arret && brutes.length > 0) {
      const unPresent = () => {
        for (let i = 0; i < brutes.length; i += 1) {
          const s = selecteurDe(brutes[i]);
          if (!s || raisonInterdiction(brutes[i])) continue;
          try {
            if (chercher(s).length > 0) return true;
          } catch {
            // sélecteur illisible : rapporté plus bas
          }
        }
        return false;
      };
      const limite = Date.now() + attenteChampsMs;
      while (!unPresent() && Date.now() < limite) await attendre(100);
    }

    for (let i = 0; i < brutes.length; i += 1) {
      const action = brutes[i];
      const selecteur = selecteurDe(action);
      // La page a tenté un envoi (bloqué) : l'extension n'écrit plus rien.
      if (!bilan.arret && garde.tentatives > 0) bilan.arret = messageEnvoiBloque(garde.tentatives);
      if (bilan.arret) {
        noter(selecteur, 'refuse', bilan.arret);
        continue;
      }
      // a. Contrôle sur la description.
      const interdit = raisonInterdiction(action);
      if (interdit) {
        noter(selecteur, 'refuse', interdit);
        continue;
      }
      let valeur = action.valeur;
      if (action.type !== 'radio') {
        if (typeof valeur === 'number') valeur = String(valeur);
        if (typeof valeur !== 'string' || valeur === '') {
          noter(selecteur, 'refuse', 'valeur absente');
          continue;
        }
      }
      // b. Hôte relu avant chaque champ.
      const hoteRefuse = hoteToujoursPermis();
      if (hoteRefuse) {
        bilan.arret = hoteRefuse;
        noter(selecteur, 'refuse', hoteRefuse);
        continue;
      }
      // c. Un seul élément, dans le document (jamais dans un cadre).
      let trouves;
      try {
        trouves = chercher(selecteur);
        const limite = Date.now() + delaiMs;
        while (trouves.length === 0 && Date.now() < limite) {
          await attendre(100);
          trouves = chercher(selecteur);
        }
      } catch {
        noter(selecteur, 'refuse', 'sélecteur illisible');
        continue;
      }
      if (trouves.length === 0) {
        noter(selecteur, 'introuvable', 'aucun élément ne correspond');
        continue;
      }
      if (trouves.length > 1) {
        noter(selecteur, 'refuse', 'sélecteur ambigu : ' + trouves.length + ' éléments correspondent');
        continue;
      }
      // d. Garde en place, contrôle du type réel et écriture.
      garde.verrouillerCibles();
      let retour;
      try {
        retour = appliquerChamp(trouves[0], action.type, action.type === 'radio' ? '' : valeur);
      } catch (e) {
        retour = { resultat: 'refuse', raison: 'remplissage impossible : ' + String((e && e.message) || e).split('\n')[0], arret: false, touche: false };
      }
      if (retour.touche) gestes += 1;
      if (retour.arret) bilan.arret = retour.raison;
      noter(selecteur, retour.resultat === 'rempli' || retour.resultat === 'introuvable' ? retour.resultat : 'refuse', retour.raison);
    }
  } finally {
    // Les envois différés par la page (minuterie après un « change ») doivent encore trouver le garde en place.
    if (gestes > 0 && attenteGardeMs > 0) await attendre(attenteGardeMs);
    bilan.gardeRetire = garde.retirer();
    bilan.envoisBloques = garde.tentatives;
    if (garde.tentatives > 0 && !bilan.arret) bilan.arret = messageEnvoiBloque(garde.tentatives);
  }

  // Le bandeau cite l'OPCO, l'étape et des sélecteurs : il n'est posé que si l'hôte est toujours permis.
  if (opts.bandeau !== false && !hoteToujoursPermis()) {
    const alertes = [];
    if (bilan.envoisBloques > 0) {
      alertes.push(
        'Attention : ' + messageEnvoiBloque(bilan.envoisBloques) + ". L'extension s'est arrêtée là. " +
          'Vérifiez chaque champ, complétez ce qui manque, puis envoyez vous-même quand tout est prêt.',
      );
    } else if (bilan.arret) {
      alertes.push('Remplissage arrêté : ' + bilan.arret + ". Rien d'autre n'a été saisi par l'extension : complétez vous-même.");
    }
    if (!bilan.gardeRetire) {
      alertes.push("La protection contre les envois posée par l'extension n'a pas pu être retirée de cette page : rechargez la page avant d'envoyer.");
    }
    if (plan.captcha === true) alertes.push("Cette page contient un CAPTCHA : c'est à vous de le passer. L'extension n'y touche pas.");
    if (bilan.declencheur && bilan.declencheur.etat !== 'clique') {
      alertes.push('Le bouton « ' + String(plan.declencheur.nom || '') + " » n'a pas été cliqué par l'extension (" + bilan.declencheur.raison + ') : cliquez-le vous-même.');
    }
    const n = bilan.remplis.length;
    const textes = (liste) => (liste && typeof liste.length === 'number' ? Array.prototype.slice.call(liste).filter((t) => typeof t === 'string') : []);
    try {
      bilan.bandeau = afficherBandeau({
        titre: 'Préremplissage OPCO · ' + String((plan.opco && plan.opco.nom) || '') + ' · ' + String((plan.etape && plan.etape.titre) || ''),
        aFaire: textes(plan.aFaireParVous),
        introuvables: bilan.introuvables,
        refuses: bilan.refuses,
        manquants: textes(plan.manquants),
        bilan: n === 0 ? "Aucun champ n'a été rempli par l'extension." : n + (n > 1 ? ' champs remplis' : ' champ rempli') + " par l'extension.",
        alertes,
        rappel: RAPPEL + " Quand vous avez terminé, revenez à l'extension et cliquez sur « J'ai terminé cette étape ».",
      });
    } catch {
      bilan.bandeau = false;
    }
  }
  return bilan;
}

/**
 * Lecture seule, sans rien poser dans la page : libellé affiché de chaque champ du plan, pour le popup.
 * Injectée dans le monde isolé de l'extension. → { ok, libelles: (string | null)[] }
 */
export function lireLibelles(selecteurs, hotesAutorises) {
  const HOTES_LOCAUX = ['127.0.0.1', 'localhost', '[::1]'];
  const liste = Array.isArray(selecteurs) ? selecteurs : [];
  const vide = { ok: false, libelles: liste.map(() => null) };
  if (window.top !== window) return vide;
  const hote = window.location.hostname;
  const hotes = Array.isArray(hotesAutorises) ? hotesAutorises : [];
  if (hotes.indexOf(hote) === -1) return vide;
  if (window.location.protocol !== 'https:' && !(window.location.protocol === 'http:' && HOTES_LOCAUX.indexOf(hote) !== -1)) return vide;

  const propre = (s) =>
    String(s == null ? '' : s)
      .replace(/\s+/g, ' ')
      .replace(/\s*\*\s*$/, '')
      .trim();
  const racines = () => {
    const r = [document];
    for (let i = 0; i < r.length; i += 1) {
      const tous = r[i].querySelectorAll('*');
      for (let j = 0; j < tous.length; j += 1) if (tous[j].shadowRoot) r.push(tous[j].shadowRoot);
    }
    return r;
  };
  const libelleDe = (el) => {
    const etiquettes = el.labels ? Array.prototype.slice.call(el.labels) : [];
    for (let i = 0; i < etiquettes.length; i += 1) {
      const t = propre(etiquettes[i].textContent);
      if (t) return t;
    }
    const ids = String(el.getAttribute('aria-labelledby') || '').trim();
    if (ids) {
      const t = propre(
        ids
          .split(/\s+/)
          .map((id) => document.getElementById(id))
          .filter(Boolean)
          .map((n) => n.textContent)
          .join(' '),
      );
      if (t) return t;
    }
    return propre(el.getAttribute('aria-label')) || propre(el.getAttribute('placeholder')) || propre(el.getAttribute('title')) || '';
  };
  const libelles = liste.map((selecteur) => {
    if (typeof selecteur !== 'string' || selecteur.trim() === '') return null;
    try {
      const trouves = [];
      racines().forEach((r) => r.querySelectorAll(selecteur).forEach((n) => trouves.push(n)));
      if (trouves.length !== 1) return null;
      const t = libelleDe(trouves[0]);
      return t ? (t.length > 80 ? t.slice(0, 79) + '…' : t) : null;
    } catch {
      return null;
    }
  });
  return { ok: true, libelles };
}
