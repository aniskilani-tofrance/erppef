// Portage à l'identique de src/opco/akto.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// Akto : parcours confirmé par l'utilisateur (compte, rattachement de la structure, code par courrier postal).
// La page d'inscription est hébergée par Microsoft et n'a pas été lue : aucun formulaire n'est rempli par l'outil.
// Les deux sources s'arrêtent à la réception du code : ce qu'il faut en faire ensuite n'est décrit nulle part.
// La dernière étape est donc non confirmée et ne fait pas passer Akto à « actif » toute seule.

import type { Adaptateur } from "../types";

const CONTACT_FORMULAIRE = 'https://www.akto.fr/nous-contacter/organismes-de-formation/';
const TELEPHONE = '01 88 13 10 00';
const HORAIRES = 'du lundi au jeudi 9h-12h30 et 13h30-17h, le vendredi 9h-12h et 13h30-16h30';

const akto: Adaptateur = {
  id: 'akto',
  nom: 'Akto',
  groupe: 'en-ligne',
  portail: { nom: 'Mon Espace', url: 'https://monespace.akto.fr' },
  resume:
    "Créer le compte sur Mon Espace, rattacher la structure, puis recevoir un code par courrier postal au siège (parcours rapporté par l'utilisateur). Non confirmé : l'usage de ce code après réception, qu'aucune source ne décrit.",
  preuve: {
    niveau: 'utilisateur',
    date: '2026-12-01',
    source: CONTACT_FORMULAIRE,
    limites:
      "Rien n'a été lu à l'écran pour ce parcours, rapporté par l'utilisateur : la page d'inscription (hébergée par Microsoft) n'a pas été lue et la page d'aide d'Akto ne mentionne pas le courrier postal. Ce qu'il faut faire du code une fois reçu n'a été ni vu ni rapporté. Le délai d'arrivée du courrier n'est pas connu et la durée de validité du code (3 mois) n'est pas confirmée.",
  },
  contacts: {
    telephone: TELEPHONE,
    formulaire: CONTACT_FORMULAIRE,
    horaires: HORAIRES,
  },
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'creer-compte',
      titre: 'Créer le compte sur Mon Espace',
      acteur: 'humain',
      description:
        "Sur le portail Mon Espace, cliquez sur « Créer mon compte » et suivez le parcours. La page d'inscription n'a pas été lue : l'outil ne remplit rien ici.",
      confirme: true,
      requis: [],
      statutApres: 'compte-cree',
    },
    {
      id: 'rattacher-structure',
      titre: 'Rattacher la structure au compte',
      acteur: 'humain',
      description:
        "Une fois connecté, demandez le rattachement de votre organisme. Akto envoie alors un code par courrier postal à l'adresse du siège. Ces écrans n'ont pas été lus.",
      confirme: true,
      requis: [],
      statutApres: 'attente-courrier',
    },
    {
      id: 'attendre-courrier',
      titre: 'Attendre le code envoyé par courrier postal',
      acteur: 'opco',
      description:
        "Le code arrive par courrier postal à l'adresse du siège de l'organisme. Notez cette étape faite à la réception du courrier.",
      confirme: true,
      requis: [],
      statutApres: 'en-cours',
      attente: {
        delaiJours: 15,
        relance: `Sans code reçu : utilisez le formulaire de contact ${CONTACT_FORMULAIRE} (objet « Créer / accéder à mon compte en ligne, Mon Espace AKTO ») ou appelez le ${TELEPHONE} (${HORAIRES}). Le seuil de 15 jours est un repère fixé par l'outil : Akto ne publie pas de délai.`,
      },
    },
    {
      id: 'utiliser-code',
      titre: 'Utiliser le code reçu, en suivant les indications du courrier',
      acteur: 'humain',
      description:
        "Non confirmé : ce qu'il faut faire du code une fois reçu n'a été ni vu à l'écran ni rapporté. Suivez les indications du courrier. La durée de validité du code (3 mois) n'est pas confirmée : ne tardez pas. Quand votre accès à Mon Espace fonctionne pour votre structure, passez vous-même le statut à « actif ».",
      confirme: false,
      requis: [],
      statutApres: 'en-cours',
    },
  ],
};

export default akto;
