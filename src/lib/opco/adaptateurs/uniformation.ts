// Portage à l'identique de src/opco/uniformation.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// Uniformation : aucune procédure de création de compte publiée pour un organisme de formation.
// Absence constatée à l'écran (reconnaissance.json, clé « uniformation »). L'adresse de l'espace privé n'a pas été relevée.

import type { Adaptateur } from "../types";

const uniformation: Adaptateur = {
  id: 'uniformation',
  nom: 'Uniformation',
  groupe: 'aucun',
  portail: { nom: 'Espace privé', url: null },
  resume:
    "Aucune procédure de création de compte publiée pour un organisme de formation : rien à faire avant un premier client de la branche.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://www.uniformation.fr/partenaire-prestataire/etre-prestataire',
    limites:
      "Aucune procédure de création de compte n'a été trouvée : la rubrique « Être prestataire » ne traite que de Qualiopi, du numéro de déclaration d'activité et des contrôles (absence constatée dans cette rubrique, pas ailleurs). L'adresse de l'espace privé n'a pas été relevée. Non confirmés : la recherche de l'organisme par NDA et SIRET par l'adhérent lors de sa demande, et le numéro du contact prestataires (0969 32 22 76).",
  },
  contacts: {},
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'attendre-premier-client',
      titre: 'Attendre un premier client de la branche',
      acteur: 'humain',
      description:
        "Rien à faire en amont : Uniformation ne publie aucune procédure de création de compte pour un organisme de formation. D'après une source non confirmée, c'est l'adhérent qui recherche l'organisme par NDA et SIRET lors de sa demande. Notez cette étape faite quand un premier client de la branche se présente.",
      confirme: false,
      requis: [],
      statutApres: 'en-cours',
    },
  ],
};

export default uniformation;
