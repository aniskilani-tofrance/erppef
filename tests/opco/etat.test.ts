// Portage de tests/etat.test.js de l'outil opco-parleremploi (hors lecture et écriture du fichier d'état).
import { describe, expect, it } from "vitest";
import {
  etapesAnterieuresNonFaites,
  initialiserEtat,
  joursEntre,
  LIBELLES_STATUT,
  noterEtape,
  noterRelance,
  noterStatut,
  prochaineEtape,
  prochainesActions,
  relancesDues,
  STATUTS,
  statutFige,
  synchroniserEtat,
} from "@/lib/opco/etat";
import type { Avis, Etat } from "@/lib/opco/types";
import { ad, ads, type Libre } from "./aides";

const JOUR = '2026-12-02';

function profilTest(surcharge: Libre = {}): Libre {
  return {
    id: 'test',
    organisme: {
      denomination: 'Test Formation',
      siren: '732829320',
      siret: '73282932000074',
      nda: null,
      adresse: { ligne1: '1 rue du Test', codePostal: '75011', ville: 'Paris', departement: '75', region: 'Île-de-France' },
      qualiopi: { certifie: true, categories: [], valableJusquau: null },
      activites: { formationContinue: true, apprentissage: false },
    },
    representantLegal: { civilite: null, prenom: null, nom: null, fonction: null },
    contact: { civilite: null, prenom: null, nom: null, fonction: null, email: 'camille.martin@exemple-formation.test', telephone: null },
    dejaFait: {},
    ...surcharge,
  };
}

// Inscription en ligne, puis attente de validation par l'OPCO.
function adaptateurLigne(): Libre {
  return {
    id: 'ligne',
    nom: 'OPCO En Ligne',
    groupe: 'en-ligne',
    applicable() { return { oui: true, raison: '' }; },
    etapes: [
      { id: 'creer-compte', titre: 'Créer le compte', acteur: 'outil', confirme: true, requis: ['contact.prenom', 'contact.nom', 'contact.email'], statutApres: 'compte-cree' },
      { id: 'demander-rattachement', titre: 'Demander le rattachement', acteur: 'humain', confirme: false, requis: ['organisme.siren'], statutApres: 'rattachement-demande' },
      { id: 'attendre-validation', titre: 'Attendre la validation', acteur: 'opco', confirme: false, requis: [], statutApres: 'actif', attente: { delaiJours: 10, relance: 'Appeler le centre de contact.' } },
    ],
  };
}

// Demande par message, puis attente de réponse.
function adaptateurContact(): Libre {
  return {
    id: 'contact',
    nom: 'OPCO Contact',
    groupe: 'contact',
    applicable() { return { oui: true, raison: '' }; },
    etapes: [
      { id: 'envoyer-demande', titre: 'Envoyer la demande', acteur: 'outil', confirme: true, requis: ['organisme.nda', 'contact.email'], statutApres: 'demande-envoyee' },
      { id: 'attendre-reponse', titre: 'Attendre la réponse', acteur: 'opco', confirme: true, requis: [], statutApres: 'en-cours', attente: { delaiJours: 2, relance: 'Renvoyer la demande.' } },
      { id: 'finaliser', titre: 'Finaliser', acteur: 'humain', confirme: false, requis: [], statutApres: 'actif' },
    ],
  };
}

// Réservé à l'apprentissage : non applicable à un organisme de formation continue.
function adaptateurApprentissage(): Libre {
  return {
    id: 'apprentissage',
    nom: 'OPCO Apprentissage',
    groupe: 'aucun',
    applicable(profil: Libre) {
      const oui = profil.organisme.activites.apprentissage === true;
      return { oui, raison: oui ? '' : 'Plateforme réservée aux CFA.' };
    },
    etapes: [
      { id: 'creer-compte', titre: 'Créer le compte', acteur: 'outil', confirme: true, requis: [], statutApres: 'compte-cree' },
    ],
  };
}

function tousLesAdaptateurs(): Libre[] {
  return [adaptateurLigne(), adaptateurContact(), adaptateurApprentissage()];
}

function profilApprentissage(oui: boolean, surcharge: Libre = {}): Libre {
  const profil = profilTest(surcharge);
  profil.organisme.activites.apprentissage = oui;
  return profil;
}

function erreurDe(action: () => unknown): Error {
  try {
    action();
  } catch (erreur) {
    return erreur as Error;
  }
  throw new Error('aucune erreur levée');
}

// --- STATUTS et joursEntre ---

describe('STATUTS et joursEntre', () => {
  it('STATUTS contient les dix statuts du contrat, chacun avec un libellé', () => {
    expect([...STATUTS]).toEqual([
      'a-faire', 'en-cours', 'compte-cree', 'rattachement-demande', 'demande-envoyee',
      'attente-validation', 'attente-courrier', 'actif', 'sans-objet', 'bloque',
    ]);
    expect(Object.keys(LIBELLES_STATUT).sort()).toEqual([...STATUTS].sort());
    expect(LIBELLES_STATUT['compte-cree']).toBe('Compte créé');
  });

  it('joursEntre compte des jours entiers', () => {
    expect(joursEntre('2026-12-02', '2026-12-02')).toBe(0);
    expect(joursEntre('2026-12-02', '2026-12-12')).toBe(10);
    expect(joursEntre('2026-12-12', '2026-12-02')).toBe(-10);
    expect(joursEntre('2026-12-31', '2027-01-01')).toBe(1);
    expect(joursEntre('2028-02-28', '2028-03-01')).toBe(2); // année bissextile
    expect(joursEntre('2026-03-28', '2026-03-30')).toBe(2); // changement d'heure sans effet
    expect(joursEntre('2026-10-24', '2026-10-26')).toBe(2);
    expect(joursEntre('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('joursEntre lève une erreur en français sur une date invalide', () => {
    expect(() => joursEntre('02/12/2026', '2026-12-03')).toThrow(/Date invalide/);
    expect(() => joursEntre('2026-12-02', '2026-02-30')).toThrow(/Date invalide/);
    expect(() => joursEntre('2026-12-02', null as Libre)).toThrow(/Date invalide/);
    expect(() => joursEntre(undefined as Libre, '2026-12-02')).toThrow(/AAAA-MM-JJ/);
  });
});

// --- initialiserEtat ---

describe('initialiserEtat', () => {
  it('crée une entrée par adaptateur', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    expect(etat.profil).toBe('test');
    expect(etat.majLe).toBe(JOUR);
    expect(Object.keys(etat.opco)).toEqual(['ligne', 'contact', 'apprentissage']);
    expect(etat.opco.ligne).toEqual({ statut: 'a-faire', depuis: JOUR, etapesFaites: [], evenements: [] });
    expect(etat.opco.contact).toEqual({ statut: 'a-faire', depuis: JOUR, etapesFaites: [], evenements: [] });
  });

  it('prend l\'identifiant passé en option (profil de l\'ERP, sans id)', () => {
    const profil = profilTest({ id: undefined });
    const orgId = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
    expect(initialiserEtat(profil, tousLesAdaptateurs(), JOUR, { profilId: orgId }).profil).toBe(orgId);
    expect(initialiserEtat(profilTest(), [], JOUR, { profilId: 'autre' }).profil).toBe('autre');
    expect(() => initialiserEtat(profil, [], JOUR, { profilId: 'mon.organisme' })).toThrow(/Identifiant de profil invalide/);
  });

  it('met « sans-objet » quand applicable(profil).oui est faux', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    expect(etat.opco.apprentissage.statut).toBe('sans-objet');
    expect(etat.opco.apprentissage.depuis).toBe(JOUR);
    expect(etat.opco.apprentissage.etapesFaites).toEqual([]);
    expect(etat.opco.apprentissage.evenements).toEqual([
      { date: JOUR, type: 'statut', statut: 'sans-objet', note: 'Plateforme réservée aux CFA.', auto: 'applicable' },
    ]);

    const profil = profilTest();
    profil.organisme.activites.apprentissage = true;
    expect(initialiserEtat(profil, tousLesAdaptateurs(), JOUR).opco.apprentissage.statut).toBe('a-faire');
  });

  it('reprend dejaFait « compte-cree » et coche les étapes jusqu\'à celle-ci incluse', () => {
    const profil = profilTest({ dejaFait: { ligne: { statut: 'compte-cree', date: '2026-12-01', note: 'Compte créé, indiqué par l\'utilisateur' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(etat.opco.ligne).toEqual({
      statut: 'compte-cree',
      depuis: '2026-12-01',
      etapesFaites: ['creer-compte'],
      evenements: [{ date: '2026-12-01', type: 'etape-faite', etape: 'creer-compte', note: 'Compte créé, indiqué par l\'utilisateur', auto: 'dejaFait' }],
    });
    expect(prochaineEtape(etat, adaptateurLigne())?.id).toBe('demander-rattachement');
  });

  it('dejaFait sur une étape plus avancée coche toutes les précédentes', () => {
    const profil = profilTest({ dejaFait: { ligne: { statut: 'rattachement-demande', date: '2026-11-20', note: '' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(etat.opco.ligne.etapesFaites).toEqual(['creer-compte', 'demander-rattachement']);
    expect(etat.opco.ligne.statut).toBe('rattachement-demande');
    const relances = relancesDues(etat, tousLesAdaptateurs(), JOUR);
    expect(relances).toHaveLength(1);
    expect(relances[0].depuis).toBe('2026-11-20');
    expect(relances[0].joursEcoules).toBe(12);
  });

  it('dejaFait « actif » coche toutes les étapes', () => {
    const profil = profilTest({ dejaFait: { contact: { statut: 'actif', date: '2026-11-01' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(etat.opco.contact.etapesFaites).toEqual(['envoyer-demande', 'attendre-reponse', 'finaliser']);
    expect(prochaineEtape(etat, adaptateurContact())).toBeNull();
  });

  it('dejaFait sans étape correspondante garde le statut et une trace', () => {
    const profil = profilTest({ dejaFait: { ligne: { statut: 'bloque', date: null, note: 'SIRET inconnu de leur base' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(etat.opco.ligne).toEqual({
      statut: 'bloque',
      depuis: JOUR,
      etapesFaites: [],
      evenements: [{ date: JOUR, type: 'statut', statut: 'bloque', note: 'SIRET inconnu de leur base', auto: 'dejaFait' }],
    });
  });

  it('dejaFait l\'emporte sur « sans-objet », et un OPCO inconnu est ignoré', () => {
    const profil = profilTest({ dejaFait: {
      apprentissage: { statut: 'compte-cree', date: '2026-12-01', note: '' },
      inconnu: { statut: 'actif', date: '2026-12-01', note: '' },
    } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(etat.opco.apprentissage.statut).toBe('compte-cree');
    expect(etat.opco.apprentissage.etapesFaites).toEqual(['creer-compte']);
    expect(Object.hasOwn(etat.opco, 'inconnu')).toBe(false);
  });

  it('lève sur un statut dejaFait inconnu, une date invalide ou un profil sans identifiant', () => {
    const statutFaux = profilTest({ dejaFait: { ligne: { statut: 'fini', date: '2026-12-01' } } });
    expect(() => initialiserEtat(statutFaux, tousLesAdaptateurs(), JOUR)).toThrow(/Statut inconnu.*dejaFait\.ligne\.statut/);
    const dateFausse = profilTest({ dejaFait: { ligne: { statut: 'compte-cree', date: '01/12/2026' } } });
    expect(() => initialiserEtat(dateFausse, tousLesAdaptateurs(), JOUR)).toThrow(/Date invalide/);
    expect(() => initialiserEtat(profilTest(), tousLesAdaptateurs(), '2 décembre')).toThrow(/Date invalide/);
    expect(() => initialiserEtat(profilTest({ id: undefined }), tousLesAdaptateurs(), JOUR)).toThrow(/Identifiant de profil invalide/);
  });

  it('supporte un profil sans dejaFait, un dejaFait vide de statut et un adaptateur sans applicable', () => {
    const profil = profilTest({ dejaFait: undefined });
    expect(initialiserEtat(profil, ads([adaptateurLigne()]), JOUR).opco.ligne.statut).toBe('a-faire');
    const sansStatut = profilTest({ dejaFait: { ligne: { statut: null, date: null, note: null } } });
    expect(initialiserEtat(sansStatut, ads([adaptateurLigne()]), JOUR).opco.ligne.statut).toBe('a-faire');
    const sansApplicable = adaptateurLigne();
    delete sansApplicable.applicable;
    expect(initialiserEtat(profilTest(), ads([sansApplicable]), JOUR).opco.ligne.statut).toBe('a-faire');
    expect(initialiserEtat(profilTest(), [], JOUR).opco).toEqual({});
  });

  it('identifiant de profil : même règle partout, les points et les espaces sont refusés', () => {
    for (const id of ['mon.organisme', 'exemple copie', '..', 'a/b']) {
      expect(() => initialiserEtat(profilTest({ id }), [], JOUR), id).toThrow(/Identifiant de profil invalide/);
    }
    expect(() => initialiserEtat(profilTest({ id: 'mon.organisme' }), [], JOUR)).toThrow(/sans espace ni point/);
    for (const id of ['mon-organisme', 'autre_of', 'OF2']) {
      expect(initialiserEtat(profilTest({ id }), [], JOUR).profil).toBe(id);
    }
  });
});

// --- synchroniserEtat ---

describe('synchroniserEtat', () => {
  it('ajoute les OPCO manquants sans écraser l\'existant', () => {
    const etat = initialiserEtat(profilTest(), ads([adaptateurLigne()]), '2026-11-01');
    noterEtape(etat, ad(adaptateurLigne()), 'creer-compte', { date: '2026-11-05', note: 'fait' });
    const avant = structuredClone(etat.opco.ligne);

    const profil = profilTest({ dejaFait: {
      ligne: { statut: 'actif', date: '2026-12-01', note: 'ne doit pas être repris' },
      contact: { statut: 'demande-envoyee', date: '2026-11-30', note: 'envoyée par e-mail' },
    } });
    const retour = synchroniserEtat(etat, profil, tousLesAdaptateurs(), JOUR);

    expect(retour).toBe(etat);
    expect(etat.opco.ligne).toEqual(avant);
    expect(etat.opco.contact.etapesFaites).toEqual(['envoyer-demande']);
    expect(etat.opco.contact.statut).toBe('demande-envoyee');
    expect(etat.opco.apprentissage.statut).toBe('sans-objet');
    expect(etat.majLe).toBe(JOUR);
  });

  it('ne change rien quand tout est déjà là', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), '2026-11-01');
    noterStatut(etat, 'apprentissage', 'a-faire', { date: '2026-11-02', note: 'on ouvre l\'apprentissage' });
    const avant = structuredClone(etat);
    synchroniserEtat(etat, profilTest(), tousLesAdaptateurs(), JOUR);
    expect(etat).toEqual(avant);
  });

  it('conserve les OPCO de l\'état qui n\'ont plus d\'adaptateur', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    synchroniserEtat(etat, profilTest(), ads([adaptateurLigne()]), '2026-12-05');
    expect(Object.keys(etat.opco)).toEqual(['ligne', 'contact', 'apprentissage']);
  });

  it('complète un état sans champ opco et refuse un état absent', () => {
    const etat = synchroniserEtat({ profil: 'test', majLe: '2026-11-01' } as Etat, profilTest(), ads([adaptateurLigne()]), JOUR);
    expect(etat.opco.ligne.statut).toBe('a-faire');
    expect(() => synchroniserEtat(null as Libre, profilTest(), ads([adaptateurLigne()]), JOUR)).toThrow(/État absent/);
  });

  it('un OPCO devenu sans objet, sans rien de noté, passe à « sans-objet » et le dit', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilApprentissage(true), adaptateurs, '2026-11-01');
    expect(etat.opco.apprentissage.statut).toBe('a-faire');

    const avis: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(false), adaptateurs, JOUR, { avis });
    expect(etat.opco.apprentissage.statut).toBe('sans-objet');
    expect(etat.opco.apprentissage.depuis).toBe(JOUR);
    expect(prochaineEtape(etat, adaptateurs[2])).toBeNull();
    expect(etat.majLe).toBe(JOUR);
    expect(avis).toEqual([{
      opcoId: 'apprentissage', nom: 'OPCO Apprentissage', genre: 'devenu-sans-objet', modifie: true,
      statut: 'sans-objet', statutAvant: 'a-faire', raison: 'Plateforme réservée aux CFA.',
    }]);

    const avant = structuredClone(etat);
    const encore: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(false), adaptateurs, '2026-12-09', { avis: encore });
    expect(etat).toEqual(avant);
    expect(encore).toEqual([]);
  });

  it('un OPCO redevenu applicable, sans rien de noté, repasse à « a-faire » et le dit', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilApprentissage(false), adaptateurs, '2026-11-01');
    expect(etat.opco.apprentissage.statut).toBe('sans-objet');

    const avis: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(true), adaptateurs, JOUR, { avis });
    expect(etat.opco.apprentissage.statut).toBe('a-faire');
    expect(prochaineEtape(etat, adaptateurs[2])?.id).toBe('creer-compte');
    expect(avis.map((a) => [a.opcoId, a.genre, a.modifie])).toEqual([['apprentissage', 'redevenu-applicable', true]]);

    const retour: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(false), adaptateurs, '2026-12-03', { avis: retour });
    expect(etat.opco.apprentissage.statut).toBe('sans-objet');
    expect(retour.map((a) => a.genre)).toEqual(['devenu-sans-objet']);
  });

  it('un OPCO devenu sans objet alors qu\'une étape est notée n\'est pas modifié, mais signalé', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilApprentissage(true), adaptateurs, '2026-11-01');
    noterEtape(etat, adaptateurs[2], 'creer-compte', { date: '2026-11-05', note: 'fait' });
    const avant = structuredClone(etat);

    const avis: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(false), adaptateurs, JOUR, { avis });
    expect(etat).toEqual(avant);
    expect(avis).toEqual([{
      opcoId: 'apprentissage', nom: 'OPCO Apprentissage', genre: 'sans-objet-a-confirmer', modifie: false,
      statut: 'compte-cree', raison: 'Plateforme réservée aux CFA.', commande: 'statut apprentissage sans-objet',
    }]);

    noterStatut(etat, 'apprentissage', 'sans-objet', { date: JOUR, note: 'pas d\'apprentissage' });
    const apres: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(false), adaptateurs, JOUR, { avis: apres });
    expect(apres).toEqual([]);
  });

  it('un statut fixé à la main n\'est jamais modifié, dans un sens comme dans l\'autre', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilApprentissage(true), adaptateurs, '2026-11-01');
    noterStatut(etat, 'apprentissage', 'sans-objet', { date: '2026-11-02', note: 'nous ne ferons pas d\'apprentissage cette année' });
    noterStatut(etat, 'ligne', 'bloque', { date: '2026-11-02', note: 'SIRET inconnu' });
    const avant = structuredClone(etat);
    const avis: Avis[] = [];
    synchroniserEtat(etat, profilApprentissage(true), adaptateurs, JOUR, { avis });
    expect(etat).toEqual(avant);
    expect(avis).toEqual([]);

    const autre = initialiserEtat(profilApprentissage(false), adaptateurs, '2026-11-01');
    noterStatut(autre, 'apprentissage', 'a-faire', { date: '2026-11-02', note: 'on ouvre l\'apprentissage' });
    const copie = structuredClone(autre);
    const signales: Avis[] = [];
    synchroniserEtat(autre, profilApprentissage(false), adaptateurs, JOUR, { avis: signales });
    expect(autre).toEqual(copie);
    expect(signales.map((a) => [a.genre, a.modifie, a.commande])).toEqual([['sans-objet-a-confirmer', false, 'statut apprentissage sans-objet']]);
  });

  it('reprend un « dejaFait » ajouté après la création de l\'état, avec un avis', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, '2026-11-01');
    expect(etat.opco.ligne.statut).toBe('a-faire');

    const profil = profilTest({ dejaFait: { ligne: { statut: 'compte-cree', date: '2026-10-15', note: 'compte ouvert en octobre' } } });
    const avis: Avis[] = [];
    synchroniserEtat(etat, profil, adaptateurs, JOUR, { avis });
    expect(etat.opco.ligne.statut).toBe('compte-cree');
    expect(etat.opco.ligne.depuis).toBe('2026-10-15');
    expect(etat.opco.ligne.etapesFaites).toEqual(['creer-compte']);
    expect(prochaineEtape(etat, adaptateurs[0])?.id).toBe('demander-rattachement');
    expect(avis).toEqual([{
      opcoId: 'ligne', nom: 'OPCO En Ligne', genre: 'dejafait-repris', modifie: true, statut: 'compte-cree', statutAvant: 'a-faire',
    }]);

    const actif = profilTest({ dejaFait: { ligne: { statut: 'actif', date: '2026-11-20' } } });
    const suite: Avis[] = [];
    synchroniserEtat(etat, actif, adaptateurs, JOUR, { avis: suite });
    expect(etat.opco.ligne.statut).toBe('actif');
    expect(etat.opco.ligne.etapesFaites).toEqual(['creer-compte', 'demander-rattachement', 'attendre-validation']);
    expect(suite.map((a) => a.genre)).toEqual(['dejafait-repris']);

    const avant = structuredClone(etat);
    const rien: Avis[] = [];
    synchroniserEtat(etat, actif, adaptateurs, '2026-12-20', { avis: rien });
    expect(etat).toEqual(avant);
    expect(rien).toEqual([]);
  });

  it('« dejaFait » en avance sur un suivi déjà noté à la main, signalé sans rien écraser', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, '2026-11-01');
    noterEtape(etat, adaptateurs[0], 'creer-compte', { date: '2026-11-05', note: 'fait' });
    const avant = structuredClone(etat);

    const profil = profilTest({ dejaFait: { ligne: { statut: 'actif', date: '2026-12-01' } } });
    const avis: Avis[] = [];
    synchroniserEtat(etat, profil, adaptateurs, JOUR, { avis });
    expect(etat).toEqual(avant);
    expect(avis).toEqual([{
      opcoId: 'ligne', nom: 'OPCO En Ligne', genre: 'dejafait-a-confirmer', modifie: false,
      statut: 'compte-cree', statutProfil: 'actif', commande: 'statut ligne actif',
    }]);

    noterStatut(etat, 'ligne', 'actif', { date: JOUR, note: '' });
    const apres: Avis[] = [];
    synchroniserEtat(etat, profil, adaptateurs, JOUR, { avis: apres });
    expect(apres).toEqual([]);

    const enAvance = initialiserEtat(profilTest(), adaptateurs, '2026-11-01');
    noterEtape(enAvance, adaptateurs[0], 'creer-compte', { date: '2026-11-05' });
    noterEtape(enAvance, adaptateurs[0], 'demander-rattachement', { date: '2026-11-06' });
    const modeste = profilTest({ dejaFait: { ligne: { statut: 'compte-cree', date: '2026-11-05' } } });
    const silence: Avis[] = [];
    synchroniserEtat(enAvance, modeste, adaptateurs, JOUR, { avis: silence });
    expect(silence).toEqual([]);
  });

  it('« dejaFait : actif » est signalé même quand toutes les étapes sont cochées sans que le suivi soit actif', () => {
    const court = ad({
      id: 'court', nom: 'OPCO Court', applicable: () => ({ oui: true, raison: '' }),
      etapes: [{ id: 'ecrire', titre: 'Écrire', acteur: 'outil', requis: [], statutApres: 'demande-envoyee' }],
    });
    const etat = initialiserEtat(profilTest(), [court], '2026-11-01');
    noterEtape(etat, court, 'ecrire', { date: '2026-11-05' });
    const avant = structuredClone(etat);
    const profil = profilTest({ dejaFait: { court: { statut: 'actif' } } });
    const avis: Avis[] = [];
    synchroniserEtat(etat, profil, [court], JOUR, { avis });
    expect(etat).toEqual(avant);
    expect(avis).toEqual([{
      opcoId: 'court', nom: 'OPCO Court', genre: 'dejafait-a-confirmer', modifie: false,
      statut: 'demande-envoyee', statutProfil: 'actif', commande: 'statut court actif',
    }]);
    noterStatut(etat, 'court', 'actif', { date: JOUR });
    const apres: Avis[] = [];
    synchroniserEtat(etat, profil, [court], JOUR, { avis: apres });
    expect(apres).toEqual([]);
  });

  it('ne tait pas un « dejaFait » invalide ajouté après coup', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, '2026-11-01');
    const faux = profilTest({ dejaFait: { ligne: { statut: 'fini' } } });
    expect(() => synchroniserEtat(etat, faux, adaptateurs, JOUR)).toThrow(/Statut inconnu.*dejaFait\.ligne\.statut/);
    noterEtape(etat, adaptateurs[0], 'creer-compte', { date: '2026-11-05' });
    expect(() => synchroniserEtat(etat, faux, adaptateurs, JOUR)).toThrow(/Statut inconnu.*dejaFait\.ligne\.statut/);
  });

  it('état écrit avant l\'apparition de « auto » : le « sans-objet » automatique est reconnu', () => {
    const tolerant = adaptateurApprentissage();
    tolerant.applicable = (profil: Libre) => {
      const oui = profil?.organisme?.activites?.apprentissage === true;
      return { oui, raison: oui ? '' : 'Plateforme réservée aux CFA.' };
    };
    const adaptateurs = ads([adaptateurLigne(), adaptateurContact(), tolerant]);
    const ancien: Etat = {
      profil: 'test', majLe: '2026-11-01',
      opco: {
        ligne: { statut: 'a-faire', depuis: '2026-11-01', etapesFaites: [], evenements: [] },
        contact: { statut: 'a-faire', depuis: '2026-11-01', etapesFaites: [], evenements: [] },
        apprentissage: {
          statut: 'sans-objet', depuis: '2026-11-01', etapesFaites: [],
          evenements: [{ date: '2026-11-01', type: 'statut', statut: 'sans-objet', note: 'Plateforme réservée aux CFA.' }],
        },
      },
    };
    const automatique = structuredClone(ancien);
    synchroniserEtat(automatique, profilApprentissage(true), adaptateurs, JOUR);
    expect(automatique.opco.apprentissage.statut).toBe('a-faire');

    const manuel = structuredClone(ancien);
    manuel.opco.apprentissage.evenements[0].note = 'décision de la direction';
    const avant = structuredClone(manuel);
    synchroniserEtat(manuel, profilApprentissage(true), adaptateurs, JOUR);
    expect(manuel).toEqual(avant);
  });

  it('dejaFait « en-cours », « bloque », « a-faire » ou « sans-objet » ne coche aucune étape', () => {
    for (const statut of ['en-cours', 'bloque', 'a-faire', 'sans-objet']) {
      const profil = profilTest({ dejaFait: { contact: { statut, date: '2026-11-20', note: 'indiqué par la personne' } } });
      const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
      expect(etat.opco.contact, statut).toEqual({
        statut,
        depuis: '2026-11-20',
        etapesFaites: [],
        evenements: [{ date: '2026-11-20', type: 'statut', statut, note: 'indiqué par la personne', auto: 'dejaFait' }],
      });
    }
    const profil = profilTest({ dejaFait: { contact: { statut: 'en-cours', date: '2026-11-20' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(prochaineEtape(etat, adaptateurContact())?.id).toBe('envoyer-demande');
    expect(relancesDues(etat, tousLesAdaptateurs(), '2027-01-15')).toEqual([]);
  });
});

// --- noterEtape ---

describe('noterEtape', () => {
  it('marque l\'étape, applique statutApres et ajoute l\'événement', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const retour = noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-12-03', note: 'Compte créé' });
    expect(retour).toBe(etat);
    expect(etat.opco.ligne).toEqual({
      statut: 'compte-cree',
      depuis: '2026-12-03',
      etapesFaites: ['creer-compte'],
      evenements: [{ date: '2026-12-03', type: 'etape-faite', etape: 'creer-compte', note: 'Compte créé' }],
    });
    expect(etat.majLe).toBe('2026-12-03');
  });

  it('la note est facultative', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: JOUR });
    expect(etat.opco.ligne.evenements[0].note).toBe('');
  });

  it('lève une erreur en français si l\'étape est inconnue, sans toucher à l\'état', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const avant = structuredClone(etat);
    const erreur = erreurDe(() => noterEtape(etat, adaptateurLigne(), 'etape-fantome', { date: JOUR, note: '' }));
    expect(erreur.message).toMatch(/Étape inconnue pour OPCO En Ligne/);
    expect(erreur.message).toMatch(/etape-fantome/);
    expect(erreur.message).toMatch(/creer-compte, demander-rattachement, attendre-validation/);
    expect(etat).toEqual(avant);
  });

  it('exige une date valide', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const avant = structuredClone(etat);
    expect(() => noterEtape(etat, adaptateurLigne(), 'creer-compte', { note: 'sans date' })).toThrow(/Date invalide/);
    expect(() => noterEtape(etat, adaptateurLigne(), 'creer-compte')).toThrow(/Date invalide/);
    expect(() => noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-13-01' })).toThrow(/Date invalide/);
    expect(etat).toEqual(avant);
  });

  it('est sans effet si l\'étape est déjà notée', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-12-03', note: 'première fois' });
    const avant = structuredClone(etat);
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-12-09', note: 'seconde fois' });
    expect(etat).toEqual(avant);
  });

  it('noter après coup une étape antérieure ne fait pas reculer le statut', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    noterEtape(etat, adaptateurLigne(), 'demander-rattachement', { date: '2026-12-04', note: '' });
    expect(etat.opco.ligne.statut).toBe('rattachement-demande');
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-12-05', note: 'oubli' });
    expect(etat.opco.ligne.statut).toBe('rattachement-demande');
    expect(etat.opco.ligne.depuis).toBe('2026-12-04');
    expect(etat.opco.ligne.etapesFaites).toEqual(['demander-rattachement', 'creer-compte']);
    expect(prochaineEtape(etat, adaptateurLigne())?.id).toBe('attendre-validation');
  });

  it('sort un OPCO de « sans-objet » et crée l\'entrée si elle manque', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    noterEtape(etat, adaptateurApprentissage(), 'creer-compte', { date: '2026-12-06', note: '' });
    expect(etat.opco.apprentissage.statut).toBe('compte-cree');

    const vide: Etat = { profil: 'test', majLe: JOUR, opco: {} };
    noterEtape(vide, adaptateurLigne(), 'creer-compte', { date: '2026-12-06', note: '' });
    expect(vide.opco.ligne.statut).toBe('compte-cree');
    expect(vide.opco.ligne.etapesFaites).toEqual(['creer-compte']);
  });

  it('refuse un statutApres inconnu et passe à « en-cours » s\'il n\'y en a pas', () => {
    const faux = adaptateurLigne();
    faux.etapes[0].statutApres = 'termine';
    const etat = initialiserEtat(profilTest(), ads([faux]), JOUR);
    expect(() => noterEtape(etat, faux, 'creer-compte', { date: JOUR })).toThrow(/Statut inconnu/);
    expect(etat.opco.ligne.etapesFaites).toEqual([]);

    const sans = adaptateurLigne();
    delete sans.etapes[0].statutApres;
    const autre = initialiserEtat(profilTest(), ads([sans]), JOUR);
    noterEtape(autre, sans, 'creer-compte', { date: JOUR });
    expect(autre.opco.ligne.statut).toBe('en-cours');
  });

  it('ne fait pas reculer majLe avec une date passée', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-11-15', note: 'fait le mois dernier' });
    expect(etat.majLe).toBe(JOUR);
    expect(etat.opco.ligne.depuis).toBe('2026-11-15');
  });

  it('ne fait pas reculer un statut fixé à la main (« actif », « bloque », « sans-objet »)', () => {
    for (const statut of ['actif', 'bloque', 'sans-objet']) {
      const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
      noterStatut(etat, 'ligne', statut, { date: '2026-12-03', note: 'fixé à la main' });
      expect(statutFige(etat, adaptateurLigne()), statut).toBe(true);
      noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: '2026-12-04', note: 'pour l\'historique' });
      expect(etat.opco.ligne.statut).toBe(statut);
      expect(etat.opco.ligne.depuis).toBe('2026-12-03');
      expect(etat.opco.ligne.etapesFaites).toEqual(['creer-compte']);
      expect(etat.opco.ligne.evenements.at(-1)?.type).toBe('etape-faite');
      const sans = adaptateurLigne();
      delete sans.etapes[1].statutApres;
      noterEtape(etat, sans, 'demander-rattachement', { date: '2026-12-05' });
      expect(etat.opco.ligne.statut).toBe(statut);
    }
  });

  it('un « bloque » ou un « sans-objet » repris de dejaFait est figé lui aussi ; le « sans-objet » automatique ne l\'est pas', () => {
    const profil = profilTest({ dejaFait: { ligne: { statut: 'bloque', note: 'SIRET inconnu' }, contact: { statut: 'sans-objet' } } });
    const etat = initialiserEtat(profil, tousLesAdaptateurs(), JOUR);
    expect(statutFige(etat, adaptateurLigne())).toBe(true);
    expect(statutFige(etat, adaptateurContact())).toBe(true);
    expect(statutFige(etat, adaptateurApprentissage())).toBe(false);
    noterEtape(etat, adaptateurLigne(), 'creer-compte', { date: JOUR });
    expect(etat.opco.ligne.statut).toBe('bloque');
    const sans = adaptateurApprentissage();
    delete sans.etapes[0].statutApres;
    noterEtape(etat, sans, 'creer-compte', { date: JOUR });
    expect(etat.opco.apprentissage.statut).toBe('en-cours');
    expect(statutFige(etat, adaptateurLigne())).toBe(true);
    expect(statutFige({ opco: {} } as Libre, adaptateurLigne())).toBe(false);
  });

  it('etapesAnterieuresNonFaites liste, dans l\'ordre, les étapes précédentes non notées', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const ligne = adaptateurLigne();
    expect(etapesAnterieuresNonFaites(etat, ligne, 'creer-compte')).toEqual([]);
    expect(etapesAnterieuresNonFaites(etat, ligne, 'attendre-validation').map((e) => e.id)).toEqual(['creer-compte', 'demander-rattachement']);
    noterEtape(etat, ligne, 'creer-compte', { date: JOUR });
    expect(etapesAnterieuresNonFaites(etat, ligne, 'attendre-validation').map((e) => e.id)).toEqual(['demander-rattachement']);
    expect(etapesAnterieuresNonFaites(etat, ligne, 'inconnue')).toEqual([]);
    expect(etapesAnterieuresNonFaites({ opco: {} } as Libre, ligne, 'demander-rattachement').map((e) => e.id)).toEqual(['creer-compte']);
  });
});

// --- noterStatut ---

describe('noterStatut', () => {
  it('change le statut et garde une trace', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const retour = noterStatut(etat, 'ligne', 'bloque', { date: '2026-12-04', note: 'Portail en panne' });
    expect(retour).toBe(etat);
    expect(etat.opco.ligne.statut).toBe('bloque');
    expect(etat.opco.ligne.depuis).toBe('2026-12-04');
    expect(etat.opco.ligne.evenements).toEqual([{ date: '2026-12-04', type: 'statut', statut: 'bloque', note: 'Portail en panne' }]);
    expect(etat.opco.ligne.etapesFaites).toEqual([]);
    expect(etat.majLe).toBe('2026-12-04');
  });

  it('lève une erreur en français si le statut est inconnu, sans toucher à l\'état', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    const avant = structuredClone(etat);
    const erreur = erreurDe(() => noterStatut(etat, 'ligne', 'termine', { date: JOUR, note: '' }));
    expect(erreur.message).toMatch(/Statut inconnu/);
    expect(erreur.message).toMatch(/termine/);
    expect(erreur.message).toMatch(/a-faire, en-cours/);
    expect(() => noterStatut(etat, 'ligne', undefined as Libre, { date: JOUR })).toThrow(/Statut inconnu/);
    expect(() => noterStatut(etat, 'ligne', 'Actif', { date: JOUR })).toThrow(/Statut inconnu/);
    expect(etat).toEqual(avant);
  });

  it('lève si l\'OPCO n\'est pas suivi ou si la date manque', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    expect(() => noterStatut(etat, 'fantome', 'actif', { date: JOUR })).toThrow(/OPCO inconnu dans l'état/);
    expect(() => noterStatut(etat, 'ligne', 'actif')).toThrow(/Date invalide/);
    expect(() => noterStatut(etat, 'ligne', 'actif', { note: 'sans date' })).toThrow(/Date invalide/);
  });

  it('accepte chacun des statuts du contrat', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    for (const statut of STATUTS) {
      noterStatut(etat, 'ligne', statut, { date: JOUR, note: '' });
      expect(etat.opco.ligne.statut).toBe(statut);
    }
    expect(etat.opco.ligne.evenements).toHaveLength(STATUTS.length);
  });
});

// --- prochaineEtape et prochainesActions ---

describe('prochaineEtape', () => {
  it('renvoie la première étape non faite, puis null', () => {
    const adaptateur = adaptateurLigne();
    const etat = initialiserEtat(profilTest(), ads([adaptateur]), JOUR);
    expect(prochaineEtape(etat, adaptateur)).toBe(adaptateur.etapes[0]);
    noterEtape(etat, adaptateur, 'creer-compte', { date: JOUR });
    expect(prochaineEtape(etat, adaptateur)).toBe(adaptateur.etapes[1]);
    noterEtape(etat, adaptateur, 'demander-rattachement', { date: JOUR });
    expect(prochaineEtape(etat, adaptateur)).toBe(adaptateur.etapes[2]);
    noterEtape(etat, adaptateur, 'attendre-validation', { date: JOUR });
    expect(prochaineEtape(etat, adaptateur)).toBeNull();
    expect(etat.opco.ligne.statut).toBe('actif');
  });

  it('renvoie null pour un OPCO « sans-objet » ou « actif », même avec des étapes non cochées', () => {
    const etat = initialiserEtat(profilTest(), tousLesAdaptateurs(), JOUR);
    expect(prochaineEtape(etat, adaptateurApprentissage())).toBeNull();
    noterStatut(etat, 'ligne', 'actif', { date: JOUR, note: 'activé par téléphone' });
    expect(prochaineEtape(etat, adaptateurLigne())).toBeNull();
    noterStatut(etat, 'contact', 'bloque', { date: JOUR, note: '' });
    expect(prochaineEtape(etat, adaptateurContact())?.id).toBe('envoyer-demande');
  });

  it('tolère un OPCO absent de l\'état, un état vide et un adaptateur sans étapes', () => {
    const adaptateur = adaptateurLigne();
    expect(prochaineEtape({ profil: 'test', opco: {} } as Libre, adaptateur)).toBe(adaptateur.etapes[0]);
    expect(prochaineEtape({} as Libre, adaptateur)).toBe(adaptateur.etapes[0]);
    expect(prochaineEtape(null, adaptateur)).toBe(adaptateur.etapes[0]);
    expect(prochaineEtape({ opco: {} } as Libre, { id: 'vide', nom: 'Vide', etapes: [] } as Libre)).toBeNull();
  });
});

describe('prochainesActions', () => {
  it('une action par OPCO qui en a une, dans l\'ordre des adaptateurs', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    const actions = prochainesActions(etat, adaptateurs, profilTest(), JOUR);
    expect(actions.map((a) => a.opcoId)).toEqual(['ligne', 'contact']);
    expect(Object.keys(actions[0])).toEqual(['opcoId', 'nom', 'statut', 'etape', 'acteur', 'bloquePar', 'enRetard']);
    expect(actions[0].nom).toBe('OPCO En Ligne');
    expect(actions[0].statut).toBe('a-faire');
    expect(actions[0].etape).toBe(adaptateurs[0].etapes[0]);
    expect(actions[0].acteur).toBe('outil');
    expect(actions[0].enRetard).toBe(false);
  });

  it('calcule bloquePar à partir de etape.requis et du profil (avec des null)', () => {
    const adaptateurs = tousLesAdaptateurs();
    const profil = profilTest();
    const etat = initialiserEtat(profil, adaptateurs, JOUR);
    const actions = prochainesActions(etat, adaptateurs, profil, JOUR);
    expect(actions[0].bloquePar).toEqual(['contact.prenom', 'contact.nom']);
    expect(actions[1].bloquePar).toEqual(['organisme.nda']);

    profil.contact.prenom = 'Camille';
    profil.contact.nom = 'Martin';
    profil.organisme.nda = '11755555575';
    const apres = prochainesActions(etat, adaptateurs, profil, JOUR);
    expect(apres[0].bloquePar).toEqual([]);
    expect(apres[1].bloquePar).toEqual([]);
  });

  it('tolère une étape sans requis et un OPCO absent de l\'état', () => {
    const adaptateur = adaptateurLigne();
    delete adaptateur.etapes[0].requis;
    const actions = prochainesActions({ profil: 'test', opco: {} } as Libre, ads([adaptateur]), profilTest(), JOUR);
    expect(actions).toHaveLength(1);
    expect(actions[0].statut).toBe('a-faire');
    expect(actions[0].bloquePar).toEqual([]);
    expect(prochainesActions({ profil: 'test', opco: {} } as Libre, [], profilTest(), JOUR)).toEqual([]);
  });

  it('enRetard seulement quand une attente est dépassée', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, adaptateurs[1], 'envoyer-demande', { date: '2026-12-02', note: '' });
    const action = (jour: string) => prochainesActions(etat, adaptateurs, profilTest(), jour).find((a) => a.opcoId === 'contact')!;
    expect(action('2026-12-02').etape.id).toBe('attendre-reponse');
    expect(action('2026-12-02').acteur).toBe('opco');
    expect(action('2026-12-02').statut).toBe('demande-envoyee');
    expect(action('2026-12-02').enRetard).toBe(false);
    expect(action('2026-12-04').enRetard).toBe(false); // exactement au jour du délai (2 jours)
    expect(action('2026-12-05').enRetard).toBe(true);
  });

  it('avec « requisPour », bloquePar ne réclame que ce que l\'étape demande pour ce profil', () => {
    const adaptateurs = tousLesAdaptateurs();
    const profil = profilTest();
    const etat = initialiserEtat(profil, adaptateurs, JOUR);
    expect(prochainesActions(etat, adaptateurs, profil, JOUR).find((a) => a.opcoId === 'contact')?.bloquePar).toEqual(['organisme.nda']);
    const appels: [string, unknown][] = [];
    const requisPour = (etape: Libre, p: Libre) => { appels.push([etape.id, p.id]); return etape.requis.filter((c: string) => c !== 'organisme.nda'); };
    const actions = prochainesActions(etat, adaptateurs, profil, JOUR, { requisPour });
    expect(actions.find((a) => a.opcoId === 'contact')?.bloquePar).toEqual([]);
    expect(actions.find((a) => a.opcoId === 'ligne')?.bloquePar).toEqual(['contact.prenom', 'contact.nom']);
    expect(appels.some(([etape, id]) => etape === 'envoyer-demande' && id === 'test')).toBe(true);
    expect(prochainesActions(etat, adaptateurs, profil, JOUR, { requisPour: () => undefined })[0].bloquePar).toEqual([]);
  });
});

// --- relancesDues et noterRelance ---

describe('relancesDues', () => {
  it('rien tant que le délai n\'est pas dépassé, y compris exactement au jour du délai', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, adaptateurs[0], 'creer-compte', { date: '2026-12-02', note: '' });
    noterEtape(etat, adaptateurs[0], 'demander-rattachement', { date: '2026-12-05', note: '' });
    expect(relancesDues(etat, adaptateurs, '2026-12-05')).toEqual([]);
    expect(relancesDues(etat, adaptateurs, '2026-12-14')).toEqual([]);
    expect(relancesDues(etat, adaptateurs, '2026-12-15')).toEqual([]);
  });

  it('due le lendemain du délai, comptée depuis l\'événement de l\'étape précédente', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, adaptateurs[0], 'creer-compte', { date: '2026-12-02', note: '' });
    noterEtape(etat, adaptateurs[0], 'demander-rattachement', { date: '2026-12-05', note: '' });
    expect(relancesDues(etat, adaptateurs, '2026-12-16')).toEqual([{
      opcoId: 'ligne',
      nom: 'OPCO En Ligne',
      etape: adaptateurs[0].etapes[2],
      depuis: '2026-12-05',
      joursEcoules: 11,
      delaiJours: 10,
      relance: 'Appeler le centre de contact.',
      demandeLe: '2026-12-05',
      derniereRelance: null,
      nombreRelances: 0,
    }]);
  });

  it('ne dépend pas de « depuis » quand un statut a été fixé à la main entre-temps', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, adaptateurs[1], 'envoyer-demande', { date: '2026-12-02', note: '' });
    noterStatut(etat, 'contact', 'attente-validation', { date: '2026-12-20', note: 'accusé de réception' });
    const relances = relancesDues(etat, adaptateurs, '2026-12-21');
    expect(relances).toHaveLength(1);
    expect(relances[0].depuis).toBe('2026-12-02');
    expect(relances[0].joursEcoules).toBe(19);
    expect(relances[0].delaiJours).toBe(2);
    expect(relances[0].relance).toBe('Renvoyer la demande.');
  });

  it('l\'attente disparaît une fois notée, ou si l\'OPCO devient actif ou sans objet', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, adaptateurs[1], 'envoyer-demande', { date: '2026-12-02', note: '' });
    expect(relancesDues(etat, adaptateurs, '2026-12-10')).toHaveLength(1);

    const repondu = structuredClone(etat);
    noterEtape(repondu, adaptateurs[1], 'attendre-reponse', { date: '2026-12-09', note: 'réponse reçue' });
    expect(relancesDues(repondu, adaptateurs, '2026-12-10')).toEqual([]);

    for (const statut of ['actif', 'sans-objet']) {
      const clos = structuredClone(etat);
      noterStatut(clos, 'contact', statut, { date: '2026-12-09', note: '' });
      expect(relancesDues(clos, adaptateurs, '2026-12-10')).toEqual([]);
    }
  });

  it('ignore les étapes qui ne sont pas des attentes et les attentes sans délai', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, '2026-01-01');
    expect(relancesDues(etat, adaptateurs, '2026-12-31')).toEqual([]);

    const sansDelai = adaptateurContact();
    delete sansDelai.etapes[1].attente;
    const autre = initialiserEtat(profilTest(), ads([sansDelai]), JOUR);
    noterEtape(autre, sansDelai, 'envoyer-demande', { date: '2026-01-01', note: '' });
    expect(relancesDues(autre, ads([sansDelai]), '2026-12-31')).toEqual([]);
    expect(prochainesActions(autre, ads([sansDelai]), profilTest(), '2026-12-31')[0].enRetard).toBe(false);
  });

  it('une attente en première position démarre à la date du statut', () => {
    const adaptateur = ad({
      id: 'attente-seule',
      nom: 'OPCO Attente',
      applicable() { return { oui: true, raison: '' }; },
      etapes: [
        { id: 'attendre', titre: 'Attendre', acteur: 'opco', confirme: false, requis: [], statutApres: 'actif', attente: { delaiJours: 5, relance: 'Relancer.' } },
      ],
    });
    const etat = initialiserEtat(profilTest(), [adaptateur], '2026-12-01');
    expect(relancesDues(etat, [adaptateur], '2026-12-06')).toEqual([]);
    const relances = relancesDues(etat, [adaptateur], '2026-12-07');
    expect(relances).toHaveLength(1);
    expect(relances[0].depuis).toBe('2026-12-01');
    expect(relances[0].joursEcoules).toBe(6);
    expect(relancesDues({ profil: 'test', opco: {} } as Libre, [adaptateur], '2027-12-07')).toEqual([]);
  });

  it('relancesDues et prochainesActions exigent une date du jour valide', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    expect(() => relancesDues(etat, adaptateurs, undefined as Libre)).toThrow(/Date invalide/);
    expect(() => prochainesActions(etat, adaptateurs, profilTest(), 'demain')).toThrow(/Date invalide/);
  });

  it('les fonctions de calcul ne modifient ni l\'état, ni le profil, ni les adaptateurs', () => {
    const adaptateurs = tousLesAdaptateurs();
    const profil = profilTest({ dejaFait: { ligne: { statut: 'rattachement-demande', date: '2026-11-01', note: '' } } });
    const etat = initialiserEtat(profil, adaptateurs, JOUR);
    const etatAvant = structuredClone(etat);
    const profilAvant = structuredClone(profil);
    const etapesAvant = structuredClone(adaptateurs.map((a) => a.etapes));
    prochainesActions(etat, adaptateurs, profil, JOUR);
    relancesDues(etat, adaptateurs, JOUR);
    prochaineEtape(etat, adaptateurs[0]);
    expect(etat).toEqual(etatAvant);
    expect(profil).toEqual(profilAvant);
    expect(adaptateurs.map((a) => a.etapes)).toEqual(etapesAvant);
  });
});

describe('noterRelance', () => {
  it('redémarre le délai : plus de relance due le lendemain, due de nouveau une fois le délai repassé', () => {
    const adaptateurs = tousLesAdaptateurs();
    const contact = adaptateurs[1]; // délai de 2 jours
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    noterEtape(etat, contact, 'envoyer-demande', { date: '2026-12-02', note: '' });
    expect(relancesDues(etat, adaptateurs, '2026-12-13')).toHaveLength(1);

    const retour = noterRelance(etat, contact, { date: '2026-12-13', note: 'relancé par téléphone' });
    expect(retour).toBe(etat);
    expect(etat.opco.contact.evenements.at(-1)).toEqual({ date: '2026-12-13', type: 'relance', etape: 'attendre-reponse', note: 'relancé par téléphone' });
    expect(etat.opco.contact.statut).toBe('demande-envoyee');
    expect(etat.opco.contact.etapesFaites).toEqual(['envoyer-demande']);
    expect(etat.majLe).toBe('2026-12-13');

    expect(relancesDues(etat, adaptateurs, '2026-12-14')).toEqual([]);
    expect(relancesDues(etat, adaptateurs, '2026-12-15')).toEqual([]);
    expect(prochainesActions(etat, adaptateurs, profilTest(), '2026-12-14').find((a) => a.opcoId === 'contact')?.enRetard).toBe(false);
    const dues = relancesDues(etat, adaptateurs, '2026-12-16');
    expect(dues).toHaveLength(1);
    expect(dues[0].depuis).toBe('2026-12-13');
    expect(dues[0].joursEcoules).toBe(3);
    expect(dues[0].demandeLe).toBe('2026-12-02');
    expect(dues[0].derniereRelance).toBe('2026-12-13');
    expect(dues[0].nombreRelances).toBe(1);

    noterRelance(etat, contact, { date: '2026-12-16' });
    const encore = relancesDues(etat, adaptateurs, '2026-12-20');
    expect(encore[0].nombreRelances).toBe(2);
    expect(encore[0].depuis).toBe('2026-12-16');
    expect(encore[0].demandeLe).toBe('2026-12-02');
  });

  it('une relance d\'une attente précédente ne compte pas pour la suivante', () => {
    const sequence = ad({
      id: 'double', nom: 'OPCO Double', applicable: () => ({ oui: true, raison: '' }),
      etapes: [
        { id: 'demander', titre: 'Demander', acteur: 'humain', statutApres: 'demande-envoyee' },
        { id: 'attendre-1', titre: 'Attendre 1', acteur: 'opco', statutApres: 'en-cours', attente: { delaiJours: 5, relance: 'Relancer.' } },
        { id: 'completer', titre: 'Compléter', acteur: 'humain', statutApres: 'attente-validation' },
        { id: 'attendre-2', titre: 'Attendre 2', acteur: 'opco', statutApres: 'actif', attente: { delaiJours: 5, relance: 'Relancer.' } },
      ],
    });
    const etat = initialiserEtat(profilTest(), [sequence], '2026-11-01');
    noterEtape(etat, sequence, 'demander', { date: '2026-11-01' });
    noterRelance(etat, sequence, { date: '2026-11-10' });
    noterEtape(etat, sequence, 'attendre-1', { date: '2026-11-12' });
    noterEtape(etat, sequence, 'completer', { date: '2026-11-12' });
    const dues = relancesDues(etat, [sequence], '2026-11-20');
    expect(dues).toHaveLength(1);
    expect(dues[0].depuis).toBe('2026-11-12');
    expect(dues[0].nombreRelances).toBe(0);
  });

  it('refuse quand ce n\'est pas à l\'OPCO de répondre, sans toucher à l\'état', () => {
    const adaptateurs = tousLesAdaptateurs();
    const etat = initialiserEtat(profilTest(), adaptateurs, JOUR);
    const avant = structuredClone(etat);
    expect(() => noterRelance(etat, adaptateurs[1], { date: JOUR })).toThrow(/OPCO Contact : pas de relance à noter, la prochaine étape, « Envoyer la demande », n'est pas une attente/);
    expect(() => noterRelance(etat, adaptateurs[2], { date: JOUR })).toThrow(/aucune étape n'est en attente/);
    noterEtape(etat, adaptateurs[1], 'envoyer-demande', { date: JOUR });
    expect(() => noterRelance(etat, adaptateurs[1], { date: 'hier' })).toThrow(/Date invalide/);
    expect(() => noterRelance(null as Libre, adaptateurs[1], { date: JOUR })).toThrow(/État absent/);
    noterStatut(avant, 'contact', 'actif', { date: JOUR });
    expect(() => noterRelance(avant, adaptateurs[1], { date: JOUR })).toThrow(/aucune étape n'est en attente/);
  });
});
