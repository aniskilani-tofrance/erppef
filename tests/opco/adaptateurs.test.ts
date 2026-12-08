// Portage de tests/opco.test.js de l'outil opco-parleremploi : adaptateurs OPCO. Aucun accès réseau ; les relevés
// d'écran (reconnaissance.json) et le document de procédures sont lus dans des copies figées (tests/opco/fixtures).
import { describe, expect, it } from "vitest";
import { adaptateurs, applicabilite, requisPour, trouver, validerAdaptateur } from "@/lib/opco/adaptateurs";
import { MODELES } from "@/lib/opco/modeles";
import { rendreMessage } from "@/lib/opco/messages";
import { estChampInterdit, nomRessembleAUnEnvoi, planRemplissage } from "@/lib/opco/plan-remplissage";
import type { Adaptateur, Etape } from "@/lib/opco/types";
import { profilExemple, profilIncomplet, reconnaissance, texteProcedures, texteReconnaissance, type Libre } from "./aides";

const ORDRE = [
  'akto', 'opco2i', 'atlas', 'opcommerce', 'mobilites', 'ocapiat',
  'constructys', 'opcoep', 'afdas', 'uniformation', 'sante',
];
const MODELES_DEMANDE = ['ocapiat-demande', 'constructys-demande', 'opcoep-demande'];

const exemple = profilExemple();
const incomplet = profilIncomplet();

function lire(objet: Libre, chemin: string): Libre {
  return chemin.split('.').reduce((o, cle) => (o == null ? undefined : o[cle]), objet);
}

// Copie modifiable d'un adaptateur (la fonction applicable est conservée telle quelle).
function copie(a: Adaptateur): Libre {
  return { ...JSON.parse(JSON.stringify(a)), applicable: a.applicable };
}

function obtenir(id: string): Adaptateur {
  const a = trouver(id);
  if (!a) throw new Error(`adaptateur ${id} absent`);
  return a;
}

function etapesAvecFormulaire(a: Adaptateur): Etape[] {
  return a.etapes.filter((e) => e.formulaire);
}

function tousLesTextes(valeur: unknown, sortie: string[] = []): string[] {
  if (typeof valeur === 'string') sortie.push(valeur);
  else if (Array.isArray(valeur)) valeur.forEach((v) => tousLesTextes(v, sortie));
  else if (valeur && typeof valeur === 'object') Object.values(valeur).forEach((v) => tousLesTextes(v, sortie));
  return sortie;
}

function profilModifie(base: Libre, modifier: (p: Libre) => void): Libre {
  const p = JSON.parse(JSON.stringify(base));
  modifier(p);
  return p;
}

function estVide(valeur: unknown): boolean {
  if (valeur === undefined || valeur === null) return true;
  if (typeof valeur === 'string') return valeur.trim() === '';
  if (Array.isArray(valeur)) return valeur.length === 0;
  return false;
}

function cheminsVides(profil: Libre, chemins: string[]): string[] {
  return chemins.filter((chemin) => estVide(lire(profil, chemin)));
}

// Copie du profil d'exemple dont toutes les valeurs sont vidées, avec la certification Qualiopi voulue.
function profilVide(certifie: boolean | null): Libre {
  const vider = (valeur: unknown): unknown => {
    if (Array.isArray(valeur)) return [];
    if (valeur !== null && typeof valeur === 'object') {
      return Object.fromEntries(Object.entries(valeur).map(([cle, v]) => [cle, vider(v)]));
    }
    return null;
  };
  const p = vider(JSON.parse(JSON.stringify(exemple))) as Libre;
  p.id = 'vide';
  p.organisme.qualiopi.certifie = certifie;
  return p;
}

function etapesAvecMessage() {
  return adaptateurs.flatMap((a) => a.etapes.filter((e) => e.message).map((e) => ({ a, e, ou: `${a.id}/${e.id}` })));
}

function cheminsDuFormulaire(etape: Etape): string[] {
  return (etape.formulaire?.champs ?? []).map((c) => c.source ?? c.si?.chemin).filter((c): c is string => c !== undefined);
}

const profilApprentissage = profilModifie(exemple, (p) => { p.organisme.activites.apprentissage = true; });
const profilBretagne = profilModifie(exemple, (p) => { p.organisme.adresse.region = 'Bretagne'; });

// --- registre ---------------------------------------------------------------

describe('registre', () => {
  it("les 11 adaptateurs sont présents, dans l'ordre d'action conseillé", () => {
    expect(adaptateurs.map((a) => a.id)).toEqual(ORDRE);
  });

  it('trouver renvoie un adaptateur par identifiant, ou undefined', () => {
    for (const id of ORDRE) expect(trouver(id)?.id).toBe(id);
    expect(trouver('inconnu')).toBeUndefined();
    expect(trouver(undefined)).toBeUndefined();
  });

  it('les 11 adaptateurs passent validerAdaptateur', () => {
    for (const a of adaptateurs) expect(validerAdaptateur(a), `adaptateur ${a.id}`).toEqual([]);
  });

  it('applicabilite normalise la réponse de applicable(profil)', () => {
    expect(applicabilite(obtenir('sante'), exemple).oui).toBe(false);
    expect(applicabilite(obtenir('atlas'), exemple)).toEqual({ oui: true, raison: '' });
    expect(applicabilite(obtenir('constructys'), profilBretagne).raison).toMatch(/Bretagne/);
    expect(applicabilite({}, exemple)).toEqual({ oui: true, raison: '' });
    expect(applicabilite({ applicable: () => ({ raison: '  à vérifier  ' }) }, exemple)).toEqual({ oui: true, raison: 'à vérifier' });
  });
});

// --- rien d'inventé ---------------------------------------------------------

describe("rien d'inventé", () => {
  it('tout formulaire rempli correspond au relevé de reconnaissance.json', () => {
    let formulaires = 0;
    for (const a of adaptateurs) {
      for (const etape of etapesAvecFormulaire(a)) {
        formulaires += 1;
        const ou = `${a.id}/${etape.id}`;
        const releve = reconnaissance[a.id];
        const f = etape.formulaire!;
        expect(releve && Array.isArray(releve.champs), `${ou} : pas de formulaire relevé pour cet OPCO`).toBe(true);

        expect(f.url, `${ou} : adresse du formulaire`).toBe(releve.url);
        expect(f.hotesAutorises, `${ou} : hôtes autorisés`).toEqual(releve.hotes ?? [releve.hote]);
        expect(f.captcha, `${ou} : captcha`).toBe(releve.captcha);
        expect(f.declencheur, `${ou} : déclencheur`).toEqual(releve.declencheur);

        for (const champ of f.champs) {
          const vu = releve.champs.find((c: Libre) => c.selecteur === champ.selecteur);
          expect(vu, `${ou} : le sélecteur ${champ.selecteur} ne figure pas dans reconnaissance.json`).toBeTruthy();
          expect(vu.HUMAIN, `${ou} : ${champ.selecteur} est réservé à la personne`).not.toBe(true);
          expect(champ.selecteur, `${ou} : ${champ.selecteur} est le bouton d'envoi`).not.toBe(releve.soumission?.selecteur);

          const typesCompatibles = ({
            texte: ['text', 'email', 'textarea'],
            select: ['select'],
            'select-prefixe': ['select'],
            radio: ['radio'],
          } as Record<string, string[]>)[champ.type];
          expect(typesCompatibles.includes(vu.type), `${ou} : ${champ.selecteur} est relevé comme « ${vu.type} », pas « ${champ.type} »`).toBe(true);

          if (champ.type === 'select') expect(champ.valeur, `${ou} : valeur à choisir pour ${champ.selecteur}`).toBe(vu.valeur_a_choisir);
          if (champ.type === 'radio') expect(champ.si?.egal, `${ou} : libellé de la radio ${champ.selecteur}`).toBe(vu.libelle);
        }
      }
    }
    expect(formulaires, 'six formulaires relevés : atlas, opco2i, opcommerce, mobilites, ocapiat, opcoep').toBe(6);
  });

  it('aucun élément réservé à la personne ne figure dans champs, et aFaireParVous le rappelle', () => {
    for (const a of adaptateurs) {
      for (const etape of etapesAvecFormulaire(a)) {
        const ou = `${a.id}/${etape.id}`;
        const releve = reconnaissance[a.id];
        const f = etape.formulaire!;
        const selecteurs = f.champs.map((c) => c.selecteur);
        const consignes = f.aFaireParVous.join(' \n ').toLowerCase();

        for (const reserve of releve.champs.filter((c: Libre) => c.HUMAIN)) {
          expect(selecteurs.includes(reserve.selecteur), `${ou} : ${reserve.selecteur} ne doit pas être rempli`).toBe(false);
        }
        if (releve.champs.some((c: Libre) => c.type === 'password')) expect(consignes, `${ou} : mot de passe`).toMatch(/mot de passe/);
        if (releve.champs.some((c: Libre) => c.type === 'checkbox' && c.HUMAIN)) expect(consignes, `${ou} : case à cocher`).toMatch(/cocher/);
        if (releve.captcha) expect(consignes, `${ou} : CAPTCHA`).toMatch(/captcha/);
        if (releve.soumission?.libelle) {
          expect(consignes.includes(`« ${releve.soumission.libelle.toLowerCase()} »`), `${ou} : clic sur « ${releve.soumission.libelle} »`).toBe(true);
        }
        for (const champ of f.champs) expect(['texte', 'select', 'select-prefixe', 'radio'], `${ou} : type`).toContain(champ.type);
      }
    }
  });

  it('aucune adresse, aucun e-mail, aucun téléphone hors des deux sources', () => {
    const sources = `${texteReconnaissance}\n${texteProcedures}`;
    for (const a of adaptateurs) {
      const textes = tousLesTextes(a);
      for (const profil of [exemple, incomplet, profilApprentissage, profilBretagne, {}]) textes.push(a.applicable(profil).raison);
      const tout = textes.join('\n');

      const adresses = (tout.match(/https?:\/\/[^\s«»"'()<>,;]+/g) ?? []).map((u) => u.replace(/[.:…]+$/, ''));
      const emails = tout.match(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) ?? [];
      const telephones = tout.match(/(?<!\d)0\d(?:[ .]?\d){8}(?!\d)/g) ?? [];

      for (const trouve of [...adresses, ...emails, ...telephones]) {
        expect(sources.includes(trouve), `${a.id} : « ${trouve} » ne figure ni dans reconnaissance.json ni dans procedures-opco.md`).toBe(true);
      }
    }
  });

  it('les chemins du profil existent et les champs remplis sont couverts par requis', () => {
    for (const a of adaptateurs) {
      for (const etape of a.etapes) {
        const ou = `${a.id}/${etape.id}`;
        for (const chemin of etape.requis) expect(lire(exemple, chemin), `${ou} : ${chemin} absent du profil d'exemple`).not.toBeUndefined();
        for (const champ of etape.formulaire?.champs ?? []) {
          const chemin = champ.source ?? champ.si?.chemin;
          if (chemin === undefined) continue;
          expect(lire(exemple, chemin), `${ou} : ${chemin} absent du profil d'exemple`).not.toBeUndefined();
          expect(etape.requis.includes(chemin), `${ou} : ${chemin} est utilisé par ${champ.selecteur} mais absent de requis`).toBe(true);
        }
      }
    }
  });
});

// --- requis et modèles de message ---------------------------------------------

describe('requis et modèles de message', () => {
  it("requis d'une étape à message : exactement ce que son modèle et son formulaire utilisent", () => {
    const etapes = etapesAvecMessage();
    expect(etapes.map(({ ou }) => ou)).toEqual(['ocapiat/envoyer-demande', 'constructys/envoyer-demande', 'opcoep/creer-compte']);
    for (const { e, ou } of etapes) {
      const utilises = new Set(cheminsDuFormulaire(e));
      for (const certifie of [true, false, null]) {
        for (const chemin of rendreMessage(e.message!.modele, profilVide(certifie)).manquants) utilises.add(chemin);
      }
      expect(e.requis.filter((c) => !utilises.has(c)), `${ou} : requis que ni le modèle ni le formulaire n'utilisent`).toEqual([]);
      expect([...utilises].filter((c) => !e.requis.includes(c)), `${ou} : chemins utilisés mais absents de requis`).toEqual([]);
    }
  });

  it('requisPour : pour un profil donné, les mêmes manques que le message rédigé', () => {
    const nonCertifie = profilModifie(exemple, (p) => { p.organisme.qualiopi = { certifie: false, categories: [], valableJusquau: null }; });
    const inconnu = profilModifie(exemple, (p) => { p.organisme.qualiopi = { certifie: null, categories: [], valableJusquau: null }; });
    const certifieSansDetail = profilModifie(exemple, (p) => { p.organisme.qualiopi = { certifie: true, categories: [], valableJusquau: null }; });
    const profils = [exemple, incomplet, nonCertifie, inconnu, certifieSansDetail, profilVide(true), profilVide(false), profilVide(null)];

    for (const { e, ou } of etapesAvecMessage()) {
      expect(cheminsVides(nonCertifie, e.requis), ou).toEqual(['organisme.qualiopi.categories', 'organisme.qualiopi.valableJusquau']);
      expect(cheminsVides(nonCertifie, requisPour(e, nonCertifie)), `${ou} : organisme non certifié`).toEqual([]);
      expect(cheminsVides(inconnu, requisPour(e, inconnu)), `${ou} : certification non renseignée`).toEqual(['organisme.qualiopi.certifie']);
      expect(cheminsVides(certifieSansDetail, requisPour(e, certifieSansDetail)), `${ou} : détails du certificat attendus`)
        .toEqual(['organisme.qualiopi.categories', 'organisme.qualiopi.valableJusquau']);

      for (const profil of profils) {
        const attendus = new Set(rendreMessage(e.message!.modele, profil).manquants);
        for (const chemin of cheminsVides(profil, cheminsDuFormulaire(e))) attendus.add(chemin);
        expect(cheminsVides(profil, requisPour(e, profil)).sort(), `${ou} : profil ${profil.id}`).toEqual([...attendus].sort());
      }
    }
  });

  it('requisPour : fonction pure, sans effet sur les étapes qui ne citent pas la certification', () => {
    for (const a of adaptateurs) {
      for (const e of a.etapes) {
        const avant = JSON.stringify(e.requis);
        for (const profil of [exemple, incomplet, {}, null, undefined]) {
          const r = requisPour(e, profil);
          expect(r, 'nouvelle liste à chaque appel').not.toBe(e.requis);
          expect(r.every((chemin) => e.requis.includes(chemin)), `${a.id}/${e.id} : rien n'est ajouté`).toBe(true);
          if (!e.requis.some((c) => c.startsWith('organisme.qualiopi.'))) expect(r, `${a.id}/${e.id}`).toEqual(e.requis);
        }
        expect(requisPour(e, exemple), `${a.id}/${e.id} : profil complet et certifié, liste entière`).toEqual(e.requis);
        expect(JSON.stringify(e.requis)).toBe(avant);
      }
    }
    expect(requisPour(undefined, exemple)).toEqual([]);
    expect(requisPour({ requis: 'contact.email' }, exemple)).toEqual([]);
  });

  it("modèles : le numéro de déclaration d'activité est cité par sa variable, là où l'organisme se présente", () => {
    const sansNda = profilModifie(exemple, (p) => { p.organisme.nda = null; });
    for (const id of MODELES_DEMANDE) {
      const brut = MODELES[id];
      expect(brut, id).not.toMatch(/titulaire d'un numéro de déclaration d'activité/);
      const presentations = brut.split(/\n\s*\n/).filter((paragraphe) => paragraphe.includes('{{presentationOrganisme}}'));
      expect(presentations.length, `${id} : paragraphe de présentation`).toBeGreaterThanOrEqual(1);
      for (const paragraphe of presentations) expect(paragraphe, id).toMatch(/numéro de déclaration d'activité est le \{\{organisme\.nda\}\}/);

      const paragraphesAvec = (profil: Libre) => rendreMessage(id, profil).corps
        .split(/\n\s*\n/).filter((paragraphe) => /est un organisme de formation/.test(paragraphe));
      for (const paragraphe of paragraphesAvec(exemple)) expect(paragraphe.includes(exemple.organisme.nda), `${id} : numéro cité`).toBe(true);
      const sans = paragraphesAvec(sansNda);
      expect(sans.length, id).toBeGreaterThanOrEqual(1);
      for (const paragraphe of sans) expect(paragraphe, id).toMatch(/\[à compléter : organisme\.nda\]/);
      expect(rendreMessage(id, sansNda).manquants.includes('organisme.nda'), id).toBe(true);
    }
  });
});

// --- applicable -------------------------------------------------------------

describe('applicable', () => {
  it('avec les profils fournis, seul OPCO Santé est sans objet', () => {
    for (const profil of [exemple, incomplet]) {
      for (const a of adaptateurs) {
        const r = a.applicable(profil);
        expect(typeof r.oui).toBe('boolean');
        expect(typeof r.raison).toBe('string');
        if (a.id === 'sante') {
          expect(r.oui, `${profil.id} : sante`).toBe(false);
          expect(r.raison).toMatch(/formation continue/);
          expect(r.raison).toMatch(/marchés publics/);
        } else {
          expect(r, `${profil.id} : ${a.id}`).toEqual({ oui: true, raison: '' });
        }
      }
    }
  });

  it("OPCO Santé devient applicable avec une activité d'apprentissage", () => {
    expect(obtenir('sante').applicable(profilApprentissage)).toEqual({ oui: true, raison: '' });
    expect(obtenir('sante').applicable({}).oui).toBe(false);
    expect(obtenir('sante').applicable(profilModifie(exemple, (p) => { p.organisme.activites.apprentissage = null; })).oui).toBe(false);
  });

  it('Constructys signale un siège hors Île-de-France', () => {
    const constructys = obtenir('constructys');
    const r = constructys.applicable(profilBretagne);
    expect(r.oui).toBe(true);
    expect(r.raison).toMatch(/Île-de-France/);
    expect(r.raison).toMatch(/Bretagne/);
    expect(r.raison).toMatch(/direction régionale/);

    const ecrituresIdf = [
      'Île-de-France', 'Ile-de-France', 'ile de france', 'ÎLE-DE-FRANCE', 'Île de France', 'ILE DE FRANCE',
      'IDF', 'idf', 'Idf', ' IDF ', 'I.D.F.', 'Région Île-de-France', 'Île-de-France',
    ];
    for (const ecriture of ecrituresIdf) {
      const p = profilModifie(exemple, (q) => { q.organisme.adresse.region = ecriture; });
      expect(constructys.applicable(p), `« ${ecriture} » est l'Île-de-France`).toEqual({ oui: true, raison: '' });
    }
    for (const autre of ['Bretagne', 'Grand Est', 'Hauts-de-France', 'Pays de la Loire', 'La Réunion', 'Île de Ré', 'ID']) {
      const p = profilModifie(exemple, (q) => { q.organisme.adresse.region = autre; });
      const raison = constructys.applicable(p).raison;
      expect(raison, autre).toMatch(/ne vaut que pour l'Île-de-France/);
      expect(raison.includes(`Région du siège indiquée dans le profil : ${autre}.`), `${autre} : ${raison}`).toBe(true);
      expect(raison, autre).not.toMatch(/siège est en /);
    }
    const sansRegion = profilModifie(exemple, (p) => { p.organisme.adresse.region = null; });
    expect(constructys.applicable(sansRegion).oui).toBe(true);
    expect(constructys.applicable(sansRegion).raison).toMatch(/région/);
  });

  it('ne modifie pas le profil et ne lève pas sur un profil vide ou absent', () => {
    const avant = JSON.stringify(incomplet);
    for (const a of adaptateurs) {
      a.applicable(incomplet);
      expect(() => a.applicable({}), a.id).not.toThrow();
      expect(() => a.applicable(null), a.id).not.toThrow();
      expect(() => a.applicable(), a.id).not.toThrow();
    }
    expect(JSON.stringify(incomplet)).toBe(avant);
  });
});

// --- contenu attendu par OPCO -----------------------------------------------

describe('contenu attendu par OPCO', () => {
  it('groupes et niveaux de preuve', () => {
    expect(Object.fromEntries(adaptateurs.map((a) => [a.id, a.groupe]))).toEqual({
      akto: 'en-ligne', opco2i: 'en-ligne', atlas: 'en-ligne', opcommerce: 'en-ligne', mobilites: 'en-ligne',
      ocapiat: 'contact', constructys: 'contact', opcoep: 'en-ligne',
      afdas: 'aucun', uniformation: 'aucun', sante: 'aucun',
    });
    expect(obtenir('atlas').preuve.niveau).toBe('ecran');
    expect(obtenir('akto').preuve.niveau).toBe('utilisateur');
  });

  it('opcommerce, mobilites, opco2i, opcoep : seul le début a été vu, et le résumé comme les limites le disent', () => {
    for (const id of ['opcommerce', 'mobilites', 'opco2i', 'opcoep']) {
      const a = obtenir(id);
      expect(typeof reconnaissance[id].suite_non_vue, `${id} : la suite n'a pas été vue`).toBe('string');
      expect(a.resume, id).toMatch(/^Seul le début du parcours a été vu à l'écran : /);
      const [vu, nonConfirme] = a.resume.split('Non confirmé');
      expect(nonConfirme !== undefined && nonConfirme.trim() !== '', `${id} : le résumé nomme ce qui n'est pas confirmé`).toBe(true);
      expect(vu, `${id} : partie non vue présentée comme vue`).not.toMatch(/conseiller|profil « Organisme de formation »|validation manuelle|création de la société/);
      expect(a.resume, `${id} : enchaînement affirmé sans réserve`).not.toMatch(/, puis (faire|demande|validation)/);
      expect(a.preuve.limites, id).toMatch(/n'a pas été vu|n'ont pas été vus/);
      expect(a.preuve.limites, id).toMatch(/Seul le début du parcours a été vu à l'écran/);
      expect(a.etapes[0].confirme, id).toBe(true);
      expect(a.etapes[0].acteur, id).toBe('outil');
      expect(a.etapes.length, id).toBeGreaterThan(1);
      for (const etape of a.etapes.slice(1)) {
        expect(etape.confirme, `${id}/${etape.id} : étape non vue`).toBe(false);
        expect(etape.description, `${id}/${etape.id}`).toMatch(/non confirmé|non vus/i);
      }
    }
    expect(obtenir('opcommerce').resume).toMatch(/Non confirmé : .*rattachement des SIRET par un conseiller/);
    expect(obtenir('mobilites').resume).toMatch(/Non confirmé \(guide de 2022\) : .*profil « Organisme de formation »/);
    expect(obtenir('opco2i').resume).toMatch(/Non confirmé \(guide de mars 2023\) : .*validation manuelle/);
  });

  it("tout résumé d'un parcours dont une étape n'est pas confirmée porte une réserve", () => {
    for (const a of adaptateurs.filter((x) => x.etapes.some((e) => e.confirme === false))) {
      expect(a.resume, a.id).toMatch(/non confirmé|non publiée|aucune procédure|réservée aux CFA/i);
    }
  });

  it("les limites disent ce qui n'a pas été vu, dès la première phrase", () => {
    for (const a of adaptateurs) {
      const premiere = a.preuve.limites.split(/(?<=\.)\s/)[0];
      expect(premiere, a.id).toMatch(/n'a pas été|n'ont pas été|n'est pas|ne sont pas|Rien n'a été|Aucun/);
      expect(a.preuve.limites, a.id).not.toMatch(/^(Confirmés? à l'écran|La règle[^.]*a été lue)/);
    }
  });

  it("« actif » n'est atteint d'office que sur un accès constaté par la personne", () => {
    for (const a of adaptateurs) {
      for (const etape of a.etapes.filter((e) => e.statutApres === 'actif')) {
        const ou = `${a.id}/${etape.id}`;
        expect(etape.acteur, ou).toBe('opco');
        expect(etape.description, ou).toMatch(/Notez cette étape faite quand [^.]*(accès|apparaît)/);
        expect(etape.description, ou).not.toMatch(/Notez cette étape faite à la réception/);
      }
    }
  });

  it('mobilites : la relance ne prescrit aucun geste absent des sources', () => {
    const a = obtenir('mobilites');
    const relance = a.etapes.find((e) => e.acteur === 'opco')!.attente!.relance;
    expect(`${texteReconnaissance}\n${texteProcedures}`).not.toMatch(/état de la demande|reconnect/i);
    for (const texte of tousLesTextes(a)) expect(texte).not.toMatch(/reconnect|vérifier l'état de la demande/i);
    expect(relance).toMatch(/aucun écran de suivi de la demande ni contact dédié n'a été relevé/);
    expect(relance).toMatch(/guide de 2022, non confirmé/);
    expect(a.contacts).toEqual({});
  });

  it('atlas : compte personnel assisté, puis vérification et attachement à la main', () => {
    const a = obtenir('atlas');
    expect(a.etapes.map((e) => e.acteur)).toEqual(['outil', 'humain', 'humain']);
    const f = a.etapes[0].formulaire!;
    expect(f.champs.filter((c) => c.type === 'radio').map((c) => [c.selecteur, c.si?.chemin, c.si?.egal])).toEqual([
      ['#civilite-1', 'contact.civilite', 'M.'],
      ['#civilite-2', 'contact.civilite', 'Mme'],
    ]);
    expect(f.champs.some((c) => c.selecteur.startsWith('#emailFrequency'))).toBe(false);
    expect(f.aFaireParVous.join('\n')).toMatch(/fréquence/);
    expect(a.etapes[1].description).toMatch(/webcam/);
    expect(a.etapes[2].titre).toMatch(/Attacher un Prestataire/);
    expect(a.etapes[2].requis).toEqual(['organisme.siren']);
  });

  it('akto : aucun formulaire outil, attente du courrier avec relance', () => {
    const a = obtenir('akto');
    expect(a.etapes.every((e) => !e.formulaire && !e.message && e.acteur !== 'outil')).toBe(true);
    const attente = a.etapes.find((e) => e.acteur === 'opco')!;
    expect(attente.statutApres).toBeDefined();
    expect(attente.attente!.relance).toMatch(/01 88 13 10 00/);
    expect(attente.attente!.relance).toMatch(/akto\.fr\/nous-contacter/);
    expect(a.etapes[a.etapes.indexOf(attente) - 1].statutApres).toBe('attente-courrier');
  });

  it("akto : ce qui suit la réception du code n'est décrit par aucune source, donc non confirmé et jamais « actif » d'office", () => {
    const a = obtenir('akto');
    expect(reconnaissance.akto.note).toMatch(/code reçu par courrier postal au siège\.$/);
    expect(texteReconnaissance).not.toMatch(/saisi[rs]? (le|du|ce) code/i);
    const iAttente = a.etapes.findIndex((e) => e.acteur === 'opco');
    const apres = a.etapes.slice(iAttente + 1);
    expect(apres).toHaveLength(1);
    const [suite] = apres;
    expect(suite.acteur).toBe('humain');
    expect(suite.confirme).toBe(false);
    expect(suite.statutApres).not.toBe('actif');
    expect(suite.description).toMatch(/ni vu à l'écran ni rapporté/);
    expect(suite.description).toMatch(/indications du courrier/);
    expect(suite.description).toMatch(/passez vous-même le statut à « actif »/);
    expect(a.etapes.every((e) => e.statutApres !== 'actif')).toBe(true);
    for (const texte of tousLesTextes(a)) expect(texte).not.toMatch(/saisi(r|ssez|e) le code|finaliser le rattachement/i);
    expect(a.resume).toMatch(/Non confirmé : l'usage de ce code/);
    expect(a.preuve.limites).toMatch(/ni vu ni rapporté/);
  });

  it('opco2i : déclencheur seul, CAPTCHA, suite humaine non confirmée', () => {
    const [outil, humain, attente] = obtenir('opco2i').etapes;
    expect(outil.acteur).toBe('outil');
    expect(outil.formulaire!.captcha).toBe(true);
    expect(outil.formulaire!.champs).toEqual([]);
    expect(outil.formulaire!.declencheur).toEqual({ role: 'button', nom: 'Je crée mon compte' });
    expect(humain.acteur).toBe('humain');
    expect(humain.confirme).toBe(false);
    expect(attente.acteur).toBe('opco');
    expect(attente.confirme).toBe(false);
  });

  it('opcommerce : e-mail et confirmation sur les deux hôtes, rattachement non confirmé', () => {
    const a = obtenir('opcommerce');
    const f = a.etapes[0].formulaire!;
    expect(f.url).toBe('https://auth.lopcommerce.com/auth0/signup');
    expect(f.hotesAutorises).toEqual(['auth.lopcommerce.com', 'auth0.lopcommerce.com']);
    expect(f.champs.map((c) => [c.selecteur, c.source])).toEqual([
      ['#email', 'contact.email'],
      ['#wse-email-confirm', 'contact.email'],
    ]);
    expect(a.etapes.slice(1).every((e) => e.confirme === false)).toBe(true);
    expect(a.etapes.some((e) => /SIRET/.test(e.titre) && /conseiller/.test(e.titre))).toBe(true);
  });

  it('mobilites : prénom, nom, e-mail deux fois ; suite non confirmée', () => {
    const a = obtenir('mobilites');
    expect(a.etapes[0].formulaire!.champs.map((c) => [c.selecteur, c.source])).toEqual([
      ['#account_firstName', 'contact.prenom'],
      ['#account_lastName', 'contact.nom'],
      ['#account_email_first', 'contact.email'],
      ['#account_email_second', 'contact.email'],
    ]);
    expect(a.etapes[1].titre).toMatch(/Organisme de formation/);
    expect(a.etapes[1].confirme).toBe(false);
    expect(a.etapes[2].acteur).toBe('opco');
    expect(a.etapes[2].confirme).toBe(false);
    expect(a.etapes[2].attente!.delaiJours).toBe(2);
  });

  it('ocapiat : formulaire public rempli, message du modèle, envoi à la personne, puis attente', () => {
    const [demande, attente] = obtenir('ocapiat').etapes;
    const parSelecteur = Object.fromEntries(demande.formulaire!.champs.map((c) => [c.selecteur, c]));
    expect(demande.formulaire!.captcha).toBe(true);
    expect(parSelecteur['#Departement'].type).toBe('select-prefixe');
    expect(parSelecteur['#Departement'].source).toBe('organisme.adresse.departement');
    expect(parSelecteur['#Interrogation'].valeur).toBe('Autre demande');
    expect(parSelecteur['#Message'].message).toBe('ocapiat-demande');
    expect(demande.message).toEqual({ modele: 'ocapiat-demande', canal: 'formulaire', destinataire: demande.formulaire!.url });
    expect(parSelecteur['#Validation']).toBeUndefined();
    expect(attente.acteur).toBe('opco');
  });

  it("constructys : message par e-mail, destinataire valable pour l'Île-de-France seulement", () => {
    const [demande, attente] = obtenir('constructys').etapes;
    expect(demande.acteur).toBe('outil');
    expect(demande.formulaire).toBeUndefined();
    expect(demande.message).toEqual({ modele: 'constructys-demande', canal: 'email', destinataire: 'iledefrance@constructys.fr' });
    expect(demande.description).toMatch(/ne vaut que pour un siège en Île-de-France/);
    expect(demande.description).toMatch(/direction régionale/);
    expect(demande.requis.includes('organisme.adresse.region')).toBe(true);
    expect(attente.acteur).toBe('opco');
  });

  it("opcoep : inscription en ligne, SIRET seul prérempli, trame d'appel en cas de blocage", () => {
    const a = obtenir('opcoep');
    const [creation, attente] = a.etapes;
    expect(a.etapes).toHaveLength(2);
    expect(creation.acteur).toBe('outil');
    expect(creation.formulaire!.champs).toEqual([{ selecteur: '[id="user.attributes.siret"]', type: 'texte', source: 'organisme.siret' }]);
    for (const masque of reconnaissance.opcoep.champs.filter((c: Libre) => c.masque)) {
      expect(creation.formulaire!.champs.some((c) => c.selecteur === masque.selecteur), masque.selecteur).toBe(false);
    }
    const consignes = creation.formulaire!.aFaireParVous.join(' ');
    expect(consignes).toMatch(/Référence Opco EP/);
    expect(consignes).toMatch(/date de naissance/);
    expect(consignes).toMatch(/cocher vous-même les trois cases/);
    expect(creation.message).toEqual({ modele: 'opcoep-demande', canal: 'telephone', destinataire: '09 70 838 837' });
    expect(creation.description).toMatch(/Si l'inscription bloque/);
    expect(attente.acteur).toBe('opco');
    expect(attente.confirme).toBe(false);
    expect(attente.attente!.relance).toMatch(/09 70 838 837/);
  });

  it('opcoep : la réouverture du portail est un fait constaté, sans consigne datée', () => {
    const a = obtenir('opcoep');
    expect(a.preuve.date).toBe('2026-12-05');
    expect(a.preuve.limites).toMatch(/incident de cybersécurité/);
    for (const texte of tousLesTextes(a)) expect(texte).not.toMatch(/4 décembre 2026|réouverture annoncée|attende?z|de préférence/i);
    for (const autre of adaptateurs) {
      for (const texte of tousLesTextes(autre)) expect(texte, autre.id).not.toMatch(/attende?z[^.]*\b20\d\d\b|attende?z de préférence/i);
    }
  });

  it('afdas, uniformation, sante : aucune étape outil', () => {
    for (const id of ['afdas', 'uniformation']) {
      const a = obtenir(id);
      expect(a.etapes, id).toHaveLength(1);
      expect(a.etapes[0].acteur, id).toBe('humain');
      expect(a.etapes[0].titre, id).toMatch(/premier client de la branche/);
    }
    const sante = obtenir('sante');
    expect(sante.etapes).toHaveLength(1);
    expect(sante.etapes[0].acteur).toBe('humain');
    expect(sante.etapes[0].confirme).toBe(false);
    expect(sante.etapes[0].description).toMatch(/plateformeof\.opco-sante\.fr/);
    for (const a of adaptateurs.filter((x) => x.groupe === 'aucun')) {
      expect(a.etapes.every((e) => !e.formulaire && !e.message), a.id).toBe(true);
    }
  });
});

// --- validerAdaptateur refuse ce qui est hors contrat -------------------------

function erreursApres(id: string, modifier: (a: Libre) => void): string[] {
  const a = copie(obtenir(id));
  modifier(a);
  return validerAdaptateur(a);
}

describe('validerAdaptateur', () => {
  it('refuse les champs interdits', () => {
    const interdits = [
      { selecteur: '#account_password_first', type: 'texte', valeur: 'x' },
      { selecteur: '#motDePasse', type: 'texte', valeur: 'x' },
      { selecteur: 'input[type=password]', type: 'texte', valeur: 'x' },
      { selecteur: '#confirmeRgpd', type: 'radio', si: { chemin: 'contact.civilite', egal: 'M.' } },
      { selecteur: '#Validation', type: 'radio', si: { chemin: 'contact.civilite', egal: 'M.' } },
      { selecteur: '.g-recaptcha', type: 'texte', valeur: 'x' },
      { selecteur: 'button[type=submit]', type: 'texte', valeur: 'x' },
      { selecteur: '#buttonControle', type: 'texte', valeur: 'x' },
    ];
    for (const champ of interdits) {
      const erreurs = erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs.push(champ); });
      expect(erreurs.length, `${champ.selecteur} aurait dû être refusé`).toBeGreaterThan(0);
      expect(erreurs.some((e) => e.includes(champ.selecteur)), `${champ.selecteur} : ${erreurs.join(' | ')}`).toBe(true);
    }
    expect(validerAdaptateur(obtenir('opcommerce'))).toEqual([]);
  });

  it('refuse les types de champ hors contrat', () => {
    for (const type of ['password', 'checkbox', 'submit', 'captcha', 'text']) {
      const erreurs = erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs[0].type = type; });
      expect(erreurs.some((e) => e.includes('.type')), type).toBe(true);
    }
  });

  it('exactement une origine de valeur, sauf radio conditionnelle', () => {
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs[0].valeur = 'x'; }).some((e) => /exactement une origine/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { delete a.etapes[0].formulaire.champs[0].source; }).some((e) => /exactement une origine/.test(e))).toBe(true);
    expect(erreursApres('atlas', (a) => { delete a.etapes[0].formulaire.champs[0].si; }).some((e) => /condition si/.test(e))).toBe(true);
    expect(erreursApres('atlas', (a) => { a.etapes[0].formulaire.champs[0].valeur = 'M.'; }).some((e) => /radio conditionnel/.test(e))).toBe(true);
    expect(erreursApres('atlas', (a) => { a.etapes[0].formulaire.champs[2].si = { chemin: 'contact.civilite', egal: 'M.' }; })
      .some((e) => /réservée aux champs radio/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs[0].source = 'prenom'; }).some((e) => /chemin du profil/.test(e))).toBe(true);
  });

  it("hôtes autorisés non vides et cohérents avec l'adresse du formulaire", () => {
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.hotesAutorises = []; }).some((e) => /hotesAutorises/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { delete a.etapes[0].formulaire.hotesAutorises; }).some((e) => /hotesAutorises/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.hotesAutorises = ['exemple.test']; }).some((e) => /n'y figure pas/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.hotesAutorises = ['https://sso.opcomobilites.fr']; })
      .some((e) => /nom d'hôte seul/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.url = 'http://sso.opcomobilites.fr/sign-up'; }).some((e) => /https/.test(e))).toBe(true);
  });

  it("identifiants d'étape uniques", () => {
    expect(erreursApres('atlas', (a) => { a.etapes[2].id = a.etapes[1].id; }).some((e) => /déjà utilisé/.test(e))).toBe(true);
  });

  it("un déclencheur n'est jamais un bouton d'envoi", () => {
    for (const nom of ['Poursuivre', 'Inscription', 'Étape suivante', 'Continuer', 'Envoyer', 'Créer mon compte', 'Se connecter', 'OK', "J'accepte", 'Valider']) {
      const erreurs = erreursApres('opco2i', (a) => { a.etapes[0].formulaire.declencheur.nom = nom; });
      expect(erreurs.some((e) => /bouton d'envoi/.test(e)), nom).toBe(true);
      expect(nomRessembleAUnEnvoi(nom), nom).toBe(true);
    }
    expect(nomRessembleAUnEnvoi(obtenir('opco2i').etapes[0].formulaire!.declencheur!.nom)).toBe(false);
    expect(validerAdaptateur(obtenir('opco2i'))).toEqual([]);
  });

  it('cohérence acteur, formulaire, message et attente', () => {
    expect(erreursApres('mobilites', (a) => { delete a.etapes[2].attente; }).some((e) => /porte une attente/.test(e))).toBe(true);
    expect(erreursApres('atlas', (a) => { a.etapes[1].attente = { delaiJours: 3, relance: 'x' }; }).some((e) => /réservée aux étapes « opco »/.test(e))).toBe(true);
    expect(erreursApres('constructys', (a) => { delete a.etapes[0].message; }).some((e) => /porte un formulaire ou un message/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[0].acteur = 'humain'; }).some((e) => /réservés aux étapes « outil »/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes[2].attente.delaiJours = 0; }).some((e) => /delaiJours/.test(e))).toBe(true);
    expect(erreursApres('mobilites', (a) => { a.etapes = [a.etapes[2]]; }).some((e) => /ne peut pas être la première/.test(e))).toBe(true);
    expect(erreursApres('constructys', (a) => { a.etapes[0].message.canal = 'fax'; }).some((e) => /canal/.test(e))).toBe(true);
    expect(erreursApres('constructys', (a) => { a.etapes[0].message.destinataire = '01 42 27 49 49'; }).some((e) => /adresse e-mail attendue/.test(e))).toBe(true);
    expect(erreursApres('ocapiat', (a) => { a.etapes[0].message.modele = 'relance'; }).some((e) => /différent de message\.modele/.test(e))).toBe(true);
  });

  it("valeurs autorisées et types au niveau de l'adaptateur", () => {
    const cas: [(a: Libre) => void, RegExp][] = [
      [(a) => { a.id = 'inconnu'; }, /\.id/],
      [(a) => { a.groupe = 'autre'; }, /\.groupe/],
      [(a) => { a.nom = ''; }, /\.nom/],
      [(a) => { a.resume = 42; }, /\.resume/],
      [(a) => { a.portail = 'https://exemple.test'; }, /\.portail/],
      [(a) => { a.portail.url = 'pas une adresse'; }, /portail\.url/],
      [(a) => { a.preuve.niveau = 'certain'; }, /preuve\.niveau/],
      [(a) => { a.preuve.date = '02/12/2026'; }, /preuve\.date/],
      [(a) => { delete a.preuve.source; }, /preuve\.source/],
      [(a) => { a.contacts = null; }, /\.contacts/],
      [(a) => { a.contacts.fax = '01'; }, /clé inconnue « fax »/],
      [(a) => { a.applicable = true; }, /\.applicable/],
      [(a) => { a.applicable = () => ({ oui: 'oui' }); }, /\.applicable/],
      [(a) => { a.applicable = () => { throw new Error('boum'); }; }, /boum/],
      [(a) => { a.etapes = {}; }, /\.etapes/],
      [(a) => { a.etapes[0].acteur = 'robot'; }, /\.acteur/],
      [(a) => { a.etapes[0].statutApres = 'termine'; }, /\.statutApres/],
      [(a) => { a.etapes[0].confirme = 'oui'; }, /\.confirme/],
      [(a) => { a.etapes[0].requis = 'contact.email'; }, /\.requis/],
      [(a) => { a.etapes[0].requis = ['email']; }, /\.requis\[0\]/],
      [(a) => { a.etapes[0].formulaire.captcha = 'non'; }, /\.captcha/],
      [(a) => { a.etapes[0].formulaire.aFaireParVous = []; }, /aFaireParVous/],
      [(a) => { a.etapes[0].formulaire.champs = null; }, /\.champs/],
      [(a) => { a.etapes[0].formulair = {}; }, /clé inconnue « formulair »/],
      [(a) => { a.inconnu = 1; }, /clé inconnue « inconnu »/],
    ];
    for (const [modifier, attendu] of cas) {
      const erreurs = erreursApres('mobilites', modifier);
      expect(erreurs.some((e) => attendu.test(e)), `${attendu} absent de : ${erreurs.join(' | ')}`).toBe(true);
    }
    expect(validerAdaptateur(null)).toEqual(['adaptateur : objet attendu']);
    expect(validerAdaptateur('mobilites')).toEqual(['adaptateur : objet attendu']);
  });

  it("portail.url peut valoir null quand le portail n'a pas été relevé", () => {
    expect(obtenir('afdas').portail.url).toBeNull();
    expect(obtenir('uniformation').portail.url).toBeNull();
    expect(validerAdaptateur(obtenir('afdas'))).toEqual([]);
  });

  it('un chemin du profil hors liste blanche, ou au nom de secret, est refusé partout', () => {
    for (const chemin of ['contact.motDePasse', 'contact.secret', 'acces.cle', 'dejaFait.akto.note', 'organisme.jetonApi', 'id']) {
      expect(erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs[0].source = chemin; })
        .some((e) => /\.source : chemin du profil attendu/.test(e)), `source ${chemin}`).toBe(true);
      expect(erreursApres('mobilites', (a) => { a.etapes[0].requis.push(chemin); })
        .some((e) => /\.requis\[\d+\] : chemin du profil attendu/.test(e)), `requis ${chemin}`).toBe(true);
      expect(erreursApres('atlas', (a) => { a.etapes[0].formulaire.champs[0].si.chemin = chemin; })
        .some((e) => /\.si\.chemin : chemin du profil attendu/.test(e)), `si ${chemin}`).toBe(true);
    }
  });

  it("un champ que le remplissage laisserait de côté n'est pas accepté", () => {
    for (const selecteur of ['#valider-nom', '#robot', '#envoi-final', 'iframe >> #nom', 'input[type=hidden]']) {
      expect(estChampInterdit({ selecteur, type: 'texte' }), selecteur).toBe(true);
      const erreurs = erreursApres('mobilites', (a) => { a.etapes[0].formulaire.champs[0].selecteur = selecteur; });
      expect(erreurs.some((e) => /aFaireParVous, pas dans champs/.test(e)), selecteur).toBe(true);
    }
  });

  it("adaptateurs réels : le remplissage ne laisse de côté aucun champ décrit, hors radio de l'autre civilité", () => {
    for (const a of adaptateurs) {
      for (const etape of etapesAvecFormulaire(a)) {
        for (const champ of etape.formulaire!.champs) expect(estChampInterdit(champ), `${a.id}/${etape.id} : ${champ.selecteur}`).toBe(false);
        const plan = planRemplissage(etape, structuredClone(exemple));
        expect(plan.ignores.filter((i) => !/^condition non remplie/.test(i.raison)), `${a.id}/${etape.id}`).toEqual([]);
        expect(plan.manquants, `${a.id}/${etape.id} : le profil d'exemple suffit`).toEqual([]);
      }
    }
  });
});
