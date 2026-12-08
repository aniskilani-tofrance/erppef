// Portage de tests/messages.test.js de l'outil opco-parleremploi. Les modèles sont des chaînes TypeScript (modeles.ts) ;
// l'écriture des fichiers de messages devient un rendu en mémoire (messagesDuProfil, messageDeRelance).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adaptateurs, trouver } from "@/lib/opco/adaptateurs";
import { IDS_MODELES, MODELES } from "@/lib/opco/modeles";
import {
  blocIdentification,
  chargerModele,
  formaterSiret,
  messageDeRelance,
  messagesDuProfil,
  PREFIXE_NON_AUTORISEE,
  rendre,
  rendreMessage,
} from "@/lib/opco/messages";
import { ads, profilExemple, profilIncomplet, type Libre } from "./aides";

const DEMANDES = ['ocapiat-demande', 'constructys-demande', 'opcoep-demande'];

const estVide = (valeur: unknown) =>
  valeur === undefined || valeur === null || (typeof valeur === 'string' && valeur.trim() === '') || (Array.isArray(valeur) && valeur.length === 0);
const lireChemin = (objet: Libre, chemin: string): Libre => chemin.split('.').reduce((courant, cle) => courant?.[cle], objet);
const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const siretAvecEspaces = (siret: string) => siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4');

const exemple = profilExemple();

// Champs vidés pour vérifier la liste exacte des manquants (comme le profil réel de l'outil tel que livré).
const MANQUANTS_INCOMPLET = [
  'organisme.nda',
  'organisme.qualiopi.categories',
  'organisme.qualiopi.valableJusquau',
  'representantLegal.prenom',
  'representantLegal.nom',
  'representantLegal.fonction',
  'contact.prenom',
  'contact.nom',
  'contact.fonction',
  'contact.telephone',
];

const incomplet = profilIncomplet();
for (const chemin of MANQUANTS_INCOMPLET) {
  const cles = chemin.split('.');
  const derniere = cles.pop()!;
  lireChemin(incomplet, cles.join('.'))[derniere] = chemin.endsWith('categories') ? [] : null;
}

// --- formaterSiret ----------------------------------------------------------

describe('formaterSiret', () => {
  it('groupe le SIRET en 3-3-3-5', () => {
    expect(formaterSiret('99008412100013')).toBe('990 084 121 00013');
    expect(formaterSiret('73282932000074')).toBe('732 829 320 00074');
  });

  it('tolère les espaces et les nombres', () => {
    expect(formaterSiret('990 084 121 00013')).toBe('990 084 121 00013');
    expect(formaterSiret(' 9900841210 0013 ')).toBe('990 084 121 00013');
    expect(formaterSiret(73282932000074)).toBe('732 829 320 00074');
  });

  it('laisse tel quel ce qui n\'est pas un SIRET et rend vide une valeur absente', () => {
    expect(formaterSiret('990084121')).toBe('990084121');
    expect(formaterSiret('abc')).toBe('abc');
    expect(formaterSiret(null)).toBe('');
    expect(formaterSiret(undefined)).toBe('');
  });
});

// --- modèles ----------------------------------------------------------------

describe('modèles', () => {
  it('les quatre modèles attendus, chacun avec un objet et un corps', () => {
    expect([...IDS_MODELES].sort()).toEqual(['constructys-demande', 'ocapiat-demande', 'opcoep-demande', 'relance']);
    expect(Object.keys(MODELES).sort()).toEqual([...IDS_MODELES].sort());
    for (const id of IDS_MODELES) {
      const modele = chargerModele(id);
      expect(Object.keys(modele).sort(), id).toEqual(['corps', 'objet']);
      expect(modele.objet.length, `${id} : objet`).toBeGreaterThan(10);
      expect(modele.corps.startsWith('Bonjour,') || modele.corps.startsWith('TRAME'), `${id} : début du corps`).toBe(true);
      expect(modele.corps, id).not.toMatch(/^---$/m);
      expect(modele.corps, id).not.toMatch(/^objet\s*:/im);
      expect(modele.corps, id).toMatch(/\{\{signature\}\}$/);
    }
  });

  it('chargerModele lève une erreur en français pour un modèle inconnu ou un identifiant douteux', () => {
    expect(() => chargerModele('inconnu')).toThrow(/Modèle de message « inconnu » introuvable/);
    expect(() => chargerModele('../package')).toThrow(/Identifiant de modèle invalide/);
    expect(() => chargerModele(undefined)).toThrow(/Identifiant de modèle invalide/);
    expect(() => chargerModele('constructor')).toThrow(/introuvable/);
    expect(() => chargerModele('x', { x: '---\nobjet: sans fin\n' })).toThrow(/mal formé : en-tête non refermé/);
  });

  it('aucune donnée d\'un organisme précis n\'est codée en dur dans les modèles ni dans le module', () => {
    const module = readFileSync(new URL('../../src/lib/opco/messages.ts', import.meta.url), 'utf8').replaceAll('opco-parleremploi', 'outil');
    for (const [nom, contenu] of [...IDS_MODELES.map((id) => [id, MODELES[id]]), ['messages.ts', module]]) {
      expect(contenu, nom).not.toMatch(/parleremploi|990\s?084\s?121|levasseur|saint-ouen|93400|kilani|exemple formation|[Îi]le-de-France/i);
      expect(contenu, `${nom} : aucune URL`).not.toMatch(/https?:\/\/|www\./);
    }
  });

  it('les corps des modèles sont du texte brut, sans Markdown', () => {
    for (const id of IDS_MODELES) {
      expect(chargerModele(id).corps, id).not.toMatch(/\*\*|__|`|^#{1,6}\s|^>\s|\]\(/m);
    }
  });
});

// --- rendre -----------------------------------------------------------------

describe('rendre', () => {
  it('remplace les chemins du profil et les variables calculées', () => {
    const { texte, manquants } = rendre(
      '{{organisme.denomination}} / {{ contact.prenom }} / {{siretFormate}} / {{organisme.qualiopi.categories}} / {{organisme.activites.apprentissage}}',
      exemple,
    );
    expect(texte).toBe('Exemple Formation / Camille / 732 829 320 00074 / Actions de formation / non');
    expect(manquants).toEqual([]);
  });

  it('une variable sans valeur est rendue « [à compléter : chemin] » et listée une seule fois', () => {
    const { texte, manquants } = rendre(
      '{{organisme.nda}} puis {{organisme.nda}} puis {{contact.telephone}} puis {{organisme.qualiopi.categories}} puis {{inconnue}}',
      incomplet,
    );
    expect(texte).toBe(
      '[à compléter : organisme.nda] puis [à compléter : organisme.nda] puis [à compléter : contact.telephone] puis [à compléter : organisme.qualiopi.categories] puis [à compléter : inconnue]',
    );
    expect(manquants).toEqual(['organisme.nda', 'contact.telephone', 'organisme.qualiopi.categories', 'inconnue']);
  });

  it('une chaîne vide, un objet ou un chemin hérité du prototype comptent comme sans valeur', () => {
    const profil = { organisme: { denomination: '   ', adresse: { ville: 'Lyon' } } };
    const { texte, manquants } = rendre('{{organisme.denomination}}|{{organisme.adresse}}|{{organisme.toString}}|{{constructor.name}}', profil);
    expect(texte).not.toMatch(/Lyon|function|Object/);
    expect(manquants).toEqual(['organisme.denomination', 'organisme.adresse', 'organisme.toString', 'variable non autorisée « constructor.name »']);
  });

  it('le troisième paramètre « variables » complète le profil', () => {
    const sans = rendre('Demande du {{dateDemande}} pour {{organisme.denomination}}', exemple);
    expect(sans.texte).toBe('Demande du [à compléter : dateDemande] pour Exemple Formation');
    expect(sans.manquants).toEqual(['dateDemande']);

    const avec = rendre('Demande du {{dateDemande}} pour {{organisme.denomination}}', exemple, { dateDemande: '2026-12-02' });
    expect(avec.texte).toBe('Demande du 2 décembre 2026 pour Exemple Formation');
    expect(avec.manquants).toEqual([]);

    const imbriquee = rendre('{{opco.nom}} le {{dateDemande}}', exemple, { opco: { nom: 'Constructys' }, dateDemande: '2026-12-01' });
    expect(imbriquee.texte).toBe('Constructys le 1er décembre 2026');

    expect(rendre('{{dateDemande}}', exemple, { dateDemande: null }).manquants).toEqual(['dateDemande']);
  });

  it('les dates du profil sont écrites en toutes lettres, les autres chaînes restent intactes', () => {
    expect(rendre('{{organisme.qualiopi.valableJusquau}}', exemple).texte).toBe('30 juin 2028');
    expect(rendre('{{d}}', exemple, { d: 'le 2 décembre' }).texte).toBe('le 2 décembre');
    expect(rendre('{{d}}', exemple, { d: '2026-13-40' }).texte).toBe('2026-13-40');
  });

  it('un marqueur mal formé du modèle est signalé, jamais rendu comme du texte ordinaire', () => {
    const profil = { contact: { prenom: 'Camille', nom: 'Martin', email: 'a@b.test' } };
    const signature = rendre('Cordialement,\n{{contact.prenom} {contact.nom}}', profil);
    expect(signature.texte).toBe('Cordialement,\n[à compléter : marqueur mal formé « contact.prenom »] [à compléter : marqueur mal formé « contact.nom »]');
    expect(signature.manquants).toEqual(['marqueur mal formé « contact.prenom »', 'marqueur mal formé « contact.nom »']);
    expect(signature.texte).not.toMatch(/Cordialement,\ncontact\.prenom/);

    const simple = rendre('Bonjour {contact.prenom},', profil);
    expect(simple.texte).toBe('Bonjour [à compléter : marqueur mal formé « contact.prenom »],');
    expect(simple.manquants).toEqual(['marqueur mal formé « contact.prenom »']);

    const divers = rendre('{{}} {{ }} {{contact.email} {seul} }} {{{contact.email}}}', profil);
    expect(divers.texte).not.toMatch(/[{}]/);
    expect(divers.manquants).toEqual([
      'marqueur mal formé (vide)',
      'marqueur mal formé « contact.email »',
      'marqueur mal formé « seul »',
      'marqueur mal formé (accolade isolée)',
    ]);
    expect(divers.texte).toMatch(/\]a@b\.test\[/);
    const mentions = [...new Set((divers.texte.match(/\[à compléter : [^\]]+\]/g) ?? []).map((m) => m.slice('[à compléter : '.length, -1)))];
    expect(mentions).toEqual(divers.manquants);
    expect(rendre('Rien à signaler [note].', profil)).toEqual({ texte: 'Rien à signaler [note].', manquants: [] });
  });

  it('une valeur du profil qui contient des accolades les garde et n\'est jamais relue comme une variable', () => {
    const profil = { organisme: { denomination: 'ACME {x} {{contact.email}}' }, contact: { email: 'a@b.test' } };
    const { texte, manquants } = rendre('{{organisme.denomination}} / {{contact.email}}', profil);
    expect(texte).toBe('ACME {x} {{contact.email}} / a@b.test');
    expect(manquants).toEqual([]);
    expect(rendre('{{note}}', profil, { note: 'voir {{contact.email}}' }).texte).toBe('voir {{contact.email}}');
  });

  it('ne modifie ni le profil ni les variables et accepte un profil absent', () => {
    const profil = profilExemple();
    const copie = structuredClone(profil);
    const variables = { dateDemande: '2026-12-02' };
    rendre('{{blocIdentification}} {{signature}} {{dateDemande}}', profil, variables);
    expect(profil).toEqual(copie);
    expect(variables).toEqual({ dateDemande: '2026-12-02' });

    expect(rendre('{{contact.prenom}} {{siretFormate}}', undefined).manquants).toEqual(['contact.prenom', 'organisme.siret']);
    expect(rendre(undefined, exemple)).toEqual({ texte: '', manquants: [] });
  });

  it('liste blanche : une variable hors des rubriques lisibles, ou au nom de secret, n\'est jamais lue ni écrite', () => {
    const profil = profilExemple();
    profil.contact.secret = 'S3cret!';
    profil.contact.motDePasse = 'Azerty-99';
    profil.organisme.jetonApi = 'tok_123';
    profil.acces = { cle: 'CLE-PRIVEE', identifiant: 'compte-interne' };
    profil.dejaFait = { akto: { statut: 'compte-cree', date: '2026-12-01', note: 'note-interne-confidentielle' } };
    const modele = [
      '{{contact.prenom}}', '{{contact.secret}}', '{{contact.motDePasse}}', '{{organisme.jetonApi}}',
      '{{acces.cle}}', '{{acces.identifiant}}', '{{dejaFait.akto.note}}', '{{id}}',
    ].join(' | ');
    const { texte, manquants } = rendre(modele, profil);
    for (const secret of ['S3cret!', 'Azerty-99', 'tok_123', 'CLE-PRIVEE', 'compte-interne', 'note-interne-confidentielle']) {
      expect(texte.includes(secret), secret).toBe(false);
    }
    expect(texte.startsWith('Camille | [à compléter : variable non autorisée « contact.secret »] | ')).toBe(true);
    expect(manquants).toEqual([
      'variable non autorisée « contact.secret »',
      'variable non autorisée « contact.motDePasse »',
      'variable non autorisée « organisme.jetonApi »',
      'variable non autorisée « acces.cle »',
      'variable non autorisée « acces.identifiant »',
      'variable non autorisée « dejaFait.akto.note »',
      'id',
    ]);
    expect(manquants.slice(0, 6).every((manquant) => manquant.startsWith(PREFIXE_NON_AUTORISEE))).toBe(true);
    expect(rendre('{{opco.nom}}', profil, { opco: { nom: 'Constructys' } }).texte).toBe('Constructys');
  });
});

// --- bloc d'identification, signature, présentation ---------------------------

describe('blocIdentification, signature et présentation', () => {
  it('blocIdentification d\'un profil complet', () => {
    expect(blocIdentification(exemple)).toBe(
      [
        'Organisme : Exemple Formation',
        'SIRET : 732 829 320 00074',
        'Numéro de déclaration d\'activité : 11755555575',
        'Certification Qualiopi : Actions de formation, certificat valable jusqu\'au 30 juin 2028',
        'Représentant légal : Camille Martin, Présidente',
        'Contact : Camille Martin, camille.martin@exemple-formation.test, 01 23 45 67 89',
        'Adresse du siège : 10 rue de l\'Exemple, 75011 Paris',
      ].join('\n'),
    );
  });

  it('blocIdentification d\'un profil incomplet garde les données connues et signale le reste', () => {
    const { organisme, contact } = incomplet;
    expect(blocIdentification(incomplet)).toBe(
      [
        `Organisme : ${organisme.denomination}`,
        `SIRET : ${siretAvecEspaces(organisme.siret)}`,
        'Numéro de déclaration d\'activité : [à compléter : organisme.nda]',
        'Certification Qualiopi : [à compléter : organisme.qualiopi.categories], certificat valable jusqu\'au [à compléter : organisme.qualiopi.valableJusquau]',
        'Représentant légal : [à compléter : representantLegal.prenom] [à compléter : representantLegal.nom], [à compléter : representantLegal.fonction]',
        `Contact : [à compléter : contact.prenom] [à compléter : contact.nom], ${contact.email}, [à compléter : contact.telephone]`,
        `Adresse du siège : ${organisme.adresse.ligne1}, ${organisme.adresse.codePostal} ${organisme.adresse.ville}`,
      ].join('\n'),
    );
  });

  it('la variable {{blocIdentification}} donne le même texte et remonte ses manquants', () => {
    const { texte, manquants } = rendre('{{blocIdentification}}', incomplet);
    expect(texte).toBe(blocIdentification(incomplet));
    expect(manquants).toEqual([
      'organisme.nda',
      'organisme.qualiopi.categories',
      'organisme.qualiopi.valableJusquau',
      'representantLegal.prenom',
      'representantLegal.nom',
      'representantLegal.fonction',
      'contact.prenom',
      'contact.nom',
      'contact.telephone',
    ]);
  });

  it('la signature tient sur deux lignes', () => {
    expect(rendre('{{signature}}', exemple).texte).toBe('Camille Martin\nPrésidente, Exemple Formation');
    const incomplete = rendre('{{signature}}', incomplet);
    expect(incomplete.texte).toBe(`[à compléter : contact.prenom] [à compléter : contact.nom]\n[à compléter : contact.fonction], ${incomplet.organisme.denomination}`);
    expect(incomplete.manquants).toEqual(['contact.prenom', 'contact.nom', 'contact.fonction']);
  });

  it('la certification Qualiopi n\'est affirmée que si le profil la déclare', () => {
    expect(rendre('{{presentationOrganisme}}', exemple).texte).toBe('Exemple Formation est un organisme de formation certifié Qualiopi.');

    const nonCertifie = profilExemple();
    nonCertifie.organisme.qualiopi.certifie = false;
    for (const id of DEMANDES) {
      const { corps, manquants } = rendreMessage(id, nonCertifie);
      expect(corps, id).not.toMatch(/certifié Qualiopi/);
      expect(corps, id).toMatch(/Nous ne sommes pas certifiés Qualiopi à ce jour\./);
      expect(corps, id).toMatch(/^Certification Qualiopi : non certifié à ce jour$/m);
      expect(manquants, id).toEqual([]);
    }

    const inconnu = profilExemple();
    inconnu.organisme.qualiopi.certifie = null;
    const rendu = rendreMessage('constructys-demande', inconnu);
    expect(rendu.corps).not.toMatch(/certifié Qualiopi/);
    expect(rendu.manquants).toEqual(['organisme.qualiopi.certifie']);
  });

  it('la présentation n\'affirme rien sur le numéro de déclaration d\'activité', () => {
    const sansNda = profilExemple();
    sansNda.organisme.nda = null;
    for (const certifie of [true, false, null]) {
      sansNda.organisme.qualiopi.certifie = certifie;
      const { texte } = rendre('{{presentationOrganisme}}', sansNda);
      expect(texte, String(certifie)).not.toMatch(/titulaire|déclaration d'activité/);
      expect(texte).toMatch(/^Exemple Formation est un organisme de formation/);
    }
    for (const id of DEMANDES) {
      const { corps, manquants } = rendreMessage(id, sansNda);
      expect(corps, id).not.toMatch(/titulaire d'un numéro/);
      expect(corps, id).toMatch(/Notre numéro de déclaration d'activité est le \[à compléter : organisme\.nda\]\./);
      expect(manquants.includes('organisme.nda'), id).toBe(true);
    }
  });
});

// --- rendreMessage ----------------------------------------------------------

describe('rendreMessage', () => {
  it('profil exemple : les trois demandes sont complètes, sans manquant ni accolade', () => {
    for (const id of DEMANDES) {
      const { objet, corps, manquants } = rendreMessage(id, exemple);
      expect(manquants, id).toEqual([]);
      for (const texte of [objet, corps]) {
        expect(texte, id).not.toMatch(/[{}]/);
        expect(texte, id).not.toMatch(/à compléter|undefined|null/);
      }
      expect(objet, id).toMatch(/SIRET 732 829 320 00074$/);
      expect(objet, id).not.toMatch(/\n/);
      expect(corps, id).toMatch(/Exemple Formation est un organisme de formation certifié Qualiopi/);
      expect(corps, id).toMatch(/en région Île-de-France/);
      expect(corps, id).toMatch(/^SIRET : 732 829 320 00074$/m);
      expect(corps, id).toMatch(/Cordialement,\nCamille Martin\nPrésidente, Exemple Formation$/);
      expect(corps, id).toMatch(/1er octobre 2026/);
    }
  });

  it('la région du profil remplace toute mention figée', () => {
    const ailleurs = profilExemple();
    ailleurs.organisme.adresse.region = 'Occitanie';
    for (const id of DEMANDES) {
      const { corps } = rendreMessage(id, ailleurs);
      expect(corps, id).toMatch(/en région Occitanie/);
      expect(corps, id).not.toMatch(/Île-de-France/);
    }
  });

  it('OCAPIAT : texte à coller dans un champ de formulaire, sans objet ni Markdown', () => {
    const { objet, corps } = rendreMessage('ocapiat-demande', exemple);
    expect(objet).toMatch(/^Demande de création de compte PartNet/);
    expect(corps).toMatch(/^Bonjour,\n\nJe vous écris pour demander la création d'un compte PartNet/);
    expect(corps).not.toMatch(/^objet\s*:/im);
    expect(corps).not.toMatch(/\*\*|`|^#/m);
    expect(corps).toMatch(/Nous n'avons encore jamais travaillé avec OCAPIAT\./);
    expect(corps).toMatch(/direction régionale/);
  });

  it('Constructys : demande d\'accès à oGestion', () => {
    const { objet, corps } = rendreMessage('constructys-demande', exemple);
    expect(objet).toMatch(/^Demande d'accès à oGestion/);
    expect(corps).toMatch(/Nous ne disposons pas encore de compte oGestion\./);
    expect(corps).toMatch(/autre direction régionale/);
  });

  it('OPCO EP : trame d\'appel puis texte à envoyer', () => {
    const { objet, corps } = rendreMessage('opcoep-demande', exemple);
    expect(objet).toMatch(/Mes services en ligne/);
    const trame = corps.indexOf('TRAME D\'APPEL AU CENTRE DE CONTACT');
    const envoi = corps.indexOf('TEXTE À ENVOYER SI LE CONSEILLER VOUS DONNE UNE ADRESSE');
    expect(trame).toBe(0);
    expect(envoi).toBeGreaterThan(trame);
    expect(corps.slice(0, envoi)).toMatch(/SIRET 732 829 320 00074, numéro de déclaration d'activité 11755555575\./);
    expect(corps.slice(0, envoi)).toMatch(/« Bonjour, Camille Martin, Présidente\. J'appelle pour l'organisme de formation Exemple Formation, dont le siège est en région Île-de-France\./);
    expect(corps.slice(0, envoi).split('\n').length).toBeLessThanOrEqual(20);
    expect(corps.slice(envoi)).toMatch(/Bonjour,\n\nJe fais suite à mon appel au centre de contact\./);
    expect(corps).not.toMatch(/referencement\.opcoep\.fr/);
  });

  it('relance : la date de la demande vient des variables', () => {
    const sans = rendreMessage('relance', exemple);
    expect(sans.manquants).toEqual(['dateDemande']);
    expect(sans.objet).toMatch(/\[à compléter : dateDemande\]/);
    expect(sans.corps).toMatch(/adressée le \[à compléter : dateDemande\]/);

    const avec = rendreMessage('relance', exemple, undefined, { dateDemande: '2026-11-20' });
    expect(avec.manquants).toEqual([]);
    expect(avec.objet).toBe('Relance de notre demande d\'accès prestataire du 20 novembre 2026, SIRET 732 829 320 00074');
    expect(avec.corps).toMatch(/que nous vous avons adressée le 20 novembre 2026 pour Exemple Formation\./);
    expect(avec.corps).toMatch(/restée sans réponse à ce jour/);
    expect(avec.corps).toMatch(/^SIRET : 732 829 320 00074$/m);
    expect(avec.corps).not.toMatch(/[{}]|à compléter/);
  });

  function verifierRenduIncomplet(profil: Libre, attendus: string[]) {
    for (const id of IDS_MODELES) {
      const { objet, corps, manquants } = rendreMessage(id, profil, undefined, { dateDemande: '2026-12-02' });
      expect([...manquants].sort(), id).toEqual([...attendus].sort());
      expect(new Set(manquants).size, `${id} : pas de doublon`).toBe(manquants.length);
      for (const chemin of manquants) {
        expect(corps.includes(`[à compléter : ${chemin}]`), `${id} : ${chemin} visible dans le corps`).toBe(true);
      }
      expect(objet + corps, id).not.toMatch(/[{}]/);
      expect(objet + corps, id).not.toMatch(/undefined|null/);
      expect(objet, id).toMatch(new RegExp(`SIRET ${echapper(siretAvecEspaces(profil.organisme.siret))}$`));
      expect(corps.includes(profil.organisme.denomination), `${id} : dénomination`).toBe(true);
      expect(corps.includes(profil.contact.email), `${id} : e-mail du contact`).toBe(true);
    }
  }

  it('profil incomplet : NDA, représentant légal, téléphone, etc. sont signalés une seule fois', () => {
    verifierRenduIncomplet(incomplet, MANQUANTS_INCOMPLET);
  });

  it('profil incomplet tel que fourni : seuls les champs encore vides sont signalés', () => {
    const fourni = profilIncomplet();
    const encoreVides = MANQUANTS_INCOMPLET.filter((chemin) => estVide(lireChemin(fourni, chemin)));
    expect(encoreVides).toEqual(['organisme.nda', 'contact.prenom', 'contact.nom', 'contact.telephone']);
    verifierRenduIncomplet(fourni, encoreVides);
  });

  it('accepte des modèles fournis par l\'appelant ; un marqueur mal formé est annoncé dans « manquants »', () => {
    const modeles = { 'constructys-demande': '---\nobjet: Demande {organisme.denomination}\n---\nBonjour,\n\nCordialement,\n{{contact.prenom} {contact.nom}}\n' };
    const rendu = rendreMessage('constructys-demande', exemple, modeles);
    expect(rendu.manquants).toEqual([
      'marqueur mal formé « organisme.denomination »',
      'marqueur mal formé « contact.prenom »',
      'marqueur mal formé « contact.nom »',
    ]);
    expect(rendu.objet).toBe('Demande [à compléter : marqueur mal formé « organisme.denomination »]');
    expect(rendu.objet + rendu.corps).not.toMatch(/[{}]/);
  });
});

// --- messagesDuProfil (équivalent en mémoire d'ecrireMessages) -----------------

function adaptateursDeTest(): Libre[] {
  return [
    {
      id: 'atlas',
      nom: 'Atlas',
      applicable: () => ({ oui: true, raison: '' }),
      etapes: [{ id: 'creer-compte', titre: 'Créer le compte personnel', acteur: 'outil', confirme: true }],
    },
    {
      id: 'ocapiat',
      nom: 'OCAPIAT',
      applicable: () => ({ oui: true, raison: '' }),
      etapes: [
        {
          id: 'envoyer-demande',
          titre: 'Envoyer la demande par le formulaire de contact',
          acteur: 'outil',
          confirme: true,
          formulaire: {
            url: 'https://formulaire.ocapiat.test/contact',
            hotesAutorises: ['formulaire.ocapiat.test'],
            captcha: true,
            champs: [{ selecteur: '#Message', type: 'texte', message: 'ocapiat-demande' }],
            aFaireParVous: ['Cliquer sur le bouton d\'envoi'],
          },
          message: { modele: 'ocapiat-demande', canal: 'formulaire', destinataire: 'https://formulaire.ocapiat.test/contact' },
        },
        { id: 'attendre-reponse', titre: 'Attendre la réponse', acteur: 'opco', confirme: true, attente: { delaiJours: 10, relance: 'Relancer.' } },
      ],
    },
    {
      id: 'constructys',
      nom: 'Constructys',
      etapes: [
        {
          id: 'ecrire',
          titre: 'Écrire à la direction régionale',
          acteur: 'outil',
          confirme: false,
          message: { modele: 'constructys-demande', canal: 'email', destinataire: 'region@constructys.test' },
        },
      ],
    },
    {
      id: 'opcoep',
      nom: 'OPCO EP',
      applicable: () => ({ oui: true, raison: '' }),
      etapes: [
        {
          id: 'appeler',
          titre: 'Appeler le centre de contact',
          acteur: 'outil',
          confirme: true,
          message: { modele: 'opcoep-demande', canal: 'telephone', destinataire: '01 00 00 00 00' },
        },
      ],
    },
    {
      id: 'mobilites',
      nom: 'OPCO Mobilités',
      etapes: [
        {
          id: 'contact',
          titre: 'Formulaire sans bloc message',
          acteur: 'outil',
          confirme: true,
          formulaire: {
            url: 'https://portail.mobilites.test/contact',
            hotesAutorises: ['portail.mobilites.test'],
            captcha: false,
            champs: [{ selecteur: '#Message', type: 'texte', message: 'relance' }],
            aFaireParVous: [],
          },
        },
      ],
    },
    {
      id: 'sante',
      nom: 'OPCO Santé',
      applicable: () => ({ oui: false, raison: 'Pas d\'apprentissage.' }),
      etapes: [
        { id: 'ecrire', titre: 'Écrire', acteur: 'outil', confirme: true, message: { modele: 'relance', canal: 'email', destinataire: 'crc@sante.test' } },
      ],
    },
  ];
}

function adaptateurRegional(raison: string): Libre {
  return {
    id: 'regional',
    nom: 'OPCO Régional',
    contacts: { email: 'idf@regional.test', telephone: '01 00 00 00 02', horaires: 'du lundi au vendredi' },
    applicable: () => ({ oui: true, raison }),
    etapes: [
      {
        id: 'ecrire',
        titre: 'Écrire à la direction régionale',
        acteur: 'outil',
        description: 'Le contact relevé ne vaut que pour une région. Appelez de préférence le matin.',
        confirme: true,
        message: { modele: 'constructys-demande', canal: 'email', destinataire: 'idf@regional.test' },
      },
      { id: 'attendre', titre: 'Attendre la réponse', acteur: 'opco', confirme: false, attente: { delaiJours: 10, relance: 'Relancer par e-mail.' } },
    ],
  };
}

describe('messagesDuProfil', () => {
  it('rend une demande par étape à message, avec canal, destinataire, objet et corps', () => {
    const messages = messagesDuProfil(exemple, ads(adaptateursDeTest()));
    expect(messages.map(({ opcoId, etapeId }) => `${opcoId}-${etapeId}`)).toEqual(
      ['ocapiat-envoyer-demande', 'constructys-ecrire', 'opcoep-appeler', 'mobilites-contact'],
    );
    for (const message of messages) {
      expect(Object.keys(message).sort()).toEqual(
        ['aSavoir', 'canal', 'corps', 'destinataire', 'etapeId', 'manquants', 'miseEnGarde', 'nonConfirme', 'objet', 'opcoId', 'titre'],
      );
      expect(message.objet + message.corps).not.toMatch(/[{}]/);
    }
    expect(messages.slice(0, 3).map((m) => m.manquants)).toEqual([[], [], []]);
    expect(messages[3].manquants).toEqual(['dateDemande']);

    const [ocapiat, constructys, opcoep, mobilites] = messages;
    expect(ocapiat.titre).toBe('Envoyer la demande par le formulaire de contact');
    expect(ocapiat.canal).toBe('formulaire');
    expect(ocapiat.destinataire).toBe('https://formulaire.ocapiat.test/contact');
    expect(ocapiat.objet).toBe('Demande de création de compte PartNet pour un organisme de formation, SIRET 732 829 320 00074');
    expect(ocapiat.corps).toBe(rendreMessage('ocapiat-demande', exemple).corps);
    expect(ocapiat.miseEnGarde).toBe('');
    expect(ocapiat.aSavoir).toBe('');
    expect(ocapiat.nonConfirme).toBe(false);

    expect(constructys.canal).toBe('email');
    expect(constructys.destinataire).toBe('region@constructys.test');
    expect(constructys.nonConfirme).toBe(true);

    expect(opcoep.canal).toBe('telephone');
    expect(opcoep.destinataire).toBe('01 00 00 00 00');
    expect(opcoep.corps).toMatch(/TRAME D'APPEL AU CENTRE DE CONTACT/);

    expect(mobilites.canal).toBe('formulaire');
    expect(mobilites.destinataire).toBe('https://portail.mobilites.test/contact');

    expect(messages.some((m) => m.opcoId === 'sante')).toBe(false);
    expect(messages.some((m) => m.opcoId === 'atlas')).toBe(false);
  });

  it('remonte les champs à compléter d\'un profil incomplet', () => {
    const ocapiat = messagesDuProfil(incomplet, ads(adaptateursDeTest())).find((m) => m.opcoId === 'ocapiat')!;
    expect([...ocapiat.manquants].sort()).toEqual([...MANQUANTS_INCOMPLET].sort());
    expect(ocapiat.corps).toMatch(/\[à compléter : organisme\.nda\]/);
    expect(ocapiat.objet).toMatch(new RegExp(`SIRET ${echapper(siretAvecEspaces(incomplet.organisme.siret))}$`));
  });

  it('ne rend rien quand aucune étape ne produit de message', () => {
    expect(messagesDuProfil(exemple, ads([adaptateursDeTest()[0]]))).toEqual([]);
    expect(messagesDuProfil(exemple, [])).toEqual([]);
  });

  it('un modèle inconnu lève une erreur qui nomme l\'OPCO et l\'étape', () => {
    const modeleInconnu = ads([{ id: 'akto', nom: 'Akto', etapes: [{ id: 'ecrire', titre: 'Écrire', message: { modele: 'absent', canal: 'email', destinataire: 'x@akto.test' } }] }]);
    expect(() => messagesDuProfil(exemple, modeleInconnu)).toThrow(/akto, étape « ecrire » : Modèle de message « absent » introuvable/);
  });

  it('miseEnGarde reprend la raison de applicable(profil) quand l\'OPCO s\'applique sous réserve', () => {
    const raison = 'Le contact relevé (idf@regional.test) ne vaut que pour une région. Votre siège est en Bretagne.';
    const [avec] = messagesDuProfil(exemple, ads([adaptateurRegional(`  ${raison}  `)]));
    expect(avec.miseEnGarde).toBe(raison);
    expect(avec.aSavoir).toBe('Le contact relevé ne vaut que pour une région. Appelez de préférence le matin.');
    const [sans] = messagesDuProfil(exemple, ads([adaptateurRegional('')]));
    expect(sans.miseEnGarde).toBe('');
  });

  it('un modèle qui cite un secret n\'en rend rien', () => {
    const profil = profilExemple();
    profil.contact.secret = 'S3cret!';
    profil.acces = { cle: 'CLE-PRIVEE' };
    const adaptateur = {
      id: 'constructys', nom: 'Constructys', contacts: {}, applicable: () => ({ oui: true, raison: '' }),
      etapes: [{ id: 'envoyer', titre: 'Envoyer', acteur: 'outil', description: 'Test.', confirme: true, requis: [], statutApres: 'demande-envoyee',
        message: { modele: 'demande', canal: 'email', destinataire: 'contact@exemple.test' } }],
    };
    const modeles = { demande: '---\nobjet: Demande {{acces.cle}}\n---\nBonjour,\n\nCode : {{contact.secret}}\n\n{{signature}}\n' };
    const [rendu] = messagesDuProfil(profil, ads([adaptateur]), modeles);
    expect(rendu.objet + rendu.corps).not.toMatch(/S3cret!|CLE-PRIVEE/);
    expect(rendu.objet).toBe('Demande [à compléter : variable non autorisée « acces.cle »]');
    expect(rendu.corps).toMatch(/^Code : \[à compléter : variable non autorisée « contact\.secret »\]$/m);
    expect(rendu.manquants).toEqual(['variable non autorisée « acces.cle »', 'variable non autorisée « contact.secret »']);
  });

  it('adaptateurs réels : les trois demandes, et la mise en garde de Constructys hors Île-de-France', () => {
    const idf = messagesDuProfil(exemple, adaptateurs);
    expect(idf.map((m) => `${m.opcoId}/${m.etapeId}`)).toEqual(['ocapiat/envoyer-demande', 'constructys/envoyer-demande', 'opcoep/creer-compte']);
    expect(idf.every((m) => m.miseEnGarde === '' && m.manquants.length === 0)).toBe(true);
    expect(idf.find((m) => m.opcoId === 'opcoep')?.canal).toBe('telephone');

    const bretagne = profilExemple();
    bretagne.organisme.adresse.region = 'Bretagne';
    const constructys = messagesDuProfil(bretagne, adaptateurs).find((m) => m.opcoId === 'constructys')!;
    expect(constructys.miseEnGarde).toBe(trouver('constructys')!.applicable(bretagne).raison);
    expect(constructys.miseEnGarde).toMatch(/ne vaut que pour l'Île-de-France/);
    expect(constructys.destinataire).toBe('iledefrance@constructys.fr');
  });
});

// --- messageDeRelance (équivalent en mémoire d'ecrireRelance) ---------------------

describe('messageDeRelance', () => {
  it('rend le modèle « relance » avec la date de la demande d\'origine', () => {
    const adaptateur = adaptateurRegional('Le contact relevé ne vaut que pour une région.');
    const relance = messageDeRelance(exemple, adaptateur, adaptateur.etapes[1], {
      dateDemande: '2026-11-20', derniereRelance: '2026-12-05', consigne: 'Relancer par e-mail.',
    });
    expect(relance.opcoId).toBe('regional');
    expect(relance.etapeId).toBe('attendre');
    expect(relance.titre).toBe('relance (Attendre la réponse)');
    expect(relance.manquants).toEqual([]);
    expect(relance.objet).toBe('Relance de notre demande d\'accès prestataire du 20 novembre 2026, SIRET 732 829 320 00074');
    expect(relance.corps).toMatch(/que nous vous avons adressée le 20 novembre 2026 pour Exemple Formation\./);
    expect(relance.corps).not.toMatch(/adressée le 5 décembre 2026/);
    expect(relance.precisions).toEqual(['Demande d\'origine : 20 novembre 2026', 'Dernière relance notée : 5 décembre 2026']);
    expect(relance.destinataire).toBe('idf@regional.test ; 01 00 00 00 02 (du lundi au vendredi)');
    expect(relance.canal).toBe('à votre choix, selon le contact indiqué');
    expect(relance.miseEnGarde).toBe('Le contact relevé ne vaut que pour une région.');
    expect(relance.aSavoir).toBe('Relancer par e-mail.');
    expect(relance.objet + relance.corps).not.toMatch(/[{}]|à compléter : dateDemande/);
  });

  it('sans date connue : le manque est annoncé, rien n\'est inventé', () => {
    const relance = messageDeRelance(exemple, { id: 'nu', nom: 'OPCO Nu', etapes: [] } as Libre, undefined, {});
    expect(relance.manquants).toEqual(['dateDemande']);
    expect(relance.etapeId).toBeNull();
    expect(relance.destinataire).toBe('non relevé : reprenez le contact de votre demande');
    expect(relance.precisions).toEqual(['Demande d\'origine : date inconnue']);
  });

  it('adaptateur réel : contacts relevés d\'Akto', () => {
    const akto = trouver('akto')!;
    const attente = akto.etapes.find((e) => e.acteur === 'opco')!;
    const relance = messageDeRelance(exemple, akto, attente, { dateDemande: '2026-12-01', consigne: attente.attente!.relance });
    expect(relance.destinataire).toBe('01 88 13 10 00 (du lundi au jeudi 9h-12h30 et 13h30-17h, le vendredi 9h-12h et 13h30-16h30) ; https://www.akto.fr/nous-contacter/organismes-de-formation/');
    expect(relance.aSavoir).toBe(attente.attente!.relance);
    expect(relance.manquants).toEqual([]);
  });
});
