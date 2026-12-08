import type { AppRole } from "@/lib/auth";
import type { ModuleKey } from "@/lib/modules";

// Journal des mises à jour de l'ERP, écrit pour l'équipe (pas pour les développeurs).
// RÈGLE : chaque livraison en production = une entrée ici + la ou les leçons de la
// Formation mises à jour. Le cron du matin envoie alors l'email « Quoi de neuf » à
// chaque membre de l'équipe (formateurs, coordination, admin) selon son rôle ; la page
// Formation affiche les mêmes nouveautés avec le lien vers la leçon.

export type UpdateItem = {
  text: string;
  roles: AppRole[]; // qui est concerné (l'email et la page filtrent par rôle)
};

export type AppUpdate = {
  id: string; // stable, jamais réutilisé : sert à savoir si l'email est parti
  date: string; // YYYY-MM-DD (date de mise en production)
  // Module concerné : l'entrée n'est ni affichée ni envoyée à une personne à qui ce
  // module a été retiré (Paramètres → Utilisateurs).
  module?: ModuleKey;
  title: string;
  summary: string; // une phrase, en français simple
  items: UpdateItem[];
  training: { moduleId: string; lessonId: string; label: string }[]; // où l'apprendre
};

const TEAM: AppRole[] = ["admin", "coordinator"];
const ALL: AppRole[] = ["admin", "coordinator", "trainer"];
const LEADS: AppRole[] = ["admin", "coordinator", "setter"]; // le mini-CRM des leads restaurateurs

export const APP_UPDATES: AppUpdate[] = [
  {
    id: "2026-12-08-module-opco",
    date: "2026-12-08",
    title: "Module OPCO : nos comptes prestataire auprès des 11 OPCO, pas à pas",
    summary: "Un nouveau menu « OPCO » donne, pour chacun des 11 OPCO, la prochaine étape, qui agit, ce qui manque et le message prêt à envoyer ; une extension Chrome préremplit leurs formulaires.",
    items: [
      { text: "Menu « OPCO » → « Profil » : saisissez le SIRET puis « Préremplir depuis le SIRET » ; complétez le NDA, Qualiopi, le représentant légal et le contact (e-mail nominatif). La jauge indique ce qu'il manque.", roles: TEAM },
      { text: "« Tableau de bord » : une carte par OPCO, dans l'ordre conseillé, avec son statut, sa prochaine étape et un seul bouton pour avancer. Les relances dues sont signalées en rouge.", roles: TEAM },
      { text: "Fiche d'un OPCO : le message de demande prêt à copier ou à ouvrir dans votre messagerie, « Marquer comme fait » après chaque étape, et « J'ai relancé » quand l'OPCO tarde à répondre.", roles: TEAM },
      { text: "Onglet « Extension Chrome » : installez l'extension, créez votre jeton (affiché une seule fois) et collez-le dans ses options. Elle ne saisit jamais de mot de passe, ne coche aucune case et n'envoie rien.", roles: TEAM },
    ],
    training: [{ moduleId: "c6-pilotage", lessonId: "opco", label: "Créer nos comptes auprès des OPCO" }],
  },
  {
    id: "2026-12-07-liste-attente-notes-appel",
    date: "2026-12-07",
    title: "Liste d'attente : notes, appel en un clic et fiche complète",
    summary: "Sur la liste d'attente, vous voyez sous chaque nom ses notes (disponibilités), son besoin et le dernier échange, vous l'appelez en touchant son numéro, et le crayon ouvre sa fiche.",
    items: [
      { text: "Apprenants → Admission → carte « Liste d'attente » : sous chaque nom, les notes de la fiche (c'est là qu'on écrit les disponibilités), le besoin et le dernier échange noté. Un texte long se déplie avec « lire tout ».", roles: TEAM },
      { text: "Touchez le numéro pour appeler (le téléphone compose tout seul) ; l'e-mail ouvre un message. WhatsApp et le carnet de contacts restent à côté.", roles: TEAM },
      { text: "Le crayon ouvre la fiche complète de la personne depuis toutes les listes de l'admission : complétez ses notes juste après l'appel.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-12-07-tableau-de-bord-financeur",
    date: "2026-12-07",
    title: "Tableau de bord par financeur, liste filtrée par cours et export tableur",
    summary: "Pour la Ville de Saint-Ouen (cours municipaux) ou tout autre financeur : la situation du jour en un écran, la liste de ses inscrits en un filtre, et un fichier Excel en un clic.",
    items: [
      { text: "Rapports → choisissez le financeur → onglet « Tableau de bord » : inscrits en cours, places libres, entrées et sorties du mois et depuis la rentrée, effectifs mois par mois, motifs de sortie, niveaux, quartiers, QPV. Le bilan habituel est dans l'onglet « Bilan de la période ».", roles: TEAM },
      { text: "Carte « Fiches à compléter » : les inscrits à qui il manque une information du bilan (quartier, QPV, date de naissance, situation…) ou dont la date de naissance semble fausse. Un clic sur le nom, puis le crayon.", roles: TEAM },
      { text: "Page Apprenants : nouveau filtre « Tous les cours » (un financeur ou un groupe, puis en cours ou sortis) et bouton « Exporter (tableur) » qui télécharge la liste affichée.", roles: TEAM },
      { text: "Fiche apprenant : le champ Quartier apparaît aussi quand la commune est écrite « St Ouen ». Une date de naissance invraisemblable (année mal tapée) est refusée.", roles: TEAM },
    ],
    training: [
      { moduleId: "c6-pilotage", lessonId: "bilans-financeurs", label: "Tableau de bord et bilan d'un financeur" },
      { moduleId: "c3-equipe", lessonId: "apprenants", label: "Apprenants : fiche, photo, import" },
    ],
  },
  {
    id: "2026-11-30-conges-validation-direction",
    date: "2026-11-30",
    title: "Congé, maladie, formation : toujours validés par la direction",
    summary: "Toute demande de congé, d'absence maladie ou de formation est maintenant à valider par la direction, quel que soit le contrat ; la direction reçoit un e-mail « À valider ».",
    items: [
      { text: "Menu « Congés » : congé, maladie et formation sont des demandes, pour tous les contrats (salarié, vacataire, prestataire, stagiaire, bénévole). Vous recevez la réponse par e-mail ; tant que c'est « À valider », vous pouvez retirer la demande.", roles: ALL },
      { text: "Seule la direction valide ou refuse ; la coordination voit « À valider par la direction » et prépare les remplacements. Une autre absence d'un non-salarié reste enregistrée directement.", roles: TEAM },
      { text: "Même règle quand l'absence est ajoutée depuis la fiche d'un formateur : saisie par la coordination ou la formatrice, elle part « À valider ». La base de données bloque toute validation qui ne vient pas de la direction.", roles: TEAM },
    ],
    training: [{ moduleId: "f3-reflexes", lessonId: "imprevus", label: "Les imprévus : absence, congé, retard" }],
  },
  {
    id: "2026-11-18-financements-recherche-automatique",
    module: "financements",
    date: "2026-11-18",
    title: "Financements : l'ERP cherche de nouveaux financements chaque nuit",
    summary: "Chaque nuit, une recherche sur le web repère des appels à projets, des fondations, du mécénat et des marchés publics qui correspondent à l'association, et les dépose dans « À trier ».",
    items: [
      { text: "Financements → « Ma semaine » : les nouveautés trouvées dans la nuit sont dans « À trier ». Chaque fiche donne la page officielle, pourquoi l'appel nous concerne et ce qui reste à vérifier.", roles: TEAM },
      { text: "Onglet « Veille » → « Recherche automatique » → « Réglages » : décrivez votre profil (public, territoire, actions) pour des trouvailles plus justes. « Chercher maintenant » lance une recherche tout de suite.", roles: TEAM },
      { text: "Un axe par jour (État, fondations, collectivités, marchés publics, mécénat, Europe). L'ERP écarte les liens morts et les appels déjà connus ; vérifiez toujours la page du financeur avant de décider.", roles: TEAM },
    ],
    training: [{ moduleId: "c6-pilotage", lessonId: "financements", label: "Suivre les financements" }],
  },
  {
    id: "2026-11-18-ruptures-de-parcours",
    date: "2026-11-18",
    title: "Abandons : motif obligatoire et registre des ruptures de parcours (Qualiopi)",
    summary: "Un abandon demande maintenant un motif ; la fiche du groupe montre les relances faites avant la sortie, et la page Qualité tient le registre des ruptures de parcours, exportable pour l'auditeur.",
    items: [
      { text: "Fiche du groupe → menu ⋯ → « Marquer en abandon » : choisissez le motif (emploi trouvé, autre formation, déménagement, santé, garde d'enfant, horaires, niveau, injoignable après relances, autre). Sous le nom : motif, absences de suite, relances avec leurs dates, dernière présence.", roles: TEAM },
      { text: "Après 3 absences de suite et 2 relances sans retour, l'ERP propose « passer en abandon ? » avec le motif « Injoignable après relances » déjà choisi.", roles: TEAM },
      { text: "Page Qualité → « Registre des ruptures de parcours » : abandons depuis le 1er septembre, motif, suivi avant la sortie, taux d'abandon par groupe ; « Exporter (tableur) » pour l'audit Qualiopi.", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "qualite", label: "Qualité (Qualiopi)" }, { moduleId: "c6-pilotage", lessonId: "groupes-niveau", label: "Groupes et sorties de parcours" }],
  },
  {
    id: "2026-11-13-annulation-previent-apprenants",
    date: "2026-11-13",
    title: "Séance annulée au dernier moment : les apprenants sont prévenus par e-mail",
    summary: "Si le rappel de la veille est déjà parti, annuler une séance envoie tout seul un e-mail « Cours annulé » aux inscrits ; un groupe annulé ne déclenche plus de rappels.",
    items: [
      { text: "Planning → séance → « Annuler la séance » : si le rappel de la veille est déjà parti (groupe avec rappels), les inscrits qui ont un e-mail reçoivent « Cours annulé — ne venez pas », noté dans leur carnet. Le message de confirmation dit combien ont été prévenus.", roles: TEAM },
      { text: "Pensez au WhatsApp pour ceux qui n'ont pas d'e-mail. Un groupe passé en « Annulé » ou « Terminé » ne déclenche plus aucun rappel, même s'il lui reste des séances prévues.", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "ajustements", label: "Ajuster le planning" }],
  },
  {
    id: "2026-11-18-modules-retires",
    date: "2026-11-18",
    title: "Utilisateurs : retirer un module à une personne",
    summary: "En plus des rôles, l'administration peut retirer à une personne précise les modules Financements, Leads resto, Prospection ou Candidats POEI.",
    items: [
      { text: "Paramètres → Utilisateurs → menu ⋯ de la personne → « Modules retirés… » : cochez, enregistrez. Le module disparaît de son menu, ses pages et ses données lui sont refusées, et elle n'en reçoit plus les e-mails.", roles: ["admin"] },
      { text: "Un repère orange « N modules retirés » signale les comptes concernés. Pour rendre l'accès, décochez.", roles: ["admin"] },
    ],
    training: [{ moduleId: "c1-tour-proprietaire", lessonId: "roles", label: "Les rôles" }],
  },
  {
    id: "2026-11-18-financements-atelier",
    module: "financements",
    date: "2026-11-18",
    title: "Financements : l'atelier de rédaction, pour écrire un dossier sans copier-coller",
    summary: "Chaque dossier a son atelier : les rubriques du formulaire du financeur dans l'ordre, un compteur de caractères, un bouton « Copier » par rubrique, une bibliothèque de textes, les chiffres de l'ERP et l'IA pour une première version.",
    items: [
      { text: "Fiche d'un dossier → « Atelier de rédaction » : choisissez le modèle (Dauphin, Cerfa 12156, Région, fondation), écrivez dans chaque rubrique — le texte s'enregistre tout seul — puis « Copier » et collez dans le portail.", roles: TEAM },
      { text: "« Écrire avec l'IA » propose un texte à partir de vos textes, des critères de l'appel et des totaux de l'ERP. Vous relisez, puis « Remplacer », « Ajouter à la suite » ou « Abandonner ». Le texte d'avant est toujours gardé.", roles: TEAM },
      { text: "Onglet « Bibliothèque » : la présentation de l'association, vos actions, vos réponses déjà acceptées, saisies une fois. « Insérer » les place dans une rubrique, avec les chiffres de l'ERP si besoin.", roles: TEAM },
      { text: "« Exporter en Word » produit le dossier à la charte, pour la relecture et le Drive. Aucun nom d'apprenant ne part à l'IA ni dans un dossier.", roles: TEAM },
    ],
    training: [{ moduleId: "c6-pilotage", lessonId: "atelier-ecriture", label: "Écrire un dossier dans l'atelier" }],
  },
  {
    id: "2026-11-18-financements",
    module: "financements",
    date: "2026-11-18",
    title: "Nouveau menu « Financements » : veille, dossiers, échéances et financeurs au même endroit",
    summary: "Les appels à projets, les dossiers de subvention, leurs échéances et les fiches des financeurs sont réunis dans le menu « Financements ». Il remplace le mail de veille du lundi et les tableaux de suivi.",
    items: [
      { text: "Financements → « Ma semaine » : les échéances des 30 prochains jours (rouge à moins de 15 jours), les nouveautés de la veille « À trier » et vos prochaines étapes. À ouvrir au début de la réunion du lundi.", roles: TEAM },
      { text: "« Veille » : « Ajouter » une opportunité (le titre suffit), puis « Créer le dossier » : il s'ouvre déjà rempli. « Dossiers » : glissez la carte d'une colonne à l'autre, de « On y va » à « Bilan rendu ».", roles: TEAM },
      { text: "« Calendrier » : dépôts, bilans, versements, rendez-vous. Un e-mail vous prévient 30, 15 et 3 jours avant ; cochez l'échéance quand elle est faite.", roles: TEAM },
      { text: "« Financeurs » : portail, numéros de dossier, règles habituelles et contacts professionnels de chaque financeur. Les dossiers Word restent dans le Drive ; aucune donnée d'apprenant dans ce module.", roles: TEAM },
    ],
    training: [{ moduleId: "c6-pilotage", lessonId: "financements", label: "Suivre les financements" }],
  },
  {
    id: "2026-11-08-liste-attente-google-sheet",
    date: "2026-11-08",
    title: "Liste d'attente : un Google Sheet mis à jour chaque lundi",
    summary: "La carte « Liste d'attente » peut être reliée à un Google Sheet : l'ERP réécrit chaque lundi matin l'onglet « Liste d'attente (ERP) », et « Mettre à jour le Google Sheet » le fait tout de suite.",
    items: [
      { text: "Apprenants → Admission → carte « Liste d'attente » → « Relier un Google Sheet » : partage « Limité », le compte de l'ERP en Éditeur, puis le lien. L'onglet « Liste d'attente (ERP) » est créé et réécrit chaque lundi matin.", roles: TEAM },
      { text: "N'écrivez rien dans l'onglet de l'ERP : vos notes vont dans un autre onglet du même Sheet. Les motifs se corrigent dans l'ERP (« Noter un contact »).", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-11-08-prospection-api-lemlist",
    module: "prospection",
    date: "2026-11-08",
    title: "Prospection : la liste des restaurants à appeler, et lemlist branché sur l'ERP",
    summary: "Les restaurants de la prospection POEI arrivent dans « Prospection », sans doublon, et les réponses de lemlist (intéressé, RDV, pas intéressé, STOP) se notent toutes seules dans l'ERP.",
    items: [
      { text: "Menu « Prospection » : la liste « POEI resto — prospection sortante nov. 2026 » est prête. « Appeler » donne un restaurant à la fois, avec la fiche Google et le contact dans les notes. Appels entre 14 h 30 et 17 h 30.", roles: LEADS },
      { text: "lemlist écrit dans l'ERP : une réponse ou un « intéressé » crée le lead à classer le jour même ; un RDV pris passe le lead « RDV pris » ; « pas intéressé » ou STOP met fin au suivi. Rien n'est envoyé automatiquement à ces restaurants.", roles: LEADS },
      { text: "Les agents Claude du QG peuvent lire et créer des leads et des prospects par une API protégée, sans jamais voir la clé de la base.", roles: TEAM },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "prospection", label: "Prospection : appeler la liste et suivre lemlist" }],
  },
  {
    id: "2026-11-08-liste-attente-tableur",
    date: "2026-11-08",
    title: "Liste d'attente : export vers Google Sheets ou Excel",
    summary: "Admission → carte « Liste d'attente » → « Exporter (tableur) » : la liste d'attente dans un fichier, dans l'ordre d'arrivée, avec le motif et le dernier contact.",
    items: [
      { text: "Apprenants → Admission → carte « Liste d'attente — à reproposer » → « Exporter (tableur) ». Colonnes : rang, N°, prénom, nom, téléphone, e-mail, niveau évalué, date d'arrivée, motif de l'attente, dernier contact, provenance.", roles: TEAM },
      { text: "Google Sheets : Fichier → Importer → Importer le fichier. Excel : double-clic. C'est une photo du moment : réexportez pour une liste à jour. Données personnelles : à garder dans l'équipe.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-11-02-documents-signes-en-classe",
    date: "2026-11-02",
    title: "Adhésion, contrat et règlement : signés en classe, comme l'émargement",
    summary: "Après la lecture des documents en classe, la feuille d'émargement qui circule a un bouton « Documents à signer » : chacun touche son nom, coche, signe au doigt et passe le téléphone.",
    items: [
      { text: "Cours PEF et ateliers : lisez les trois documents au groupe, ouvrez l'émargement de la séance, puis touchez « Documents à signer » en haut de la feuille qui circule. La liste des inscrits qui doivent encore signer s'affiche.", roles: ALL },
      { text: "Chacun touche son nom, coche chaque document (« Relire le texte » s'il le souhaite), signe au doigt, puis « Personne suivante ». Ceux qui ont tout signé sont grisés. Le PDF signé va dans le dossier de chacun, comme avant.", roles: ALL },
      { text: "Même lien que l'émargement, valable tant que la feuille est ouverte. La carte d'émargement de la séance a aussi le bouton « Documents à signer ». Pour une personne seule, la fiche du groupe garde « Faire signer ici » et « Lien WhatsApp ».", roles: ALL },
    ],
    training: [{ moduleId: "f2-emargement", lessonId: "ouvrir", label: "Ouvrir la feuille et faire signer" }],
  },
  {
    id: "2026-11-02-inviter-groupe-whatsapp",
    date: "2026-11-02",
    title: "Groupe WhatsApp de la classe : inviter tous les inscrits, un par un",
    summary: "Sur la fiche du groupe, « Inviter tout le groupe » envoie le lien du groupe WhatsApp à chaque inscrit : un toucher par personne, sur WhatsApp ou par SMS, et chaque invitation est notée.",
    items: [
      { text: "Fiche du groupe → carte « Groupe WhatsApp de la classe » → « Inviter tout le groupe » : la liste des inscrits, sans ceux qui ont refusé le groupe. « WhatsApp au suivant » ouvre WhatsApp avec le message et le lien : on appuie sur Envoyer, on revient, on passe au suivant.", roles: TEAM },
      { text: "« SMS au suivant » envoie un message court avec le lien, depuis le téléphone (gratuit). Ceux qui ont déjà reçu l'invitation sont décochés ; chaque envoi est noté au journal de la personne.", roles: TEAM },
      { text: "Le texte de l'invitation se modifie dans Apprenants → Admission → « Messages » → « Invitation au groupe WhatsApp de la classe ».", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "groupe-whatsapp", label: "Le groupe WhatsApp de la classe" }],
  },
  {
    id: "2026-11-01-adhesion-contrat-reglement",
    date: "2026-11-01",
    title: "Cours PEF et ateliers : adhésion, contrat de formation et règlement intérieur signés au doigt",
    summary: "Chaque inscrit des cours PEF et des ateliers lit et signe au doigt le bulletin d'adhésion (40 € par an), le contrat de formation et le règlement intérieur, sur la tablette ou chez lui avec un lien WhatsApp ; le PDF signé va dans son dossier.",
    items: [
      { text: "Fiche groupe → nouvelle carte « Adhésion, contrat et règlement intérieur » (cours PEF A1, A2 et ateliers bénévoles seulement, jamais les cours municipaux) : pour chaque inscrit, Adhésion / Contrat / Règlement « signé le JJ/MM » ou « à signer », et en tête qui n'a pas encore signé.", roles: ALL },
      { text: "« Faire signer ici » ouvre la page de signature de la personne sur la tablette : elle lit chaque document en gros caractères, coche « J'ai lu », signe une fois au doigt. « Lien WhatsApp » prépare un lien personnel (30 jours) avec le message prérempli : elle signe chez elle et télécharge sa copie.", roles: ALL },
      { text: "Un PDF signé et horodaté par document (texte lu, case cochée, signature, date, sur place ou à distance, IP et appareil) est rangé dans le dossier privé de l'apprenant ; clic sur une pastille verte pour l'ouvrir. La fiche apprenant a le même bloc.", roles: TEAM },
      { text: "Cotisation : « Cotisation payée » → montant (40 € par défaut), date, mode (espèces, chèque, virement, carte, HelloAsso) ; reçu PDF en un clic ; la carte du groupe compte les cotisations non payées de l'année (1er septembre → 31 août). À encaisser après le délai pour changer d'avis (10 jours, 14 jours si signé par le lien).", roles: TEAM },
      { text: "Formatrices : dans vos groupes, vous voyez qui a signé et vous pouvez faire signer sur la tablette ou par le lien. La cotisation et les PDF restent à la coordination.", roles: ["trainer"] },
      { text: "Les textes ont une version : un texte modifié est à re-signer. Nouveau modèle de message « Documents à signer » dans Admission → « Messages ». Migration 0059 à appliquer avant la mise en ligne.", roles: TEAM },
      { text: "La signature du président et le cachet de l'association sont imprimés tout seuls sur ces documents, sur le reçu de cotisation et sur l'attestation d'entrée en formation : plus rien à signer ni à tamponner à la main.", roles: TEAM },
    ],
    training: [
      { moduleId: "c3-equipe", lessonId: "apprenants", label: "Apprenants : fiche, photo, import" },
      { moduleId: "f2-emargement", lessonId: "ouvrir", label: "Ouvrir la feuille et faire signer" },
    ],
  },
  {
    id: "2026-10-28-reunion-lien-sms",
    date: "2026-10-28",
    title: "Réunion d'information : envoyer le lien par SMS, gratuitement",
    summary: "Pour les convoqués qui n'ont pas WhatsApp : la file d'envoi du lien a maintenant un bouton « SMS », qui part du téléphone de l'association avec un message court.",
    items: [
      { text: "Carte « Inscription par lien » → « Envoyer aux convoqués, un par un » : à côté de « WhatsApp au suivant », « SMS au suivant » ouvre l'application Messages du téléphone avec le numéro et un message court (dates au choix, test oral, lien). Vous appuyez sur Envoyer, vous revenez, vous passez au suivant. Chaque ligne a aussi ses deux boutons « WhatsApp » et « SMS ».", roles: TEAM },
      { text: "Gratuit : le SMS part de votre téléphone, c'est votre forfait qui paie (SMS illimités). Ouvrez la page de la réunion sur le téléphone : sur un ordinateur, le bouton « SMS » reste grisé (sauf un Mac relié à l'iPhone).", roles: TEAM },
      { text: "Chaque SMS est noté au journal (« Lien d'inscription à la réunion envoyé (SMS) ») et la convocation passe « Envoyée · SMS ». Une personne qui a reçu le lien par SMS ou par WhatsApp depuis moins de 14 jours est décochée. Le texte du SMS s'affiche sur la carte, avec « Copier le SMS ».", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-26-reunion-inscription-lien",
    date: "2026-10-26",
    title: "Réunion d'information : inscription par un lien, avec un nombre maximum de places",
    summary: "Créez une réunion avec ses places maximum : un lien à envoyer sur WhatsApp, et chaque personne s'inscrit seule en 2 minutes, jusqu'à la dernière place.",
    items: [
      { text: "« Nouvelle réunion » (ou « Modifier ») : « Places maximum (apprenants) », « Inscription en ligne par lien » et « Test oral individuel inclus ». Le nombre maximum de places est obligatoire pour ouvrir le lien.", roles: TEAM },
      { text: "Page de la réunion → carte « Inscription par lien » : état (Ouverte, Complète, Fermée), places prises, lien à copier et message WhatsApp prêt avec la date, le lieu et le test oral. « Fermer l'inscription » arrête le lien ; il se ferme aussi tout seul au début de la réunion.", roles: TEAM },
      { text: "La personne remplit le formulaire court (français facile, anglais ou arabe) et est inscrite d'office : « Confirmée » dans les convoqués (« inscrit(e) par le lien »), statut « Convoqué », une ligne au journal. Elle voit la date, le lieu, le test oral annoncé et peut l'ajouter à son agenda.", roles: TEAM },
      { text: "Réunion complète : la page dit « Complet » mais garde le numéro, et la fiche arrive dans « À contacter » avec la note « à prévenir pour la prochaine réunion ». La dernière place ne peut jamais être prise par deux personnes à la fois.", roles: TEAM },
      { text: "Heure de convocation propre à chaque personne : une horloge sur sa ligne, ou « Espacer les heures » (première heure + minutes par personne) pour échelonner le test oral. Elle part dans le message WhatsApp, l'email et le rappel de la veille.", roles: TEAM },
      { text: "Plusieurs dates ou heures sur le même lien : « Ajouter un créneau » sur la page de la réunion. La page du lien demande « Quel jour ? » et inscrit la personne au créneau choisi (chacun a ses places maximum).", roles: TEAM },
      { text: "Test de niveau dans la convocation et le rappel : pour chaque convoqué qui ne l'a pas fait, SON lien personnel est ajouté, créé pour sa fiche (le résultat remplit le niveau de la bonne personne). « Préparer les tests de niveau » pour les convoqués d'avant ; l'écran de confirmation du lien le propose aussi.", roles: TEAM },
      { text: "Sur chaque ligne de la réunion, à côté de « test de niveau : à faire », un bouton « Copier le lien » copie le lien personnel de la personne : pratique pour celles convoquées avant aujourd'hui, dont le message ne contenait pas encore le lien.", roles: TEAM },
      { text: "Inscription par le lien : sur l'écran de fin, le test de niveau arrive en premier, juste sous « Vous êtes inscrit(e) ! », avant la date, le lieu et l'agenda.", roles: TEAM },
      { text: "Premier inscrit, premier servi : seules les personnes confirmées prennent une place ; une convocation sans réponse ne réserve rien. Convoquez un gros lot, envoyez le lien : les premiers inscrits ont la place, les suivants voient « Complet ». Une seule place par personne sur un même lien.", roles: TEAM },
      { text: "Gros lot : sur la carte « Inscription par lien », « Envoyer aux convoqués, un par un » envoie le message du lien à chaque convoqué qui n'a pas encore de place (un toucher par personne sur WhatsApp, noté au journal), sans les déjà inscrits. Le message liste toutes les sessions au choix.", roles: TEAM },
      { text: "Accueil échelonné : « une arrivée toutes les 10 minutes, 3 personnes en même temps » (3 accueillants = 6 par accueillant, 18 par heure). Chaque inscrit par le lien reçoit sa propre heure (« Votre heure : 17h20 »), reprise dans la convocation et le rappel ; le formulaire calcule la dernière arrivée et les places. « Espacer les heures » gagne « en même temps » et « confirmés seulement ».", roles: TEAM },
      { text: "Plusieurs créneaux : « Ouvrir / Fermer l'inscription » agit sur tous les créneaux du lien, un créneau ajouté à un lien ouvert est ouvert d'office, et chaque créneau affiche « proposé », « complet », « fermé » ou « passé ». Tout lien d'un créneau propose maintenant tous les créneaux.", roles: TEAM },
      { text: "Le modèle de message « Lien d'inscription à une réunion d'information » se retouche dans « Messages » ; les modèles « Convocation » et « Rappel » gagnent la ligne {test_avant}. Migration 0056 à appliquer avant d'ouvrir un lien.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-26-changer-formateur",
    date: "2026-10-26",
    title: "Changer le formateur d'un groupe en un clic",
    summary: "Fiche du groupe → « Changer de formateur » : une autre personne anime toutes les séances à venir, sans les reprendre une par une dans le Planning.",
    items: [
      { text: "Carte « Formateur » de la fiche du groupe : bouton « Changer de formateur » (« Choisir un formateur » pour un groupe « Non affecté »). Vous choisissez la personne (salariés, vacataires, stagiaires, bénévoles) et la date d'effet, aujourd'hui par défaut.", roles: TEAM },
      { text: "Avant de valider, l'aperçu dit tout : « 12 séances confiées à Anne, 2 restent à régler : … ». Une séance où la personne a déjà un cours ou un congé n'est pas confiée : elle garde son formateur actuel, à régler dans le Planning. Plafond d'heures dépassé ou créneau hors disponibilités : simple avertissement.", roles: TEAM },
      { text: "Les séances passées, annulées ou à feuille clôturée ne bougent jamais. Si la personne co-animait le groupe, elle quitte la co-animation. Le changement est noté dans les notes du groupe et s'affiche sous le nom du formateur.", roles: TEAM },
      { text: "La nouvelle personne reçoit un email (groupe, jours, horaires, date d'effet, lieu), l'ancienne aussi. Ma journée, le Planning et l'émargement changent tout de suite ; les agendas Google à la synchronisation de la nuit.", roles: TEAM },
    ],
    training: [
      { moduleId: "c5-vie-quotidienne", lessonId: "ajustements", label: "Ajustements quotidiens" },
      { moduleId: "c4-groupes", lessonId: "revue", label: "Lire la proposition avant de valider" },
    ],
  },
  {
    id: "2026-10-26-absence-excusee",
    date: "2026-10-26",
    title: "Émargement : le statut « Excusé » pour une absence prévenue",
    summary: "Une personne a prévenu de son absence ? Posez « Excusé » sur sa ligne : elle n'est plus relancée, et les bilans montrent ces absences à part.",
    items: [
      { text: "Sur la feuille d'émargement, un 4e bouton bleu « Excusé » à côté de Présent, Retard et Absent. Un motif facultatif s'ouvre (rendez-vous médical, préfecture, enfant malade…), puis « Valider « Excusé » ». À la clôture, une ligne « Excusé » reste « Excusé ».", roles: ALL },
      { text: "Une absence excusée n'apparaît jamais dans « Absents à relancer », n'allonge pas une série d'absences et ne déclenche pas d'alerte de décrochage. Pour les heures, c'est une absence (heures non réalisées), montrée à part : « dont X absences justifiées ».", roles: ALL },
      { text: "Feuille déjà clôturée : l'admin et la coordination passent une ligne « Absent » en « Excusé » (et inversement) sans rouvrir la feuille, depuis la feuille ou depuis « Absents à relancer » → « Excuser ». Signatures, heures et clôture ne bougent pas ; la ligne garde « excusé le JJ/MM par Prénom ». Jamais sur une ligne présente : il faut rouvrir la feuille.", roles: TEAM },
      { text: "Bilans : page Rapports, bilan PDF et CSV financeur, export d'assiduité du groupe, email hebdomadaire au financeur et feuille PDF indiquent les absences justifiées à part. Le motif n'apparaît jamais dans ce qui part au financeur. Pas de rattrapage automatique des anciennes absences.", roles: TEAM },
    ],
    training: [
      { moduleId: "f2-emargement", lessonId: "cas-particuliers", label: "Retards, absents, excusés, erreurs" },
      { moduleId: "c5-vie-quotidienne", lessonId: "qualite", label: "Assiduité et audit Qualiopi" },
    ],
  },
  {
    id: "2026-10-26-envoi-groupe-test",
    date: "2026-10-26",
    title: "Envoyer le test de niveau à toutes les nouvelles demandes, à la suite",
    summary: "Onglet Admission → « Envoyer le test » : tous les « À contacter » et « Contacté » sans test fait reçoivent leur lien, un toucher par personne sur WhatsApp.",
    items: [
      { text: "Le bouton prépare la liste (ordre d'arrivée) et crée les liens de test manquants. Sont exclus : test déjà fait, niveau déjà connu. Sans numéro WhatsApp : affiché, non cochable.", roles: TEAM },
      { text: "« Envoyer au suivant » ouvre WhatsApp avec le message « Invitation au test de niveau » et le lien personnel : appuyez sur Envoyer, revenez, passez au suivant. Chaque envoi est noté au journal et la personne passe « Contacté ».", roles: TEAM },
      { text: "Une personne déjà invitée depuis moins de 14 jours est signalée et décochée, pour ne pas envoyer deux fois.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-23-meta-api-conversions",
    module: "leads",
    date: "2026-10-23",
    title: "Meta apprend quels restaurateurs se qualifient vraiment",
    summary: "L'ERP signale à Meta les leads reçus, qualifiés et ceux qui prennent rendez-vous : la publicité peut chercher des restaurateurs qui avancent, pas seulement des formulaires remplis.",
    items: [
      { text: "Trois signaux partent tout seuls vers Meta (API Conversions) : « Lead » à la réception du formulaire, « Lead qualifié » quand la fiche passe « Qualifié » ou « RDV pris », « RDV pris » quand le rendez-vous est posé (bouton, statut ou Calendly de direction). Une seule fois chacun par fiche.", roles: LEADS },
      { text: "Seulement pour les restaurateurs qui ont coché « J'accepte d'être recontacté » sur la landing. Rien pour une fiche saisie à la main, « Terrain » ou du bac à sable. Le journal de la fiche note « Signal … transmis à Meta ».", roles: LEADS },
      { text: "Aucune donnée en clair : e-mail, téléphone, prénom, nom, ville et code postal partent hachés. Inactif tant que le jeton Meta n'est pas posé sur Vercel ; une panne de Meta ne bloque jamais l'ERP.", roles: TEAM },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-10-23-alerte-sms-setter",
    module: "leads",
    date: "2026-10-23",
    title: "Un SMS au setter à chaque nouveau lead restaurateur",
    summary: "Dès qu'un restaurateur laisse ses coordonnées, le setter reçoit un SMS sur son téléphone avec le restaurant, le contact, le numéro et le lien de la fiche : rappeler sous 15 minutes.",
    items: [
      { text: "Le SMS arrive dans la minute : « Nouveau lead POEI : restaurant (ville), contact téléphone. Rappelle sous 15 min. » suivi du lien de la fiche. L'e-mail de notification continue de partir.", roles: LEADS },
      { text: "Il part au « Téléphone du setter » des Réglages, jamais au restaurateur, une seule fois par lead. Rien pour une fiche saisie à la main, une fiche « Terrain » ni un doublon. Le journal de la fiche note « Alerte SMS envoyée au setter ».", roles: LEADS },
      { text: "Leads → Réglages → « Alerte SMS au setter à chaque nouveau lead » : activée par défaut, indépendante de l'interrupteur des envois automatiques au prospect.", roles: TEAM },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "journee", label: "Ma journée de setter" }],
  },
  {
    id: "2026-10-23-test-positionnement-v2",
    date: "2026-10-23",
    title: "Nouveau test de positionnement : plus court, adapté à chacun",
    summary: "Le test de positionnement passe à la version faite pour ToFrance : environ 30 minutes, des questions qui s'adaptent aux réponses, l'oral au micro du téléphone, et un niveau par compétence pour l'équipe.",
    items: [
      { text: "Le test s'adapte : chacun ne passe que les questions utiles à son niveau. Environ 30 minutes, moins pour une personne qui ne lit pas encore. 95 questions en tout, de Pré-alpha à B2.", roles: TEAM },
      { text: "Pour parler, la personne touche 🎤 : le téléphone écrit ce qu'elle dit, et ce texte est noté. Aucun enregistrement n'est gardé. Sans micro possible (Firefox, navigateur de WhatsApp, micro refusé), elle écrit sa réponse. Votre entretien oral reste indispensable.", roles: TEAM },
      { text: "Consignes dans la langue de la personne (10 langues). Le lien donné à la fin du formulaire d'inscription s'ouvre dans la langue du formulaire (anglais, arabe). Les questions restent en français.", roles: TEAM },
      { text: "À la fin, la personne voit seulement « Merci ! Votre test est enregistré. Nous vous contactons dès que possible. » et le numéro de l'association. Elle ne voit aucun niveau.", roles: TEAM },
      { text: "Pour vous : le « Niveau évalué » se remplit tout seul. Le bouton « Détail » (colonne Test de positionnement) donne le niveau par compétence, le palier « lire et écrire » et le profil (par ex. oral plus avancé que l'écrit). Même détail sur la fiche (Parcours d'admission) et dans le dossier d'entrée PDF. Toujours à confirmer par un formateur.", roles: TEAM },
      { text: "Lecture pas encore acquise : le test continue quand même (il ne s'arrête que si la personne ne reconnaît pas les lettres). Le niveau devient l'étape de lecture avec le niveau à l'oral, par exemple « Alpha avancé · oral B1 » dans le détail ; la fiche reçoit « Alpha avancé ».", roles: TEAM },
      { text: "La personne peut s'arrêter et reprendre plus tard avec le même lien. Les tests de mi-parcours et de fin de formation ne changent pas.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "positionnement", label: "Le test de positionnement" }],
  },
  {
    id: "2026-10-22-poei-sans-plonge",
    module: "candidats_poei",
    date: "2026-10-22",
    title: "POEI restauration : la salle et la cuisine, pas la plonge",
    summary: "La POEI ne s'applique pas aux postes de plonge : la fiche candidat et les exemples de l'ERP ne la proposent plus.",
    items: [
      { text: "Fiche candidat POEI, question 4 (poste visé) : salle, cuisine ou polyvalent. On ne qualifie ni ne présente personne pour un poste de plongeur.", roles: LEADS },
      { text: "Fiche d'un restaurateur : l'exemple du champ « Postes » devient « serveur, commis de cuisine ». Jamais de POEI proposée pour la plonge à un restaurateur.", roles: LEADS },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "candidats", label: "Candidats POEI : les personnes à placer" }],
  },
  {
    id: "2026-10-22-formulaire-inscription-simplifie",
    date: "2026-10-22",
    title: "Le formulaire d'inscription, plus court et plus clair",
    summary: "Cinq questions au lieu de sept, aux couleurs ParlerEmploi : nom, WhatsApp, niveau de français, ville (Saint-Ouen 93400 ou autre), consentement.",
    items: [
      { text: "Plus de question sur les langues parlées ni sur les disponibilités : à demander pendant le premier appel WhatsApp.", roles: TEAM },
      { text: "Ville : un toucher pour « Saint-Ouen (93400) » (ville et code postal remplis sur la fiche) ou « Autre ville », à écrire si la personne veut. Le journal dit « ville : Saint-Ouen (93400) » ou « ville : autre — … ».", roles: TEAM },
      { text: "Nouveau design aux couleurs ParlerEmploi (vert canard, vert vif), sur le site comme dans le lien WhatsApp.", roles: TEAM },
      { text: "Test de niveau proposé tout de suite à la fin du formulaire (« Faire le test maintenant », 30 min) ou plus tard (« Garder le lien sur WhatsApp » : la personne écrit à l'association avec son lien). Relié à la fiche : le niveau arrive tout seul. Plus besoin d'envoyer le test à chaque nouvelle inscription.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-21-inscription-site",
    date: "2026-10-21",
    title: "Le formulaire d'inscription est aussi sur le site internet",
    summary: "Le même formulaire d'inscription rapide s'affiche directement dans le site parleremploiformation.pro : les inscriptions du site arrivent dans « À contacter », comme celles envoyées sur WhatsApp.",
    items: [
      { text: "Les personnes qui s'inscrivent depuis le site arrivent dans l'onglet Admission (statut Nouveau), avec la provenance « Formulaire en ligne · Site internet » : la carte « D'où viennent les demandes » montre ce que rapporte le site.", roles: TEAM },
      { text: "Mêmes garanties que le lien WhatsApp : pas de doublon (même numéro), consentement daté, test de positionnement prêt, et un écran de fin clair : « Nous vous contactons dès que possible », place pas encore assurée (pas de réservation en ligne ; le RDV se pose à la main si besoin).", roles: TEAM },
      { text: "Onglet Admission → « À contacter » est classé par ordre d'inscription : la demande la plus ancienne en haut, avec « arrivé le … » sous le nom.", roles: TEAM },
      { text: "Numéro de l'association partout (fin du formulaire, plannings PDF, e-mails d'émargement) : 06 14 33 99 73.", roles: TEAM },
      { text: "Adresse des rendez-vous d'admission : 14 rue Alexandre Bachelet, Saint-Ouen — pré-remplie dans le dialogue « RDV » (sur site), dans Google Agenda et dans le lien « Ajouter à mon agenda ».", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-19-inscription-rapide",
    date: "2026-10-19",
    title: "Un lien d'inscription rapide à envoyer sur WhatsApp",
    summary: "Un formulaire très simple, pensé pour les débutants (A1), en français facile, anglais ou arabe : la personne s'inscrit seule sur son téléphone et arrive dans « À contacter ».",
    items: [
      { text: "Onglet Admission → « Lien d'inscription » : le lien, une provenance facultative (maison de quartier, partenaire…) et le message WhatsApp prêt à envoyer (« Ouvrir WhatsApp » ou « Copier »).", roles: TEAM },
      { text: "Une question par écran, gros boutons : nom, numéro WhatsApp, langues parlées, français déclaré, disponibilités, ville. Les réponses sont dans le journal de la personne ; un test de positionnement est prêt à envoyer.", roles: TEAM },
      { text: "Même numéro déjà connu : pas de doublon, juste une ligne « Réinscription via formulaire » dans le journal.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-19-creneaux-admission",
    date: "2026-10-19",
    title: "Les créneaux d'admission libres, en un toucher",
    summary: "Le dialogue « RDV » propose maintenant les créneaux libres des 14 prochains jours : un toucher, et la date, l'heure et la durée sont remplies.",
    items: [
      { text: "En haut du dialogue « RDV » : les créneaux libres groupés par jour (« Mar. 21 oct. · 10h00 »), hors fériés, fermetures, périodes bloquées et rendez-vous déjà pris. « Autre horaire » garde la saisie libre.", roles: TEAM },
      { text: "Si le créneau a été pris entre-temps, l'ERP le refuse avec un message clair et propose les créneaux à jour.", roles: TEAM },
      { text: "Deux rendez-vous prévus ne peuvent plus se chevaucher : si quelqu'un a pris l'horaire entre-temps, l'ERP le dit clairement.", roles: TEAM },
      { text: "Paramètres → « Créneaux d'admission » : les plages de la semaine (par défaut mardi et jeudi, 10h-12h et 14h-16h, 30 min), la durée d'un créneau, et les périodes à bloquer (journée, matin, après-midi).", roles: ["admin"] },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-19-rdv-diagnostic-tofrance",
    date: "2026-10-19",
    title: "Un rendez-vous avec n'importe quel apprenant, dont le diagnostic ToFrance",
    summary: "Le bouton « RDV » est aussi sur chaque ligne de la liste Apprenants, inscrits compris, avec un nouveau type « Diagnostic partagé ToFrance ».",
    items: [
      { text: "Liste Apprenants → bouton « RDV » sur chaque ligne : même dialogue que dans l'onglet Admission. Pour un apprenant inscrit, le type « Diagnostic partagé ToFrance » est proposé d'office.", roles: TEAM },
      { text: "Un diagnostic ToFrance ne change jamais le statut d'admission (pas de passage à « Convoqué », pas de recul s'il est absent). Il arrive dans l'agenda « Admissions PEF — Rendez-vous » sous le titre « Diagnostic ToFrance · Prénom Nom ».", roles: TEAM },
      { text: "L'agenda « Cours PEF — Tous les formateurs » est désormais partagé en lecture avec les coordinateurs.", roles: TEAM },
      { text: "Mon compte → « Mes agendas Google » : la liste des agendas de l'ERP partagés avec vous et un bouton « Ajouter à mon Google Agenda » (un agenda partagé n'apparaît pas tout seul).", roles: ALL },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-19-rdv-admission",
    date: "2026-10-19",
    title: "Les rendez-vous d'admission dans votre Google Agenda",
    summary: "Fini le cahier : un bouton « RDV » sur chaque ligne de l'onglet Admission pose un rendez-vous individuel (entretien, test oral…), qui arrive tout seul dans Google Agenda et laisse une trace dans le journal des contacts.",
    items: [
      { text: "Onglet Admission → bouton « RDV » sur la ligne de la personne : date, heure, durée (30 min par défaut), type (entretien, test oral, autre), mode (sur site, téléphone, visio), lieu (adresse de l'organisme pré-remplie) et notes. Si un RDV est déjà prévu, le même bouton (violet) permet de le déplacer ou de l'annuler.", roles: TEAM },
      { text: "Le RDV apparaît dans l'agenda Google « Admissions PEF — Rendez-vous », partagé avec la direction, comme les agendas « Cours PEF ». Déplacé : l'événement suit ; annulé : il disparaît.", roles: TEAM },
      { text: "Nouvelle carte « Rendez-vous d'admission à venir » en haut de l'onglet : aujourd'hui en premier, pastille « dans Google Agenda » ou « non synchronisé », bouton WhatsApp « Confirmer » (message simple, « Répondez OK »), puis Honoré / Absent / Déplacer / Annuler.", roles: TEAM },
      { text: "Chaque étape est notée au journal des contacts (posé, déplacé, annulé, honoré, absent) et la personne passe « Convoqué » à la pose du RDV.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-12-contacts-groupe-vcard",
    date: "2026-10-12",
    title: "Les numéros d'un groupe dans votre téléphone, en un geste",
    summary: "La fiche du groupe propose un fichier de contacts (.vcf) avec tous les inscrits, à ouvrir sur le téléphone par QR code : plus besoin d'enregistrer les numéros un par un, et seuls les nouveaux inscrits s'ajoutent ensuite.",
    items: [
      { text: "Fiche du groupe → carte « Contacts du groupe pour votre téléphone » : « Tout le groupe », ou « Ouvrir sur mon téléphone » (QR code à scanner, valable une fois 15 minutes). Chaque contact est enregistré « Prénom NOM · G-n », au format international reconnu par WhatsApp.", roles: ["admin", "coordinator", "trainer", "stagiaire"] },
      { text: "Nouveaux inscrits : badge « n nouveaux » sur la carte et bouton « Nouveaux depuis mon dernier import » (pas de doublons). Les départs sont listés dans « À retirer de vos contacts ».", roles: ["admin", "coordinator", "trainer", "stagiaire"] },
      { text: "Formatrices : la carte apparaît sur les groupes que vous animez ou co-animez. À la fin du groupe, supprimez ces contacts de votre téléphone.", roles: ["trainer", "stagiaire"] },
      { text: "Chaque import est enregistré (qui, quel groupe, quels apprenants) : vous savez sur quels téléphones les numéros sont partis.", roles: TEAM },
    ],
    training: [
      { moduleId: "c5-vie-quotidienne", lessonId: "groupe-whatsapp", label: "Le groupe WhatsApp de la classe" },
      { moduleId: "f3-reflexes", lessonId: "imprevus", label: "Les numéros de vos apprenants dans votre téléphone" },
    ],
  },
  {
    id: "2026-10-12-sans-suite-liste-attente",
    date: "2026-10-12",
    title: "« Sans suite » et « Liste d'attente » : deux sorties bien distinctes",
    summary: "L'onglet Admission a maintenant sa carte « Sans suite — dossiers clos », séparée de la liste d'attente, et chacune des deux demande un motif : on sait d'un coup d'œil qui reproposer et qui ne plus relancer.",
    items: [
      { text: "Liste d'attente = la personne VEUT venir, mais la place ne convient pas ou n'existe pas : on la reproposera. Sans suite = dossier CLOS (plus intéressée, déménagée, injoignable après plusieurs relances, autre formation, hors public) : on ne relance plus.", roles: TEAM },
      { text: "« Noter un contact » : quand le statut devient « Liste d'attente » ou « Sans suite », un motif est obligatoire. Il s'affiche sous le nom dans les deux cartes de l'onglet Admission et dans le journal des contacts.", roles: TEAM },
      { text: "Nouvelle carte grise « Sans suite — dossiers clos » en bas de l'onglet Admission, repliée, les plus récents d'abord. Une personne qui revient d'elle-même : notez le contact, elle reprend le parcours.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : liste d'attente ou sans suite" }],
  },
  {
    id: "2026-10-12-role-stagiaire",
    date: "2026-10-12",
    title: "Un compte « Stagiaire » limité à ses groupes",
    summary: "Un stagiaire peut maintenant avoir son propre accès : il voit seulement les groupes auxquels la coordination le rattache, avec l'émargement, les kits de séance et les documents administratifs du groupe.",
    items: [
      { text: "Paramètres → Utilisateurs → « Inviter un utilisateur » : nouveau rôle « Stagiaire — ses groupes uniquement ». Un badge orange signale un stagiaire encore rattaché à aucun groupe.", roles: ["admin"] },
      { text: "Fiche du groupe → carte « Stagiaires du groupe » : choisissez le stagiaire → « Ajouter ». Il voit alors la fiche du groupe, le planning, l'émargement (clôture et cahier compris), les kits de séance, les attestations d'entrée, les certificats de réalisation, l'export d'assiduité et les feuilles envoyées au financeur. La croix retire l'accès.", roles: TEAM },
      { text: "Le stagiaire ne voit jamais les autres groupes, les dossiers scannés, l'historique d'admission, les tests, les évaluations ni les formateurs : la base elle-même le lui interdit, pas seulement l'écran.", roles: TEAM },
      { text: "Votre Dashboard affiche vos groupes et les séances de la semaine, avec le lien « Émargement → ». Le kit de chaque séance se télécharge depuis le Planning.", roles: ["stagiaire"] },
    ],
    training: [
      { moduleId: "c4-groupes", lessonId: "stagiaires", label: "Donner accès à un stagiaire" },
      { moduleId: "f1-prise-en-main", lessonId: "stagiaire", label: "Vous êtes stagiaire" },
    ],
  },
  {
    id: "2026-10-10-groupe-whatsapp",
    date: "2026-10-10",
    title: "Le groupe WhatsApp de chaque classe, relié à l'ERP",
    summary: "La fiche du groupe garde le lien d'invitation du groupe WhatsApp de la classe (QR code à montrer en cours, lien dans le message Planning), chaque apprenant dit s'il accepte d'y être ajouté, et « Prévenir le groupe » donne le message à coller dans le groupe, en français puis dans chaque langue.",
    items: [
      { text: "Fiche du groupe → « Modifier » → « Groupe WhatsApp de la classe » : collez le lien d'invitation (chat.whatsapp.com/…). Le groupe de la classe est celui de la Communauté WhatsApp de l'organisme (Infos du groupe → « Inviter via un lien »). Dans un groupe de classe, les membres voient les numéros des autres : n'ajoutez que les personnes qui ont dit oui.", roles: TEAM },
      { text: "Carte « Groupe WhatsApp de la classe » sur la fiche du groupe : QR code à montrer au premier cours, lien à copier, et qui ajouter / qui a refusé / qui retirer (abandon, fin de parcours). Le message « Planning » envoyé aux inscrits contient le lien, sauf pour ceux qui ont refusé.", roles: TEAM },
      { text: "Fiche apprenant → « Parcours d'admission » → « Groupe WhatsApp de la classe » : accepte / refuse / pas encore demandé. La date de l'accord est gardée (RGPD).", roles: TEAM },
      { text: "« Prévenir le groupe » → « Copier pour le groupe » : un seul texte, le français puis chaque langue, à coller dans le groupe d'annonces. L'individuel (absence, place, convocation) reste en message privé tracé.", roles: TEAM },
      { text: "Votre classe a un groupe WhatsApp ? Son QR code est sur la fiche du groupe : montrez-le au premier cours, chaque personne rejoint elle-même. N'ajoutez personne qui n'a pas dit oui (la liste est sur la même carte).", roles: ["trainer"] },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "groupe-whatsapp", label: "Le groupe WhatsApp de la classe" }],
  },
  {
    id: "2026-10-10-assistant-ia",
    date: "2026-10-10",
    title: "Un assistant qui rédige et propose, vous validez",
    summary: "Six coups de main pour la coordination : prévenir tout un groupe dans chaque langue, relancer un absent avec le bon ton, transformer une note en actions, des rappels datés, la bonne personne pour une place libérée, et un brief avant d'appeler. Rien ne part ni ne s'enregistre sans votre relecture.",
    items: [
      { text: "Fiche du groupe → « Prévenir le groupe » : séance annulée, déplacée (nouvelle date, salle) ou formatrice remplacée → un message en français simple et sa traduction dans chaque langue du groupe, une ligne WhatsApp par inscrit, envoi tracé dans les carnets.", roles: TEAM },
      { text: "Dashboard → « Absents à relancer » → « Message adapté » : la relance tient compte de l'historique (première absence ou série) et de la langue de la personne ; vous relisez avant d'envoyer.", roles: TEAM },
      { text: "Dashboard → « Dire ce qui s'est passé » : tapez les faits (« Fatima vient jeudi, Ali a changé de numéro, Sabrina malade vendredi ») → les actions sont proposées, vous cochez, « Enregistrer ». Mêmes contrôles que la saisie manuelle.", roles: TEAM },
      { text: "« Rappeler jeudi après 17h » dans une note de contact devient un rappel daté en tête de « À faire aujourd'hui » ; coche = fait ; « Ajouter un rappel » à la main.", roles: TEAM },
      { text: "Fiche du groupe : une place se libère → carte verte avec les candidats compatibles (liste d'attente / évalués, bon niveau, pas de chevauchement) et « Proposer la place » rédigé dans leur langue.", roles: TEAM },
      { text: "Icône ✨ dans Apprenants et Admission : un brief de 3 lignes avant d'appeler (où en est la personne, prochaine étape, point d'attention).", roles: TEAM },
      { text: "Données : l'assistant ne reçoit jamais téléphone, email, adresse ni donnée sensible. Paramètres → « Assistant IA » : actif ou non, appels et coût estimé des 30 derniers jours.", roles: ["admin"] },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "assistant", label: "L'assistant IA : il propose, vous validez" }],
  },
  {
    id: "2026-10-10-pastille-groupe",
    date: "2026-10-10",
    title: "Deux pastilles devant chaque nom : provenance et groupe",
    summary: "À côté de la pastille de provenance, une seconde pastille dit si la personne est inscrite et dans quel groupe, avec la couleur de sa formatrice.",
    items: [
      { text: "Pastille groupe : grise et creuse tant que la personne n'est inscrite nulle part, puis de la couleur de la formatrice du groupe (la même que sur le Planning). Cours + atelier = deux pastilles. Survolez pour lire le nom du groupe.", roles: TEAM },
      { text: "Les deux pastilles sont partout : liste Apprenants, onglet Admission, en-tête de la fiche, page d'une réunion d'information, sélecteurs « Ajouter des convoqués » et « Inscrire des apprenants… » (on voit ainsi qui est déjà pris ailleurs). Légende en haut de chaque page.", roles: TEAM },
      { text: "Dans « Inscrire des apprenants… » sur la fiche de votre groupe, la pastille groupe montre si une personne est déjà inscrite dans un autre groupe.", roles: ["trainer"] },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, test oral" }],
  },
  {
    id: "2026-10-07-candidats-poei",
    module: "candidats_poei",
    date: "2026-10-07",
    title: "Candidats POEI : le pont entre l'association et la POEI restauration",
    summary: "Un nouveau menu « Candidats POEI » réunit les personnes à placer chez un restaurateur : les apprenants de l'association intéressés par la restauration, et les « leads » qui étaient en réalité des candidats.",
    items: [
      { text: "Apprenants → Admission : un bouton « POEI » sur chaque ligne crée la fiche candidat de la personne (nom, téléphone, niveau repris). Déjà proposée ? Le bouton ouvre sa fiche.", roles: TEAM },
      { text: "Un lead resto rempli par quelqu'un qui cherche du travail : « C'est un candidat » sur sa fiche crée le candidat et classe le lead « Hors cible », sans e-mail automatique.", roles: LEADS },
      { text: "Menu « Candidats POEI » : WhatsApp de premier contact prêt, 9 questions de qualification (France Travail, projet, poste visé, disponibilités, autorisation de travail…), journal, prochaine action, et « Présenté(e) chez » pour rattacher le candidat à un restaurateur.", roles: LEADS },
      { text: "Consentement obligatoire : sans l'accord de la personne pour transmettre ses coordonnées, pas de passage « Qualifié » ni de présentation à un restaurateur. Une fiche venue de l'association reste invisible du setter jusque-là.", roles: LEADS },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "candidats", label: "Candidats POEI : les personnes à placer" }],
  },
  {
    id: "2026-10-07-annulation-motif-kits",
    date: "2026-10-07",
    title: "Annuler une séance avec son motif, et les kits suivent",
    summary: "Une séance annulée dit maintenant pourquoi (absence imprévue du formateur, fermeture du lieu, effectif insuffisant…), et son kit passe automatiquement à la séance suivante pour que le groupe reprenne là où il s'était arrêté.",
    items: [
      { text: "Planning → cliquez une séance → « Annuler la séance » : choisissez le motif (et une ligne de précision si besoin). Le motif s'affiche sur la fiche du groupe, à côté du statut « Annulée ».", roles: TEAM },
      { text: "« Décaler les kits » (cochée par défaut) : le kit de la séance annulée glisse sur la séance suivante du groupe, et chaque kit suivant d'une séance. Le kit décalé affiche « Décalé depuis la séance annulée du … ».", roles: TEAM },
      { text: "Annulée par erreur ? Fiche du groupe → « Rétablir » sur la ligne de la séance.", roles: TEAM },
      { text: "Le bouton « Enregistrer » d'une séance ne change plus son statut : modifier la salle d'une séance déjà réalisée ne la remet plus en « Planifiée ».", roles: TEAM },
      { text: "Un empêchement de dernière minute ? Prévenez la coordination au plus tôt : elle annule la séance avec le bon motif, et le kit que vous deviez utiliser vous attend à la séance suivante.", roles: ["trainer"] },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "ajustements", label: "Ajustements quotidiens" }],
  },
  {
    id: "2026-10-07-quotidien-equipe",
    date: "2026-10-07",
    title: "Ma journée, cahier de séance, absents à relancer, remplacements",
    summary: "Le quotidien plus simple : vos cours du jour en un coup d'œil (y compris pour la coordination qui anime), un cahier de séance en deux lignes, une relance le soir pour les feuilles oubliées, les absents à relancer sur WhatsApp en un clic et une page pour remplacer une formatrice absente.",
    items: [
      { text: "Dashboard → « Aujourd'hui » : chaque séance du jour avec l'heure, la salle, le nombre d'inscrits, ce qui avait été noté la dernière fois, et un grand bouton « Émargement et cahier de séance » pensé pour le téléphone. Sans cours aujourd'hui, le prochain est annoncé.", roles: ["trainer"] },
      { text: "Vous animez aussi des cours ? Votre Dashboard commence maintenant par « Mes cours aujourd'hui » (vos séances, vos feuilles à clôturer), puis le pilotage habituel en dessous.", roles: TEAM },
      { text: "Cahier de séance (page d'émargement de chaque séance) : deux lignes en fin de cours, « Ce qu'on a fait » et « Pour la prochaine fois ». La séance suivante affiche « La dernière fois » : une remplaçante ou une co-animatrice sait où en est le groupe. C'est aussi une preuve Qualiopi du déroulé réel.", roles: ALL },
      { text: "Feuille d'émargement oubliée : un email vous la rappelle le soir même (vers 19h30) avec le lien direct, en plus de la relance du lendemain matin.", roles: ALL },
      { text: "Dashboard → « Absents à relancer » : chaque apprenant absent à son dernier cours émargé, pas encore contacté. « WhatsApp » ouvre un message prêt (cours manqué, prochain cours, salle) à relire puis envoyer ; « Appelé(e) » note un appel. Dans les deux cas c'est tracé dans son carnet de contact et la personne sort de la liste.", roles: TEAM },
      { text: "Planning → « Remplacements » : les séances des 3 prochaines semaines dont la formatrice est absente (ou sans formateur, comme les ateliers bénévoles), avec les personnes libres sur le créneau classées par le moteur. « Confier à … » change la formatrice et la prévient par email. Les séances à remplacer remontent aussi dans « À faire aujourd'hui ».", roles: TEAM },
    ],
    training: [
      { moduleId: "f1-prise-en-main", lessonId: "dashboard", label: "Lire mon Dashboard" },
      { moduleId: "f2-emargement", lessonId: "cloturer", label: "Clôturer : le geste qui compte" },
      { moduleId: "c5-vie-quotidienne", lessonId: "ajustements", label: "Ajustements quotidiens" },
      { moduleId: "c5-vie-quotidienne", lessonId: "qualite", label: "Assiduité et audit Qualiopi" },
    ],
  },
  {
    id: "2026-10-06-attestations-entree",
    date: "2026-10-06",
    title: "Attestations d'entrée en formation",
    summary: "Chaque apprenant qui a commencé son cours (au moins une présence émargée) peut recevoir son attestation d'entrée en formation, signée par l'association : à imprimer pour la classe ou à envoyer par email.",
    items: [
      { text: "Fiche du groupe → carte « Attestations d'entrée en formation » : la liste des apprenants présents au moins une fois sur une feuille clôturée, avec leur date d'entrée (la première présence). « PDF à imprimer » : une page par personne, à remettre en cours.", roles: ALL },
      { text: "Clôturez vos feuilles d'émargement après chaque séance : sans clôture, la présence ne compte pas et l'attestation n'apparaît pas.", roles: ["trainer"] },
      { text: "« Envoyer par email et classer » : l'attestation part par email à ceux qui ont une adresse, une copie est rangée dans leur dossier administratif, et l'envoi est noté dans le carnet de contact. Personne ne la reçoit deux fois ; ceux qui n'ont pas d'email sont signalés « à remettre imprimée ».", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "documents", label: "Les documents financeurs" }],
  },
  {
    id: "2026-10-06-alertes-prod",
    date: "2026-10-06",
    title: "Alertes du matin : seulement la production",
    summary: "L'email d'alertes de 7h30 ne mélange plus les données de démo du « Bac à sable » avec les vraies : il ne parle que de vos groupes, apprenants et formateurs réels.",
    items: [
      { text: "L'email « ERP PEF — alertes ce matin » ne liste plus les feuilles d'émargement, absences, congés ou nouveaux apprenants du Bac à sable : seulement la production.", roles: TEAM },
      { text: "Même règle pour tout ce qui part automatiquement : rappels de cours et de réunion aux apprenants, relances d'émargement et d'évaluation aux formateurs, envoi hebdomadaire des émargements, SMS aux restaurateurs et synchronisation des agendas Google. Le Bac à sable reste un terrain d'essai sans aucun envoi.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-05-liste-attente",
    date: "2026-10-05",
    title: "Admission : un statut « Liste d'attente »",
    summary: "Les personnes évaluées qui ont refusé la place proposée ne restent plus mélangées aux « Évalués » : elles ont leur statut « Liste d'attente » et leur carte dans l'onglet Admission.",
    items: [
      { text: "Nouveau statut « Liste d'attente » (badge orange) : évalué(e), mais la place proposée a été refusée (horaire, garde d'enfant…) ou aucun groupe ne convient. Les 7 personnes qui ont refusé leur place le 2 octobre y sont déjà, avec leur motif dans le carnet de contact.", roles: TEAM },
      { text: "Carnet « Noter un contact » → résultat « Place refusée — liste d'attente » : le statut change tout seul. Onglet Admission → carte « Liste d'attente » ; liste Apprenants → filtre « Liste d'attente ».", roles: TEAM },
      { text: "Le bouton WhatsApp d'une personne en liste d'attente envoie un message dédié : on a bien noté que le créneau ne convient pas, on la recontacte dès qu'une place compatible se libère (texte modifiable dans « Messages »).", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-10-02-benevoles-ateliers",
    date: "2026-10-02",
    title: "Bénévoles : un nouveau contrat pour animer les ateliers",
    summary: "Les bénévoles ont désormais leur fiche dans Formateurs, avec le contrat « Bénévole » : ils animent les ateliers lecture-écriture, conversation et alphabétisation, font l'appel et signent l'émargement.",
    items: [
      { text: "Formateurs → Nouveau formateur → contrat « Bénévole » : le coût horaire est fixé à 0 €. Le moteur ne propose jamais un bénévole d'office : vous le choisissez à la main comme formateur d'un atelier, ou en co-animation.", roles: TEAM },
      { text: "Trois ateliers bénévoles ouvrent à Bachelet, salle 13, jusqu'au 5 février : lecture-écriture (jeudi 10h-12h), conversation (jeudi 14h-16h) et alphabétisation (vendredi 10h-12h), 8 places chacun. Ils complètent les cours : un apprenant peut suivre un cours et un atelier.", roles: ALL },
      { text: "Vacances scolaires : les dates officielles de la zone C sont en place (hiver du 6 au 21 février 2027, printemps du 3 au 18 avril 2027). Le groupe A2 Landy a été replanifié en conséquence, sans changer son volume d'heures.", roles: ALL },
      { text: "Sur la feuille d'émargement et les plannings, un bénévole en co-animation apparaît « avec … (bénévole) ».", roles: ALL },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "formateurs", label: "Un formateur prêt à planifier" }],
  },
  {
    id: "2026-09-30-terrain-manuel",
    module: "leads",
    date: "2026-09-30",
    title: "Leads resto : la prospection terrain reste 100 % manuelle",
    summary: "Les fiches de source « Terrain / visite » ne reçoivent plus aucun e-mail ni SMS automatique : quand le setter a rencontré le restaurateur, c'est lui qui garde la relation.",
    items: [
      { text: "Source « Terrain / visite » : ni e-mail Brevo ni SMS Twilio automatique, même quand l'interrupteur des envois est activé. Pas de confirmation ni de rappel de rendez-vous automatiques non plus : prévenez vous-même le restaurateur (appel, WhatsApp, e-mail du kit).", roles: LEADS },
      { text: "Les envois faits à la main restent possibles, comme le SMS « rappel de créneau promis ». Les fiches qui arrivent par la landing, Meta ou Calendly ne changent pas.", roles: LEADS },
      { text: "En créant une fiche après une visite, choisissez bien la source « Terrain / visite » : c'est elle qui coupe les envois automatiques.", roles: ["setter"] },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-09-29-telephone-setter",
    module: "leads",
    date: "2026-09-29",
    title: "Leads resto : le restaurateur sait désormais quel numéro va l'appeler",
    summary: "Un restaurateur ne décroche pas un numéro inconnu. Les messages qui annoncent un appel affichent maintenant le téléphone du setter, renseigné une fois dans Réglages, avec « enregistrez ce numéro ».",
    items: [
      { text: "Leads → Réglages → nouveau champ « Téléphone du setter » (par exemple 07 59 11 90 97). Il alimente l'invitation à réserver, la confirmation du créneau, les rappels la veille et deux heures avant, le SMS après appel manqué, le SMS de créneau promis, la relance J3 et la réponse à un lead qui écrit. Vide, les messages restent tels qu'avant.", roles: LEADS },
      { text: "Le numéro n'est jamais montré avant qu'un appel soit annoncé : ni sur la pub, ni sur la landing. Il sert à être reconnu, pas à recevoir des appels en plein service.", roles: LEADS },
      { text: "Appelez toujours depuis ce numéro : c'est celui que le restaurateur a enregistré. Un appel depuis un autre téléphone arrive en inconnu.", roles: ["setter"] },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-09-22-veille-collecteur",
    date: "2026-09-22",
    title: "Veille Qualiopi : le collecteur dépose ses fiches chaque semaine, à vous de les valider",
    summary: "Le registre de veille reçoit désormais chaque semaine les fiches du collecteur de veille (Manus) : légale, métiers, pédagogique et handicap (indicateurs 23 à 26). Elles arrivent « À valider » ; vous les relisez, les validez ou les écartez, et cochez « Diffusée » quand l'information a été partagée.",
    items: [
      { text: "Qualité → « Registre de veille » : bouton « À valider (n) » pour ne voir que les fiches à relire. Chaque fiche porte l'indicateur, la source, le lien, le résumé, l'impact pour ParlerEmploi et l'exploitation proposée ; un badge rouge « Alerte » signale une échéance à ne pas manquer.", roles: TEAM },
      { text: "Ouvrez la fiche (crayon) → statut « Validée » ou « Écartée ». Le collecteur ne retouche jamais une fiche déposée : ce que vous validez reste. Vous gardez la main pour ajouter vos propres entrées.", roles: TEAM },
      { text: "Deux nouvelles cartes sous le registre : « Exécutions du collecteur de veille » (chaque passage avec ses compteurs et l'éventuel CSV de secours) et « Notes mensuelles de veille » (la synthèse du mois à présenter en réunion et à l'auditeur). La direction reçoit un résumé par email à chaque passage.", roles: TEAM },
      { text: "Le type « Handicap & accessibilité » (indicateur 26) s'ajoute aux trois types existants, pour vos saisies manuelles aussi.", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "qualite", label: "Assiduité et audit Qualiopi — la veille" }],
  },
  {
    id: "2026-09-20-entretien-oral-et-entree",
    date: "2026-09-20",
    title: "Admission : une seule date à saisir, et un seul mot pour l'entretien oral",
    summary: "L'entretien oral remplit désormais aussi la date de l'entretien d'entrée, puisque la réunion, l'entretien oral et l'entretien d'entrée ont lieu le même jour. Et le « test oral » s'appelle partout « entretien oral ».",
    items: [
      { text: "Quand vous enregistrez l'entretien oral pendant une réunion d'information, sa date remplit aussi la date de l'entretien d'entrée dans le bloc « Analyse du besoin » de la fiche. Une preuve Qualiopi de moins à saisir à la main. La date n'est jamais écrasée si vous en avez déjà mis une, et elle reste modifiable.", roles: TEAM },
      { text: "Vocabulaire unifié : ce qui s'appelait tantôt « test oral », tantôt « entretien de positionnement », s'appelle partout « entretien oral ». Le mot « positionnement » est réservé au test écrit envoyé par lien, pour qu'on ne confonde plus les deux.", roles: TEAM },
      { text: "C'est aussi ce que nous disons à l'apprenant depuis toujours dans la convocation WhatsApp : « un petit entretien oral, ce n'est pas un examen ». L'interface parle enfin la même langue.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, entretien oral" }],
  },
  {
    id: "2026-09-19-invitation-creneau-differee",
    module: "leads",
    date: "2026-09-19",
    title: "Leads resto : on n'invite plus un restaurateur à réserver un créneau qu'il vient de prendre",
    summary: "Le formulaire de la landing renvoie sur une page qui porte le Calendly. L'invitation à choisir un créneau ne part donc plus dans la seconde, mais dix minutes après, et uniquement à ceux qui sont repartis sans réserver.",
    items: [
      { text: "Avant : le restaurateur remplissait le formulaire, réservait son créneau dans la minute, et recevait quand même un e-mail et un SMS lui proposant de choisir un créneau. Cela donnait l'impression qu'on ne savait pas ce qu'il venait de faire, et l'exposait à réserver deux fois.", roles: LEADS },
      { text: "Maintenant : celui qui réserve reçoit la confirmation de son créneau et rien d'autre. Celui qui part sans réserver reçoit l'invitation dix minutes plus tard, avec le lien. Le reste du parcours ne change pas.", roles: LEADS },
      { text: "Nouveauté au passage : réserver un créneau de qualification déclenche désormais un e-mail de confirmation de notre part, en plus du SMS. Jusqu'ici le restaurateur n'avait que l'accusé de Calendly, qui ne dit rien de la POEI ni de ce qu'on va lui demander. Le nôtre annonce les trois points de l'échange et précise qu'il n'a rien à préparer.", roles: LEADS },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-09-19-sms-instantanes",
    module: "leads",
    date: "2026-09-19",
    title: "Leads resto : les SMS partent désormais à toute heure",
    summary: "La plage d'envoi de 8h00 à 21h30 est supprimée. Un restaurateur qui remplit le formulaire à minuit après son service reçoit son SMS dans la seconde, comme l'e-mail.",
    items: [
      { text: "Plus aucune attente : accusé de réception, confirmation de créneau et message après un rendez-vous manqué partent immédiatement, de jour comme de nuit. C'est la nature de ces messages qui le permet : ils répondent à une action que le restaurateur vient de faire, et les horaires légaux encadrent la prospection, pas les réponses.", roles: LEADS },
      { text: "Le rappel de la veille reste calé sur son heure, évidemment. Et si un envoi échoue, il est repris automatiquement dans le quart d'heure.", roles: LEADS },
      { text: "Deux SMS ont été réécrits : aucun n'invite plus à « répondre à ce SMS », ce qui était une impasse puisque nos messages partent sous un nom de marque incapable de recevoir une réponse. La confirmation et le rappel de la veille renvoient désormais vers le lien de modification de l'e-mail de confirmation. Les e-mails restent réponsables normalement.", roles: LEADS },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-09-19-journal-lead-lisible",
    module: "leads",
    date: "2026-09-19",
    title: "Leads resto : le journal d'une fiche se lit enfin d'un coup d'œil",
    summary: "Chaque ligne dit en clair ce qui s'est passé, et survoler une ligne affiche le message exact reçu par le restaurateur, e-mail ou SMS, sans ouvrir d'autre outil.",
    items: [
      { text: "Les lignes d'envoi automatique ne montrent plus de code technique : vous lisez « E-mail envoyé · Confirmation du rendez-vous » ou « SMS envoyé · Demande de recrutement prise en compte ».", roles: LEADS },
      { text: "Survolez une de ces lignes : l'objet et le texte complet du message s'affichent. Vous savez donc exactement ce que le restaurateur a lu avant de l'appeler.", roles: LEADS },
      { text: "Un rappel encore à venir est signalé « programmé », avec la date et l'heure auxquelles il partira.", roles: LEADS },
      { text: "Un trait de couleur et une icône distinguent d'un coup d'œil un e-mail, un SMS, un appel, un rendez-vous, un changement de statut et une note d'équipe. En tête du journal, le compte des messages envoyés et des rappels programmés.", roles: LEADS },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez" }],
  },
  {
    id: "2026-09-18-leads-messages-automatiques",
    module: "leads",
    date: "2026-09-18",
    title: "Leads resto : les emails et SMS de suivi partent tout seuls",
    summary: "L'ERP écrit lui-même au restaurateur aux moments clés (demande reçue, rendez-vous confirmé, rappel la veille et deux heures avant, rendez-vous manqué). Un interrupteur dans les Réglages décide si ces envois partent ou non.",
    items: [
      { text: "Réglages des leads → « Envois automatiques au prospect » : désactivés tant que la direction ne les arme pas. Tant que c'est désactivé, l'ERP n'écrit jamais au restaurateur tout seul et rien ne change pour vous.", roles: LEADS },
      { text: "Une fois activés : invitation à réserver un créneau pour ceux qui n'ont rien réservé, confirmation du créneau Calendly, rappels par email la veille et deux heures avant, message après un rendez-vous manqué. Les SMS partent dans la seconde, à toute heure.", roles: LEADS },
      { text: "Le menu SMS de la fiche ne garde qu'un modèle à envoyer à la main (« rappel de créneau promis ») et il part maintenant depuis l'ERP, plus depuis votre téléphone. Chaque envoi reste tracé dans le journal de la fiche.", roles: LEADS },
      { text: "Nouveau bouton « Me l'attribuer » sur une fiche, lien « Réserver via le Calendly direction » prérempli avec le contact, et carte « Appel de qualification » quand un créneau est réservé.", roles: LEADS },
      { text: "Réglages des leads : le lien Calendly de direction se saisit désormais dans l'ERP, à côté du Calendly de qualification.", roles: TEAM },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "messages", label: "SMS, WhatsApp, email : les modèles du kit" }],
  },
  {
    id: "2026-09-15-stagiaires-co-animation",
    date: "2026-09-15",
    title: "Stagiaires : co-animation d'un cours ou atelier propre",
    summary: "Un stagiaire est une fiche formateur avec le contrat « Stagiaire ». Il peut co-animer les séances d'une formatrice (posé sur le groupe ou séance par séance) ou tenir son propre atelier.",
    items: [
      { text: "Formateurs → Nouveau formateur → contrat « Stagiaire » (établissement, fin de stage). Fiche groupe → carte Formateur → « Co-animation » : appliqué aux séances à venir ; Planning → séance → « Co-animation » pour une séance précise.", roles: TEAM },
      { text: "Le co-animateur apparaît sur les plannings PDF, la feuille d'émargement (« avec … (stagiaire) »), le planning (filtre par formateur) et son agenda Google. Le moteur ne propose jamais un stagiaire d'office pour un groupe : vous le choisissez à la main pour un atelier.", roles: TEAM },
      { text: "Si vous co-animez avec un stagiaire, ses séances apparaissent sur son Dashboard avec le badge « co-animation » ; la feuille d'émargement reste contre-signée par vous.", roles: ["trainer"] },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "formateurs", label: "Un formateur prêt à planifier" }],
  },
  {
    id: "2026-09-14-evaluations-parcours",
    date: "2026-09-14",
    title: "Évaluations de mi-parcours et de fin de parcours",
    summary: "Nouveau menu « Évaluations » : deux jalons automatiques par groupe, une grille par compétence (référentiel CECRL, trois crans) remplie par la formatrice, un test ciblé en appui, et une attestation d'acquis remise en fin de parcours.",
    items: [
      { text: "Menu « Évaluations » : vos groupes avec les dates des deux jalons. Vous recevez un email une semaine avant, puis la veille. Sur la page du groupe : une ligne par apprenant, quatre compétences (comprendre, parler, lire, écrire) en trois crans NA / EC / A, le niveau atteint, un commentaire ; enregistré à chaque clic.", roles: ["trainer"] },
      { text: "En appui, « Lancer les tests » crée un lien de 20 questions au niveau du groupe pour chaque apprenant (WhatsApp) ; « Reprendre » pré-remplit la ligne d'après le score, que vous ajustez. En fin de parcours, l'icône attestation donne le PDF d'acquis à remettre à l'apprenant.", roles: ["trainer"] },
      { text: "Jalons posés automatiquement (moitié des heures, dernière séance), modifiables sur la page Évaluations du groupe ; carte « Évaluations de parcours » sur la fiche groupe ; jalons incomplets dans « À faire aujourd'hui ».", roles: TEAM },
      { text: "Bilan financeur : nouvelle section « Acquis en fin de parcours » (compétences acquises, niveaux atteints, apprenants ayant progressé depuis l'entrée) dès qu'une grille finale existe. C'est la preuve Qualiopi de l'évaluation des acquis (ind. 11).", roles: TEAM },
    ],
    training: [
      { moduleId: "f3-reflexes", lessonId: "evaluations", label: "Évaluer mes apprenants" },
      { moduleId: "c5-vie-quotidienne", lessonId: "documents", label: "Les documents financeurs" },
    ],
  },
  {
    id: "2026-09-14-emargements-financeur",
    date: "2026-09-14",
    title: "Les feuilles d'émargement partent toutes seules au financeur le vendredi",
    summary: "Sur chaque groupe, un envoi hebdomadaire des feuilles d'émargement clôturées (PDF signés) aux destinataires du financeur, avec envoi manuel, test et historique. Les trois cours municipaux sont déjà réglés pour la Ville de Saint-Ouen.",
    items: [
      { text: "Fiche groupe → carte « Feuilles d'émargement au financeur » : interrupteur, destinataires, copies, « Envoyer maintenant », « M'envoyer un test », historique des envois.", roles: TEAM },
      { text: "Chaque vendredi après-midi : un email par groupe avec les feuilles clôturées de la semaine (un PDF par séance, présents comptés), copie à la coordination. Une feuille non clôturée est signalée et part la semaine suivante ; si rien n'est clôturé, la coordination est prévenue à la place du financeur.", roles: TEAM },
      { text: "Pour les formatrices : clôturez vos feuilles d'émargement dans la semaine (au plus tard le vendredi midi) — c'est ce qui part au financeur le vendredi après-midi.", roles: ["trainer"] },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "documents", label: "Les documents financeurs" }],
  },
  {
    id: "2026-09-14-plannings-groupes",
    date: "2026-09-14",
    title: "Plannings à télécharger : par financeur, par apprenant, tous les groupes",
    summary: "En plus du planning de chaque groupe, un seul PDF réunit les plannings de tous les groupes d'un financeur, ceux d'un apprenant, ou tous les groupes en cours pour l'accueil.",
    items: [
      { text: "Rapports → financeur → « Plannings des groupes (PDF) » : page de garde récapitulative (groupe, jours et horaires, période, salle, formatrice, heures) puis le planning prévisionnel de chaque groupe en cours ou à venir. Aussi en CSV (une ligne par séance) et .ics.", roles: TEAM },
      { text: "Liste Apprenants → colonne Groupes → icône calendrier : le PDF « Vos plannings de cours » de la personne (dès qu'elle est inscrite dans un groupe).", roles: TEAM },
      { text: "Page Groupes → « Tous les plannings (PDF) » : sommaire + planning de chaque groupe en cours, à imprimer pour l'accueil ou la rentrée.", roles: ALL },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "documents", label: "Les documents financeurs" }],
  },
  {
    id: "2026-09-14-pastille-provenance",
    date: "2026-09-14",
    title: "La provenance des apprenants en un coup d'œil",
    summary: "Une pastille devant chaque nom dit d'où vient la personne : bleu marine = maison de quartier (cours municipaux BOP104), vert = contact direct avec l'association (cours PEF A1 / A2), orange = prescripteur ou partenaire, creuse = à renseigner.",
    items: [
      { text: "Liste Apprenants et onglet Admission : pastille de couleur devant le nom selon la famille de provenance, canal et précision sous le nom (« Maison de quartier — Landy »), infobulle au survol. Pastille creuse = rien de renseigné : complétez la fiche.", roles: TEAM },
      { text: "Rien à ressaisir : la pastille lit le champ « Nous a contactés par » (nouveau choix « Maison de quartier » + « Laquelle ? ») et, à défaut, le champ « Prescripteur » tel que vous le tapez déjà (« MDQ », « MDQ Landy », « France Travail », « asso »).", roles: TEAM },
      { text: "Filtre « Toutes les provenances » à côté du filtre par statut : par famille (avec les effectifs) puis par canal ; il sert de légende. La carte « D'où viennent les demandes » est regroupée par famille avec le détail par maison de quartier et par canal.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, test oral" }],
  },
  {
    id: "2026-09-14-dossier-administratif",
    date: "2026-09-14",
    title: "Dossier administratif : pièces scannées depuis le téléphone",
    summary: "La fiche apprenant accueille la pièce d'identité (recto, verso), le justificatif de domicile et les autres documents : photo ou scan depuis l'iPhone, ou fichier depuis l'ordinateur, dans un espace privé réservé à la coordination.",
    items: [
      { text: "Fiche apprenant → bloc « Dossier administratif » : trois emplacements (identité recto, identité verso, justificatif de domicile) + « Autres documents » à intitulé libre. Compteur « 2 / 3 pièces ».", roles: TEAM },
      { text: "Sur téléphone, « Photo / scan » ouvre l'appareil photo ; sur iPhone, « Fichier » → ⋯ → « Scanner des documents » dépose un PDF net et redressé. Sur ordinateur, « Fichier » accepte photo ou PDF (15 Mo max, photos réduites avant envoi).", roles: TEAM },
      { text: "Protection : visible par l'admin et la coordination seulement (jamais formateurs ni setter), stockage privé, lien de consultation valable 1 h, suppression automatique avec la fiche. Ne conservez que ce que le financeur exige.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "apprenants", label: "Apprenants : fiche, photo, import" }],
  },
  {
    id: "2026-09-14-agenda-formateurs",
    date: "2026-09-14",
    title: "Vos cours dans votre agenda (Google, iPhone, Outlook…)",
    summary: "L'agenda Google « Cours PEF — votre nom » est partagé avec l'email de votre fiche et mis à jour chaque nuit : un mode d'emploi appareil par appareil explique comment l'afficher, et la synchronisation ne perd plus de séances.",
    items: [
      { text: "Aide → « Voir mes cours dans mon agenda » : comment afficher « Cours PEF — votre nom » sur ordinateur, dans l'application Google Agenda, dans le calendrier de l'iPhone ou de Samsung, et dans Outlook ou une autre application (adresse iCal). Leçon « Mes cours dans mon agenda personnel » dans la Formation.", roles: ["trainer"] },
      { text: "Chaque événement indique le groupe et la salle, avec son adresse et « Comment trouver la salle » quand elles sont renseignées. Les séances déplacées ou annulées sont mises à jour la nuit suivante ; l'agenda est en lecture seule.", roles: ["trainer"] },
      { text: "La synchronisation ne réécrit plus que les séances qui ont changé et réessaie quand Google limite le débit : plus de séances manquantes. Un formateur renommé ou dont l'email a été ajouté ou corrigé voit son agenda renommé et repartagé automatiquement (ou tout de suite avec « Synchroniser maintenant », dont le bilan est détaillé).", roles: TEAM },
      { text: "Sur la fiche formateur, le champ Email rappelle qu'une adresse Google est préférable : c'est elle qui reçoit l'agenda. Aide → « Les agendas Google des formateurs » pour dépanner un formateur qui ne voit rien.", roles: TEAM },
      { text: "Direction : nouvel agenda « Cours PEF — Tous les formateurs » (toutes les séances, formatrice dans le titre) et tous les comptes admin reçoivent chaque agenda en écriture. Paramètres → « Voir tous les agendas » : la liste, les partages et « Ouvrir dans Google Agenda ».", roles: ["admin"] },
    ],
    training: [{ moduleId: "f1-prise-en-main", lessonId: "agenda", label: "Mes cours dans mon agenda personnel" }],
  },
  {
    id: "2026-09-11-leads-restaurateurs",
    module: "leads",
    date: "2026-09-11",
    title: "Leads restaurateurs : le mini-CRM du setter",
    summary: "Nouveau menu « Leads resto » : les restaurateurs qui laissent leurs coordonnées (campagne parlerresto) sont rappelés sous 24 h, qualifiés en 7 questions et transformés en rendez-vous — avec les SMS et emails du kit pré-remplis.",
    items: [
      { text: "Menu « Leads resto » : « À traiter aujourd'hui » (nouveaux à rappeler sous 24 h, relances dues, SMS de rappel de RDV, RDV du jour), l'entonnoir par statut, la liste filtrable (statut, score, segment, suivi, recherche).", roles: LEADS },
      { text: "Sur chaque fiche : Appeler, SMS, WhatsApp et Email pré-remplis avec les modèles du kit (appel manqué, dernière tentative, rappel de RDV la veille, confirmation, documentation, relance J3, rupture J10, no-show), chacun tracé dans le journal.", roles: LEADS },
      { text: "Après chaque tentative, la cadence J0 → J1 → J3 → J6 → J10 propose la prochaine action et sa date ; l'horloge du service dit quand ne pas appeler (jamais 11h30-14h30, jamais après 17h30).", roles: LEADS },
      { text: "En haut de la liste, les chiffres du point hebdo : reçus, rappelés sous 24 h, qualifiés, RDV pris, show rate, gagnés, pipeline. Export CSV aux colonnes du Sheet de suivi ; import par collage.", roles: ["admin", "coordinator"] },
      { text: "Nouveau rôle « Commercial (setter) » (Paramètres → Utilisateurs) : accès aux leads, à la Formation et à l'Aide seulement — jamais aux apprenants ni aux formateurs. Bouton « Réglages » sur la page Leads : date du prochain groupe, Calendly, créneaux types.", roles: ["admin", "coordinator"] },
      { text: "Les leads arrivent tout seuls : Réglages → adresse du webhook à coller dans Brevo (automation « Appeler un webhook »), dans le formulaire de la landing, dans Make pour Meta Lead Ads et dans Calendly (le RDV se pose sur la fiche). Chaque nouveau lead est attribué au setter et annoncé par email « à rappeler sous 24 h » ; les doublons sous 30 jours sont notés, pas recréés.", roles: ["admin", "coordinator"] },
      { text: "Quand un restaurateur remplit le formulaire, sa fiche apparaît toute seule dans « À rappeler sous 24 h » et vous recevez un email avec le lien : plus rien à recopier.", roles: ["setter"] },
    ],
    training: [{ moduleId: "m1-leads", lessonId: "journee", label: "Ma journée de setter" }],
  },
  {
    id: "2026-09-09-conges-formateurs",
    date: "2026-09-09",
    title: "Congés et absences depuis votre compte",
    summary: "Nouveau menu « Congés » : les salariés demandent leurs congés, les vacataires et prestataires déclarent leurs absences, la coordination est prévenue par email.",
    items: [
      { text: "Menu « Congés » ou carte « Mes congés et absences » du Dashboard : dates, motif, une précision. Salarié(e) : demande validée par la coordination, réponse par email. Vacataire ou prestataire : absence enregistrée tout de suite.", roles: ["trainer"] },
      { text: "Une absence validée est respectée par le planning : aucune séance ne vous sera placée dessus.", roles: ["trainer"] },
      { text: "Menu « Congés » : les demandes à valider, les absences à venir de l'équipe, l'historique. Valider / refuser en un clic avec un mot au formateur ; l'email de demande compte les séances déjà planifiées sur la période. Rappel dans « À faire aujourd'hui » et l'email du matin.", roles: TEAM },
    ],
    training: [
      { moduleId: "f3-reflexes", lessonId: "imprevus", label: "Imprévus et changements" },
      { moduleId: "c3-equipe", lessonId: "formateurs", label: "Un formateur prêt à planifier" },
    ],
  },
  {
    id: "2026-09-09-planning-a-diffuser",
    date: "2026-09-09",
    title: "Le planning du groupe, prêt à envoyer",
    summary: "Sur chaque fiche de groupe : PDF apprenants, PDF financeur, CSV, calendrier .ics, WhatsApp par inscrit et email groupé avec le PDF.",
    items: [
      { text: "Carte « Diffuser le planning » sur la fiche du groupe : PDF lisible pour les apprenants (par mois, lieu, numéro à prévenir), PDF prévisionnel pour le financeur (durées, cumul, statut des séances), CSV et calendrier .ics.", roles: TEAM },
      { text: "À côté de chaque inscrit, « Planning WhatsApp » envoie les horaires, les dates et le lieu déjà écrits ; « Email + PDF aux inscrits » envoie le tout en une fois.", roles: TEAM },
      { text: "Votre planning de groupe est disponible en PDF et en calendrier .ics depuis la fiche du groupe : ajoutez toutes vos séances à votre téléphone en un geste.", roles: ["trainer"] },
      { text: "Le planning affiche le samedi et les cours du soir jusqu'à 21h30 : le B1 de Berthoud (mardi soir, samedi matin) est visible.", roles: ALL },
      { text: "Les heures affichées sur le planning sont désormais exactes : elles étaient décalées de deux heures (fuseau horaire). Les feuilles d'émargement, rappels et plannings PDF étaient déjà justes.", roles: ALL },
      { text: "Les couleurs du planning sont celles des formatrices (légende en haut) : on voit d'un coup d'œil qui est où. Un sélecteur permet de repasser aux couleurs par financeur ou par salle. La couleur se change sur la fiche de la formatrice.", roles: ALL },
      { text: "Prise de photo à la caméra réparée : l'image n'est plus noire, et si le navigateur refuse la caméra, un message l'explique et propose de choisir une photo.", roles: TEAM },
      { text: "Les salles ont maintenant une adresse et des consignes « Comment trouver la salle » (Salles → crayon) : métro, entrée, étage, interphone. Elles apparaissent dans les plannings, le calendrier et les messages aux apprenants (convocation, rappel, inscription, planning).", roles: TEAM },
    ],
    training: [{ moduleId: "c5-vie-quotidienne", lessonId: "documents", label: "Les documents financeurs" }],
  },
  {
    id: "2026-09-09-messages-par-etape",
    date: "2026-09-09",
    title: "Un message WhatsApp par étape",
    summary: "Le bouton WhatsApp envoie désormais un message différent selon l'étape : premier contact, relance, lien du test, convocation, place proposée, inscription.",
    items: [
      { text: "Le message est choisi tout seul : un contacté dont le test reste à faire reçoit son lien, un convoqué reçoit la date et la salle de sa réunion, un inscrit reçoit son groupe et la date du premier cours.", roles: TEAM },
      { text: "Bouton « Messages » dans l'onglet Admission : retouchez chaque texte, avec aperçu, sans rien demander à personne. Les emails de convocation et de rappel suivent les mêmes textes.", roles: TEAM },
      { text: "Nouvelle carte « Évalués, à inscrire » : les personnes dont le test oral est fait et qui attendent un groupe.", roles: TEAM },
      { text: "Un bandeau « Nouveau » défile en haut de votre Dashboard à chaque mise à jour : un clic ouvre la leçon, la croix le masque jusqu'à la prochaine nouveauté. Le même bandeau vous accueille sur l'écran de connexion.", roles: ALL },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, test oral" }],
  },
  {
    id: "2026-09-05-admission-whatsapp",
    date: "2026-09-05",
    title: "Admission sur WhatsApp, réunions d'information, test oral",
    summary: "Tout le parcours entre la demande de cours et l'inscription se pilote dans l'onglet Admission de la page Apprenants.",
    items: [
      { text: "Un bouton ouvre WhatsApp avec le message déjà écrit ; le contact est noté dans un journal partagé et le statut d'admission avance tout seul (nouveau → contacté → convoqué → évalué → inscrit).", roles: TEAM },
      { text: "Réunions d'information : convoqués par cases à cocher, convocation WhatsApp ou email en un clic, confirmation, présence, rappel la veille.", roles: TEAM },
      { text: "Le test oral d'entrée se saisit en 20 secondes pendant la réunion : il remplit le niveau de la fiche et le dossier d'entrée PDF.", roles: TEAM },
      { text: "Sur la fiche de chaque apprenant, vous voyez maintenant son niveau à l'oral (test d'entrée) et par quel canal il nous a contactés : utile avant le premier cours.", roles: ["trainer"] },
      { text: "Champ « Nous a contactés par » (bouche-à-oreille, France Travail, réseaux sociaux…) et carte « D'où viennent les demandes » ; le bilan financeur montre la répartition par canal.", roles: TEAM },
    ],
    training: [{ moduleId: "c3-equipe", lessonId: "admission", label: "L'admission : WhatsApp, réunion d'information, test oral" }],
  },
  {
    id: "2026-09-04-qualiopi-et-invitation-test",
    date: "2026-09-04",
    title: "Qualiopi 100 % dans l'ERP et invitation au test prête à envoyer",
    summary: "Analyse du besoin à l'entrée, registre de veille et sous-traitance : plus aucun indicateur Qualiopi hors de l'outil.",
    items: [
      { text: "Fiche apprenant : bloc « Analyse du besoin à l'entrée » (objectif, besoin exprimé, date d'entretien) et dossier d'entrée PDF à télécharger.", roles: TEAM },
      { text: "Page Qualité : registre de veille (une entrée par mois suffit, rappel automatique le 1er du mois) et carte Sous-traitance.", roles: TEAM },
      { text: "« Copier l'invitation » au test : le message complet (consignes + lien, signé de votre prénom) prêt à coller.", roles: TEAM },
      { text: "Suppression sécurisée d'un apprenant, unitaire ou en lot : impossible s'il a une inscription ou un émargement.", roles: TEAM },
    ],
    training: [
      { moduleId: "c5-vie-quotidienne", lessonId: "qualite", label: "Assiduité et audit Qualiopi" },
      { moduleId: "c3-equipe", lessonId: "positionnement", label: "Le test de positionnement" },
    ],
  },
  {
    id: "2026-08-31-rappels-voix-humaine",
    date: "2026-08-31",
    title: "Rappels automatiques, relances et test à voix humaine",
    summary: "Moins d'absents, moins de feuilles oubliées, et un test de positionnement que même un non-lecteur peut passer.",
    items: [
      { text: "Vos apprenants reçoivent la veille de chaque cours un email de rappel (groupe, heure, salle) si les rappels sont activés sur le groupe.", roles: ALL },
      { text: "Une feuille d'émargement oubliée ? Vous recevez un email de relance avec le lien direct, et un encadré rouge sur votre Dashboard.", roles: ["trainer"] },
      { text: "Le test de positionnement commence par un bloc 100 % audio et tactile, avec une vraie voix humaine : les personnes jamais scolarisées ne sont plus mises en échec par la lecture.", roles: ALL },
      { text: "Vos jours de formation (université) sont dans le planning : aucune séance ne sera placée dessus.", roles: ["trainer"] },
      { text: "Guide du formateur en 8 pages (PDF) et plaquette de l'outil disponibles auprès de la coordination.", roles: ALL },
    ],
    training: [
      { moduleId: "f2-emargement", lessonId: "cloturer", label: "Clôturer : le geste qui compte" },
      { moduleId: "f3-reflexes", lessonId: "imprevus", label: "Imprévus et changements" },
    ],
  },
];

// Nouveautés visibles par un rôle (au moins un point le concerne), les plus récentes d'abord.
export function updatesForRole(role: AppRole, deniedModules: readonly string[] = []): AppUpdate[] {
  return APP_UPDATES
    .filter((u) => !u.module || !deniedModules.includes(u.module))
    .map((u) => ({ ...u, items: u.items.filter((i) => i.roles.includes(role)) }))
    .filter((u) => u.items.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// Éléments du bandeau « Nouveau » (Dashboard, connexion) : les plus récents d'abord.
export function tickerItemsForRole(role: AppRole | null, limit = 3, deniedModules: readonly string[] = []): { id: string; date: string; title: string; summary: string; href: string }[] {
  const source = role ? updatesForRole(role, deniedModules) : [...APP_UPDATES].sort((a, b) => b.date.localeCompare(a.date));
  return source.slice(0, limit).map((u) => ({
    id: u.id,
    date: new Date(`${u.date}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }),
    title: u.title,
    summary: u.summary,
    href: u.training[0] ? `/formation/${u.training[0].moduleId}` : "/formation",
  }));
}

export function formatUpdateDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}
