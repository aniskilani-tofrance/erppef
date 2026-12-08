// Portage à l'identique de src/opco/opcommerce.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// L'Opcommerce : création de compte sur le service d'authentification, puis rattachement des SIRET par un conseiller.
// Seul le premier écran (adresse e-mail et confirmation) a été relevé (reconnaissance.json, clé « opcommerce »).
// L'adresse de départ redirige vers auth0.lopcommerce.com avec un jeton de session : les deux hôtes sont autorisés,
// et l'adresse finale n'est jamais codée en dur.

import type { Adaptateur } from "../types";

const SUPPORT = 'support_authent@lopcommerce.com';

const opcommerce: Adaptateur = {
  id: 'opcommerce',
  nom: "L'Opcommerce",
  groupe: 'en-ligne',
  portail: { nom: 'Web Services Partenaire', url: 'https://ws-partenaire.lopcommerce.com' },
  resume:
    "Seul le début du parcours a été vu à l'écran : la création du compte commence par l'adresse e-mail, et les règles de connexion sont affichées (mot de passe de 13 caractères minimum, code à 6 chiffres reçu par e-mail). Non confirmé : la suite de la création du compte, puis le rattachement des SIRET par un conseiller.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source:
      'https://www.lopcommerce.com/prestataire-de-formation/collaborer-avec-lopcommerce/fluidite-administrative/',
    limites:
      "Tout ce qui suit le premier écran n'a pas été vu : les étapes après l'adresse e-mail (mot de passe, vérifications d'identité supplémentaires), puis le rattachement des SIRET par un conseiller. Seul le début du parcours a été vu à l'écran : le premier écran de création (adresse e-mail et confirmation) et les règles de connexion. Mode d'emploi publié par l'Opcommerce, non lu en détail : https://ressources.lopcommerce.com/auth/guides_auth0/mode_emploi_creation_compte_WSP_v4.pdf",
  },
  contacts: { email: SUPPORT },
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'creer-compte',
      titre: "Commencer la création du compte (adresse e-mail)",
      acteur: 'outil',
      description:
        "L'outil ouvre la page de création de compte et saisit l'adresse e-mail du contact, deux fois. Une adresse nominative est fortement recommandée ; les adresses génériques restent tolérées pour l'instant.",
      confirme: true,
      requis: ['contact.email'],
      statutApres: 'en-cours',
      formulaire: {
        url: 'https://auth.lopcommerce.com/auth0/signup',
        hotesAutorises: ['auth.lopcommerce.com', 'auth0.lopcommerce.com'],
        captcha: false,
        champs: [
          { selecteur: '#email', type: 'texte', source: 'contact.email' },
          { selecteur: '#wse-email-confirm', type: 'texte', source: 'contact.email' },
        ],
        aFaireParVous: [
          "Vérifier l'adresse e-mail saisie dans les deux champs",
          'Cliquer sur « Continuer »',
        ],
      },
    },
    {
      id: 'terminer-creation',
      titre: 'Terminer la création du compte',
      acteur: 'humain',
      description:
        "Écrans non vus : après l'e-mail, le parcours demande un mot de passe (13 caractères minimum), un code à 6 chiffres envoyé par e-mail et des étapes de vérification d'identité supplémentaires. Suivez le parcours affiché ; un gestionnaire de mots de passe est conseillé.",
      confirme: false,
      requis: [],
      statutApres: 'compte-cree',
    },
    {
      id: 'demander-rattachement',
      titre: 'Communiquer les SIRET à rattacher à un conseiller',
      acteur: 'humain',
      description:
        "Non confirmé : une fois le compte créé, les SIRET de l'organisme sont rattachés par un conseiller de l'Opcommerce, à qui vous les communiquez. Le site propose un annuaire des conseillers dédiés aux organismes de formation et aux CFA.",
      confirme: false,
      requis: ['organisme.siret'],
      statutApres: 'rattachement-demande',
    },
    {
      id: 'attendre-rattachement',
      titre: 'Attendre le rattachement des SIRET par le conseiller',
      acteur: 'opco',
      description:
        "Non confirmé : le conseiller rattache les SIRET au compte. Notez cette étape faite quand l'organisme apparaît dans le Web Services Partenaire.",
      confirme: false,
      requis: [],
      statutApres: 'actif',
      attente: {
        delaiJours: 10,
        relance: `Sans nouvelle : recontactez le conseiller auquel vous avez communiqué les SIRET. Pour un problème de connexion uniquement : ${SUPPORT}. Le seuil de 10 jours est un repère fixé par l'outil : aucun délai n'est publié.`,
      },
    },
  ],
};

export default opcommerce;
