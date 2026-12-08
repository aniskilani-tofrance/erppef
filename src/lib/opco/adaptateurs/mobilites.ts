// Portage à l'identique de src/opco/mobilites.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// OPCO Mobilités : inscription en ligne, puis demande d'accès « Organisme de formation ».
// Formulaire d'inscription relevé à l'écran le 2 décembre 2026 (reconnaissance.json, clé « mobilites »).
// La suite vient d'un guide de 2022 et n'est pas confirmée.

import type { Adaptateur } from "../types";

const mobilites: Adaptateur = {
  id: 'mobilites',
  nom: 'OPCO Mobilités',
  groupe: 'en-ligne',
  portail: { nom: 'M-Gestion OF', url: 'https://sso.opcomobilites.fr/sign-up' },
  resume:
    "Seul le début du parcours a été vu à l'écran : le formulaire d'inscription en ligne, qui exige une adresse e-mail nominative. Non confirmé (guide de 2022) : la demande d'inscription avec le profil « Organisme de formation », puis la réponse d'OPCO Mobilités.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://sso.opcomobilites.fr/sign-up',
    limites:
      "Tout ce qui suit l'inscription n'a pas été vu : la demande d'inscription avec le profil « Organisme de formation » et la réponse sous 48 h viennent d'un guide de 2022, non confirmé : https://www.opcomobilites.fr/fileadmin/user_upload/documentation/cfa/20221115_-_M-Gestion_-_ModOp_Inscription.pdf. Seul le début du parcours a été vu à l'écran : le formulaire d'inscription. Aucun écran de suivi de la demande ni contact dédié n'a été relevé.",
  },
  contacts: {},
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'creer-compte',
      titre: 'Créer le compte personnel',
      acteur: 'outil',
      description:
        "L'outil ouvre la page d'inscription et remplit le prénom, le nom et l'adresse e-mail (deux fois). L'adresse doit être nominative : les adresses génériques sont refusées.",
      confirme: true,
      requis: ['contact.prenom', 'contact.nom', 'contact.email'],
      statutApres: 'compte-cree',
      formulaire: {
        url: 'https://sso.opcomobilites.fr/sign-up',
        hotesAutorises: ['sso.opcomobilites.fr'],
        captcha: false,
        champs: [
          { selecteur: '#account_firstName', type: 'texte', source: 'contact.prenom' },
          { selecteur: '#account_lastName', type: 'texte', source: 'contact.nom' },
          { selecteur: '#account_email_first', type: 'texte', source: 'contact.email' },
          { selecteur: '#account_email_second', type: 'texte', source: 'contact.email' },
        ],
        aFaireParVous: [
          'Vérifier les champs remplis',
          'Saisir votre mot de passe, puis sa confirmation',
          'Cliquer sur « Inscription »',
        ],
      },
    },
    {
      id: 'demander-inscription',
      titre: "Déposer la demande d'inscription « Organisme de formation »",
      acteur: 'humain',
      description:
        "D'après un guide de 2022, non confirmé : une fois connecté, vous remplissez un formulaire de demande d'inscription en choisissant le profil « Organisme de formation ». Ce formulaire n'a pas été relevé.",
      confirme: false,
      requis: [],
      statutApres: 'attente-validation',
    },
    {
      id: 'attendre-reponse',
      titre: "Attendre la réponse d'OPCO Mobilités",
      acteur: 'opco',
      description:
        "D'après le même guide, non confirmé : OPCO Mobilités répond à la demande d'inscription sous 48 h. Notez cette étape faite quand l'accès est ouvert.",
      confirme: false,
      requis: [],
      statutApres: 'actif',
      attente: {
        delaiJours: 2,
        relance:
          "Sans réponse après 48 h (délai tiré d'un guide de 2022, non confirmé) : aucun écran de suivi de la demande ni contact dédié n'a été relevé pour cette étape. Cherchez un contact sur le site d'OPCO Mobilités.",
      },
    },
  ],
};

export default mobilites;
