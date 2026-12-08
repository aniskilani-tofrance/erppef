// Portage de tests/profil.test.js de l'outil opco-parleremploi (hors lecture de fichier : chargerProfil n'est pas porté).
import { describe, expect, it } from "vitest";
import {
  champsManquants,
  cheminProfilAutorise,
  emailNominatif,
  expliquerErreurJson,
  idProfilValide,
  lire,
  localiserErreurJson,
  ndaValide,
  normaliserCivilite,
  profilSchema,
  profilVide,
  RACINES_PROFIL_LISIBLES,
  raisonCheminProfilInterdit,
  sirenValide,
  siretValide,
  validerProfil,
} from "@/lib/opco/profil";
import { lireFixture, profilExemple, profilIncomplet, type Libre } from "./aides";

function profilComplet(): Libre {
  return {
    id: 'test',
    organisme: {
      denomination: 'Test Formation',
      siren: '732829320',
      siret: '73282932000074',
      nda: '11755555575',
      adresse: { ligne1: '1 rue du Test', codePostal: '75011', ville: 'Paris', departement: '75', region: 'Île-de-France' },
      qualiopi: { certifie: true, categories: ['Actions de formation'], valableJusquau: '2028-06-30' },
      activites: { formationContinue: true, apprentissage: false },
    },
    representantLegal: { civilite: 'Mme', prenom: 'Camille', nom: 'Martin', fonction: 'Présidente' },
    contact: { civilite: 'Mme', prenom: 'Camille', nom: 'Martin', fonction: 'Présidente', email: 'camille.martin@exemple-formation.test', telephone: '01 23 45 67 89' },
    dejaFait: {},
  };
}

describe('lire', () => {
  it('suit un chemin pointé', () => {
    const profil = profilComplet();
    expect(lire(profil, 'contact.prenom')).toBe('Camille');
    expect(lire(profil, 'organisme.adresse.departement')).toBe('75');
    expect(lire(profil, 'organisme.activites.apprentissage')).toBe(false);
    expect(lire(profil, 'organisme.qualiopi.categories')).toEqual(['Actions de formation']);
    expect(lire(profil, 'organisme.qualiopi.categories.0')).toBe('Actions de formation');
    expect(lire(profil, 'id')).toBe('test');
  });

  it('renvoie undefined pour un chemin absent, une valeur null ou une entrée invalide', () => {
    const profil = profilComplet();
    profil.contact.prenom = null;
    expect(lire(profil, 'contact.prenom')).toBeUndefined();
    expect(lire(profil, 'contact.inconnu')).toBeUndefined();
    expect(lire(profil, 'inconnu.prenom')).toBeUndefined();
    expect(lire(profil, 'contact.prenom.longueur')).toBeUndefined();
    expect(lire(profil, 'contact.email.length')).toBeUndefined();
    expect(lire(profil, '')).toBeUndefined();
    expect(lire(profil, undefined)).toBeUndefined();
    expect(lire(null, 'contact.prenom')).toBeUndefined();
    expect(lire(undefined, 'contact.prenom')).toBeUndefined();
  });

  it('ne remonte pas dans le prototype', () => {
    const profil = profilComplet();
    expect(lire(profil, 'constructor')).toBeUndefined();
    expect(lire(profil, '__proto__')).toBeUndefined();
    expect(lire(profil, 'contact.toString')).toBeUndefined();
  });
});

describe('SIRET, SIREN, NDA', () => {
  it('siretValide accepte un SIRET réel et celui du profil d\'exemple', () => {
    expect(siretValide('99008412100013')).toBe(true);
    expect(siretValide(profilExemple().organisme.siret)).toBe(true);
    expect(siretValide(profilIncomplet().organisme.siret)).toBe(true);
  });

  it('siretValide refuse une clé fausse, une mauvaise longueur ou un mauvais type', () => {
    expect(siretValide('99008412100014')).toBe(false); // dernier chiffre modifié
    expect(siretValide('99008412100031')).toBe(false); // deux chiffres intervertis
    expect(siretValide('9900841210001')).toBe(false); // 13 chiffres
    expect(siretValide('990084121000130')).toBe(false); // 15 chiffres
    expect(siretValide('990 084 121 00013')).toBe(false); // espaces non tolérés
    expect(siretValide('9900841210001A')).toBe(false);
    expect(siretValide(99008412100013)).toBe(false); // nombre, pas chaîne
    expect(siretValide('')).toBe(false);
    expect(siretValide(null)).toBe(false);
    expect(siretValide(undefined)).toBe(false);
  });

  it('sirenValide accepte un SIREN réel et celui du profil d\'exemple', () => {
    expect(sirenValide('990084121')).toBe(true);
    expect(sirenValide(profilExemple().organisme.siren)).toBe(true);
  });

  it('sirenValide refuse une clé fausse, une mauvaise longueur ou un mauvais type', () => {
    expect(sirenValide('990084122')).toBe(false);
    expect(sirenValide('99008412')).toBe(false);
    expect(sirenValide('9900841210')).toBe(false);
    expect(sirenValide('990 084 121')).toBe(false);
    expect(sirenValide(990084121)).toBe(false);
    expect(sirenValide(null)).toBe(false);
  });

  it('ndaValide attend 11 chiffres et tolère les espaces', () => {
    expect(ndaValide('11755555575')).toBe(true);
    expect(ndaValide('11 75 55555 75')).toBe(true);
    expect(ndaValide(' 11755555575 ')).toBe(true);
    expect(ndaValide('1175555557')).toBe(false);
    expect(ndaValide('117555555750')).toBe(false);
    expect(ndaValide('1175555557A')).toBe(false);
    expect(ndaValide('')).toBe(false);
    expect(ndaValide(null)).toBe(false);
    expect(ndaValide(11755555575)).toBe(false);
  });

  it('siretValide et sirenValide refusent un numéro fait uniquement de zéros', () => {
    expect(siretValide('00000000000000')).toBe(false);
    expect(sirenValide('000000000')).toBe(false);
    const profil = profilComplet();
    profil.organisme.siret = '00000000000000';
    profil.organisme.siren = '000000000';
    const { erreurs } = validerProfil(profil);
    expect(erreurs.some((e) => /SIRET invalide/.test(e))).toBe(true);
    expect(erreurs.some((e) => /SIREN invalide/.test(e))).toBe(true);
  });
});

describe('emailNominatif', () => {
  it('accepte une adresse de personne', () => {
    expect(emailNominatif('camille.martin@exemple-formation.test')).toBe(true);
    expect(emailNominatif('dominique.durand@organisme.test')).toBe(true);
    expect(emailNominatif('c.martin+opco@exemple.fr')).toBe(true);
    expect(emailNominatif('martin@formation.fr')).toBe(true); // « formation » dans le domaine, pas dans la partie locale
  });

  it('refuse les adresses génériques', () => {
    for (const local of ['contact', 'info', 'formation', 'admin', 'accueil', 'direction', 'secretariat', 'no-reply']) {
      expect(emailNominatif(`${local}@exemple.fr`), local).toBe(false);
    }
    expect(emailNominatif('CONTACT@Exemple.fr')).toBe(false);
    expect(emailNominatif('Secrétariat@exemple.fr')).toBe(false);
    expect(emailNominatif('contact.formation@exemple.fr')).toBe(false);
    expect(emailNominatif('info+opco@exemple.fr')).toBe(false);
  });

  it('refuse une adresse absente ou mal formée', () => {
    expect(emailNominatif(null)).toBe(false);
    expect(emailNominatif(undefined)).toBe(false);
    expect(emailNominatif('')).toBe(false);
    expect(emailNominatif('camille.martin')).toBe(false);
    expect(emailNominatif('camille@exemple')).toBe(false);
    expect(emailNominatif('camille martin@exemple.fr')).toBe(false);
    expect(emailNominatif(42)).toBe(false);
  });
});

describe('validerProfil', () => {
  it('le profil d\'exemple est sans erreur ni avertissement', () => {
    expect(validerProfil(profilExemple())).toEqual({ erreurs: [], avertissements: [] });
  });

  it('le profil incomplet (avec des null) n\'a pas d\'erreur mais deux avertissements', () => {
    const { erreurs, avertissements } = validerProfil(profilIncomplet());
    expect(erreurs).toEqual([]);
    expect(avertissements).toHaveLength(2);
    expect(avertissements.some((a) => /déclaration d'activité absent/.test(a))).toBe(true);
    expect(avertissements.some((a) => /Téléphone du contact absent/.test(a))).toBe(true);
  });

  it('signale un SIRET et un SIREN invalides', () => {
    const profil = profilComplet();
    profil.organisme.siret = '73282932000075';
    profil.organisme.siren = '732829321';
    const { erreurs } = validerProfil(profil);
    expect(erreurs.some((e) => /SIRET invalide/.test(e))).toBe(true);
    expect(erreurs.some((e) => /SIREN invalide/.test(e))).toBe(true);
  });

  it('signale un SIREN qui n\'est pas le début du SIRET', () => {
    const profil = profilComplet();
    profil.organisme.siren = '990084121'; // valide, mais d'un autre organisme
    const { erreurs } = validerProfil(profil);
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0]).toMatch(/ne correspond pas aux 9 premiers chiffres/);
  });

  it('signale un e-mail absent ou mal formé en erreur', () => {
    const sans = profilComplet();
    sans.contact.email = null;
    expect(validerProfil(sans).erreurs.some((e) => /E-mail du contact absent/.test(e))).toBe(true);

    const vide = profilComplet();
    vide.contact.email = '   ';
    expect(validerProfil(vide).erreurs.some((e) => /E-mail du contact absent/.test(e))).toBe(true);

    const casse = profilComplet();
    casse.contact.email = 'camille.martin';
    const resultat = validerProfil(casse);
    expect(resultat.erreurs.some((e) => /E-mail du contact mal formé/.test(e))).toBe(true);
    expect(resultat.avertissements.some((a) => /non nominatif/.test(a))).toBe(false);
  });

  it('avertit pour NDA absent ou mal formé, e-mail générique, Qualiopi et téléphone', () => {
    const profil = profilComplet();
    profil.organisme.nda = null;
    profil.contact.email = 'contact@exemple-formation.test';
    profil.organisme.qualiopi.certifie = false;
    profil.contact.telephone = '';
    const { erreurs, avertissements } = validerProfil(profil);
    expect(erreurs).toEqual([]);
    expect(avertissements).toHaveLength(4);
    expect(avertissements.some((a) => /déclaration d'activité absent/.test(a))).toBe(true);
    expect(avertissements.some((a) => /non nominatif/.test(a))).toBe(true);
    expect(avertissements.some((a) => /Qualiopi non certifié/.test(a))).toBe(true);
    expect(avertissements.some((a) => /Téléphone du contact absent/.test(a))).toBe(true);

    const malForme = profilComplet();
    malForme.organisme.nda = '1234';
    const resultat = validerProfil(malForme);
    expect(resultat.erreurs).toEqual([]);
    expect(resultat.avertissements.some((a) => /déclaration d'activité mal formé/.test(a))).toBe(true);
  });

  it('supporte un profil vide, partiel ou absent sans lever', () => {
    const vide = validerProfil({});
    expect(vide.erreurs.some((e) => /SIRET absent/.test(e))).toBe(true);
    expect(vide.erreurs.some((e) => /SIREN absent/.test(e))).toBe(true);
    expect(vide.erreurs.some((e) => /E-mail du contact absent/.test(e))).toBe(true);
    expect(vide.avertissements).toHaveLength(3); // NDA, Qualiopi, téléphone

    expect(validerProfil({ organisme: null, contact: null }).erreurs).toHaveLength(3);

    for (const absent of [null, undefined, 'texte', []]) {
      const resultat = validerProfil(absent);
      expect(resultat.erreurs).toHaveLength(1);
      expect(resultat.avertissements).toEqual([]);
    }
  });

  it('refuse un SIRET saisi comme nombre ou avec des espaces', () => {
    const nombre = profilComplet();
    nombre.organisme.siret = 73282932000074;
    expect(validerProfil(nombre).erreurs.some((e) => /SIRET invalide/.test(e))).toBe(true);

    const espaces = profilComplet();
    espaces.organisme.siret = '732 829 320 00074';
    expect(validerProfil(espaces).erreurs.some((e) => /SIRET invalide/.test(e))).toBe(true);
  });

  it('avertit quand une civilité renseignée n\'est reconnue ni comme « M. » ni comme « Mme »', () => {
    for (const valeur of ['Mlle', 'Mademoiselle', 'Dr', 'Docteur', 'Me', 'X', 'M. et Mme']) {
      const profil = profilComplet();
      profil.contact.civilite = valeur;
      const { erreurs, avertissements } = validerProfil(profil);
      expect(erreurs).toEqual([]);
      expect(avertissements, valeur).toHaveLength(1);
      expect(avertissements[0]).toMatch(/Civilité du contact non reconnue \(contact\.civilite\)/);
      expect(avertissements[0]).toContain(`« ${valeur} »`);
      expect(avertissements[0]).toMatch(/"M\." ou "Mme"/);
    }
    const representant = profilComplet();
    representant.representantLegal.civilite = 'Maître';
    expect(validerProfil(representant).avertissements[0]).toMatch(/Civilité du représentant légal non reconnue \(representantLegal\.civilite\)/);
    for (const valeur of ['M.', 'Mme', 'Madame', 'M', 'Monsieur', 'Mme.', 'mme', 'm.', 'Mr', ' MADAME ', null, '']) {
      const profil = profilComplet();
      profil.contact.civilite = valeur;
      profil.representantLegal.civilite = valeur;
      expect(validerProfil(profil).avertissements, String(valeur)).toEqual([]);
    }
  });
});

describe('champsManquants', () => {
  it('liste les chemins absents, null ou vides', () => {
    expect(
      champsManquants(profilIncomplet(), ['contact.prenom', 'contact.nom', 'contact.email', 'organisme.nda', 'organisme.siret', 'organisme.inconnu']),
    ).toEqual(['contact.prenom', 'contact.nom', 'organisme.nda', 'organisme.inconnu']);
  });

  it('chaîne d\'espaces et tableau vide sont vides, false et 0 ne le sont pas', () => {
    const profil = { a: '   ', b: [], c: false, d: 0, e: '', f: ['x'], g: {} };
    expect(champsManquants(profil, ['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toEqual(['a', 'b', 'e']);
  });

  it('sans doublon, et tolère une liste ou un profil absent', () => {
    expect(champsManquants({}, ['contact.prenom', 'contact.prenom'])).toEqual(['contact.prenom']);
    expect(champsManquants(profilComplet(), [])).toEqual([]);
    expect(champsManquants(profilComplet(), undefined)).toEqual([]);
    expect(champsManquants(null, ['contact.prenom'])).toEqual(['contact.prenom']);
    expect(champsManquants(profilComplet(), ['contact.prenom', 'contact.email'])).toEqual([]);
  });
});

describe('erreurs de saisie JSON expliquées en français', () => {
  it('guillemets oubliés : ligne et colonne, sans anglais', () => {
    const texte = '{\n  "id": "org",\n  "contact": {\n    "prenom": Camille,\n    "nom": "Martin"\n  }\n}\n';
    const message = expliquerErreurJson(texte);
    expect(message).toMatch(/ligne 4, colonne 15/);
    expect(message).toMatch(/entre guillemets/);
    expect(message).not.toMatch(/Unexpected|token|position|is not valid|Expected/);
  });

  it('virgule oubliée ou en trop, guillemet non fermé : la ligne fautive est celle où il faut corriger', () => {
    expect(expliquerErreurJson('{\n  "id": "x",\n  "a": "1"\n  "b": "2"\n}\n')).toMatch(/^ligne 3, colonne 11 : il manque sans doute une virgule/);
    expect(expliquerErreurJson('{\n  "id": "x",\n  "a": "1",\n}\n')).toMatch(/^ligne 3, colonne 11 : virgule en trop avant « } »/);
    expect(expliquerErreurJson('{\n  "id": "x,\n  "a": "1"\n}\n')).toMatch(/^ligne 2, colonne 9 : il manque le guillemet fermant/);
  });

  it('localiserErreurJson : null pour un texte valide, position et explication sinon', () => {
    expect(localiserErreurJson('{"a": [true, false, null, -1.5e3, "\\u00e9\\n", {}], "b": {}}')).toBeNull();
    expect(localiserErreurJson(JSON.stringify(profilComplet(), null, 2))).toBeNull();
    expect(localiserErreurJson('﻿{ "id": "marque" }')).toBeNull();
    for (const faux of ['', '{', '{"a": 01}', '{"a": 1} x', "{'a': 1}", '{"a" 1}', '{"a": [1,]}', '{"a": "\\q"}', '[1 2]']) {
      expect(() => JSON.parse(faux), faux).toThrow();
      const faute = localiserErreurJson(faux);
      expect(faute && faute.ligne >= 1 && faute.colonne >= 1 && faute.explication.length > 0, faux).toBe(true);
    }
  });
});

describe('identifiant, civilité et liste blanche', () => {
  it('idProfilValide : lettres, chiffres, tirets et tirets bas ; ni point, ni espace, ni barre oblique', () => {
    for (const bon of ['parleremploi', 'mon-organisme', 'autre_of', 'OF2', '3f2504e0-4f89-11d3-9a0c-0305e82c3301']) expect(idProfilValide(bon), bon).toBe(true);
    for (const mauvais of ['mon.organisme', 'exemple copie', '../etat/x', '-debut', '', 'été', null, undefined, 12]) {
      expect(idProfilValide(mauvais), String(mauvais)).toBe(false);
    }
  });

  it('normaliserCivilite ramène les écritures usuelles à « M. » ou « Mme », et rien d\'autre', () => {
    for (const valeur of ['M.', 'M', 'm', 'm.', 'Mr', 'MR.', 'Monsieur', 'MONSIEUR', ' monsieur ']) expect(normaliserCivilite(valeur), valeur).toBe('M.');
    for (const valeur of ['Mme', 'Mme.', 'mme', 'MME', 'Madame', 'madame', ' Madame ']) expect(normaliserCivilite(valeur), valeur).toBe('Mme');
    for (const valeur of ['Mlle', 'Mademoiselle', 'Dr', 'Me', 'Mx', 'M. et Mme', '', '   ', null, undefined, 1, true, ['M.']]) {
      expect(normaliserCivilite(valeur), String(valeur)).toBeNull();
    }
  });

  it('cheminProfilAutorise : rubriques organisme, representantLegal et contact, jamais un secret', () => {
    expect([...RACINES_PROFIL_LISIBLES]).toEqual(['organisme', 'representantLegal', 'contact']);
    for (const chemin of ['organisme.siret', 'organisme.adresse.codePostal', 'representantLegal.nom', 'contact.email', 'contact.civilite']) {
      expect(cheminProfilAutorise(chemin), chemin).toBe(true);
      expect(raisonCheminProfilInterdit(chemin), chemin).toBeNull();
    }
    for (const chemin of ['id', 'contact', 'dejaFait.akto.note', 'acces.cle', 'contact.secret', 'contact.motDePasse', 'organisme.jetonApi',
      'contact.codeAcces', 'contact.pin', 'Contact.email', 'contact.', 'contact.e-mail', '', null, undefined, 42]) {
      expect(cheminProfilAutorise(chemin), String(chemin)).toBe(false);
      expect(typeof raisonCheminProfilInterdit(chemin), String(chemin)).toBe('string');
    }
    expect(raisonCheminProfilInterdit('acces.cle')).toMatch(/hors des rubriques du profil/);
    expect(raisonCheminProfilInterdit('contact.secret')).toMatch(/ni code secret/);
  });
});

describe('profilSchema et profilVide (ajouts de l\'ERP)', () => {
  it('accepte le profil d\'exemple, le profil incomplet et un profil vide', () => {
    expect(profilSchema.safeParse(profilExemple()).success).toBe(true);
    expect(profilSchema.safeParse(profilIncomplet()).success).toBe(true);
    expect(profilSchema.safeParse({}).success).toBe(true);
    expect(profilSchema.safeParse(profilVide()).success).toBe(true);
  });

  it('accepte les champs Qualiopi complémentaires, les sources et un dejaFait', () => {
    const profil = profilExemple();
    profil.organisme.qualiopi = {
      ...profil.organisme.qualiopi, numeroCertificat: 'QUA000000', certificateur: 'Certificateur', valableDepuis: '2025-12-23',
    };
    profil.sources = { kbis: 'Extrait Kbis du 4 décembre 2025' };
    profil.dejaFait = { akto: { statut: 'compte-cree', date: '2026-12-01', note: 'Compte créé' }, atlas: { statut: null, date: null, note: null } };
    const resultat = profilSchema.safeParse(profil);
    expect(resultat.success).toBe(true);
    expect(resultat.data?.organisme?.qualiopi?.numeroCertificat).toBe('QUA000000');
    expect(resultat.data?.sources).toEqual({ kbis: 'Extrait Kbis du 4 décembre 2025' });
  });

  it('refuse une forme incorrecte et retire les clés inconnues', () => {
    expect(profilSchema.safeParse({ organisme: { siret: 73282932000074 } }).success).toBe(false);
    expect(profilSchema.safeParse({ organisme: { qualiopi: { certifie: 'oui' } } }).success).toBe(false);
    expect(profilSchema.safeParse({ dejaFait: { akto: { statut: 'fini' } } }).success).toBe(false);
    expect(profilSchema.safeParse({ dejaFait: { akto: { statut: 'actif', date: '01/12/2026' } } }).success).toBe(false);
    expect(profilSchema.safeParse(null).success).toBe(false);
    const nettoye = profilSchema.parse({ contact: { email: 'a@b.test', motDePasse: 'secret' }, acces: { cle: 'x' } });
    expect(nettoye).toEqual({ contact: { email: 'a@b.test' } });
  });

  it('profilVide : toutes les rubriques présentes, tout à compléter, un nouvel objet à chaque appel', () => {
    const vide = profilVide();
    expect(vide).not.toBe(profilVide());
    expect(vide.organisme?.adresse?.region).toBeNull();
    expect(vide.organisme?.qualiopi?.categories).toEqual([]);
    expect(vide.dejaFait).toEqual({});
    const { erreurs } = validerProfil(vide);
    expect(erreurs.some((e) => /SIRET absent/.test(e))).toBe(true);
    // Mêmes rubriques que le profil d'exemple de l'outil (sans id).
    const exemple = JSON.parse(lireFixture('exemple.json'));
    for (const rubrique of ['organisme', 'representantLegal', 'contact']) {
      for (const cle of Object.keys(exemple[rubrique])) expect(Object.keys((vide as Libre)[rubrique]), `${rubrique}.${cle}`).toContain(cle);
    }
  });
});
