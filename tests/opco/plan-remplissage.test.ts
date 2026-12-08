// Portage des tests purs de tests/assistant.test.js de l'outil opco-parleremploi (aucun navigateur),
// plus les ajouts de l'ERP pour l'extension Chrome : etapePourUrl et planPourExtension.
import { describe, expect, it } from "vitest";
import { adaptateurs, trouver } from "@/lib/opco/adaptateurs";
import { initialiserEtat, noterEtape, noterStatut } from "@/lib/opco/etat";
import {
  cheminProfilAutorise,
  estChampInterdit,
  etapePourUrl,
  hoteAutorise,
  nomRessembleAUnEnvoi,
  planPourExtension,
  planRemplissage,
  raisonPageRefusee,
} from "@/lib/opco/plan-remplissage";
import type { Adaptateur, Etape } from "@/lib/opco/types";
import { profilExemple, reconnaissance, type Libre } from "./aides";

const profil0 = profilExemple();
const JOUR = '2026-12-08';

const CORPS_MESSAGE = 'Bonjour,\n\nNous souhaitons obtenir un identifiant PartNet.\n\nCordialement,\nCamille Martin';
const rendreMessageFactice = (modeleId: string, profil: Libre) => ({
  objet: `Demande (${modeleId})`,
  corps: CORPS_MESSAGE.replace('Camille Martin', `${profil.contact.prenom} ${profil.contact.nom}`),
  manquants: [],
});

function obtenir(id: string): Adaptateur {
  const a = trouver(id);
  if (!a) throw new Error(`adaptateur ${id} absent`);
  return a;
}

function etapeAtlas(base: string): Libre {
  return {
    id: 'creer-compte',
    titre: 'Créer le compte personnel myAtlas',
    acteur: 'outil',
    description: 'Remplit la première étape du formulaire de création de compte.',
    confirme: true,
    requis: ['contact.civilite', 'contact.nom', 'contact.prenom', 'contact.email', 'contact.telephone'],
    statutApres: 'compte-cree',
    formulaire: {
      url: `${base}/atlas.html`,
      hotesAutorises: ['127.0.0.1'],
      captcha: false,
      champs: [
        { selecteur: '#civilite-1', type: 'radio', si: { chemin: 'contact.civilite', egal: 'M.' } },
        { selecteur: '#civilite-2', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
        { selecteur: '#nom', type: 'texte', source: 'contact.nom' },
        { selecteur: '#prenom', type: 'texte', source: 'contact.prenom' },
        { selecteur: '#email', type: 'texte', source: 'contact.email' },
        { selecteur: '#telephone', type: 'texte', source: 'contact.telephone' },
      ],
      aFaireParVous: ['Saisir votre mot de passe', 'Cocher les conditions générales', 'Cliquer sur « Étape suivante »'],
    },
  };
}

function etapeOcapiat(base: string): Libre {
  return {
    id: 'demander-identifiant',
    titre: "Demander un identifiant PartNet à OCAPIAT",
    acteur: 'outil',
    description: 'Remplit le formulaire de contact public.',
    confirme: true,
    requis: ['organisme.siret', 'organisme.adresse.departement', 'contact.nom', 'contact.prenom', 'contact.email', 'contact.telephone'],
    statutApres: 'demande-envoyee',
    formulaire: {
      url: `${base}/ocapiat.html`,
      hotesAutorises: ['127.0.0.1'],
      captcha: true,
      champs: [
        { selecteur: '#Situation', type: 'select', valeur: 'Un organisme de formation (y compris CFA) ou de conseil' },
        { selecteur: '#DetailSituation', type: 'texte', valeur: 'Organisme de formation' },
        { selecteur: '#Siret', type: 'texte', source: 'organisme.siret' },
        { selecteur: '#Departement', type: 'select-prefixe', source: 'organisme.adresse.departement' },
        { selecteur: '#Nom', type: 'texte', source: 'contact.nom' },
        { selecteur: '#Prenom', type: 'texte', source: 'contact.prenom' },
        { selecteur: '#Email', type: 'texte', source: 'contact.email' },
        { selecteur: '#Telephone', type: 'texte', source: 'contact.telephone' },
        { selecteur: '#Interrogation', type: 'select', valeur: 'Autre demande' },
        { selecteur: '#Message', type: 'texte', message: 'ocapiat-demande' },
      ],
      aFaireParVous: ['Relire le message', 'Cocher la case de consentement', 'Passer le CAPTCHA', 'Envoyer le formulaire'],
    },
    message: { modele: 'ocapiat-demande', canal: 'formulaire', destinataire: 'https://www.ocapiat.fr/nous-contacter/#form' },
  };
}

describe('hoteAutorise', () => {
  const hotes = ['myatlas.opco-atlas.fr'];

  it('accepte le nom d’hôte exact, quels que soient le chemin, le port et la casse', () => {
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/creer-mon-compte', hotes)).toBe(true);
    expect(hoteAutorise('https://MyAtlas.OPCO-Atlas.fr:443/x?y=1#z', hotes)).toBe(true);
    expect(hoteAutorise('http://127.0.0.1:54321/atlas.html', ['127.0.0.1'])).toBe(true);
    expect(hoteAutorise('https://auth0.lopcommerce.com/u/signup/identifier?state=abc', ['auth.lopcommerce.com', 'auth0.lopcommerce.com'])).toBe(true);
  });

  it('refuse tout ce qui n’est pas exactement un hôte de la liste', () => {
    expect(hoteAutorise('https://www.myatlas.opco-atlas.fr/', hotes), 'sous-domaine').toBe(false);
    expect(hoteAutorise('https://opco-atlas.fr/', hotes), 'domaine parent').toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr.exemple.test/', hotes), 'suffixe ajouté').toBe(false);
    expect(hoteAutorise('https://exemple.test/myatlas.opco-atlas.fr', hotes), 'hôte dans le chemin').toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr@exemple.test/', hotes), 'hôte en identifiant').toBe(false);
    expect(hoteAutorise('https://utilisateur:secret@myatlas.opco-atlas.fr/', hotes), 'identifiants dans l’URL').toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr./', hotes), 'point final').toBe(false);
    expect(hoteAutorise('http://localhost:8080/', ['127.0.0.1']), 'localhost n’est pas 127.0.0.1').toBe(false);
  });

  it('refuse les jokers, les listes vides et les adresses qui ne sont pas du Web', () => {
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/', ['*'])).toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/', ['*.opco-atlas.fr'])).toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/', [])).toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/', undefined)).toBe(false);
    expect(hoteAutorise('https://myatlas.opco-atlas.fr/', 'myatlas.opco-atlas.fr')).toBe(false);
    expect(hoteAutorise('pas une url', hotes)).toBe(false);
    expect(hoteAutorise('', hotes)).toBe(false);
    expect(hoteAutorise('about:blank', hotes)).toBe(false);
    expect(hoteAutorise('javascript:alert(1)', hotes)).toBe(false);
    expect(hoteAutorise('file:///etc/hosts', hotes)).toBe(false);
    expect(hoteAutorise('chrome-error://chromewebdata/', hotes)).toBe(false);
    expect(hoteAutorise('ftp://myatlas.opco-atlas.fr/', hotes)).toBe(false);
    expect(hoteAutorise('ws://myatlas.opco-atlas.fr/', hotes)).toBe(false);
  });

  it('raisonPageRefusee : hôte hors liste, ou http hors boucle locale', () => {
    expect(raisonPageRefusee('https://myatlas.opco-atlas.fr/creer-mon-compte', hotes)).toBeNull();
    expect(raisonPageRefusee('http://127.0.0.1:1/atlas.html', ['127.0.0.1'])).toBeNull();
    expect(raisonPageRefusee('https://exemple.test/', hotes)).toBe('hôte non autorisé : exemple.test');
    expect(raisonPageRefusee('http://myatlas.opco-atlas.fr/', hotes)).toBe('connexion non chiffrée vers myatlas.opco-atlas.fr');
  });
});

describe('estChampInterdit', () => {
  const typeContrat: Record<string, string> = { text: 'texte', email: 'texte', tel: 'texte', date: 'texte', textarea: 'texte', select: 'select', radio: 'radio' };

  it('tous les champs marqués HUMAIN dans reconnaissance.json sont interdits, même déclarés « texte »', () => {
    let vus = 0;
    for (const [opco, fiche] of Object.entries(reconnaissance as Record<string, Libre>)) {
      if (!fiche || typeof fiche !== 'object') continue;
      const humains = (fiche.champs ?? []).filter((c: Libre) => c.HUMAIN);
      if (fiche.soumission) humains.push(fiche.soumission);
      for (const champ of humains) {
        vus += 1;
        expect(estChampInterdit({ selecteur: champ.selecteur, type: 'texte', valeur: 'x' }), `${opco} ${champ.selecteur}`).toBe(true);
        expect(estChampInterdit({ selecteur: champ.selecteur, type: 'radio' }), `${opco} ${champ.selecteur} (radio)`).toBe(true);
      }
    }
    expect(vus).toBeGreaterThanOrEqual(9);
  });

  it('aucun champ ordinaire relevé dans reconnaissance.json n’est interdit', () => {
    let vus = 0;
    for (const [opco, fiche] of Object.entries(reconnaissance as Record<string, Libre>)) {
      if (!fiche || typeof fiche !== 'object') continue;
      for (const champ of (fiche.champs ?? []).filter((c: Libre) => !c.HUMAIN)) {
        vus += 1;
        const type = typeContrat[champ.type];
        expect(type, `type relevé connu pour ${opco} ${champ.selecteur}`).toBeTruthy();
        expect(estChampInterdit({ selecteur: champ.selecteur, type }), `${opco} ${champ.selecteur}`).toBe(false);
      }
    }
    expect(vus).toBeGreaterThanOrEqual(25);
  });

  it('refuse par le type déclaré : mot de passe, case, CAPTCHA, envoi et tout type inconnu', () => {
    for (const type of ['password', 'mot-de-passe', 'checkbox', 'case', 'captcha', 'submit', 'bouton', 'date', 'fichier', '', undefined, null, 42]) {
      expect(estChampInterdit({ selecteur: '#champ', type }), `type ${String(type)}`).toBe(true);
    }
    for (const type of ['texte', 'select', 'select-prefixe', 'radio']) {
      expect(estChampInterdit({ selecteur: '#champ', type }), `type ${type}`).toBe(false);
    }
  });

  it('refuse par le sélecteur : variantes d’écriture, cadres et sélecteurs absents', () => {
    const interdits = [
      'input[type="password"]', "input[type='password']", '#mot_de_passe', '#mot-de-passe', '#MotDePasse', '#pwd', '#mdp',
      '.g-recaptcha textarea', '#g-recaptcha-response', '#h-captcha', '.cf-turnstile input', 'input[type=checkbox]', '#cgu',
      '#accepteConditions', '#consentement', '#optin', 'input[type=submit]', 'button', '#btn-envoyer', '#valider',
      'input[type=hidden]', 'input[type=file]', 'iframe', 'iframe >> #champ', '#bloc >> #champ',
    ];
    for (const selecteur of interdits) expect(estChampInterdit({ selecteur, type: 'texte' }), selecteur).toBe(true);
    expect(estChampInterdit({ type: 'texte' })).toBe(true);
    expect(estChampInterdit({ selecteur: '', type: 'texte' })).toBe(true);
    expect(estChampInterdit({ selecteur: 12, type: 'texte' })).toBe(true);
    expect(estChampInterdit(null)).toBe(true);
    expect(estChampInterdit(undefined)).toBe(true);
  });
});

describe('planRemplissage', () => {
  const base = 'http://127.0.0.1:1';

  it('construit les actions à partir du profil exemple (civilité par condition)', () => {
    const plan = planRemplissage(etapeAtlas(base), profil0, {});
    expect(plan.actions).toEqual([
      { selecteur: '#civilite-2', type: 'radio', valeur: true },
      { selecteur: '#nom', type: 'texte', valeur: 'Martin' },
      { selecteur: '#prenom', type: 'texte', valeur: 'Camille' },
      { selecteur: '#email', type: 'texte', valeur: 'camille.martin@exemple-formation.test' },
      { selecteur: '#telephone', type: 'texte', valeur: '01 23 45 67 89' },
    ]);
    expect(plan.ignores).toHaveLength(1);
    expect(plan.ignores[0].selecteur).toBe('#civilite-1');
    expect(plan.ignores[0].raison).toMatch(/condition non remplie/);
    expect(plan.manquants).toEqual([]);
    expect(plan.aFaireParVous).toEqual(['Saisir votre mot de passe', 'Cocher les conditions générales', 'Cliquer sur « Étape suivante »']);
    expect(Object.keys(plan).sort()).toEqual(['aFaireParVous', 'actions', 'ignores', 'manquants']);
  });

  it('est pure : mêmes entrées, même sortie, entrées intactes', () => {
    const etape = etapeOcapiat(base);
    const copieEtape = structuredClone(etape);
    const copieProfil = structuredClone(profil0);
    const un = planRemplissage(etape, profil0, { rendreMessage: rendreMessageFactice });
    const deux = planRemplissage(etape, profil0, { rendreMessage: rendreMessageFactice });
    expect(un).toEqual(deux);
    expect(etape).toEqual(copieEtape);
    expect(profil0).toEqual(copieProfil);
    un.aFaireParVous.push('ajout');
    expect(etape.formulaire.aFaireParVous).toHaveLength(4);
  });

  it('un champ sans valeur va dans manquants et n’est pas rempli', () => {
    const profil = structuredClone(profil0);
    profil.contact.telephone = null;
    profil.contact.prenom = '   ';
    delete profil.contact.civilite;
    const plan = planRemplissage(etapeAtlas(base), profil, {});
    expect(plan.manquants).toEqual(['contact.civilite', 'contact.prenom', 'contact.telephone']);
    expect(plan.actions.map((a) => a.selecteur)).toEqual(['#nom', '#email']);
  });

  it('un champ interdit va dans ignores, jamais dans actions', () => {
    const etape = etapeAtlas(base);
    etape.formulaire.champs.push(
      { selecteur: '#motDePasse', type: 'texte', valeur: 'Secret-123!' },
      { selecteur: '#confirmeRgpd', type: 'radio' },
      { selecteur: 'button[type=submit]', type: 'radio' },
      { selecteur: '#g-recaptcha-response', type: 'texte', valeur: 'jeton' },
      { selecteur: '#champ-date', type: 'date', valeur: '2026-12-02' },
      { selecteur: '#secret', type: 'texte', source: 'contact.motDePasse' },
      { selecteur: '#vide', type: 'texte' },
    );
    const profil = structuredClone(profil0);
    profil.contact.motDePasse = 'ne-doit-jamais-sortir';
    const plan = planRemplissage(etape, profil, {});
    const ignores = plan.ignores.map((i) => i.selecteur);
    for (const s of ['#motDePasse', '#confirmeRgpd', 'button[type=submit]', '#g-recaptcha-response', '#champ-date', '#secret', '#vide']) {
      expect(ignores.includes(s), `${s} est ignoré`).toBe(true);
      expect(plan.actions.some((a) => a.selecteur === s), `${s} n’est pas une action`).toBe(false);
    }
    expect(plan.ignores.every((i) => typeof i.raison === 'string' && i.raison.length > 0)).toBe(true);
    expect(JSON.stringify(plan)).not.toContain('ne-doit-jamais-sortir');
    expect(JSON.stringify(plan)).not.toContain('Secret-123!');
  });

  it('valeur littérale, préfixe de liste et corps de message', () => {
    const appels: unknown[][] = [];
    const modeles = { 'ocapiat-demande': '---\nobjet: Objet\n---\nCorps' };
    const plan = planRemplissage(etapeOcapiat(base), profil0, {
      modeles,
      rendreMessage: (...args) => {
        appels.push(args);
        return { objet: 'Objet', corps: CORPS_MESSAGE, manquants: ['organisme.nda'] };
      },
    });
    const parSelecteur = Object.fromEntries(plan.actions.map((a) => [a.selecteur, a]));
    expect(parSelecteur['#Situation']).toEqual({ selecteur: '#Situation', type: 'select', valeur: 'Un organisme de formation (y compris CFA) ou de conseil' });
    expect(parSelecteur['#Departement']).toEqual({ selecteur: '#Departement', type: 'select-prefixe', valeur: '75' });
    expect(parSelecteur['#Siret'].valeur).toBe('73282932000074');
    expect(parSelecteur['#Message']).toEqual({ selecteur: '#Message', type: 'texte', valeur: CORPS_MESSAGE });
    expect(appels).toEqual([['ocapiat-demande', profil0, modeles]]);
    expect(plan.manquants).toEqual(['organisme.nda']);
  });

  it('sans rendu fourni, le corps vient du modèle livré', () => {
    const plan = planRemplissage(etapeOcapiat(base), profil0);
    const message = plan.actions.find((a) => a.selecteur === '#Message');
    expect(message?.valeur).toMatch(/^Bonjour,\n\nJe vous écris pour demander la création d'un compte PartNet/);
    expect(plan.manquants).toEqual([]);
  });

  it('un modèle de message illisible est ignoré sans lever', () => {
    const plan = planRemplissage(etapeOcapiat(base), profil0, { rendreMessage: () => { throw new Error('fichier absent'); } });
    expect(plan.actions.some((a) => a.selecteur === '#Message')).toBe(false);
    expect(plan.ignores.find((i) => i.selecteur === '#Message')?.raison).toMatch(/fichier absent/);
    const inconnu = planRemplissage(etapeOcapiat(base), profil0, { modeles: {} });
    expect(inconnu.ignores.find((i) => i.selecteur === '#Message')?.raison).toMatch(/introuvable/);
  });

  it('une étape sans formulaire donne un plan vide', () => {
    const vide = { actions: [], ignores: [], manquants: [], aFaireParVous: [] };
    expect(planRemplissage({ id: 'attendre', acteur: 'opco' }, profil0, {})).toEqual(vide);
    expect(planRemplissage(undefined, profil0)).toEqual(vide);
  });

  it('les valeurs sont nettoyées de leurs espaces de début et de fin avant saisie', () => {
    const profil = structuredClone(profil0);
    profil.contact.email = '  camille.martin@exemple-formation.test \n';
    profil.contact.nom = 'Martin ';
    profil.contact.prenom = '\tCamille';
    profil.contact.telephone = ' 01 23 45 67 89 ';
    profil.contact.civilite = ' Mme ';
    const etape = etapeAtlas(base);
    etape.formulaire.champs.push({ selecteur: '#precision', type: 'texte', valeur: '  Organisme de formation  ' });
    const plan = planRemplissage(etape, profil, {});
    expect(plan.actions).toEqual([
      { selecteur: '#civilite-2', type: 'radio', valeur: true },
      { selecteur: '#nom', type: 'texte', valeur: 'Martin' },
      { selecteur: '#prenom', type: 'texte', valeur: 'Camille' },
      { selecteur: '#email', type: 'texte', valeur: 'camille.martin@exemple-formation.test' },
      { selecteur: '#telephone', type: 'texte', valeur: '01 23 45 67 89' },
      { selecteur: '#precision', type: 'texte', valeur: 'Organisme de formation' },
    ]);
    expect(profil.contact.nom).toBe('Martin ');
  });

  it('liste blanche : seules les rubriques organisme, representantLegal et contact sont lues, jamais un secret', () => {
    const profil = structuredClone(profil0);
    profil.contact.secret = 'S3cret!';
    profil.contact.codeAcces = 'Azerty-99';
    profil.contact.identifiants = { pass: 'P@ss' };
    profil.contact.motDePasse = 'MotDePasse-1';
    profil.acces = { cle: 'tok_123', niveau: 'admin' };
    profil.dejaFait = { atlas: { statut: 'actif', note: 'note-interne-confidentielle' } };
    profil.id = 'identifiant-du-profil';
    const sources = [
      'contact.secret', 'contact.codeAcces', 'contact.identifiants.pass', 'contact.motDePasse', 'acces.cle',
      'dejaFait.atlas.note', 'id', 'contact', 'organisme.adresse', 'contact..email', 'contact.__proto__', ' contact.email',
    ];
    const etape = etapeAtlas(base);
    etape.formulaire.champs = [
      { selecteur: '#temoin', type: 'texte', source: 'contact.email' },
      ...sources.map((source, i) => ({ selecteur: `#champ-${i}`, type: 'texte', source })),
      { selecteur: '#radio-hors-liste', type: 'radio', si: { chemin: 'acces.niveau', egal: 'admin' } },
      { selecteur: '#radio-secret', type: 'radio', si: { chemin: 'contact.secret', egal: 'S3cret!' } },
    ];
    const plan = planRemplissage(etape, profil, {});
    expect(plan.actions).toEqual([{ selecteur: '#temoin', type: 'texte', valeur: 'camille.martin@exemple-formation.test' }]);
    expect(plan.manquants).toEqual([]);
    expect(plan.ignores).toHaveLength(sources.length + 2);
    expect(plan.ignores.every((i) => typeof i.raison === 'string' && i.raison.length > 0)).toBe(true);
    expect(plan.ignores.find((i) => i.selecteur === '#champ-4')?.raison).toMatch(/rubriques du profil/);
    expect(plan.ignores.find((i) => i.selecteur === '#champ-0')?.raison).toMatch(/mot de passe ni code secret/);
    expect(plan.ignores.find((i) => i.selecteur === '#radio-hors-liste')?.raison).toMatch(/condition « si »/);
    const texte = JSON.stringify(plan);
    for (const secret of ['S3cret!', 'Azerty-99', 'P@ss', 'MotDePasse-1', 'tok_123', 'note-interne-confidentielle', 'identifiant-du-profil']) {
      expect(texte.includes(secret), `« ${secret} » ne figure nulle part dans le plan`).toBe(false);
    }
  });
});

describe('planRemplissage : civilité', () => {
  const base = 'http://127.0.0.1:1';
  const radios = (civilite: unknown) => {
    const profil = structuredClone(profil0);
    profil.contact.civilite = civilite;
    const plan = planRemplissage(etapeAtlas(base), profil, {});
    return { coches: plan.actions.filter((a) => a.type === 'radio').map((a) => a.selecteur), plan };
  };

  it('les écritures usuelles cochent la bonne radio', () => {
    for (const civilite of ['M.', 'M', 'm.', 'Mr', 'Monsieur', 'MONSIEUR', ' monsieur ']) expect(radios(civilite).coches, civilite).toEqual(['#civilite-1']);
    for (const civilite of ['Mme', 'Mme.', 'mme', 'MME', 'Madame', ' madame ']) expect(radios(civilite).coches, civilite).toEqual(['#civilite-2']);
  });

  it('une civilité non reconnue ne coche rien : l’outil ne devine pas', () => {
    for (const civilite of ['Mlle', 'Dr', 'Me', 'M. et Mme', 'X']) {
      const { coches, plan } = radios(civilite);
      expect(coches, civilite).toEqual([]);
      expect(plan.ignores.map((i) => i.selecteur), civilite).toEqual(['#civilite-1', '#civilite-2']);
      for (const ignore of plan.ignores) expect(ignore.raison).toMatch(/^condition non remplie/);
    }
  });

  it('une condition qui n’est pas une civilité reste comparée à la lettre', () => {
    const etape = etapeAtlas(base);
    etape.formulaire.champs = [
      { selecteur: '#region-idf', type: 'radio', si: { chemin: 'organisme.adresse.region', egal: 'Île-de-France' } },
      { selecteur: '#fonction-m', type: 'radio', si: { chemin: 'contact.fonction', egal: 'Gérant' } },
    ];
    const profil = structuredClone(profil0);
    profil.organisme.adresse.region = 'île-de-france';
    profil.contact.fonction = 'Gérant';
    expect(planRemplissage(etape, profil, {}).actions.map((a) => a.selecteur)).toEqual(['#fonction-m']);
  });
});

describe('cheminProfilAutorise (réexport)', () => {
  it('accepte tous les chemins du profil cités par le contrat', () => {
    const chemins = [
      'organisme.denomination', 'organisme.siren', 'organisme.siret', 'organisme.nda', 'organisme.adresse.ligne1',
      'organisme.adresse.codePostal', 'organisme.adresse.ville', 'organisme.adresse.departement', 'organisme.adresse.region',
      'organisme.qualiopi.certifie', 'organisme.qualiopi.categories', 'organisme.qualiopi.valableJusquau',
      'organisme.activites.formationContinue', 'organisme.activites.apprentissage', 'representantLegal.civilite',
      'representantLegal.prenom', 'representantLegal.nom', 'representantLegal.fonction', 'contact.civilite', 'contact.prenom',
      'contact.nom', 'contact.fonction', 'contact.email', 'contact.telephone',
    ];
    for (const chemin of chemins) expect(cheminProfilAutorise(chemin), chemin).toBe(true);
  });

  it('refuse toute autre rubrique, les secrets et les chemins mal formés', () => {
    const refuses = [
      'dejaFait.atlas.note', 'acces.cle', 'id', 'contact', 'organisme', 'contact.secret', 'contact.codeAcces', 'contact.motDePasse',
      'contact.mot_de_passe', 'contact.identifiants.pass', 'organisme.jetonApi', 'organisme.cle', 'contact.pin', 'Contact.email',
      'contact.', '.contact.email', 'contact.e-mail', 'contact[email]', '', undefined, null, 42, ['contact', 'email'],
    ];
    for (const chemin of refuses) expect(cheminProfilAutorise(chemin), String(chemin)).toBe(false);
  });
});

describe('nomRessembleAUnEnvoi', () => {
  it('refuse les libellés d’envoi, de validation, d’acceptation et de connexion', () => {
    const refuses = [
      'Envoyer', 'Envoyer ma demande', 'Soumettre', 'Valider', 'Je valide', 'Inscription', "S'inscrire", 'Je m’inscris',
      'Continuer', 'Poursuivre', 'Étape suivante', 'Confirmer', "J'accepte", "J'ai lu et j'approuve", 'Tout autoriser',
      'Enregistrer', 'Terminer', 'Finaliser', 'Transmettre ma demande', 'Déposer', 'Payer', 'Se connecter', 'Connexion',
      'Créer mon compte', 'Créer un compte', 'OK', 'Submit', 'Mot de passe oublié', 'Je ne suis pas un robot',
    ];
    for (const nom of refuses) expect(nomRessembleAUnEnvoi(nom), nom).toBe(true);
    for (const [opco, fiche] of Object.entries(reconnaissance as Record<string, Libre>)) {
      if (fiche?.soumission?.libelle) expect(nomRessembleAUnEnvoi(fiche.soumission.libelle), `${opco} : ${fiche.soumission.libelle}`).toBe(true);
    }
  });

  it('laisse passer le seul déclencheur relevé dans reconnaissance.json (OPCO 2i) et des libellés d’ouverture', () => {
    expect(reconnaissance.opco2i.declencheur).toEqual({ role: 'button', nom: 'Je crée mon compte' });
    expect(nomRessembleAUnEnvoi(reconnaissance.opco2i.declencheur.nom)).toBe(false);
    for (const nom of ['Ouvrir la demande', 'Afficher la suite', 'Nous contacter', 'Lien légitime']) expect(nomRessembleAUnEnvoi(nom), nom).toBe(false);
  });
});

// --- Ajouts de l'ERP : extension Chrome ------------------------------------------------------

describe('etapePourUrl', () => {
  const etatNeuf = () => initialiserEtat(profil0, adaptateurs, JOUR);

  it('reconnaît chacun des six formulaires relevés, par l’hôte de la page', () => {
    const cas: [string, string, string][] = [
      ['https://myatlas.opco-atlas.fr/creer-mon-compte', 'atlas', 'creer-compte'],
      ['https://portail.opco2i.fr/', 'opco2i', 'ouvrir-demande'],
      ['https://auth.lopcommerce.com/auth0/signup', 'opcommerce', 'creer-compte'],
      ['https://auth0.lopcommerce.com/u/signup/identifier?state=abc', 'opcommerce', 'creer-compte'],
      ['https://sso.opcomobilites.fr/sign-up', 'mobilites', 'creer-compte'],
      ['https://moncompte.ocapiat.fr/appspublic/FormulaireContact/DemandeContact', 'ocapiat', 'envoyer-demande'],
      ['https://id.opcoep.fr/auth/realms/audience-externe/login-actions/registration?x=1', 'opcoep', 'creer-compte'],
    ];
    for (const [url, opco, etape] of cas) {
      const trouve = etapePourUrl(etatNeuf(), adaptateurs, url);
      expect(trouve?.adaptateur.id, url).toBe(opco);
      expect(trouve?.etape.id, url).toBe(etape);
    }
  });

  it('renvoie null hors liste blanche, en http, avec des identifiants dans l’adresse ou sans adresse', () => {
    for (const url of [
      'https://www.opco-atlas.fr/', 'https://exemple.test/myatlas.opco-atlas.fr', 'http://sso.opcomobilites.fr/sign-up',
      'https://u:p@sso.opcomobilites.fr/sign-up', 'https://monespace.akto.fr', 'about:blank', '', 'pas une url',
    ]) {
      expect(etapePourUrl(etatNeuf(), adaptateurs, url), url).toBeNull();
    }
    expect(etapePourUrl(null, [], 'https://sso.opcomobilites.fr/sign-up')).toBeNull();
  });

  it('préfère la prochaine étape non faite si elle porte un formulaire pour cet hôte, sinon la première étape qui en porte un', () => {
    const premiere: Libre = { id: 'premier-formulaire', titre: 'Premier', acteur: 'outil', description: 'x', confirme: true, requis: [], statutApres: 'en-cours',
      formulaire: { url: 'https://portail.exemple.test/a', hotesAutorises: ['portail.exemple.test'], captcha: false, champs: [], aFaireParVous: ['Envoyer vous-même'] } };
    const attente: Libre = { id: 'attendre', titre: 'Attendre', acteur: 'opco', description: 'x', confirme: true, requis: [], statutApres: 'en-cours', attente: { delaiJours: 5, relance: 'x' } };
    const seconde: Libre = { ...premiere, id: 'second-formulaire', titre: 'Second', formulaire: { ...premiere.formulaire, url: 'https://portail.exemple.test/b' } };
    const fictif = { id: 'fictif', nom: 'OPCO fictif', applicable: () => ({ oui: true, raison: '' }), etapes: [premiere, attente, seconde] } as unknown as Adaptateur;
    const etat = initialiserEtat(profil0, [fictif], JOUR);
    const url = 'https://portail.exemple.test/b';
    expect(etapePourUrl(etat, [fictif], url)?.etape.id).toBe('premier-formulaire');
    noterEtape(etat, fictif, 'premier-formulaire', { date: JOUR });
    // Prochaine étape : une attente, sans formulaire → première étape à formulaire pour cet hôte.
    expect(etapePourUrl(etat, [fictif], url)?.etape.id).toBe('premier-formulaire');
    noterEtape(etat, fictif, 'attendre', { date: JOUR });
    expect(etapePourUrl(etat, [fictif], url)?.etape.id).toBe('second-formulaire');
    noterStatut(etat, 'fictif', 'actif', { date: JOUR });
    expect(etapePourUrl(etat, [fictif], url)?.etape.id).toBe('premier-formulaire');
  });
});

describe('planPourExtension', () => {
  it('rend exactement la forme du contrat, à partir de planRemplissage', () => {
    const mobilites = obtenir('mobilites');
    const plan = planPourExtension(mobilites, mobilites.etapes[0], profil0);
    expect(plan).toEqual({
      opco: { id: 'mobilites', nom: 'OPCO Mobilités' },
      etape: { id: 'creer-compte', titre: 'Créer le compte personnel' },
      hotesAutorises: ['sso.opcomobilites.fr'],
      captcha: false,
      declencheur: null,
      actions: [
        { selecteur: '#account_firstName', type: 'texte', valeur: 'Camille' },
        { selecteur: '#account_lastName', type: 'texte', valeur: 'Martin' },
        { selecteur: '#account_email_first', type: 'texte', valeur: 'camille.martin@exemple-formation.test' },
        { selecteur: '#account_email_second', type: 'texte', valeur: 'camille.martin@exemple-formation.test' },
      ],
      aFaireParVous: ['Vérifier les champs remplis', 'Saisir votre mot de passe, puis sa confirmation', 'Cliquer sur « Inscription »'],
      manquants: [],
    });
    expect(Object.keys(plan!)).toEqual(['opco', 'etape', 'hotesAutorises', 'captcha', 'declencheur', 'actions', 'aFaireParVous', 'manquants']);
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
  });

  it('OPCO 2i : déclencheur transmis, CAPTCHA signalé, aucun champ', () => {
    const opco2i = obtenir('opco2i');
    const plan = planPourExtension(opco2i, opco2i.etapes[0], profil0)!;
    expect(plan.declencheur).toEqual({ role: 'button', nom: 'Je crée mon compte' });
    expect(plan.captcha).toBe(true);
    expect(plan.actions).toEqual([]);
  });

  it('champs manquants signalés, étape sans formulaire → null', () => {
    const profil = structuredClone(profil0);
    profil.contact.prenom = null;
    const mobilites = obtenir('mobilites');
    const plan = planPourExtension(mobilites, mobilites.etapes[0], profil)!;
    expect(plan.manquants).toEqual(['contact.prenom']);
    expect(plan.actions.some((a) => a.selecteur === '#account_firstName')).toBe(false);
    expect(planPourExtension(mobilites, mobilites.etapes[1], profil0)).toBeNull();
    expect(planPourExtension(obtenir('akto'), obtenir('akto').etapes[0], profil0)).toBeNull();
  });

  it('aucune action interdite ne peut y figurer, même sur une étape forgée', () => {
    // Adaptateurs réels, avec le profil d'exemple et un profil qui porte des secrets.
    const piege = structuredClone(profil0);
    piege.contact.motDePasse = 'ne-doit-jamais-sortir';
    piege.contact.secret = 'S3cret!';
    for (const a of adaptateurs) {
      for (const etape of a.etapes.filter((e) => e.formulaire)) {
        for (const profil of [profil0, piege, {}]) {
          const plan = planPourExtension(a, etape, profil)!;
          for (const action of plan.actions) {
            expect(estChampInterdit({ selecteur: action.selecteur, type: action.type }), `${a.id}/${etape.id} ${action.selecteur}`).toBe(false);
          }
          expect(JSON.stringify(plan)).not.toMatch(/ne-doit-jamais-sortir|S3cret!/);
        }
      }
    }

    // Étape forgée : mot de passe, CAPTCHA, cases, envoi, cadre, type inconnu, déclencheur d'envoi.
    const forgee = {
      id: 'forgee', titre: 'Étape forgée', acteur: 'outil', description: 'x', confirme: true, requis: [], statutApres: 'en-cours',
      formulaire: {
        url: 'https://sso.opcomobilites.fr/sign-up',
        hotesAutorises: ['sso.opcomobilites.fr'],
        captcha: true,
        declencheur: { role: 'button', nom: 'Inscription' },
        champs: [
          { selecteur: '#account_firstName', type: 'texte', source: 'contact.prenom' },
          { selecteur: '#account_password_first', type: 'texte', valeur: 'Azerty-99' },
          { selecteur: 'input[type=password]', type: 'texte', source: 'contact.motDePasse' },
          { selecteur: '#g-recaptcha-response', type: 'texte', valeur: 'jeton' },
          { selecteur: '#cgu', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
          { selecteur: 'input[type=checkbox]', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
          { selecteur: 'button[type=submit]', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
          { selecteur: '#valider', type: 'texte', valeur: 'x' },
          { selecteur: 'iframe >> #nom', type: 'texte', source: 'contact.nom' },
          { selecteur: '#case', type: 'checkbox', valeur: 'on' },
          { selecteur: '#robot', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
        ],
        aFaireParVous: ['Envoyer vous-même'],
      },
    } as unknown as Etape;
    const plan = planPourExtension(obtenir('mobilites'), forgee, piege)!;
    expect(plan.actions).toEqual([{ selecteur: '#account_firstName', type: 'texte', valeur: 'Camille' }]);
    expect(plan.declencheur, 'un déclencheur qui ressemble à un envoi n’est pas transmis').toBeNull();
    expect(JSON.stringify(plan)).not.toMatch(/Azerty-99|ne-doit-jamais-sortir|jeton/);
  });
});
