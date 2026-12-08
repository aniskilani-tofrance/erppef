// Portage à l'identique de src/opco/opcoep.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// OPCO EP : auto-inscription en ligne, relevée à l'écran le 5 décembre 2026 (reconnaissance.json, clé « opcoep »).
// Le 2 décembre 2026, le portail répondait 503 après un incident de cybersécurité ; il a rouvert depuis.
// Le formulaire « Création du compte » est progressif : seul le SIRET est visible, puis « Valider » (un envoi,
// donc réservé à la personne) affiche la suite. L'outil ne préremplit donc que le SIRET ; tout le reste a été
// relevé dans la page mais n'a pas été vu s'afficher, et la suite après création n'a pas été vue.
// Le message (trame d'appel) ne sert que si l'inscription en ligne bloque.

import type { Adaptateur } from "../types";

const TELEPHONE = '09 70 838 837';
const HORAIRES = 'du lundi au vendredi de 6h à 23h';
const PAGE_CONTACT = 'https://www.opcoep.fr/nous-contacter';
const PORTAIL = 'https://messervicesenligne-of.opcoep.fr';
const INSCRIPTION =
  'https://id.opcoep.fr/auth/realms/audience-externe/protocol/openid-connect/registrations?client_id=msel-of&response_type=code&scope=openid&redirect_uri=https%3A%2F%2Fmesservicesenligne-of.opcoep.fr%2Fmon-tableau-de-bord';

const opcoep: Adaptateur = {
  id: 'opcoep',
  nom: 'OPCO EP',
  groupe: 'en-ligne',
  portail: { nom: 'Mes services en ligne OF', url: PORTAIL },
  resume:
    "Seul le début du parcours a été vu à l'écran : la page « Création du compte », où seul le SIRET est visible avant un premier « Valider ». Non confirmé : les champs qui s'affichent ensuite pour un nouvel organisme (dont une « Référence Opco EP » que vous n'avez peut-être pas) et une éventuelle validation par OPCO EP. En cas de blocage : centre de contact par téléphone.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-05',
    source: PORTAIL,
    limites:
      "Tout ce qui suit le premier « Valider » n'a pas été vu s'afficher : les champs suivants (e-mail professionnel, référence Opco EP, numéro de déclaration d'activité, prénom, nom, date de naissance, téléphone professionnel, mot de passe, trois cases d'acceptation) ont été relevés dans la page mais étaient masqués, et rien n'indique s'ils sont tous demandés à un organisme inconnu d'OPCO EP. Le délai et la forme d'une éventuelle validation ne sont pas publiés. Seul le début du parcours a été vu à l'écran, le 5 décembre 2026, après la réouverture du portail (fermé le 2 décembre 2026 à la suite d'un incident de cybersécurité).",
  },
  contacts: { telephone: TELEPHONE, horaires: HORAIRES },
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'creer-compte',
      titre: 'Créer le compte sur « Mes services en ligne »',
      acteur: 'outil',
      description: `L'outil ouvre la page « Création du compte » et préremplit le SIRET. Le reste du formulaire ne s'affiche qu'après votre clic sur « Valider » : vous le remplissez vous-même. Si l'inscription bloque (par exemple une « Référence Opco EP » demandée alors que vous n'en avez pas), la commande « messages » prépare une trame d'appel au ${TELEPHONE} (${HORAIRES}). Il n'existe pas de formulaire de contact libre ; la page ${PAGE_CONTACT} permet aussi de rechercher les coordonnées de votre conseiller par SIRET.`,
      confirme: true,
      requis: [
        'organisme.denomination',
        'organisme.siret',
        'organisme.nda',
        'contact.prenom',
        'contact.nom',
        'contact.fonction',
        'contact.email',
        'contact.telephone',
        // Le modèle de message (trame d'appel en cas de blocage) cite aussi ces champs.
        'organisme.adresse.ligne1',
        'organisme.adresse.codePostal',
        'organisme.adresse.ville',
        'organisme.adresse.region',
        'organisme.qualiopi.certifie',
        'organisme.qualiopi.categories',
        'organisme.qualiopi.valableJusquau',
        'representantLegal.prenom',
        'representantLegal.nom',
        'representantLegal.fonction',
      ],
      statutApres: 'compte-cree',
      formulaire: {
        url: INSCRIPTION,
        hotesAutorises: ['id.opcoep.fr'],
        captcha: false,
        champs: [{ selecteur: '[id="user.attributes.siret"]', type: 'texte', source: 'organisme.siret' }],
        aFaireParVous: [
          'Vérifier le SIRET prérempli',
          'Cliquer sur « Valider » pour afficher la suite du formulaire',
          "Remplir la suite vous-même : e-mail professionnel (deux fois), numéro de déclaration d'activité, prénom, nom, date de naissance, téléphone professionnel, et la « Référence Opco EP » si elle est demandée",
          'Saisir votre mot de passe, puis sa confirmation',
          "Lire puis cocher vous-même les trois cases d'acceptation (conditions d'utilisation du portail, conditions générales de gestion et de contrôle, politique de confidentialité)",
          'Cliquer sur « Valider » pour créer le compte',
        ],
      },
      message: { modele: 'opcoep-demande', canal: 'telephone', destinataire: TELEPHONE },
    },
    {
      id: 'attendre-acces',
      titre: "Obtenir l'accès à « Mes services en ligne »",
      acteur: 'opco',
      description:
        "Non confirmé : la suite de la création du compte n'a pas été vue, et une validation par OPCO EP est possible. Notez cette étape faite quand votre accès à « Mes services en ligne » fonctionne.",
      confirme: false,
      requis: [],
      statutApres: 'actif',
      attente: {
        delaiJours: 10,
        relance: `Sans accès : appelez le ${TELEPHONE} (${HORAIRES}) en vous aidant de la trame rédigée par la commande « messages ». Le seuil de 10 jours est un repère fixé par l'outil : aucun délai n'est publié.`,
      },
    },
  ],
};

export default opcoep;
