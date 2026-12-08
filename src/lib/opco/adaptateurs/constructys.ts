// Portage à l'identique de src/opco/constructys.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// Constructys : procédure de première création non publiée. La demande part vers la direction régionale.
// Seul le contact de l'Île-de-France a été relevé (reconnaissance.json, clé « constructys ») :
// pour un siège situé dans une autre région, ce destinataire n'est pas le bon.

import type { Adaptateur, ProfilLu } from "../types";

const EMAIL_IDF = 'iledefrance@constructys.fr';
const TELEPHONE_IDF = '01 42 27 49 49';
const SOURCE_IDF = 'https://www.constructys.fr/constructys-ile-de-france/contacts/';

// « Île-de-France », « Ile de France », « ile-de-france »… → « iledefrance » ; « IDF », « I.D.F. » → « idf ».
// Casse, accents, espaces et ponctuation sont ignorés.
function normaliserRegion(region: unknown): string {
  if (typeof region !== 'string') return '';
  return region
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

// Écritures de l'Île-de-France acceptées, une fois normalisées (avec ou sans le mot « région » devant).
const CLES_IDF = ['iledefrance', 'idf', 'regioniledefrance', 'regionidf'];

function estIleDeFrance(region: unknown): boolean {
  return CLES_IDF.includes(normaliserRegion(region));
}

const constructys: Adaptateur = {
  id: 'constructys',
  nom: 'Constructys',
  groupe: 'contact',
  portail: { nom: 'oGestion', url: 'https://ogestion.constructys.fr/login' },
  resume:
    "Procédure de première création non publiée : demande par e-mail à la direction régionale (seul le contact de l'Île-de-France a été relevé).",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: SOURCE_IDF,
    limites:
      "La procédure de première création d'un compte oGestion n'est pas publiée : la marche à suivre dépend de la réponse de Constructys. Les contacts des autres régions n'ont pas été relevés : seul celui de la direction régionale Île-de-France a été lu à l'écran.",
  },
  contacts: { email: EMAIL_IDF, telephone: TELEPHONE_IDF },
  applicable(profil?: ProfilLu) {
    const region = profil?.organisme?.adresse?.region;
    if (estIleDeFrance(region)) return { oui: true, raison: '' };
    if (normaliserRegion(region) === '') {
      return {
        oui: true,
        raison: `La région du siège n'est pas renseignée dans le profil. Le contact relevé (${EMAIL_IDF}) ne vaut que pour l'Île-de-France : vérifiez votre région avant d'envoyer la demande.`,
      };
    }
    return {
      oui: true,
      raison: `Le contact relevé (${EMAIL_IDF}, ${TELEPHONE_IDF}) ne vaut que pour l'Île-de-France. Région du siège indiquée dans le profil : ${region!.trim()}. Cherchez d'abord le contact de votre direction régionale sur le site de Constructys et remplacez le destinataire de la demande.`,
    };
  },
  etapes: [
    {
      id: 'envoyer-demande',
      titre: "Écrire à la direction régionale pour demander un accès oGestion",
      acteur: 'outil',
      description: `L'outil rédige la demande ; vous l'envoyez vous-même par e-mail. Le destinataire relevé (${EMAIL_IDF}) ne vaut que pour un siège en Île-de-France. Si votre siège est dans une autre région, n'écrivez pas à cette adresse : cherchez le contact de votre direction régionale sur le site de Constructys, à la page de contacts de votre région (seule la page de l'Île-de-France a été relevée : ${SOURCE_IDF}), et remplacez le destinataire. Ne confondez pas oGestion avec eGestion, réservé aux entreprises.`,
      confirme: true,
      requis: [
        'organisme.denomination',
        'organisme.siret',
        'organisme.nda',
        'organisme.adresse.region',
        'contact.prenom',
        'contact.nom',
        'contact.fonction',
        'contact.email',
        'contact.telephone',
        // Le modèle de message cite aussi ces champs (bloc d'identification et signature) :
        // ils figurent ici pour que « verifier », « plan » et le tableau les signalent avant la rédaction.
        'organisme.adresse.ligne1',
        'organisme.adresse.codePostal',
        'organisme.adresse.ville',
        'organisme.qualiopi.certifie',
        'organisme.qualiopi.categories',
        'organisme.qualiopi.valableJusquau',
        'representantLegal.prenom',
        'representantLegal.nom',
        'representantLegal.fonction',
      ],
      statutApres: 'demande-envoyee',
      message: { modele: 'constructys-demande', canal: 'email', destinataire: EMAIL_IDF },
    },
    {
      id: 'attendre-reponse',
      titre: 'Attendre la réponse de Constructys',
      acteur: 'opco',
      description:
        "La procédure n'étant pas publiée, la suite dépend de la réponse de la direction régionale. Notez cette étape faite à la réception de la réponse ; quand l'accès oGestion fonctionne, passez le statut à « actif ».",
      confirme: false,
      requis: [],
      statutApres: 'en-cours',
      attente: {
        delaiJours: 10,
        relance: `Sans réponse : relancez par e-mail ou par téléphone. Pour l'Île-de-France : ${EMAIL_IDF}, ${TELEPHONE_IDF} ; pour une autre région, le contact de votre direction régionale. Le seuil de 10 jours est un repère fixé par l'outil : aucun délai n'est publié.`,
      },
    },
  ],
};

export default constructys;
