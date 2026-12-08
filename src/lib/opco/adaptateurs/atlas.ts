// Portage à l'identique de src/opco/atlas.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// Atlas : compte personnel myAtlas, vérification d'identité, puis attachement de l'organisme.
// Formulaire relevé à l'écran le 2 décembre 2026 (reconnaissance.json, clé « atlas »).
// La suite (vérification d'identité, attachement) n'a pas été vue : elle reste à la personne.

import type { Adaptateur } from "../types";

const atlas: Adaptateur = {
  id: 'atlas',
  nom: 'Atlas',
  groupe: 'en-ligne',
  portail: { nom: 'myAtlas Prestataire', url: 'https://myatlas.opco-atlas.fr/' },
  resume:
    "Compte personnel myAtlas avec vérification d'identité (pièce d'identité et webcam), puis « Attacher un Prestataire » avec le SIREN.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://www.opco-atlas.fr/prestataire/espace-organisme-formation.html',
    limites:
      "Les écrans de vérification d'identité et d'attachement du prestataire, situés après « Étape suivante » et après la connexion, n'ont pas été vus : seule la première page du formulaire de création a été relevée. Des éléments supplémentaires de vérification peuvent être demandés lors du rattachement.",
  },
  contacts: {},
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'creer-compte',
      titre: 'Créer le compte personnel myAtlas',
      acteur: 'outil',
      description:
        "L'outil ouvre la page « Créer mon compte » et remplit la civilité, le nom, le prénom, l'e-mail et le téléphone du contact. Par précaution, vérifiez que le nom et le prénom sont ceux de la pièce d'identité qui servira à la vérification.",
      confirme: true,
      requis: ['contact.civilite', 'contact.nom', 'contact.prenom', 'contact.email', 'contact.telephone'],
      statutApres: 'en-cours',
      formulaire: {
        url: 'https://myatlas.opco-atlas.fr/creer-mon-compte',
        hotesAutorises: ['myatlas.opco-atlas.fr'],
        captcha: false,
        champs: [
          { selecteur: '#civilite-1', type: 'radio', si: { chemin: 'contact.civilite', egal: 'M.' } },
          { selecteur: '#civilite-2', type: 'radio', si: { chemin: 'contact.civilite', egal: 'Mme' } },
          { selecteur: '#nom', type: 'texte', source: 'contact.nom' },
          { selecteur: '#prenom', type: 'texte', source: 'contact.prenom' },
          { selecteur: '#email', type: 'texte', source: 'contact.email' },
          { selecteur: '#telephone', type: 'texte', source: 'contact.telephone' },
        ],
        aFaireParVous: [
          'Vérifier les champs remplis (téléphone au format 06 12 34 56 78)',
          'Choisir la fréquence des notifications par e-mail : Quotidienne, Hebdomadaire, Mensuelle ou Jamais',
          'Saisir votre mot de passe (8 caractères minimum, avec minuscule, majuscule, chiffre et caractère spécial)',
          "Cocher vous-même la case des conditions générales d'utilisation",
          'Cliquer sur « Étape suivante »',
        ],
      },
    },
    {
      id: 'verifier-identite',
      titre: "Passer la vérification d'identité",
      acteur: 'humain',
      description:
        "La création du compte demande une vérification d'identité : munissez-vous d'une pièce d'identité valide et d'une webcam (ordinateur ou smartphone) pour la reconnaissance faciale. Ces écrans n'ont pas été relevés : suivez le parcours affiché.",
      confirme: true,
      requis: [],
      statutApres: 'compte-cree',
    },
    {
      id: 'attacher-prestataire',
      titre: "Attacher l'organisme au compte (« Attacher un Prestataire »)",
      acteur: 'humain',
      description:
        "Une fois connecté, cliquez sur « Attacher un Prestataire », saisissez le SIREN de l'organisme et suivez le parcours. Des éléments supplémentaires de vérification peuvent être demandés. Quand l'espace prestataire fonctionne, passez le statut à « actif ».",
      confirme: true,
      requis: ['organisme.siren'],
      statutApres: 'rattachement-demande',
    },
  ],
};

export default atlas;
