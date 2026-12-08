// Options : adresse de l'ERP et jeton personnel, gardés dans chrome.storage.local (ce navigateur seulement).
// Le jeton n'est utilisé que par le popup et cette page pour appeler l'API de l'ERP.

import { lireMoi, normaliserJeton } from './lib/api.js';
import { ERP_PAR_DEFAUT, lienErp, normaliserBase } from './lib/hotes.js';
import { messageErreurApi } from './lib/messages.js';

const champBase = document.getElementById('base');
const champJeton = document.getElementById('jeton');
const boutonAfficher = document.getElementById('afficher-jeton');
const boutonEnregistrer = document.getElementById('enregistrer');
const boutonOublier = document.getElementById('oublier');
const statut = document.getElementById('statut');
const lienJeton = document.getElementById('lien-jeton');
const avertissementBase = document.getElementById('avertissement-base');

function montrerStatut(classe, titre, texte = '') {
  statut.className = classe;
  statut.replaceChildren();
  const fort = document.createElement('strong');
  fort.textContent = titre;
  statut.append(fort);
  if (texte) {
    const p = document.createElement('p');
    p.textContent = texte;
    statut.append(p);
  }
  statut.hidden = false;
}

// Seule l'adresse par défaut figure dans les autorisations du manifeste : une autre adresse ne marchera
// que si l'ERP accepte les appels de l'extension (en-têtes CORS) ou si le manifeste est complété.
function majAdresse() {
  const base = normaliserBase(champBase.value);
  lienJeton.href = lienErp(base.ok ? base.base : ERP_PAR_DEFAUT, '/opco/extension');
  const autre = base.ok && base.base !== ERP_PAR_DEFAUT;
  avertissementBase.hidden = !autre;
  avertissementBase.textContent = autre
    ? "Cette adresse n'est pas celle prévue par l'extension : elle ne fonctionnera que si cet ERP accepte les appels de l'extension, ou si l'adresse est ajoutée aux autorisations du manifeste."
    : '';
}

async function charger() {
  const lu = await chrome.storage.local.get({ base: ERP_PAR_DEFAUT, jeton: '' });
  champBase.value = typeof lu.base === 'string' && lu.base ? lu.base : ERP_PAR_DEFAUT;
  champJeton.value = typeof lu.jeton === 'string' ? lu.jeton : '';
  majAdresse();
  if (champJeton.value) montrerStatut('note', 'Un jeton est enregistré.', 'Cliquez sur « Enregistrer et vérifier » pour tester la connexion.');
}

async function enregistrer(evenement) {
  evenement.preventDefault();
  const base = normaliserBase(champBase.value);
  if (!base.ok) {
    montrerStatut('erreur', 'Adresse de l’ERP à corriger', base.erreur);
    champBase.focus();
    return;
  }
  const jeton = normaliserJeton(champJeton.value);
  if (!jeton.ok) {
    montrerStatut('erreur', 'Jeton à corriger', jeton.erreur);
    champJeton.focus();
    return;
  }
  boutonEnregistrer.disabled = true;
  boutonEnregistrer.textContent = 'Vérification…';
  try {
    champBase.value = base.base;
    champJeton.value = jeton.jeton;
    await chrome.storage.local.set({ base: base.base, jeton: jeton.jeton });
    majAdresse();
    const moi = await lireMoi({ base: base.base, jeton: jeton.jeton });
    if (moi.ok) {
      const nom = typeof moi.donnees?.organisme?.nom === 'string' ? moi.donnees.organisme.nom : '';
      const email = typeof moi.donnees?.utilisateur?.email === 'string' ? moi.donnees.utilisateur.email : '';
      montrerStatut('succes', 'Connexion réussie', [nom && `Organisme : ${nom}`, email && `Compte : ${email}`].filter(Boolean).join(' · '));
    } else {
      const { titre, texte } = messageErreurApi(moi);
      montrerStatut('erreur', `Enregistré, mais la vérification a échoué : ${titre}`, texte);
    }
  } finally {
    boutonEnregistrer.disabled = false;
    boutonEnregistrer.textContent = 'Enregistrer et vérifier';
  }
}

async function oublier() {
  await chrome.storage.local.remove('jeton');
  champJeton.value = '';
  montrerStatut('note', 'Jeton oublié', "L'extension n'est plus reliée à l'ERP dans ce navigateur. Pensez aussi à révoquer le jeton dans l'ERP s'il ne sert plus.");
}

boutonAfficher.addEventListener('click', () => {
  const visible = champJeton.type === 'text';
  champJeton.type = visible ? 'password' : 'text';
  boutonAfficher.textContent = visible ? 'Afficher' : 'Masquer';
  boutonAfficher.setAttribute('aria-pressed', String(!visible));
});
champBase.addEventListener('input', majAdresse);
document.getElementById('formulaire').addEventListener('submit', enregistrer);
boutonOublier.addEventListener('click', oublier);
charger().catch((erreur) => montrerStatut('erreur', 'Lecture des options impossible', String(erreur?.message ?? erreur)));
