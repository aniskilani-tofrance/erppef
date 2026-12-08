// Portage à l'identique de src/opco/opco2i.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// OPCO 2i : la demande de création de compte commence par un CAPTCHA.
// Seuls le portail et le bouton « Je crée mon compte » ont été relevés à l'écran (reconnaissance.json, clé « opco2i »).
// Tout ce qui suit le CAPTCHA vient d'un guide de mars 2023 et n'est pas confirmé.

import type { Adaptateur } from "../types";

const AIDE = 'https://opco2i-projets.atlassian.net/servicedesk/customer/portals';

const opco2i: Adaptateur = {
  id: 'opco2i',
  nom: 'OPCO 2i',
  groupe: 'en-ligne',
  portail: { nom: 'Mon Compte 2i', url: 'https://portail.opco2i.fr/' },
  resume:
    "Seul le début du parcours a été vu à l'écran : sur le portail, le bouton « Je crée mon compte » ouvre une demande de création de compte qui commence par un CAPTCHA, à passer soi-même. Non confirmé (guide de mars 2023) : la demande de création de la société, puis la validation manuelle par OPCO 2i.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://portail.opco2i.fr/',
    limites:
      "Tout le formulaire situé après le CAPTCHA n'a pas été vu. Seul le début du parcours a été vu à l'écran : le bouton « Je crée mon compte » ouvre une fenêtre qui commence par un CAPTCHA. La suite (demande de création de la société, validation du premier compte administrateur, e-mail de confirmation) vient d'un guide de mars 2023, non confirmé : https://www.opco2i.fr/wp-content/uploads/2023/03/mon-compte-2i-creation-de-compte.pdf. Délai de validation inconnu.",
  },
  contacts: { formulaire: AIDE },
  applicable() {
    return { oui: true, raison: '' };
  },
  etapes: [
    {
      id: 'ouvrir-demande',
      titre: 'Ouvrir la demande de création de compte',
      acteur: 'outil',
      description:
        "L'outil ouvre le portail et clique sur « Je crée mon compte », ce qui affiche la fenêtre « Demande de création de compte ». Elle commence par un CAPTCHA : l'outil s'arrête là et ne remplit aucun champ. S'il ne peut pas cliquer ce bouton sans risque (bouton placé dans un formulaire, par exemple), il vous le laisse et le signale dans la page.",
      confirme: true,
      requis: [],
      statutApres: 'en-cours',
      formulaire: {
        url: 'https://portail.opco2i.fr/',
        hotesAutorises: ['portail.opco2i.fr'],
        captcha: true,
        declencheur: { role: 'button', nom: 'Je crée mon compte' },
        champs: [],
        aFaireParVous: [
          "Si la fenêtre « Demande de création de compte » ne s'est pas ouverte, cliquer vous-même sur « Je crée mon compte »",
          'Passer vous-même le CAPTCHA « Je ne suis pas un robot »',
          'Cliquer sur « Poursuivre »',
          "Remplir vous-même la suite de la demande : ce formulaire n'a pas été relevé",
        ],
      },
    },
    {
      id: 'remplir-demande',
      titre: 'Remplir et envoyer la demande de création de la société',
      acteur: 'humain',
      description:
        "D'après un guide de mars 2023, non confirmé : après le CAPTCHA, vous demandez la création de votre société et du premier compte administrateur. Le formulaire n'a pas été relevé : ayez sous la main le SIRET, le numéro de déclaration d'activité et vos coordonnées.",
      confirme: false,
      requis: [],
      statutApres: 'attente-validation',
    },
    {
      id: 'attendre-validation',
      titre: 'Attendre la validation par OPCO 2i',
      acteur: 'opco',
      description:
        "D'après le même guide, non confirmé : OPCO 2i valide à la main le premier compte administrateur, puis envoie un e-mail de confirmation. Notez cette étape faite quand votre accès à Mon Compte 2i fonctionne.",
      confirme: false,
      requis: [],
      statutApres: 'actif',
      attente: {
        delaiJours: 10,
        relance: `Sans e-mail de confirmation : vérifiez vos courriers indésirables, puis passez par le portail d'aide d'OPCO 2i, ${AIDE}. Le seuil de 10 jours est un repère fixé par l'outil : le délai de validation n'est pas connu.`,
      },
    },
  ],
};

export default opco2i;
