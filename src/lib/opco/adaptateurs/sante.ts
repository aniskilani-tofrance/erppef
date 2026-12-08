// Portage à l'identique de src/opco/sante.js de l'outil opco-parleremploi (contenu vérifié à l'écran : ne rien reformuler).
// OPCO Santé : pas de compte pour un organisme de formation continue (référencement par marchés publics).
// La plateforme en ligne est dédiée aux CFA, pour les contrats d'apprentissage (reconnaissance.json, clé « sante »).
// Son formulaire n'a pas été relevé : aucun remplissage assisté.

import type { Adaptateur, ProfilLu } from "../types";

const PLATEFORME_CFA = 'https://plateformeof.opco-sante.fr';

const sante: Adaptateur = {
  id: 'sante',
  nom: 'OPCO Santé',
  groupe: 'aucun',
  portail: { nom: 'Plateforme dédiée aux CFA', url: PLATEFORME_CFA },
  resume:
    "Pas de compte pour un organisme de formation continue : être certifié Qualiopi et répondre aux marchés publics de l'OPCO Santé. La plateforme en ligne est réservée aux CFA.",
  preuve: {
    niveau: 'ecran',
    date: '2026-12-02',
    source: 'https://www.opco-sante.fr/prestataire/comment-l-opco-sante-vous-accompagne/',
    limites:
      "Le formulaire de la plateforme dédiée aux CFA (SIRET, e-mail, mot de passe) n'a pas été relevé. La règle de référencement, elle, a été lue à l'écran.",
  },
  contacts: { telephone: '04 13 68 00 15', email: 'centrerelationclient@opco-sante.fr' },
  applicable(profil?: ProfilLu) {
    if (profil?.organisme?.activites?.apprentissage === true) {
      return { oui: true, raison: '' };
    }
    return {
      oui: false,
      raison:
        "Pas de compte à créer pour un organisme de formation continue : le référencement passe par les marchés publics de l'OPCO Santé (achatpublic.com, BOAMP, site de l'OPCO), à condition d'être certifié Qualiopi. La plateforme en ligne est dédiée aux CFA, pour les contrats d'apprentissage.",
    };
  },
  etapes: [
    {
      id: 'inscrire-cfa',
      titre: "S'inscrire sur la plateforme dédiée aux CFA",
      acteur: 'humain',
      description: `Uniquement pour une activité d'apprentissage : la plateforme ${PLATEFORME_CFA} demande le SIRET, un e-mail et un mot de passe. Son formulaire n'a pas été relevé : l'outil ne remplit rien, vous faites l'inscription vous-même.`,
      confirme: false,
      requis: ['organisme.siret', 'contact.email'],
      statutApres: 'en-cours',
    },
  ],
};

export default sante;
