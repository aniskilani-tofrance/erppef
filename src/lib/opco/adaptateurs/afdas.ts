// Portage à l'identique de src/opco/afdas.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// AFDAS : pas d'inscription en amont. Le référencement suit un premier financement accepté.
// Règle lue à l'écran (reconnaissance.json, clé « afdas »). L'adresse du portail MyA n'a pas été relevée.

import type { Adaptateur } from "../types";

const afdas: Adaptateur = {
  id: 'afdas',
  nom: 'AFDAS',
  groupe: 'aucun',
  portail: { nom: 'MyA', url: null },
  resume:
    "Aucun compte à créer en amont : le référencement suppose d'être certifié Qualiopi et qu'un premier financement ait été accepté par l'Afdas, à la demande d'un client.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://www.afdas.com/faq/prestataire/referencer-mon-organisme-ou-mon-cfa.html',
    limites:
      "L'e-mail de bienvenue avec un lien valable 7 jours n'est pas confirmé, et l'adresse du portail MyA n'a pas été relevée. La règle de référencement, elle, a été lue à l'écran.",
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
        "Rien à faire en amont. Le référencement suppose d'être certifié Qualiopi et qu'un premier financement ait été accepté par l'Afdas : c'est votre client, adhérent de l'Afdas, qui dépose la demande de prise en charge via son portail MyA. Notez cette étape faite quand un premier client de la branche se présente.",
      confirme: true,
      requis: [],
      statutApres: 'en-cours',
    },
  ],
};

export default afdas;
