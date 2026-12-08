// Portage à l'identique de src/opco/ocapiat.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// OCAPIAT : un organisme qui n'a jamais travaillé avec OCAPIAT adresse sa demande d'identifiant PartNet
// à sa direction régionale. Aucune adresse régionale n'est publiée : la demande passe par le formulaire de contact
// public, relevé à l'écran le 2 décembre 2026 (reconnaissance.json, clé « ocapiat »). Ce formulaire porte un CAPTCHA.

import type { Adaptateur } from "../types";

const FORMULAIRE = 'https://moncompte.ocapiat.fr/appspublic/FormulaireContact/DemandeContact';
const TELEPHONE = '09 70 84 51 18';

const ocapiat: Adaptateur = {
  id: 'ocapiat',
  nom: 'OCAPIAT',
  groupe: 'contact',
  portail: { nom: 'PartNet', url: 'https://www.ocapiat.fr/services-en-ligne/' },
  resume:
    "Pas d'inscription en ligne pour un organisme qui n'a jamais travaillé avec OCAPIAT : demande d'identifiant PartNet par le formulaire de contact public, en précisant la région.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://www.ocapiat.fr/nous-contacter/',
    limites:
      "La suite donnée à la demande et le délai de réponse ne sont pas connus, et aucune adresse régionale n'est publiée. La règle (demande à la direction régionale) et le formulaire de contact ont été lus à l'écran ; rien n'a été saisi ni envoyé.",
  },
  contacts: {
    telephone: TELEPHONE,
    formulaire: 'https://www.ocapiat.fr/nous-contacter/',
  },
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'envoyer-demande',
      titre: "Envoyer la demande d'identifiant PartNet",
      acteur: 'outil',
      description:
        "L'outil ouvre le formulaire de contact public et remplit la situation, le SIRET, le département, vos coordonnées, l'objet « Autre demande » et le message. Le formulaire porte un CAPTCHA : vous le passez, vous cochez la case de validation et vous envoyez vous-même.",
      confirme: true,
      requis: [
        'organisme.denomination',
        'organisme.siret',
        'organisme.nda',
        'organisme.adresse.departement',
        'organisme.adresse.region',
        'contact.nom',
        'contact.prenom',
        'contact.email',
        'contact.telephone',
        // Le modèle de message cite aussi ces champs (bloc d'identification et signature) :
        // ils figurent ici pour que « verifier », « plan » et le tableau les signalent avant la rédaction.
        'contact.fonction',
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
      formulaire: {
        url: FORMULAIRE,
        hotesAutorises: ['moncompte.ocapiat.fr'],
        captcha: true,
        champs: [
          {
            selecteur: '#Situation',
            type: 'select',
            valeur: 'Un organisme de formation (y compris CFA) ou de conseil',
          },
          { selecteur: '#Siret', type: 'texte', source: 'organisme.siret' },
          { selecteur: '#Departement', type: 'select-prefixe', source: 'organisme.adresse.departement' },
          { selecteur: '#Nom', type: 'texte', source: 'contact.nom' },
          { selecteur: '#Prenom', type: 'texte', source: 'contact.prenom' },
          { selecteur: '#Email', type: 'texte', source: 'contact.email' },
          { selecteur: '#Telephone', type: 'texte', source: 'contact.telephone' },
          { selecteur: '#Interrogation', type: 'select', valeur: 'Autre demande' },
          { selecteur: '#Message', type: 'texte', message: 'ocapiat-demande' },
        ],
        aFaireParVous: [
          'Relire le message et vérifier que votre région y figure',
          'Si le champ « Précisez votre situation » apparaît, le remplir',
          'Répondre, si vous le souhaitez, à « Comment avez-vous connu OCAPIAT ? » (facultatif)',
          'Passer vous-même le CAPTCHA',
          "Cocher vous-même la case de validation (« En soumettant ce formulaire, j'accepte… »)",
          'Envoyer le formulaire vous-même',
        ],
      },
      message: { modele: 'ocapiat-demande', canal: 'formulaire', destinataire: FORMULAIRE },
    },
    {
      id: 'attendre-reponse',
      titre: "Attendre la réponse d'OCAPIAT",
      acteur: 'opco',
      description:
        "Le formulaire dirige la demande vers le bon interlocuteur. Notez cette étape faite à la réception de la réponse ; quand l'accès PartNet fonctionne, passez le statut à « actif ».",
      confirme: true,
      requis: [],
      statutApres: 'en-cours',
      attente: {
        delaiJours: 10,
        relance: `Sans réponse : appelez le ${TELEPHONE} en rappelant la date de votre demande, ou renvoyez le formulaire. Le seuil de 10 jours est un repère fixé par l'outil : OCAPIAT ne publie pas de délai.`,
      },
    },
  ],
};

export default ocapiat;
