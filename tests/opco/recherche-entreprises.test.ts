// Préremplissage du profil depuis l'API publique « Recherche d'entreprises ». Réponse figée construite d'après le schéma
// OpenAPI publié (https://recherche-entreprises.api.gouv.fr/openapi.json) ; aucun appel réseau.
import { describe, expect, it } from "vitest";
import { profilSchema } from "@/lib/opco/profil";
import { chercherParSiret, URL_RECHERCHE_ENTREPRISES, versProfil } from "@/lib/opco/recherche-entreprises";
import type { Libre } from "./aides";

// Entreprise fictive (SIREN et SIRET à clé de Luhn juste), mise en forme comme une réponse de GET /search?q=<siret>.
const SIRET = '73282932000074';

function reponseFigee(): Libre {
  return {
    results: [
      {
        siren: '732829320',
        nom_complet: 'EXEMPLE FORMATION',
        nom_raison_sociale: 'EXEMPLE FORMATION',
        sigle: null,
        nombre_etablissements: 1,
        nombre_etablissements_ouverts: 1,
        activite_principale: '85.59A',
        section_activite_principale: 'P',
        categorie_entreprise: 'PME',
        etat_administratif: 'A',
        nature_juridique: '5710',
        date_creation: '2020-01-15',
        siege: {
          siret: SIRET,
          adresse: "10 RUE DE L'EXEMPLE 75011 PARIS",
          code_postal: '75011',
          commune: '75111',
          libelle_commune: 'PARIS',
          departement: '75',
          region: '11',
          epci: '200054781',
          numero_voie: '10',
          indice_repetition: null,
          type_voie: 'RUE',
          libelle_voie: "DE L'EXEMPLE",
          complement_adresse: null,
          activite_principale: '85.59A',
          est_siege: true,
          etat_administratif: 'A',
          liste_id_organisme_formation: ['11755555575'],
        },
        dirigeants: [
          { siren: '552100554', denomination: 'CABINET COMMISSAIRE FICTIF', qualite: 'Commissaire aux comptes titulaire', type_dirigeant: 'personne morale' },
          { nom: 'MARTIN', prenoms: 'Camille Marie', annee_de_naissance: '1980', date_de_naissance: '1980-01', qualite: 'Président de SAS', nationalite: 'Française', type_dirigeant: 'personne physique' },
        ],
        matching_etablissements: [],
        finances: {},
        complements: { est_qualiopi: true },
      },
    ],
    total_results: 1,
    page: 1,
    per_page: 10,
    total_pages: 1,
  };
}

describe('versProfil', () => {
  it('transforme la réponse en champs du profil', () => {
    expect(versProfil(reponseFigee(), SIRET)).toEqual({
      organisme: {
        denomination: 'EXEMPLE FORMATION',
        siren: '732829320',
        siret: SIRET,
        naf: '85.59A',
        formeJuridique: 'SAS',
        adresse: {
          ligne1: "10 RUE DE L'EXEMPLE",
          codePostal: '75011',
          ville: 'PARIS',
          departement: '75',
          region: 'Île-de-France',
        },
      },
      representantLegal: { prenom: 'Camille', nom: 'MARTIN', fonction: 'Président de SAS' },
    });
  });

  it('le résultat est un profil valide, et ne contient ni date de naissance ni nationalité', () => {
    const profil = versProfil(reponseFigee())!;
    expect(profilSchema.safeParse(profil).success).toBe(true);
    expect(JSON.stringify(profil)).not.toMatch(/1980|Française|552100554|CABINET/);
  });

  it('tolère les champs absents : rien n\'est inventé', () => {
    const reponse = reponseFigee();
    const r = reponse.results[0];
    delete r.nature_juridique;
    delete r.activite_principale;
    delete r.siege.region;
    delete r.siege.adresse;
    r.dirigeants = [{ denomination: 'HOLDING FICTIVE', siren: '552100554', qualite: 'Président' }];
    expect(versProfil(reponse)).toEqual({
      organisme: {
        denomination: 'EXEMPLE FORMATION',
        siren: '732829320',
        siret: SIRET,
        adresse: { ligne1: "10 RUE DE L'EXEMPLE", codePostal: '75011', ville: 'PARIS', departement: '75' },
      },
    });

    const nu = { results: [{ siren: '732829320' }] };
    expect(versProfil(nu)).toEqual({ organisme: { siren: '732829320' } });
    expect(versProfil({ results: [{ siren: '732829320', siege: null, dirigeants: null }] })).toEqual({ organisme: { siren: '732829320' } });
  });

  it('code de région ou de forme juridique inconnu : laissé à compléter', () => {
    const reponse = reponseFigee();
    reponse.results[0].siege.region = '99';
    reponse.results[0].nature_juridique = '7389';
    const profil = versProfil(reponse)!;
    expect(profil.organisme.adresse?.region).toBeUndefined();
    expect(profil.organisme.formeJuridique).toBeUndefined();
  });

  it('adresse sans code postal ni commune en fin : reconstituée à partir de la voie', () => {
    const reponse = reponseFigee();
    reponse.results[0].siege.adresse = 'ADRESSE DANS UN AUTRE FORMAT';
    expect(versProfil(reponse)?.organisme.adresse?.ligne1).toBe("10 RUE DE L'EXEMPLE");
  });

  it('dirigeant sans type : une personne physique se reconnaît à l\'absence de dénomination', () => {
    const reponse = reponseFigee();
    reponse.results[0].dirigeants = [{ nom: 'DURAND', prenoms: 'Dominique', qualite: 'Gérant' }];
    expect(versProfil(reponse)?.representantLegal).toEqual({ prenom: 'Dominique', nom: 'DURAND', fonction: 'Gérant' });
  });

  it('plusieurs résultats : celui dont le SIREN ouvre le SIRET cherché', () => {
    const reponse = reponseFigee();
    reponse.results.unshift({ siren: '552100554', nom_complet: 'AUTRE ENTREPRISE' });
    expect(versProfil(reponse, SIRET)?.organisme.denomination).toBe('EXEMPLE FORMATION');
    expect(versProfil(reponse)?.organisme.denomination).toBe('AUTRE ENTREPRISE');
  });

  it('réponse vide ou illisible : null', () => {
    for (const reponse of [{ results: [] }, {}, null, undefined, 'texte', { results: 'x' }, { results: [null] }]) {
      expect(versProfil(reponse), JSON.stringify(reponse)).toBeNull();
    }
  });
});

describe('chercherParSiret', () => {
  function fetchFactice(reponse: { ok?: boolean; status?: number; corps?: unknown; erreur?: boolean }) {
    const appels: unknown[][] = [];
    const impl = async (...args: unknown[]) => {
      appels.push(args);
      if (reponse.erreur) throw new Error('réseau');
      return { ok: reponse.ok ?? true, status: reponse.status ?? 200, json: async () => reponse.corps };
    };
    return { impl, appels };
  }

  it('n\'appelle rien si le SIRET est invalide', async () => {
    for (const siret of ['73282932000075', '7328293200007', '', null, 73282932000074, '00000000000000', '732829320']) {
      const { impl, appels } = fetchFactice({ corps: reponseFigee() });
      const resultat = await chercherParSiret(siret, impl);
      expect(resultat.ok, String(siret)).toBe(false);
      expect(appels, String(siret)).toEqual([]);
    }
  });

  it('ne transmet que le SIRET, sans en-tête ni autre donnée', async () => {
    const { impl, appels } = fetchFactice({ corps: reponseFigee() });
    const resultat = await chercherParSiret('732 829 320 00074', impl);
    expect(appels).toEqual([[`${URL_RECHERCHE_ENTREPRISES}?q=${SIRET}`]]);
    expect(URL_RECHERCHE_ENTREPRISES).toBe('https://recherche-entreprises.api.gouv.fr/search');
    expect(resultat).toEqual({ ok: true, donnees: versProfil(reponseFigee(), SIRET) });
  });

  it('erreurs en français, sans lever', async () => {
    expect(await chercherParSiret(SIRET, fetchFactice({ erreur: true }).impl)).toEqual({ ok: false, erreur: expect.stringMatching(/injoignable/) });
    expect(await chercherParSiret(SIRET, fetchFactice({ ok: false, status: 429 }).impl)).toEqual({ ok: false, erreur: expect.stringMatching(/code 429/) });
    expect(await chercherParSiret(SIRET, fetchFactice({ corps: { results: [] } }).impl)).toEqual({ ok: false, erreur: 'Aucune entreprise trouvée pour ce SIRET.' });
    const illisible = { impl: async () => ({ ok: true, status: 200, json: async () => { throw new Error('json'); } }) };
    expect(await chercherParSiret(SIRET, illisible.impl)).toEqual({ ok: false, erreur: expect.stringMatching(/illisible/) });
  });
});
