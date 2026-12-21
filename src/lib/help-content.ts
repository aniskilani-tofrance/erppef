import type { AppRole } from "@/lib/auth";
import type { ModuleKey } from "@/lib/modules";

// Contenu du manuel et de la FAQ. Chaque section/question déclare les rôles
// concernés : la page Aide ne montre à chacun que ce qui le concerne.

export type HelpArticle = {
  title: string;
  steps: string[]; // une étape par ligne, langage simple
};

export type HelpSection = {
  id: string;
  title: string;
  roles: AppRole[]; // rôles qui voient la section
  module?: ModuleKey; // section masquée pour une personne à qui ce module a été retiré
  articles: HelpArticle[];
};

const ALL: AppRole[] = ["admin", "coordinator", "trainer", "viewer"];
const TEAM: AppRole[] = ["admin", "coordinator"];

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: "demarrer",
    title: "Démarrer",
    roles: [...ALL, "setter", "stagiaire"],
    articles: [
      {
        title: "Se connecter",
        steps: [
          "Ouvrez https://pef-erp.vercel.app sur ordinateur, tablette ou téléphone.",
          "Saisissez votre email professionnel et votre mot de passe, puis « Se connecter ».",
          "Première connexion ? Vous avez reçu un email d'invitation : cliquez sur son lien et choisissez votre mot de passe.",
        ],
      },
      {
        title: "Mot de passe oublié ou à changer",
        steps: [
          "Oublié : sur l'écran de connexion, cliquez « Mot de passe oublié ? », saisissez votre email, puis suivez le lien reçu par email.",
          "Le changer : une fois connecté, menu « Mon compte » (en bas à gauche) → saisissez l'actuel puis le nouveau.",
        ],
      },
      {
        title: "Se former à l'outil",
        steps: [
          "Menu « Formation » : des parcours interactifs par rôle (leçons courtes, exercices réels, quiz de validation).",
          "Comptez 30 minutes pour le parcours Formateur, 1 h 20 pour le parcours Coordinateur — à votre rythme, la progression est mémorisée.",
          "Refaites un module quand vous voulez : c'est la meilleure façon de découvrir une fonction que vous n'utilisez pas encore.",
        ],
      },
      {
        title: "Suivre les nouveautés de l'outil",
        steps: [
          "À chaque mise à jour, vous recevez un email « Quoi de neuf » : ce qui change pour votre rôle, en français simple, avec le lien vers la leçon de la Formation qui l'explique.",
          "Dès la connexion, un bandeau « Nouveau » défile en haut du Dashboard (et sur l'écran de connexion) : un clic ouvre la leçon concernée, la croix le masque jusqu'à la prochaine nouveauté. Passez la souris dessus pour l'arrêter.",
          "Menu « Formation » : la carte « Quoi de neuf » reprend les dernières nouveautés qui vous concernent. Refaire la leçon prend 5 minutes.",
          "Une idée, un irritant, une question : répondez à l'email. L'outil évolue chaque semaine avec vos retours.",
        ],
      },
      {
        title: "S'y retrouver dans le menu",
        steps: [
          "Dashboard : votre page d'accueil — elle s'adapte à votre rôle.",
          "Planning : le calendrier de toutes les séances (vue liste sur téléphone). Une couleur par formatrice, légende en haut ; le sélecteur « Couleurs » permet de colorer par financeur ou par salle. Chaque formatrice choisit sa couleur sur sa fiche (Formateurs → crayon).",
          "Recherche rapide : ⌘K (ou Ctrl+K), ou la loupe en haut du menu — tapez un nom d'apprenant, de groupe, de formateur ou de salle et sautez-y directement.",
          "Numéros uniques : chaque apprenant a une référence A-0001 et chaque groupe une référence G-0001 (visibles dans les listes et les fiches, reprises dans les exports financeurs). Tapez « A-42 » ou « G-7 » dans la recherche pour un accès direct.",
          "Le Dashboard commence par « À faire aujourd'hui » : feuilles d'émargement à clôturer, groupes qui démarrent sans salle ou sans formateur — chaque ligne est cliquable vers l'action.",
          "Groupes / Apprenants / Formateurs / Salles : les fiches de l'organisme.",
          "Qualité et Paramètres : réservés à l'équipe de coordination.",
        ],
      },
    ],
  },
  {
    id: "formateur",
    title: "Au quotidien (formateur)",
    roles: ["trainer", "admin", "coordinator"],
    articles: [
      {
        title: "Ma journée",
        steps: [
          "À la connexion, votre Dashboard affiche vos séances du jour (animées ou co-animées) : heure, salle, nombre d'inscrits, ce qui a été noté la dernière fois, et un bouton « Émargement et cahier de séance ». Sans cours aujourd'hui, le prochain est annoncé.",
          "Vous êtes aussi coordinatrice ? Votre Dashboard commence par « Mes cours aujourd'hui », puis le pilotage en dessous.",
          "Un encadré rouge signale vos feuilles d'émargement oubliées : clôturez-les au plus vite, ce sont des documents obligatoires. Un email vous les rappelle le soir même (vers 19h30) et le lendemain matin.",
          "Vos cours apparaissent aussi dans votre agenda Google personnel (« Cours PEF — votre nom »), mis à jour chaque nuit.",
        ],
      },
      {
        title: "Voir mes cours dans mon agenda (Google, iPhone, Outlook…)",
        steps: [
          "Rien à installer : l'ERP crée un agenda Google « Cours PEF — votre nom » et le partage avec l'adresse email de votre fiche formateur. Chaque nuit il y pousse vos séances à venir (groupe, salle, adresse et « Comment trouver la salle » quand elles sont renseignées) et met à jour celles qui ont été déplacées ou annulées. Vous pouvez le lire, pas le modifier : le planning se change avec la coordination.",
          "Sur ordinateur : ouvrez calendar.google.com avec cette adresse. L'agenda est dans la colonne de gauche, sous « Autres agendas » (Google vous a aussi envoyé un email « … a partagé un agenda avec vous »). Cochez-le pour l'afficher, décochez-le pour le masquer.",
          "Application Google Agenda (Android ou iPhone) : menu ☰ → tout en bas « Paramètres » → sous votre compte, touchez « Cours PEF — votre nom » → activez « Synchroniser ». Vos cours s'affichent avec vos autres agendas ; réglez une notification par défaut pour être prévenu(e) avant chaque séance.",
          "Calendrier de l'iPhone (l'application Apple) : les agendas partagés ne sont pas repris par défaut. Dans Safari, connecté(e) à votre compte Google, ouvrez calendar.google.com/calendar/syncselect, cochez « Cours PEF — votre nom » et enregistrez. Vérifiez aussi que votre compte Google est ajouté dans Réglages → Apps → Calendrier → Comptes, avec « Calendriers » activé.",
          "Calendrier Samsung : il reprend les agendas de votre compte Google. Ouvrez-le → ☰ → « Gérer les calendriers » → cochez « Cours PEF — votre nom » (si besoin, activez d'abord « Synchroniser » dans l'application Google Agenda).",
          "Outlook, Thunderbird ou une autre application : dans calendar.google.com → ⚙️ Paramètres → à gauche, « Cours PEF — votre nom » → « Intégrer l'agenda » → copiez « Adresse secrète au format iCal ». Dans l'autre application, choisissez « Ajouter un calendrier depuis Internet » (ou « par URL ») et collez l'adresse : l'agenda se met à jour tout seul, avec quelques heures de délai selon l'application. Ne partagez jamais cette adresse : elle donne accès à votre agenda.",
          "Vous ne trouvez pas l'agenda ? Il faut que l'email de votre fiche formateur soit une adresse Google (Gmail, ou une adresse professionnelle sur Google comme @parleremploi.fr) et que vous soyez connecté(e) avec elle. Sinon, demandez à la coordination de corriger l'email de votre fiche : l'agenda est repartagé à la synchronisation suivante (chaque nuit, ou tout de suite avec « Synchroniser maintenant »).",
        ],
      },
      {
        title: "Faire signer la feuille d'émargement",
        steps: [
          "Depuis votre Dashboard ou le Planning, ouvrez la séance → « Feuille d'émargement » → « Ouvrir l'émargement ».",
          "Scannez le QR code avec la tablette (ou votre téléphone) : la liste des apprenants s'affiche avec leurs photos.",
          "Faites circuler la tablette : chacun touche son nom, signe au doigt, valide. Sa ligne se verrouille avec une coche verte.",
          "Sur votre écran, posez les statuts manquants : « Retard », « Absent » ou « Excusé » (les non-signés sans statut seront marqués absents à la clôture).",
          "« Excusé » (bouton bleu) : la personne a prévenu de son absence. Un champ « Motif » s'ouvre, facultatif (rendez-vous médical, préfecture, enfant malade…), puis « Valider « Excusé » ». Une ligne « Excusé » a un statut : elle ne devient pas « Absent » à la clôture.",
          "Cliquez « Contre-signer et clôturer », signez à votre tour : la séance passe automatiquement en « réalisée ».",
          "Un retardataire arrive après coup ? Le lien reste valable jusqu'à la clôture (au plus tard 24 h après la séance).",
        ],
      },
      {
        title: "Faire signer l'adhésion, le contrat et le règlement (cours PEF et ateliers)",
        steps: [
          "Fiche de votre groupe → carte « Adhésion, contrat et règlement intérieur » : qui a signé (vert), qui doit encore signer (ambre).",
          "En classe, comme l'émargement (le plus simple) : lisez les trois documents au groupe, ouvrez l'émargement de la séance, puis touchez « Documents à signer » en haut de la feuille qui circule. La liste des inscrits s'affiche : chacun touche son nom, coche chaque document (« Relire le texte » s'il le souhaite), signe au doigt et passe le téléphone. Ceux qui ont tout signé sont grisés.",
          "« Faire signer ici » : la page de signature de la personne s'ouvre sur votre tablette. Donnez-lui la tablette : elle lit, coche « J'ai lu », signe au doigt. Puis revenez à la fiche groupe pour la personne suivante.",
          "La personne préfère lire chez elle ? « Lien WhatsApp » : le message est prêt, vous l'envoyez.",
          "La cotisation (40 €) est encaissée par la coordination, pas en cours.",
        ],
      },
      {
        title: "Une personne a prévenu de son absence : le statut « Excusé »",
        steps: [
          "Feuille ouverte : bouton bleu « Excusé » sur sa ligne, motif facultatif (une ligne), puis « Valider « Excusé » ». La ligne affiche le badge bleu « Excusé », le motif et « excusé le JJ/MM par Prénom ».",
          "Ce que ça change : la personne n'apparaît pas dans « Absents à relancer », ne reçoit pas de relance, et cette absence ne compte pas dans une série d'absences ni dans les alertes de décrochage.",
          "Pour les heures, c'est une absence : les heures ne sont pas réalisées. Les bilans la montrent à part : « 4 absences, dont 1 absence justifiée ».",
          "Elle vient finalement ? Elle signe sur la tablette comme les autres : la ligne passe « Présent » et le motif s'efface.",
          "Feuille déjà clôturée : seule la coordination peut excuser l'absence (« Excuser » sur la ligne), sans rouvrir la feuille. Prévenez-la.",
          "Le motif reste dans l'ERP : il n'apparaît jamais sur la feuille PDF ni dans les envois au financeur, qui indiquent seulement « Excusé ». N'écrivez pas de détail médical : « rendez-vous médical » suffit.",
        ],
      },
      {
        title: "Remplir le cahier de séance",
        steps: [
          "Sur la page d'émargement de la séance, carte « Cahier de séance » : écrivez « Ce qu'on a fait aujourd'hui » et « Pour la prochaine fois » (deux lignes suffisent), puis « Enregistrer ».",
          "Vous pouvez le compléter ou le corriger après la clôture de la feuille.",
          "À la séance suivante du groupe, l'encadré « La dernière fois » le réaffiche, et votre Dashboard en montre un résumé : utile pour vous, pour une co-animatrice et pour une remplaçante.",
          "Qui peut l'écrire ? La formatrice et la co-animatrice de la séance, et la coordination. Les autres le lisent.",
        ],
      },
      {
        title: "Poser un congé ou déclarer une absence",
        steps: [
          "Menu « Congés » (ou la carte « Mes congés et absences » du Dashboard) : dates, motif, une précision si besoin.",
          "Congé, maladie, formation : c'est toujours une demande, quel que soit votre contrat. La direction la valide ou la refuse, vous recevez la réponse par e-mail. Tant qu'elle est « À valider », vous pouvez la retirer.",
          "Autre absence : salarié(e), c'est aussi une demande ; vacataire, prestataire, stagiaire ou bénévole, elle est enregistrée tout de suite et la coordination est prévenue par e-mail.",
          "Une absence validée est respectée par le moteur de planning : aucune séance ne vous sera placée dessus. Les séances déjà planifiées sur la période apparaissent dans la page « Remplacements » de la coordination, qui les confie à une collègue.",
          "On vous confie un remplacement ? Vous recevez un email avec le groupe, la date, la salle et le lien vers la séance, où le cahier vous dit ce qui a été fait la dernière fois.",
        ],
      },
      {
        title: "Évaluer mes apprenants à mi-parcours et en fin de parcours",
        steps: [
          "Vous recevez un email une semaine avant chaque jalon, puis la veille : « Ouvrir la grille d'évaluation ». Le menu « Évaluations » liste aussi vos groupes avec les dates.",
          "Pour chaque apprenant, quatre compétences (comprendre à l'oral, parler, lire, écrire) en trois crans : NA non acquis, EC en cours d'acquisition, A acquis. Puis le niveau atteint et, si vous voulez, un mot d'appréciation. C'est enregistré à chaque clic, deux minutes par personne.",
          "En appui, le petit test : « Lancer les tests » crée un lien par apprenant (20 questions au niveau du groupe, 15 à 20 minutes sur téléphone), à envoyer par WhatsApp. Quand il est passé, « Reprendre » pré-remplit la ligne : ajustez d'après ce que vous observez en classe, votre grille est la référence.",
          "En fin de parcours, quand les quatre compétences sont renseignées, l'icône attestation donne le PDF à remettre à l'apprenant avec son certificat de réalisation.",
        ],
      },
      {
        title: "Signaler une absence ou un imprévu",
        steps: [
          "Prévenez votre coordinateur : il enregistre votre absence sur votre fiche, et le planning en tient compte.",
          "Séance à déplacer : c'est aussi le coordinateur qui la déplace dans le Planning (glisser-déposer).",
        ],
      },
    ],
  },
  {
    id: "stagiaire",
    title: "Stagiaires : accès à un groupe",
    roles: ["stagiaire", "admin", "coordinator"],
    articles: [
      {
        title: "Ce que voit un stagiaire",
        steps: [
          "Uniquement les groupes auxquels la coordination l'a rattaché : leur fiche, leurs apprenants inscrits, leurs séances et leur planning.",
          "L'émargement de ces séances : ouvrir la feuille, poser les statuts, clôturer avec sa signature, remplir le cahier de séance. La réouverture d'une feuille clôturée reste à la coordination.",
          "Le kit de chaque séance : Planning → cliquer la séance → « Télécharger le kit (PDF) ».",
          "Les documents administratifs du groupe : attestations d'entrée, certificats de réalisation, export d'assiduité (CSV), historique des feuilles d'émargement envoyées au financeur, PDF de chaque feuille.",
          "Jamais : les autres groupes, les dossiers scannés (pièces d'identité, justificatifs), l'historique d'admission, les tests, les évaluations et attestations d'acquis, les formateurs, les leads.",
        ],
      },
      {
        title: "Rattacher un stagiaire à un groupe (coordination)",
        steps: [
          "Paramètres → Utilisateurs → « Inviter un utilisateur », rôle « Stagiaire — ses groupes uniquement ».",
          "Fiche du groupe → carte « Stagiaires du groupe » → choisir le stagiaire → « Ajouter ». Un stagiaire peut suivre plusieurs groupes.",
          "Pour couper l'accès à un groupe : la croix à côté de son nom. Fin de stage : « Retirer l'accès » dans Paramètres.",
        ],
      },
    ],
  },
  {
    id: "parametrage",
    title: "Paramétrer l'organisme",
    roles: TEAM,
    articles: [
      {
        title: "Retirer un module à une personne",
        steps: [
          "Le rôle dit ce qu'un type de compte peut faire. Vous pouvez en plus retirer un module précis à une personne : Financements, Leads resto, Prospection, Candidats POEI.",
          "Paramètres → Utilisateurs → menu ⋯ de la personne → « Modules retirés… » : cochez les modules à lui retirer, puis « Enregistrer ». Un repère orange « N modules retirés » apparaît sur sa ligne.",
          "Effet immédiat : le module disparaît de son menu, ses pages renvoient au tableau de bord, la base lui refuse les données, et elle ne reçoit plus les e-mails de ce module (nouveautés, rappels d'échéances).",
          "Pour rendre l'accès : décochez. Vous ne pouvez pas vous retirer un module à vous-même.",
        ],
      },
      {
        title: "Le socle : dispositifs, financeurs, salles, fermetures",
        steps: [
          "Paramètres → « Catalogue des dispositifs » : créez vos formations (code, volume d'heures, rythme par défaut).",
          "Niveaux : indiquez le niveau de base (entrée) — le niveau visé se remplit automatiquement avec le niveau CECRL suivant (modifiable, jusqu'au C2).",
          "Vous pouvez désigner un « formateur à privilégier » : il sera présélectionné à chaque création de groupe sur ce dispositif.",
          "Supprimer un dispositif : possible seulement s'il n'a servi à aucun groupe ; sinon l'ERP propose de le désactiver (l'historique est conservé).",
          "Paramètres → « Financeurs » : chaque financeur a une couleur, celle des séances dans le planning.",
          "Salles : nom, capacité, équipements. Une salle inactive n'est plus proposée par le moteur.",
          "Horaires d'ouverture par salle : bouton « Horaires » sur la carte de la salle — définissez ses créneaux (ex. lundi 9h-12h) si elle n'est pas disponible en continu ; sans créneau, elle suit les horaires de l'organisme.",
          "Paramètres → « Fermetures » : posez vos fermetures exceptionnelles ; fériés et vacances scolaires zone C sont déjà connus.",
        ],
      },
      {
        title: "Valider les congés",
        steps: [
          "Menu « Congés » : les demandes à valider, les absences à venir de toute l'équipe, l'historique des décisions. Aussi sur la fiche de chaque formateur (carte « Absences et congés ») et dans « À faire aujourd'hui ».",
          "Congé, maladie et formation sont toujours à valider, quel que soit le contrat : vous recevez un e-mail « À valider : … » avec le nombre de séances déjà planifiées sur la période.",
          "Même règle depuis la fiche d'un formateur (« Ajouter une absence ») : saisie par la direction, l'absence est validée ; saisie par la coordination ou la formatrice, un congé, une maladie ou une formation part « À valider » et la direction reçoit l'e-mail. La base de données applique la même règle, quel que soit le chemin.",
          "Seule la direction (compte admin) voit les boutons « Valider » / « Refuser » (avec un mot pour le formateur, prévenu par e-mail). La coordination voit les demandes « À valider par la direction » et prépare les remplacements.",
          "Autre absence d'un vacataire, prestataire, stagiaire ou bénévole : enregistrée sans validation, vous recevez l'e-mail d'information.",
          "Seules les absences validées sont prises en compte par le moteur et affichées dans le bandeau « Absences » du Planning.",
        ],
      },
      {
        title: "Créer un formateur (et son compte)",
        steps: [
          "Formateurs → « Nouveau formateur » : photo, contrat, coût horaire chargé, plafond d'heures hebdo, priorité.",
          "Renseignez ses disponibilités récurrentes sur sa fiche : le moteur ne le placera jamais en dehors.",
          "Si vous saisissez son email, il reçoit automatiquement une invitation à se connecter (rôle formateur, lié à sa fiche).",
          "Sur sa fiche, déposez CV et diplômes (« Qualifications ») : c'est votre preuve Qualiopi ind. 21-22.",
          "Supprimer un formateur (admin, icône poubelle sur sa fiche) : possible seulement s'il n'a ni groupe ni séance ; sinon l'ERP propose de le désactiver — il disparaît du moteur et des listes, l'historique des heures et émargements est conservé.",
        ],
      },
      {
        title: "Accueillir un stagiaire : co-animation ou atelier",
        steps: [
          "Un stagiaire est une fiche formateur avec le contrat « Stagiaire » (Formateurs → Nouveau formateur) : établissement et date de fin de stage, email pour son compte (rôle formateur), disponibilités, couleur sur le planning, agenda Google. Coût horaire : 0 ou la gratification. La convention de stage se dépose sur sa fiche, carte « Convention de stage et documents » (intitulé « Convention de stage ») : tant qu'elle n'y est pas, la fiche l'affiche en orange.",
          "Co-animation : sur la fiche du groupe, carte Formateur → « Co-animation » : choisissez le stagiaire (ou un second formateur). Il est posé sur toutes les séances à venir du groupe ; les séances passées ne bougent pas. Sur une séance précise : Planning → ouvrir la séance → « Co-animation ».",
          "Ce que voit le stagiaire : ses séances co-animées sur son Dashboard (badge « co-animation »), dans le Planning (filtre par formateur), dans son agenda Google, et il peut ouvrir la feuille d'émargement. La feuille reste contre-signée par la formatrice ; son nom apparaît « avec … (stagiaire) » sur la feuille et les plannings.",
          "Atelier propre : créez un groupe dont le formateur est le stagiaire. Le moteur ne propose jamais un stagiaire d'office (il le classe après les salariés et vacataires) : choisissez-le à la main dans la liste des formateurs proposés.",
          "Congés : un stagiaire déclare ses absences comme un vacataire (pas de validation), la coordination est prévenue. Un co-animateur ne peut pas être sur deux séances à la même heure : le planning refuse le chevauchement.",
        ],
      },
      {
        title: "Accueillir un bénévole : animer un atelier",
        steps: [
          "Un bénévole est une fiche formateur avec le contrat « Bénévole » (Formateurs → Nouveau formateur). Son coût horaire est fixé à 0 € : il n'est jamais rémunéré. Email pour son compte (rôle formateur), téléphone, disponibilités, couleur sur le planning, agenda Google : comme pour une formatrice.",
          "Atelier : créez le groupe (lecture-écriture, conversation, alphabétisation…) et choisissez le bénévole comme formateur. Le moteur ne propose jamais un bénévole d'office (il le classe après les salariés et vacataires) : choisissez-le à la main.",
          "Un atelier est complémentaire : un apprenant déjà inscrit dans un cours municipal ou associatif peut être inscrit aussi dans un atelier, tant que les horaires ne se chevauchent pas.",
          "Co-animation : un bénévole peut aussi épauler une formatrice (fiche groupe → carte Formateur → « Co-animation »). Son nom apparaît « avec … (bénévole) » sur la feuille d'émargement et les plannings.",
          "Ce que voit le bénévole : ses séances sur son Dashboard, dans le Planning et dans son agenda Google ; il fait l'appel et signe la feuille d'émargement de ses ateliers.",
          "Congés : un bénévole déclare ses absences comme un vacataire (pas de validation), la coordination est prévenue pour trouver un remplaçant ou annuler la séance.",
        ],
      },
      {
        title: "Gérer les comptes et les rôles",
        steps: [
          "Paramètres → « Utilisateurs et rôles » : la liste des comptes, avec le rôle modifiable (admin seulement).",
          "Le badge « Jamais connecté » signale un compte non activé ; « vu il y a X jours » indique la dernière connexion.",
          "Menu ⋯ de chaque utilisateur : renvoyer l'invitation, envoyer un lien de réinitialisation de mot de passe, renommer, ou retirer l'accès.",
          "Retirer l'accès est réversible : la personne ne peut plus se connecter mais sa fiche et son historique restent ; vous pouvez la réinviter plus tard.",
          "« Inviter un utilisateur » pour un non-formateur (coordinateur, lecture seule).",
          "Un changement de rôle s'applique à la prochaine connexion de la personne.",
        ],
      },
      {
        title: "Les agendas Google des formateurs",
        steps: [
          "Paramètres → carte « Agendas Google des formateurs » : l'ERP tient un agenda « Cours PEF — Prénom Nom » par formateur, partagé en lecture avec l'email de sa fiche, et un agenda « Cours PEF — Tous les formateurs » avec toutes les séances de l'organisme (formatrice dans le titre, « formateur à affecter » sinon). La synchronisation tourne chaque nuit vers 6 h ; « Synchroniser maintenant » lance une passe tout de suite et affiche le bilan (agendas, séances poussées, inchangées, retirées, agendas renommés, partages ajoutés, erreurs).",
          "Accès de la direction : tous les comptes ERP de rôle admin reçoivent automatiquement chaque agenda en écriture (un nouvel admin est ajouté à la passe suivante). Les coordinateurs reçoivent « Cours PEF — Tous les formateurs » en lecture. « Voir tous les agendas » liste chaque agenda avec ses partages et un bouton « Ouvrir dans Google Agenda » qui l'ajoute à votre Google Agenda s'il n'y est pas encore (connectez-vous avec votre adresse admin). Astuce : affichez seulement « Tous les formateurs » pour une vue d'ensemble, ou les agendas individuels pour comparer.",
          "Un formateur ne voit rien : (1) vérifiez que l'email de sa fiche est une adresse Google (Gmail ou @parleremploi.fr) ; (2) s'il vient d'être créé, renommé ou si son email a changé, cliquez « Synchroniser maintenant » : l'agenda est renommé et repartagé, Google lui envoie l'invitation ; (3) envoyez-lui Aide → « Voir mes cours dans mon agenda » pour l'afficher sur son téléphone ou dans Outlook.",
          "Chaque événement porte le groupe, la salle, son adresse et « Comment trouver la salle » : renseignez ces deux champs sur les fiches des salles pour que les formateurs les aient sous la main.",
          "L'ERP ne touche qu'à ses propres événements : ce que vous ajoutez à la main dans ces agendas est conservé. Une séance annulée ou déplacée disparaît ou bouge à la passe suivante ; seules les séances qui ont changé sont réécrites.",
          "Des erreurs « Rate Limit Exceeded » peuvent apparaître lors d'une première grosse passe (rentrée, nouveau formateur) : l'ERP réessaie de lui-même, et ce qui reste est rattrapé la nuit suivante.",
        ],
      },
    ],
  },
  {
    id: "groupes",
    title: "Groupes et planning",
    roles: TEAM,
    articles: [
      {
        title: "Créer un groupe (le moteur fait le planning)",
        steps: [
          "Groupes → « Nouveau groupe » : dispositif, financeur, date de début, effectif attendu.",
          "Cochez ou non « Pas de cours pendant les vacances scolaires » selon le public.",
          "Cadrage du calendrier : choisissez un rythme type (Matins 9h-12h, Après-midis 13h-16h, Journées, ou Personnalisé) et les jours de cours — décochez un jour pour limiter les déplacements des apprenants.",
          "Indiquez si besoin un formateur et une salle à privilégier : le moteur les favorise sans les imposer, et explique s'il doit s'en écarter.",
          "GROUPE DE NIVEAU : si le dispositif a un niveau d'entrée, le formulaire liste les apprenants de ce niveau sans groupe actif (niveau issu du test de positionnement), tous cochés — décochez au besoin : ils seront inscrits à la création du groupe.",
          "« Proposer un planning optimal » : le moteur choisit formateur et salle, saute fériés/vacances, et explique ses choix.",
          "Vérifiez la proposition (alternatives, coûts, avertissements) puis validez : toutes les séances sont créées d'un coup.",
        ],
      },
      {
        title: "Remplacer une formatrice absente",
        steps: [
          "Planning → « Remplacements » (ou la ligne « séances à remplacer » de « À faire aujourd'hui »).",
          "La page liste les séances des 3 prochaines semaines : formatrice absente (congé validé), demande de congé encore à valider, et séances sans formateur (ateliers bénévoles par exemple).",
          "Pour chacune, jusqu'à trois personnes libres sur le créneau : disponibilités de leur fiche, congés validés, plafond d'heures de la semaine et autres cours vérifiés. Le classement est celui du moteur : salariées d'abord, puis coût, stagiaires et bénévoles en dernier.",
          "« Confier à … » : la séance change de formatrice tout de suite, la remplaçante reçoit un email (groupe, date, salle, lien vers la séance et son cahier) et son agenda Google se met à jour la nuit.",
          "Personne de libre ? Déplacez la séance ou annulez-la dans le Planning ; les heures manquantes se replanifient depuis la fiche du groupe.",
          "Absence longue, départ, groupe resté « Non affecté » : « Changer de formateur » sur la fiche du groupe confie toutes les séances à venir en une fois (article suivant).",
        ],
      },
      {
        title: "Changer le formateur d'un groupe (toutes les séances à venir)",
        steps: [
          "Fiche du groupe → carte « Formateur » → « Changer de formateur » (« Choisir un formateur » si le groupe est « Non affecté »). Réservé à l'admin et à la coordination.",
          "Choisissez la personne dans l'équipe active (salariés, vacataires, prestataires, stagiaires, bénévoles) et la date d'effet : aujourd'hui par défaut. Seules les séances qui commencent à partir de cette date changent.",
          "Avant de valider, le dialogue dit ce qui va se passer : « 12 séances confiées à Anne, 2 restent à régler : … ». Les séances passées, annulées ou à feuille d'émargement clôturée ne bougent jamais.",
          "Restent à régler (non confiées) : les séances où la personne a déjà un cours (formatrice ou co-animatrice d'un autre groupe) et celles où elle a un congé, validé ou demandé. Elles gardent leur formateur actuel, ou restent « Non affecté » : changez-les une par une dans le Planning (ou « Remplacements » pour les 3 prochaines semaines).",
          "Simples avertissements (les séances sont confiées quand même) : plafond d'heures de la semaine dépassé, créneau en dehors des disponibilités de sa fiche.",
          "Si la personne co-animait le groupe, elle quitte la co-animation de ces séances : jamais formatrice et co-animatrice d'une même séance.",
          "À la validation, la nouvelle personne reçoit un email (groupe, jours, horaires, date d'effet, lieu, séances non confiées) ; l'ancienne aussi, avec les séances qu'elle garde. Les agendas Google suivent à la synchronisation de la nuit (Paramètres → « Synchroniser maintenant » pour ne pas attendre).",
          "Ma journée, le Planning, les feuilles d'émargement, les plannings PDF, les évaluations et les bilans affichent tout de suite la nouvelle personne.",
          "Le changement est noté dans les notes du groupe (« Formateur changé le 26/10 par Anis : Non affecté → Anne Philippon, à partir du 26/10 ») ; la dernière ligne s'affiche sous le nom, sur la carte Formateur.",
          "Pour une seule séance (absence d'un jour), passez plutôt par le Planning ou « Remplacements » → « Confier à … ».",
        ],
      },
      {
        title: "Inscrire les apprenants",
        steps: [
          "Typologie sans effort : saisissez l'adresse (rue + commune + CP) puis « Détecter depuis l'adresse » — la case QPV se coche seule (périmètres officiels ANCT 2024). Modifiable à la main.",
          "« Inscrire des apprenants… » (fiche du groupe) : recherche + filtres sur tous les critères (niveau, langue, quartier, commune, QPV, sexe, âge, situation, scolarisation, prescripteur), cases à cocher, inscription en lot. Le niveau d'entrée du dispositif est pré-filtré.",
          "Quartier (Saint-Ouen) : sélectionnez le quartier de résidence (Centre-Ville-Cordon, Les Docks, Vieux-Saint-Ouen, Debain-Michelet-Bauer, Garibaldi - Les Puces, Arago-Pasteur-Zola-Hugo) — il alimente le bilan territorialisé de la Ville.",
          "Le champ Quartier apparaît dès que la commune est Saint-Ouen, quelle que soit l'écriture (« Saint-Ouen », « St Ouen », « Saint-Ouen-sur-Seine »…) ou avec le code postal 93400. Une date de naissance invraisemblable (année mal tapée, moins de 15 ans ou plus de 100 ans) est refusée à l'enregistrement.",
          "Adresses importées : si la colonne Adresse (+ Commune ou CP) est remplie, la case QPV se détecte automatiquement à l'import et à la synchronisation Drive — plus rien à cliquer fiche par fiche.",
          "Fichier partagé Google Drive : déposez le tableur des apprenants dans le dossier « Apprenant ERPPEF » — les NOUVELLES lignes sont importées automatiquement chaque nuit (bouton « Synchroniser le Drive » pour ne pas attendre). Aucun doublon : les lignes déjà importées sont reconnues.",
          "Import en lot : « Choisir un fichier Excel » accepte directement le modèle .xlsx fourni (menus déroulants intégrés, notice incluse) — ou collez vos lignes. Les colonnes de typologie (Naissance, Sexe, Adresse, Commune, CP, Situation, QPV, RQTH, Scolarisation, Prescripteur, Quartier) alimentent les bilans financeurs dès la rentrée.",
          "Au fil de l'eau : fiche du groupe → « Créer et inscrire » (photo possible immédiatement, à la caméra).",
          "En masse : Apprenants → « Importer une liste » — collez votre tableau Excel (Prénom;Nom;Téléphone;Email;Langue;Niveau) et inscrivez tout le monde dans un groupe en une fois.",
          "L'effectif (n / capacité) s'affiche partout ; un badge rouge signale un dépassement.",
          "Supprimer un apprenant (icône poubelle, page Apprenants) : possible seulement s'il n'est inscrit dans aucun groupe et n'a jamais émargé — sa fiche, sa photo et son test sont alors effacés. Inscrit ? Retirez-le d'abord du groupe (fiche du groupe → « Retirer ») ou marquez sa sortie de parcours pour garder l'historique.",
          "Supprimer plusieurs apprenants : cochez-les dans la première colonne (la case d'en-tête coche tous les apprenants sans groupe affichés — combinez avec la recherche ⌘K pour cibler), puis « Supprimer (n) » en haut de la page. Les apprenants inscrits ne sont pas cochables.",
        ],
      },
      {
        title: "Positionner un apprenant (test de français)",
        steps: [
          "À la création d'un apprenant SANS niveau évalué, un test de positionnement est généré automatiquement (page Apprenants, colonne « Test de positionnement »).",
          "Bouton « WhatsApp » (colonne Test de positionnement) : WhatsApp s'ouvre avec l'invitation déjà écrite — consignes (ce n'est pas une évaluation, au calme, téléphone chargé, son au maximum, 5 à 35 minutes, réunion de rentrée à venir) + le lien personnel, signé de votre prénom. Relisez, appuyez sur Envoyer. Le contact est noté dans le journal d'admission.",
          "« Copier » : même message dans le presse-papiers, pour un SMS ou un email. Le lien est à usage unique.",
          "Depuis le 23/10/2026, c'est la nouvelle version du test (celle de ToFrance) : environ 30 minutes, sur téléphone. Les questions s'adaptent aux réponses : chacun ne passe que les questions utiles à son niveau (95 questions en tout, de Pré-alpha à B2).",
          "Réponses orales au micro du téléphone : la personne touche 🎤 et parle, le téléphone écrit ce qu'elle dit (reconnaissance vocale du navigateur, en français). Seul ce texte arrive dans l'ERP et il est noté : aucun enregistrement n'est gardé. Si le téléphone ne sait pas faire (Firefox, navigateur intégré de WhatsApp) ou si le micro est refusé, la personne écrit sa réponse. Votre entretien oral reste indispensable.",
          "Le test commence par un bloc « lire et écrire » 100 % audio et tactile (consignes lues à voix haute, grandes tuiles), après un petit entraînement (toucher un rond, choisir une image). Il repère les très bas niveaux : Pré-alpha, Alpha, Alpha avancé, Post-alpha. Une erreur est permise à chaque étape. Le test s'arrête seulement si la personne ne reconnaît pas encore les lettres (une tâche « se présenter », puis fin) ; sinon il continue pour tout le monde, et l'étape de lecture atteinte est notée.",
          "Comprendre (à l'oral, à l'écrit) : 3 questions par niveau, le niveau est acquis à 2 sur 3. Parler et écrire : si la tâche est réussie, on essaie le niveau au-dessus.",
          "Les questions A1/A2 sont lues à voix haute (consigne et réponses) : un petit lecteur n'est pas pénalisé par la lecture des consignes. Les écoutes sont limitées (2 pour comprendre à l'oral).",
          "Consignes dans la langue de la personne : ajoutez ?lang=en au lien (ou ar, es, pt, ru, uk, tr, ps pour le pachto, fa pour le dari/persan). Le formulaire d'inscription le fait tout seul en anglais et en arabe. Les questions restent en français : c'est la langue testée.",
          "Astuce accueil : lancez le test AVEC la personne (bouton « Commencer le test » appuyé ensemble) — c'est ce premier geste qui active le son sur iPhone/iPad.",
          "La personne peut fermer la page et reprendre plus tard avec le même lien : chaque petit bloc de réponses est enregistré (« Continuer le test »).",
          "À la fin, la personne voit seulement « Merci ! Votre test est enregistré. Nous vous contactons dès que possible. » et le numéro de l'association (bouton WhatsApp). Elle ne voit AUCUN niveau.",
          "Pour l'équipe : « Test fait · niveau » dans la liste, et le « Niveau évalué » de la fiche se remplit tout seul. Bouton « Détail » : le niveau par compétence (comprendre à l'oral, comprendre à l'écrit, parler, écrire, grammaire et vocabulaire), le palier « lire et écrire » et le profil (par ex. « Oral plus avancé que l'écrit »). Le même détail est sur la fiche (bloc « Parcours d'admission ») et dans le dossier d'entrée PDF.",
          "Tous les résultats au même endroit : Apprenants → onglet « Tests de niveau ». Chaque test fait, du plus récent au plus ancien : date, niveau du test et « Détail », niveau sur la fiche, entretien oral, statut d'admission (recherche par nom, téléphone ou A-0000). Avant les entretiens : sur la page de la réunion d'information, chaque convoqué affiche le résultat de son test à côté de son nom. Un résultat ne disparaît jamais : après « Refaire », la liste garde le résultat obtenu et indique « nouveau lien en attente ».",
          "Niveau global = le plus haut niveau atteint dans au moins 3 des 4 compétences. Correspondance sur la fiche : A1 non atteint → « A1.1 » ; « Illettrisme probable » → « Alpha », avec un repère dans le détail (penser aux savoirs de base, ANLCI) ; abandon à l'entraînement → « À évaluer avec un accompagnant » (une difficulté avec l'écran, pas un niveau de français).",
          "Lecture pas encore acquise (étape de lecture ratée et compréhension écrite A1 non atteinte) : le niveau global est l'étape de lecture AVEC le niveau à l'oral, par exemple « Alpha avancé · oral B1 », dans le détail et le dossier d'entrée PDF. Le « Niveau évalué » de la fiche reçoit l'étape de lecture seule (« Alpha avancé »). Même chose quand le test s'arrête aux lettres : « Alpha · oral A1 ».",
          "Les écrits sont corrigés par IA ; si l'IA ne répond pas, une correction simplifiée prend le relais. Dans tous les cas, c'est un REPÉRAGE à confirmer par un formateur.",
          "Le chiffre à côté du niveau n'est plus une note sur 100 : c'est la part des questions réussies parmi celles posées. Le test s'adapte à chacun : comparez les niveaux, pas ce chiffre. Les anciens tests gardent leur affichage.",
          "Le niveau reste modifiable à la main après votre entretien oral — le test en ligne est une aide, pas une sentence.",
          "« Générer le test » relance une nouvelle tentative (nouveau lien) si besoin — par exemple après plusieurs mois de cours.",
          "Les tests de mi-parcours et de fin de formation (fiche du groupe → Évaluations) ne changent pas.",
        ],
      },
      {
        title: "Ajuster le planning",
        steps: [
          "Glissez-déposez une séance pour la déplacer : si le créneau est pris (salle ou formateur), elle revient avec un message — impossible de créer un conflit.",
          "Cliquez une séance pour changer formateur, salle, ou l'annuler.",
          "Annuler une séance : « Annuler la séance » → choisissez le motif (absence imprévue du formateur, fermeture du lieu, effectif insuffisant, autre + une ligne de précision) → « Confirmer l'annulation ». La case « Décaler les kits » (cochée par défaut) fait glisser le kit de la séance annulée sur la séance suivante du groupe, et chaque kit suivant d'une séance, jusqu'à la première séance encore sans kit. Le kit décalé affiche « Décalé depuis la séance annulée du … ».",
          "Annulée au dernier moment ? Si le rappel de la veille est déjà parti (groupe avec rappels, annulation après 6 h 30 la veille), l'ERP envoie tout seul un e-mail « Cours annulé — ne venez pas » aux inscrits qui ont une adresse, et le note dans leur carnet. Le message de confirmation dit combien ont été prévenus. Pensez au WhatsApp pour ceux qui n'ont pas d'e-mail. Un groupe passé en « Annulé » ou « Terminé » ne déclenche plus aucun rappel.",
          "Les séances annulées n'apparaissent plus dans le calendrier : retrouvez-les sur la fiche du groupe (statut « Annulée » et motif). « Rétablir » les remet au planning en cas d'erreur ; les kits déjà décalés restent sur leurs nouvelles séances.",
          "Sélectionnez un créneau vide pour créer une séance ponctuelle (rattrapage).",
          "Supprimer une séance : lien discret en bas de sa fiche, en deux clics de confirmation. Refusé si elle a des émargements (registre légal) — annulez-la plutôt : l'annulation garde la trace, la suppression efface tout.",
          "Les vacances et fériés apparaissent en fond grisé.",
          "Les absences des formateurs (congés, jours de formation…) s'affichent dans le bandeau « Absences » en haut du calendrier — et en barres colorées dans les vues mois et année. Elles se saisissent sur la fiche du formateur, et le moteur ne planifie jamais dessus.",
        ],
      },
      {
        title: "Diffuser le planning (apprenants, financeurs)",
        steps: [
          "Fiche du groupe → carte « Diffuser le planning ». Quatre fichiers : « PDF apprenants » (lisible, par mois, avec le lieu et le numéro à prévenir), « PDF financeur » (prévisionnel avec durées, cumul d'heures, statut des séances, mentions légales), « CSV » (tableur, une ligne par séance) et « Calendrier .ics ».",
          "Le fichier .ics s'ouvre sur un téléphone ou dans Google Agenda / Outlook : toutes les séances s'ajoutent d'un coup. Envoyez-le par email ou WhatsApp, ou faites-le scanner.",
          "Pour un FINANCEUR, tous ses groupes d'un coup : Rapports → choisissez le financeur → « Plannings des groupes (PDF) » (page de garde récapitulative : groupe, jours et horaires, période, salle, formatrice, heures ; puis le planning prévisionnel détaillé de chaque groupe en cours ou à venir), ou CSV (une ligne par séance, colonne Groupe) ou .ics. Idéal pour la Ville de Saint-Ouen : les trois cours municipaux en un seul document.",
          "Pour un APPRENANT : liste Apprenants → colonne Groupes → icône calendrier à côté de ses groupes → PDF « Vos plannings de cours » (version apprenants, un chapitre par groupe s'il en a plusieurs). Le bouton n'apparaît qu'une fois la personne inscrite dans un groupe ; avant, donnez-lui le « PDF apprenants » depuis la fiche du groupe visé.",
          "Pour l'ACCUEIL ou la rentrée : page Groupes → « Tous les plannings (PDF) » : sommaire de tous les groupes en cours + chaque planning, à imprimer et afficher ; « version financeur » et .ics disponibles par la même adresse.",
          "Aux apprenants sur WhatsApp : à côté de chaque inscrit, « Planning WhatsApp » ouvre WhatsApp avec les horaires, les dates de début et de fin, le lieu et la règle des vacances déjà écrits (modèle « Planning du groupe », retouchable dans Apprenants → Admission → Messages).",
          "Par email : « Email + PDF aux inscrits » envoie le même message avec le PDF apprenants en pièce jointe à tous les inscrits qui ont une adresse.",
          "Au financeur : téléchargez le PDF financeur et le CSV, joignez-les à votre email. Le planning est prévisionnel ; les heures réalisées se prouvent ensuite par les feuilles d'émargement et le bilan (Rapports).",
          "Le lieu vient de la salle : renseignez l'adresse ET « Comment trouver la salle » (métro, entrée, étage, interphone) sur la fiche de chaque salle (Salles → crayon). Les deux apparaissent dans les plannings PDF, le calendrier et les messages WhatsApp ou email : convocation, rappel, inscription, planning.",
          "Le planning change (séance déplacée, rattrapage) ? Regénérez simplement les fichiers : ils reflètent toujours les séances actuelles.",
        ],
      },
      {
        title: "Le groupe WhatsApp de la classe (collectif) — et ce qui reste en privé",
        steps: [
          "Un groupe WhatsApp par classe, pour le COLLECTIF seulement : rappel de la séance, salle changée, consignes (« apportez votre livret »), photo du tableau. Tout ce qui est INDIVIDUEL (absence, place proposée, convocation, test) reste en message privé depuis l'ERP, tracé dans le carnet de contact.",
          "Créé depuis le téléphone de l'organisme, jamais depuis un téléphone perso, dans la Communauté WhatsApp de l'organisme (un groupe par classe). À savoir : dans une Communauté, seul le groupe d'annonces commun (où seuls les admins écrivent) cache les numéros ; dans le groupe d'une classe, les membres voient les numéros des autres. D'où la règle : on n'ajoute que les personnes qui ont dit oui. Pour que seules la coordination et la formatrice écrivent, réglez le groupe sur « Seuls les admins peuvent envoyer des messages ».",
          "Collez le lien d'invitation (Infos du groupe → « Inviter via un lien », de la forme chat.whatsapp.com/…) sur la fiche du groupe → « Modifier » → « Groupe WhatsApp de la classe ». Tout autre lien est refusé.",
          "La carte « Groupe WhatsApp de la classe » affiche alors le QR code à montrer au premier cours (chaque personne rejoint elle-même), le lien à copier, et le message « Planning » envoyé aux inscrits contient le lien — sauf pour ceux qui ont refusé.",
          "Inviter toute la classe d'un coup : carte « Groupe WhatsApp de la classe » → « Inviter tout le groupe » (coordination). La liste reprend les inscrits, sauf ceux qui ont refusé ; ceux déjà invités sont décochés. « WhatsApp au suivant » ouvre WhatsApp avec le message et le lien du groupe pour la personne suivante : appuyez sur Envoyer, revenez, recommencez. « SMS au suivant » fait pareil par SMS (depuis le téléphone, gratuit). Chaque invitation est notée au journal de la personne. Le texte se modifie dans Admission → « Messages » → « Invitation au groupe WhatsApp de la classe ».",
          "L'accord de chaque personne : fiche apprenant → bloc « Parcours d'admission » → « Groupe WhatsApp de la classe » : pas encore demandé / accepte / refuse. Posez la question à l'admission ou au premier cours. La date de l'accord est gardée en base (preuve RGPD). La carte du groupe liste qui ajouter (avec le numéro), qui n'a pas encore répondu, qui a refusé, et qui RETIRER du groupe (abandon ou fin de parcours : à faire depuis le téléphone, l'ERP ne peut pas le faire).",
          "« Prévenir le groupe » (assistant) : après « Préparer les messages », le bouton « Copier pour le groupe » assemble le français puis chaque langue en un seul texte à coller dans le groupe d'annonces (« Ouvrir le groupe » l'ouvre). L'envoi individuel reste possible juste en dessous, pour ceux qui ne sont pas dans le groupe.",
          "L'ERP ne peut pas écrire dans un groupe WhatsApp (WhatsApp ne l'autorise à aucun outil) : il prépare, vous collez depuis le téléphone. Rien de ce qui se dit dans le groupe n'est tracé dans les carnets.",
        ],
      },
      {
        title: "Mettre les numéros d'un groupe dans son téléphone (fichier de contacts .vcf)",
        steps: [
          "Fiche du groupe → carte « Contacts du groupe pour votre téléphone ». Visible par la direction, la coordination, les formatrices du groupe (animation ou co-animation) et le stagiaire rattaché au groupe.",
          "« Tout le groupe » télécharge un fichier .vcf avec tous les inscrits qui ont un numéro exploitable. Chacun est enregistré « Prénom NOM · G-n » (tapez « G-5 » dans le répertoire pour retrouver la classe), au format international (+33…, +93…) que WhatsApp reconnaît, avec la société « ParlerEmploi Formation » et la référence A-… dans la note.",
          "Sur le téléphone directement : « Ouvrir sur mon téléphone » affiche un QR code. Scannez-le avec l'appareil photo : iPhone → « Ajouter les contacts » ; Android → ouvrir avec Contacts → « Importer ». Le lien sert une seule fois et expire au bout de 15 minutes ; pas besoin d'être connecté à l'ERP sur le téléphone.",
          "Le fichier est une copie : le téléphone ne revient jamais le relire. Quand de nouveaux apprenants s'inscrivent, un badge « n nouveaux » apparaît sur la carte : « Nouveaux depuis mon dernier import » n'ajoute qu'eux. Ne refaites pas « Tout le groupe » : l'iPhone créerait des doublons.",
          "« À retirer de vos contacts » : les personnes que VOUS avez importées et qui ne sont plus inscrites (abandon, fin de parcours). Le fichier ne peut rien effacer : supprimez-les à la main.",
          "Les inscrits sans numéro exploitable sont listés sous la carte : complétez leur fiche, ils arriveront avec les « nouveaux ».",
          "Données personnelles : chaque import est enregistré (qui, quand, quels apprenants). Les numéros servent au cours ; à la fin du groupe, supprimez-les de votre téléphone.",
        ],
      },
      {
        title: "Faire vivre le groupe (statut, rattrapages)",
        steps: [
          "Fiche du groupe → « Modifier » : renommez, changez le financeur, la capacité, les notes, et le statut (En attente, Ouvert, Complet, Terminé, Annulé).",
          "Clôturez un groupe en fin de parcours en passant son statut à « Terminé ».",
          "Si des séances ont été annulées, un bandeau rouge affiche les heures manquantes : « Replanifier automatiquement » ajoute des séances de rattrapage à la suite du planning, sur le même rythme.",
          "« Reconduire » (fiche du groupe) : crée la session suivante à l'identique — même dispositif, formateur, salle et rythme — avec un planning complet régénéré depuis la date choisie, nouvelles vacances sautées.",
          "Rappels automatiques : « Modifier » le groupe → cochez « Rappels automatiques » — chaque apprenant AVEC email reçoit la veille la liste de ses cours du lendemain. Les formateurs reçoivent aussi une relance pour leurs feuilles d'émargement oubliées.",
        ],
      },
    ],
  },
  {
    id: "admission",
    title: "Admission : contact, réunion d'information, entretien oral",
    roles: TEAM,
    articles: [
      {
        title: "Prendre contact (WhatsApp d'abord)",
        steps: [
          "Page Apprenants → onglet « Admission » → « À contacter » : les nouveaux (arrivés du Drive ou créés à la main) jamais contactés et les injoignables à relancer, par ordre d'inscription : la demande la plus ancienne en haut (« arrivé le … » sous le nom).",
          "« Écrire » ouvre WhatsApp (application ou WhatsApp Web sur ordinateur) avec le message de premier contact déjà écrit et signé de votre prénom. Relisez, adaptez si besoin, appuyez sur Envoyer.",
          "Dès que WhatsApp s'ouvre, le contact est noté dans le journal et le statut passe à « Contacté » : la personne quitte la liste « À contacter ».",
          "Un appel, une réponse, un refus : icône carnet « Noter un contact » — canal, résultat, note, et le statut proposé (modifiable). Le journal garde qui a parlé à qui, et quand.",
          "Les statuts : Nouveau → Contacté (ou Injoignable) → Convoqué → Évalué (entretien oral fait) → Inscrit (dans un groupe, automatique). « Liste d'attente » = la personne veut venir, mais la place proposée a été refusée (horaire, garde d'enfant…) ou aucun groupe ne convient : on reproposera. « Sans suite » = dossier clos (plus intéressée, déménagée, injoignable après plusieurs relances, autre formation, hors public) : on ne relance plus. Les deux demandent un motif.",
          "Quelqu'un refuse la place proposée : carnet « Noter un contact » → résultat « Place refusée — liste d'attente », puis le motif (horaires, garde d'enfant, groupe complet, pas de groupe à son niveau, indisponible pour l'instant, autre). La fiche passe en « Liste d'attente » et rejoint la carte « Liste d'attente — à reproposer » de l'onglet Admission, motif sous le nom (filtre « Liste d'attente » dans la liste Apprenants). Quand une place compatible se libère, inscrivez-la depuis la fiche du groupe : elle passe « Inscrit » toute seule.",
          "Liste d'attente, tout sous les yeux : sous chaque nom, les notes de sa fiche (c'est là qu'on écrit ses disponibilités, ex. « dispo mardi après-midi »), son besoin et le dernier échange noté au carnet ; un texte long se déplie avec « lire tout ». Touchez le numéro pour appeler (sur téléphone, l'appel part directement), l'e-mail pour écrire. Le crayon ouvre sa fiche complète : vous pouvez y compléter les notes après l'appel.",
          "Liste d'attente dans un tableur : carte « Liste d'attente — à reproposer » → « Exporter (tableur) ». Le fichier se télécharge (rang, N°, prénom, nom, téléphone, e-mail, niveau, date d'arrivée, motif, dernier contact, provenance), dans l'ordre d'arrivée. Google Sheets : Fichier → Importer → Importer le fichier ; Excel : double-clic. C'est une photo du moment : réexportez pour avoir la liste à jour. Données personnelles : ne partagez le fichier qu'avec l'équipe et supprimez-le après usage.",
          "Liste d'attente dans un Google Sheet, mise à jour toute seule : même carte → « Relier un Google Sheet ». Dans Google Sheets : Partager → Accès général « Limité » (jamais « Tous les utilisateurs disposant du lien ») et ajoutez en Éditeur le compte de l'ERP indiqué dans la fenêtre ; collez le lien. L'ERP réécrit chaque lundi matin l'onglet « Liste d'attente (ERP) » (créé s'il n'existe pas) ; « Mettre à jour le Google Sheet » le fait tout de suite. N'écrivez rien dans cet onglet : vos notes vont dans un autre onglet, les motifs se corrigent dans l'ERP.",
          "Quelqu'un ne viendra pas : carnet « Noter un contact » → résultat « Ne donne pas suite — dossier clos », puis le motif (ne souhaite plus suivre la formation, injoignable après plusieurs relances, a déménagé, a trouvé un emploi ou une autre formation, ne correspond pas au public, autre). La fiche passe « Sans suite » : carte grise « Sans suite — dossiers clos » en bas de l'onglet Admission (repliée), plus de relance, masquée des convocations. Si la personne revient d'elle-même, notez le contact : elle reprend le parcours.",
          "Le bouton WhatsApp et le carnet sont aussi dans la liste Apprenants (colonne Admission), avec un filtre par statut en haut de la page.",
          "Pas de WhatsApp ou numéro inexploitable : le bouton est grisé — appelez, puis notez le contact.",
          "Un message par étape, jamais le même texte : Nouveau → « Premier contact » ; Injoignable → « Relance » ; Contacté → le lien du test s'il reste à faire, sinon « Prochaine étape » ; Convoqué → la convocation avec date et lieu ; Évalué → « Place proposée » ; Liste d'attente → « Liste d'attente » (on garde le contact) ; Inscrit → confirmation avec le groupe et le premier cours ; Sans suite → « Porte ouverte ». Le bouton dit toujours quelle étape il envoie.",
          "Retoucher les textes : onglet Admission → « Messages ». Un texte par étape, variables entre accolades ({prenom}, {date}, {lieu}, {groupe}…), aperçu rempli avec un exemple, « Revenir au texte d'origine » à tout moment. Enregistré pour toute l'équipe, aussi pour les emails de convocation et de rappel.",
          "Comment la personne NOUS a contactés : fiche apprenant → bloc « Parcours d'admission » → « Nous a contactés par » (bouche-à-oreille, passage à l'accueil, téléphone, WhatsApp, email, site, réseaux sociaux, France Travail, partenaire, affiche) + une précision libre (nom du partenaire, page…). C'est aussi la colonne « Canal de contact » du tableur Drive/Excel. La carte « D'où viennent les demandes » (onglet Admission) et le bilan financeur (Rapports) en donnent la répartition.",
          "La provenance se lit d'un coup d'œil : une pastille devant chaque nom (liste Apprenants et onglet Admission) dont la couleur donne la FAMILLE. Bleu marine = Maison de quartier (orienté par une MDQ, donc cours municipaux BOP104 de la Ville de Saint-Ouen). Vert = Contact direct (la personne a contacté l'association elle-même : accueil, téléphone, WhatsApp, site, bouche-à-oreille… donc cours PEF A1 / A2). Orange = Prescripteur ou partenaire (France Travail, mission locale, CCAS, association). Pastille creuse = non renseigné. Sous le nom : le canal et sa précision (« Maison de quartier — Landy »).",
          "D'où vient la pastille : d'abord du champ « Nous a contactés par » (avec « Maison de quartier » + « Laquelle ? »), sinon du champ « Prescripteur » tel que vous le tapez déjà : « MDQ » ou « MDQ Landy » = maison de quartier (la précision est lue après MDQ), « France Travail », « Mission locale », « asso » = contact direct. Rien à ressaisir pour les fiches existantes.",
          "Une SECONDE pastille, juste après celle de la provenance, donne le groupe : grise et creuse tant que la personne n'est inscrite nulle part, puis de la couleur de la formatrice du groupe d'inscription (la même couleur que ses séances sur le Planning). Cours + atelier = deux pastilles. Survolez pour lire le nom du groupe. Les deux pastilles sont partout : liste Apprenants, onglet Admission, en-tête de la fiche (avec le texte), page d'une réunion d'information, sélecteurs « Ajouter des convoqués » et « Inscrire des apprenants… ». La légende des deux pastilles est rappelée en haut de chaque page.",
          "Le filtre « Toutes les provenances » (à côté du filtre par statut) sert de légende : par famille d'abord (Maison de quartier, Contact direct, Prescripteur, Non renseigné, avec les effectifs), puis par canal. La carte « D'où viennent les demandes » (onglet Admission) donne les mêmes familles avec le détail par maison de quartier et par canal, total et 30 derniers jours.",
        ],
      },
      {
        title: "Envoyer le lien d'inscription rapide (WhatsApp)",
        steps: [
          "Onglet Admission → bouton « Lien d'inscription » (en haut). Facultatif : « Provenance » (ex. « MDQ Landy », « CCAS ») pour savoir d'où viennent les inscrits. « MDQ … » est rangé en Maison de quartier, France Travail / CCAS / mission locale en prescripteur, le reste en « Formulaire en ligne ».",
          "« Ouvrir WhatsApp » : le message est déjà écrit (français facile, une ligne en anglais et en arabe), choisissez la personne ou le groupe. « Copier le message » pour le coller ailleurs (SMS, Messenger).",
          "La personne remplit seule, sur son téléphone, une question par écran (5 en tout) : prénom et nom, numéro WhatsApp, « Je parle français : pas du tout / un peu / bien » (indication, pas un niveau), « Vous habitez où ? » (Saint-Ouen 93400, ou autre ville à écrire si elle veut), puis le consentement. Elle peut lire en français facile, en anglais ou en arabe. Saint-Ouen remplit aussi la ville et le code postal 93400 de la fiche.",
          "Elle arrive dans « À contacter » (statut Nouveau) avec ses réponses dans le journal (« Inscription formulaire — français : … ; ville : … ») Dès la fin du formulaire, on lui propose son test de niveau : « Faire le test maintenant » (environ 30 min, avec le son, consignes dans la langue du formulaire) ou, si elle n'est pas prête, « Garder le lien sur WhatsApp » (elle vous écrit sur le numéro de l'association avec son lien, qui reste dans sa conversation). Le test est relié à sa fiche : le niveau obtenu s'y range tout seul. Pas fait au bout de quelques jours ? Renvoyez le lien avec le bouton WhatsApp habituel. Écrivez-lui sur WhatsApp comme d'habitude.",
          "Déjà connue (même numéro) : pas de doublon, une ligne « Réinscription via formulaire » s'ajoute au journal ; un dossier « Sans suite » repasse en « Nouveau ».",
          "Le message se retouche dans « Messages » → « Lien d'inscription rapide ». Le consentement RGPD est daté sur la fiche ; la mention d'information est sur le formulaire (lien « En savoir plus »).",
          "À la fin, la personne lit « Merci ! Nous vous contactons dès que possible » et un avertissement : « votre place n'est pas encore assurée ». Pas de réservation en ligne : si un rendez-vous est utile, posez-le vous-même (bouton « RDV » sur sa ligne).",
          "Le même formulaire est intégré au site parleremploiformation.pro (page Association) : les inscriptions du site arrivent ici avec la provenance « Formulaire en ligne · Site internet ». Pour l'ajouter sur une autre page du site, intégrez l'adresse /inscription?embed=1&src=… (src = la page, ex. « Site internet — FLE A1 ») : sans logo, la hauteur s'ajuste toute seule. Seuls le site et Lovable ont le droit de l'afficher.",
        ],
      },
      {
        title: "Poser un rendez-vous d'admission (entretien, test oral)",
        steps: [
          "Onglet Admission → bouton « RDV » sur la ligne de la personne : date, heure, durée (30 min par défaut), type (entretien d'admission, test oral, autre), mode (sur site, téléphone, visio), lieu (« 14 rue Alexandre Bachelet, Saint-Ouen » pré-rempli pour sur site) et notes. « Poser le RDV ».",
          "Le rendez-vous part dans l'agenda Google « Admissions PEF — Rendez-vous » (titre « RDV admission · Prénom Nom (A-xxxx) », téléphone et lien vers la fiche dans la description). Cet agenda appartient à l'ERP et il est partagé en écriture avec la direction et les coordinateurs : il apparaît dans Google Agenda à côté des agendas « Cours PEF ». S'il n'apparaît pas, acceptez le partage reçu par email.",
          "Dans le journal des contacts : « RDV d'admission posé le JJ/MM à HHhMM — mode », et le statut passe à « Convoqué » (jamais de recul).",
          "La carte « Rendez-vous d'admission à venir » (en haut de l'onglet) les liste jour par jour, aujourd'hui en premier. « Confirmer » ouvre WhatsApp avec un message très simple (jour, heure, adresse, « Répondez OK »).",
          "Avec n'importe quel apprenant, inscrit compris : bouton « RDV » sur sa ligne dans la liste Apprenants. Type « Diagnostic partagé ToFrance » (proposé d'office pour un inscrit) : titre « Diagnostic ToFrance · Prénom Nom » dans l'agenda, et le statut d'admission ne bouge pas.",
          "Après le rendez-vous : « Honoré » ou « Absent ». Absent → noté « sans réponse » au journal (le statut ne recule pas). Le niveau à l'oral se note toujours avec « Entretien oral ».",
          "Changer l'heure : « Déplacer » (ou le bouton violet « RDV » de la ligne) ; l'événement Google suit. « Annuler » retire l'événement de l'agenda. Chaque changement est noté au journal.",
          "Pastille « non synchronisé » : l'envoi vers Google prend quelques secondes, rechargez la page. Si elle reste, survolez-la pour lire l'erreur ; la synchronisation de nuit réessaie toute seule (et le bouton « Synchroniser maintenant » des Paramètres aussi).",
        ],
      },
      {
        title: "Proposer un créneau d'admission libre (et régler les créneaux)",
        steps: [
          "Dans le dialogue « RDV », en haut : les créneaux libres des 14 prochains jours, groupés par jour (« Mar. 21 oct. » puis 10h00, 10h30…). Un toucher remplit la date, l'heure et la durée ; il reste à choisir le type, le mode et à « Poser le RDV ».",
          "Ne sont proposés que les créneaux au moins 2 h à l'avance, hors jours fériés, fermetures de l'organisme, périodes bloquées et rendez-vous déjà prévus (un RDV annulé libère son créneau).",
          "Si quelqu'un a pris le créneau entre-temps, l'enregistrement le refuse avec un message clair et la liste se met à jour : touchez un autre créneau.",
          "Deux rendez-vous prévus ne peuvent jamais se chevaucher, même avec « Autre horaire » (verrou en base) : « un autre rendez-vous d'admission est déjà prévu sur ce créneau ». Deux créneaux qui se suivent (10h00-10h30 puis 10h30-11h00) restent possibles.",
          "Besoin d'un horaire hors créneaux ? « Autre horaire » ouvre la saisie libre (date, heure, durée), comme avant.",
          "Régler les créneaux : Paramètres → « Créneaux d'admission ». Par défaut mardi et jeudi, 10h-12h et 14h-16h, 30 min. Ajoutez, modifiez ou suspendez une plage, changez la durée, puis « Enregistrer les plages ».",
          "Bloquer un moment (réunion, absence) : même carte, « Périodes bloquées » → du / au (optionnel), journée entière, matin ou après-midi, motif → « Bloquer ». La corbeille débloque.",
        ],
      },
      {
        title: "Constituer le dossier administratif (pièce d'identité, justificatif)",
        steps: [
          "Fiche apprenant (crayon dans la liste) → bloc « Dossier administratif » : trois emplacements, Pièce d'identité recto, Pièce d'identité verso (rien pour un passeport), Justificatif de domicile ; plus « Autres documents » (titre de séjour, attestation France Travail, RIB, diplôme…) avec un intitulé libre. Le compteur « 2 / 3 pièces » dit où en est le dossier.",
          "Depuis un iPhone ou un Android : « Photo / scan » ouvre directement l'appareil photo, cadrez la pièce à plat sous une bonne lumière. Pour un scan net et redressé sur iPhone : « Fichier » → « Choisir un fichier » → bouton ⋯ en haut → « Scanner des documents » → validez : le PDF est déposé.",
          "Depuis un ordinateur : « Fichier » accepte une photo (JPG, PNG, HEIC) ou un PDF, 15 Mo maximum. Une photo est réduite avant envoi (2000 px), un PDF est conservé tel quel.",
          "Recto, verso et justificatif sont uniques : « Refaire » remplace la pièce précédente. « Voir » ouvre la pièce dans un nouvel onglet (lien valable 1 h, à ne pas transmettre) ; la corbeille la supprime.",
          "Protection des données : ces pièces ne sont visibles que par l'admin et la coordination (jamais par les formateurs ni le setter, même via l'API), elles sont stockées dans un espace privé et supprimées avec la fiche de l'apprenant. Ne gardez que ce que le financeur exige, et pas plus longtemps que le parcours et ses obligations de justification.",
          "Une fiche qui vient d'être créée n'a pas encore d'emplacement : enregistrez-la, puis rouvrez-la pour ajouter les pièces.",
        ],
      },
      {
        title: "Faire signer l'adhésion, le contrat de formation et le règlement intérieur (cours PEF et ateliers)",
        steps: [
          "Qui ? Chaque inscrit d'un groupe financé par l'association elle-même (financeur « ParlerEmploi Formation », code PEF) : cours PEF A1, A2 et ateliers bénévoles. Jamais les cours municipaux de la Ville de Saint-Ouen (ni les groupes France Travail, CPF…), qui ont leur propre cadre : la carte n'y apparaît pas.",
          "Où voir l'état ? Fiche groupe → carte « Adhésion, contrat et règlement intérieur » : pour chaque inscrit, trois pastilles (Adhésion, Contrat, Règlement) « signé le JJ/MM » en vert ou « à signer » en ambre, et la cotisation de l'année. En tête : « 3 / 12 n'ont pas tout signé », « 4 cotisations non payées », les noms, et la case « Seulement ce qui reste à faire ». La fiche apprenant (crayon) a le même bloc, sous le dossier administratif.",
          "En classe, avec la feuille d'émargement (le plus simple) : lisez les documents au groupe, ouvrez l'émargement de la séance ; sur la feuille qui circule, le bouton « Documents à signer » ouvre la liste des inscrits qui doivent encore signer. Chacun touche son nom, coche chaque document, signe au doigt, puis passe le téléphone. Même lien que l'émargement, valable tant que la feuille est ouverte (au plus 24 h après la séance). La carte d'émargement de la séance a aussi le bouton « Documents à signer ».",
          "Sur place : « Faire signer ici » ouvre, sur la tablette ou le téléphone que vous tenez, la page de signature de CETTE personne. Elle lit chaque document en gros caractères (« L'essentiel » en tête), coche « J'ai lu », signe une fois au doigt, puis « Je signe ». L'écran dit « Rendez la tablette à l'équipe » : revenez à la fiche groupe (bouton Retour du navigateur) pour la personne suivante. Ce lien ne sert qu'une fois et dure 2 heures.",
          "À distance : « Lien WhatsApp » prépare un lien personnel (30 jours) et le message prérempli (modèle « Documents à signer », retouchable dans Admission → « Messages »). Relisez, « Ouvrir WhatsApp », Envoyer. Pas de numéro valable : « Copier le message ». La personne signe chez elle et peut télécharger sa copie PDF.",
          "Ce qui est gardé : un PDF par document, avec le texte lu, la case cochée, la signature, la date et l'heure, la façon de signer (sur place ou à distance), l'adresse IP et l'appareil, et une empreinte qui prouve que le fichier n'a pas changé. Il va dans le dossier privé de l'apprenant : clic sur une pastille verte pour l'ouvrir (admin et coordination seulement).",
          "Délai pour changer d'avis : 10 jours après la signature du contrat, 14 jours si la personne a signé avec le lien. Le PDF du contrat donne la date limite. N'encaissez pas la cotisation avant.",
          "Cotisation (40 € par an, du 1er septembre au 31 août) : « Cotisation payée » → montant (40 € par défaut, modifiable : tarif réduit décidé par le bureau), date, mode (espèces, chèque, virement, carte, HelloAsso), note → « Enregistrer le paiement ». Le bouton « Reçu » donne le reçu PDF (n° ADH-2026-0042, pas un reçu fiscal), avec la signature du président et le cachet de l'association. Erreur de saisie : la flèche de retour remet « non payée ».",
          "Texte modifié : chaque texte a une version. Quand l'association change un texte, la pastille passe « à re-signer (texte modifié) » pour l'année en cours. L'adhésion et le règlement se signent une fois par année d'adhésion (même avec plusieurs groupes), le contrat une fois par groupe.",
          "Formatrice : dans SES groupes, vous voyez qui a signé et vous pouvez faire signer (tablette ou lien). La cotisation et les PDF restent à la coordination.",
          "Si la carte dit « migration 0059 à appliquer » : la base n'est pas encore à jour, prévenez l'administrateur.",
        ],
      },
      {
        title: "Convoquer à une réunion d'information",
        steps: [
          "Onglet Admission → « Nouvelle réunion » : titre, date, heures, salle (ou lieu en clair), capacité. Le lieu apparaît dans le message envoyé.",
          "Sur la page de la réunion : « Ajouter des convoqués » (recherche + cases à cocher ; les inscrits et « sans suite » sont masqués par défaut). Ou bien, depuis Apprenants : cochez des personnes → « Convoquer (n) ».",
          "Chaque ligne a un bouton « Convoquer » : WhatsApp s'ouvre avec la convocation prête (date, heure, lieu, petit entretien oral annoncé comme n'étant pas un examen, demande de réponse OUI/NON). Envoyez ; la ligne passe en « Envoyée » et le statut d'admission en « Convoqué ».",
          "Pour ceux qui préfèrent l'email : icône enveloppe (une personne) ou « Envoyer par email (n) » (tous ceux à envoyer qui ont une adresse). L'email part de la boîte de l'organisme.",
          "Quand la personne répond OUI : passez la ligne en « Confirmée ». La veille, bouton « Rappel » (WhatsApp) ; un rappel email part automatiquement le matin pour ceux qui ont un email.",
          "Le jour J : passez chaque présent en « Présent(e) », les autres en « Absent(e) » ou « Excusé(e) ». La présence figure dans le dossier d'entrée PDF.",
          "Le Dashboard et l'email d'alertes du matin signalent les convocations à envoyer et la réunion du lendemain. Cet email ne concerne que la production : le Bac à sable n'y apparaît jamais et ne déclenche aucun envoi automatique.",
        ],
      },
      {
        title: "Ouvrir l'inscription à une réunion par un lien (places limitées)",
        steps: [
          "« Nouvelle réunion » (ou « Modifier » sur une réunion existante) : renseignez « Places maximum (apprenants) », activez « Inscription en ligne par lien » et laissez « Test oral individuel inclus » si chaque personne passe l'oral à la réunion. Le nombre maximum de places est obligatoire pour ouvrir le lien.",
          "Sur la page de la réunion, la carte « Inscription par lien » donne l'état (Ouverte, Complète, Fermée, Réunion passée), les places prises sur le maximum (« 12 / 20 · 8 restantes »), le lien à copier et le message WhatsApp prêt (date, lieu, test oral, lien). « Provenance » (facultatif : MDQ Landy, CCAS…) s'ajoute au lien comme sur le lien d'inscription général. « Ouvrir WhatsApp » : vous choisissez le groupe ou la personne. Pour un gros lot de convoqués : « Envoyer aux convoqués, un par un » prépare la liste de tous les convoqués du lien qui n'ont pas encore de place (les inscrits, excusés et absents sont exclus, une ligne par personne même convoquée à deux sessions) ; « WhatsApp au suivant » ouvre WhatsApp avec le message et le numéro, vous appuyez sur Envoyer, vous revenez. Chaque envoi est noté au journal et la convocation passe « Envoyée » ; une personne qui a déjà reçu le lien depuis moins de 14 jours (par WhatsApp ou par SMS) est décochée.",
          "Pour qui n'a pas WhatsApp, le SMS gratuit : ouvrez la page de la réunion SUR LE TÉLÉPHONE de l'association, puis « Envoyer aux convoqués, un par un » → « SMS au suivant » (ou « SMS » sur une ligne). L'application Messages s'ouvre avec le numéro et un message court (dates au choix, test oral, lien, sans emoji) : appuyez sur Envoyer, revenez, passez au suivant. C'est le forfait du téléphone qui paie (SMS illimités) : rien à payer en plus. Sur un ordinateur, le bouton « SMS » reste grisé (sauf un Mac relié à l'iPhone). Le texte du SMS s'affiche sur la carte « Inscription par lien », avec « Copier le SMS ». Chaque SMS est noté au journal et la convocation passe « Envoyée · SMS ».",
          "La personne ouvre le lien et répond au formulaire court (2 minutes, français facile, anglais ou arabe). Elle est inscrite d'office : sa ligne apparaît dans les convoqués, « Confirmée » et marquée « inscrit(e) par le lien », son statut d'admission passe à « Convoqué » et le journal garde une ligne. Elle voit la date, l'heure, le lieu, le test oral annoncé (« pas un examen ») et « Ajouter à mon agenda ».",
          "Le nombre de places est tenu en base : si deux personnes prennent la dernière place au même instant, une seule est inscrite. Quand la réunion est complète, la page affiche « Complet » mais garde le numéro : la fiche arrive dans « À contacter » avec la note « Réunion … complète : à prévenir pour la prochaine réunion ».",
          "Premier inscrit, premier servi : seules les personnes CONFIRMÉES prennent une place (inscrites par le lien, ou passées en « Confirmée » par vous quand elles répondent OUI). Une convocation sans réponse (« À envoyer », « Envoyée ») ne réserve rien : vous pouvez convoquer un gros lot (95 personnes pour 2 × 30 places) et envoyer le lien à tous ; les premiers qui s'inscrivent ont la place, les suivants voient « Complet » et gardent leur numéro pour la prochaine réunion.",
          "Une personne convoquée à la main qui s'inscrit par le lien passe en « Confirmée » s'il reste une place. Une seule place par personne sur un même lien : si elle choisit un autre créneau que celui où vous l'aviez convoquée, sa convocation en attente disparaît de l'autre créneau ; déjà inscrite, elle voit « Vous êtes déjà inscrit(e) » avec SON créneau. « Excusé(e) » ou « Absent(e) » libère la place.",
          "« Fermer l'inscription » arrête le lien (il affiche « Inscription fermée »). Il se ferme aussi tout seul quand la réunion commence. Le jour J, le déroulé est le même : « Présent(e) » puis « Entretien oral » sur chaque ligne.",
          "Le message est un modèle comme les autres : bouton « Messages » de l'onglet Admission → « Lien d'inscription à une réunion d'information ». L'ERP n'envoie rien tout seul : c'est vous qui diffusez le lien.",
        ],
      },
      {
        title: "Des heures différentes, plusieurs jours, le test de niveau dans la convocation",
        steps: [
          "Heure propre à chaque personne (test oral à tour de rôle) : sur la page de la réunion, chaque convoqué a une petite horloge sous son statut (« 14h00 · réunion » en gris, « 14h20 » en vert si elle a sa propre heure). Touchez-la, choisissez l'heure (le même jour que la réunion) : le message WhatsApp, l'email et le rappel de la veille donnent alors CETTE heure, sans « jusqu'à… ». « Heure de la réunion » la supprime.",
          "Accueil échelonné (heure donnée à l'inscription) : dans « Nouvelle réunion » ou « Modifier », bloc « Accueil échelonné » → « Une arrivée toutes les 10 minutes », « 3 personnes accueillies en même temps » (vos 3 accueillants) : 3 personnes à 17h00, 3 à 17h10…, soit 6 par accueillant et 18 par heure. Le formulaire donne la dernière arrivée (30 places → 18h30) et, si l'heure de fin est remplie, propose le nombre de places (« Mettre 36 places » pour 17h00–19h00). Chaque personne inscrite par le lien reçoit la première heure libre (premier inscrit, premier servi) : l'écran de fin affiche « Votre heure : 17h20 », la convocation et le rappel la reprennent. Une personne excusée libère son heure pour la suivante. Les créneaux ajoutés reprennent ce réglage.",
          "Pour tout le monde d'un coup : bouton « Espacer les heures » → première heure, minutes, « en même temps » (vos accueillants), « Qui ? » (les personnes confirmées seulement, ou tous les convoqués même sans réponse), ordre d'inscription ou alphabétique. L'aperçu donne la dernière heure avant d'appliquer ; un avertissement signale si elle dépasse la fin de la réunion. Les présents, absents et excusés sont laissés de côté. « Tout remettre à l'heure de la réunion » annule.",
          "Plusieurs dates ou heures sur le même lien : carte « Plusieurs jours ou heures sur le même lien » → « Ajouter un créneau » (date, heures, places maximum). Chaque créneau est une vraie réunion (ses places, ses convoqués, ses heures, sa présence) qui reprend le titre, le lieu et le test oral. Le lien est commun : la page publique propose d'abord « Quel jour ? » avec les créneaux ouverts qui ont encore des places, et la personne est inscrite à celui qu'elle choisit. « Ouvrir / Fermer l'inscription » agit sur TOUS les créneaux du lien, et un créneau ajouté à un lien ouvert est ouvert d'office. Chaque créneau affiche ce que le lien en fait : « proposé », « complet », « fermé » ou « passé » ; s'il n'en reste qu'un « proposé », la page l'affiche sans choix. N'importe quel lien d'un créneau (même copié avant l'ajout des autres) propose tous les créneaux ; si tous sont complets, le numéro est gardé pour la prochaine réunion.",
          "Test de niveau avant la réunion : pour chaque convoqué qui n'a ni niveau connu ni test fait, la convocation et le rappel contiennent SON lien personnel (« 📝 Avant la réunion, faites votre test de niveau… »). Le lien est créé pour sa fiche : son résultat remplit le niveau de cette personne, jamais d'une autre. Sur la ligne : « 📝 test de niveau : fait / à faire / à préparer » ; à côté de « à faire », « Copier le lien » copie SON lien, pour l'envoyer à part (par exemple à une personne convoquée avant que le lien soit ajouté aux messages).",
          "Les liens se créent tout seuls quand vous ajoutez des convoqués, quand vous envoyez un email, et quand une personne s'inscrit par le lien (l'écran de confirmation lui propose son test en premier, juste sous « Vous êtes inscrit(e) ! » : à faire tout de suite ou à garder dans WhatsApp). Pour les personnes convoquées avant : bouton « Préparer les tests de niveau (n) ». Un message retouché sans la ligne {test_avant} reçoit quand même le lien à la fin.",
        ],
      },
      {
        title: "Enregistrer l'entretien oral d'entrée",
        steps: [
          "Pendant la réunion, sur la ligne de la personne : « Entretien oral » → date (pré-remplie avec le jour de la réunion), niveau à l'oral, évaluateur (pré-rempli avec votre nom), commentaire. 20 secondes. Cette date remplit aussi la date de l'entretien d'entrée du bloc « Analyse du besoin », si elle est encore vide.",
          "Cochez « Retenir ce niveau comme Niveau évalué » : la fiche est mise à jour — c'est ce niveau que le sélecteur d'inscription des groupes utilise.",
          "Le statut d'admission passe à « Évalué ». Il ne reste qu'à inscrire la personne dans un groupe (fiche du groupe → « Inscrire des apprenants… ») : le statut devient « Inscrit » tout seul.",
          "L'entretien oral est aussi modifiable depuis la fiche apprenant (bloc « Parcours d'admission »), et il figure dans le dossier d'entrée PDF avec le test de positionnement en ligne et le besoin exprimé (preuve Qualiopi ind. 4 et 8).",
        ],
      },
    ],
  },
  {
    id: "assistant",
    title: "L'assistant IA : il propose, vous validez",
    roles: TEAM,
    articles: [
      {
        title: "Ce que fait l'assistant (et ce qu'il ne fait jamais)",
        steps: [
          "Reconnaître ses boutons : une petite étincelle ✨. Ils n'apparaissent que si l'organisme a activé l'assistant (Paramètres → carte « Assistant IA » : actif / non configuré).",
          "Règle d'or : l'assistant RÉDIGE ou PROPOSE, il n'envoie rien et n'écrit rien dans l'ERP tout seul. Un message passe toujours par une fenêtre de relecture avant WhatsApp ; une action proposée n'est enregistrée que si vous la cochez puis cliquez « Enregistrer ».",
          "Ce qu'il reçoit : le prénom, la référence (A-0001), le groupe, les horaires, l'historique de présence et de contact, la langue. Jamais le téléphone, l'email, l'adresse, ni les champs sensibles (santé, RQTH, titre de séjour). Le numéro n'est utilisé que par votre navigateur pour ouvrir WhatsApp.",
          "Ce qu'il peut se tromper : une date (« jeudi 16 » alors que le 16 est un vendredi), une personne homonyme, un ton. C'est pour cela que vous relisez. Une proposition « confiance basse » n'est pas cochée par défaut.",
          "Chaque appel est compté : Paramètres → « Assistant IA » donne le nombre d'appels des 30 derniers jours par usage et un coût estimé (quelques centimes par message).",
        ],
      },
      {
        title: "Prévenir tout le groupe : annulation, report, remplacement",
        steps: [
          "Fiche du groupe → « Prévenir le groupe » (à côté de « Dupliquer »). Choisissez quoi : séance annulée, séance déplacée (nouvelle date, heures, salle), formatrice remplacée (par qui), ou information pratique. Ajoutez une précision si besoin (« apportez votre livret »).",
          "« Préparer les messages » : l'assistant écrit UN message en français simple, puis sa traduction dans chaque langue parlée dans le groupe (d'après la « Langue maternelle » des fiches). Chaque personne reçoit le français suivi de sa langue ; une personne sans langue renseignée reçoit le français seul.",
          "La liste montre une ligne par inscrit : « WhatsApp » ouvre la conversation avec son message (relisez, envoyez), l'icône copie le texte. Chaque envoi est noté dans le carnet de contact de la personne (« Message au groupe (annulation) »).",
          "Le bouton est grisé si personne n'est inscrit, et absent si le groupe est terminé ou annulé. Pour déplacer réellement la séance ou la remplacer dans le planning, passez par le Planning (glisser-déposer, Remplacements) : « Prévenir le groupe » n'envoie que le message.",
        ],
      },
      {
        title: "Relance d'absence adaptée à la personne",
        steps: [
          "Dashboard → « Absents à relancer » : à côté du bouton WhatsApp standard, « Message adapté ». L'assistant lit l'historique (première absence ou série, taux de présence, dernier cours suivi, prochain cours et salle) et choisit le ton : léger pour une première absence, plus attentif pour une série, sans jamais culpabiliser.",
          "Si la langue maternelle est renseignée, la relance est écrite en français simple puis traduite. Relisez dans la fenêtre, corrigez si besoin, « Envoyer sur WhatsApp ». La relance est tracée dans le carnet et la personne sort de la liste, comme avec le bouton standard.",
        ],
      },
      {
        title: "Dire ce qui s'est passé : une note, des actions",
        steps: [
          "Dashboard (coordination) → carte « Dire ce qui s'est passé ». Tapez les faits de la journée comme vous les diriez : « Fatima vient jeudi à la réunion. Ali a changé de numéro : 06 12 34 56 78. Sabrina malade vendredi. Rappeler Amina lundi après 17h. » puis « Analyser ».",
          "L'assistant propose une action par fait, avec son niveau de confiance : noter un contact (avec le résultat), changer le statut d'admission, changer un numéro de téléphone, poser une absence de formatrice (maladie, congé…), confirmer une venue à la réunion d'information, créer un rappel daté. Ce qu'il n'a pas compris est listé « non compris » : à faire à la main.",
          "Vous cochez ce qui est juste (les propositions à confiance haute ou moyenne sont pré-cochées, une personne non reconnue n'est pas cochable), puis « Enregistrer (n) ». Chaque action passe par les mêmes contrôles que la saisie manuelle : un numéro injoignable est refusé, une formatrice inconnue aussi.",
          "Un numéro changé est vérifié strictement (comme sur la fiche) ; une absence de formatrice crée le même congé qu'avec le module Congés (ses séances remontent dans Remplacements) ; une confirmation de réunion passe la convocation à venir en « Confirmée ».",
        ],
      },
      {
        title: "Rappels datés, extraits de vos notes",
        steps: [
          "Dans le carnet « Noter un contact », écrivez naturellement « rappeler jeudi après 17h » ou « la rappeler lundi matin » : quelques secondes après, un rappel daté apparaît dans « À faire aujourd'hui » le jour venu (avec l'heure si vous l'avez dite). Rien ne bloque la saisie si l'assistant ne comprend pas.",
          "Les rappels s'affichent en tête de « À faire aujourd'hui » : la date (en rouge si dépassée), le texte, la personne concernée. La coche marque le rappel fait ; « Ajouter un rappel » en crée un à la main, sans l'assistant.",
          "La carte « Dire ce qui s'est passé » crée aussi des rappels (« Rappeler Amina lundi après 17h »).",
        ],
      },
      {
        title: "Place libérée : qui proposer, avec le message prêt",
        steps: [
          "Dès qu'un groupe a une place libre (capacité moins inscrits, abandons compris), sa fiche affiche une carte verte « n place(s) libre(s) — n candidat(s) compatible(s) ». La règle est la même que le sélecteur d'inscription : personnes en « Liste d'attente » ou « Évalué », niveau compatible avec le niveau d'entrée du dispositif, et aucun cours déjà suivi au même créneau.",
          "« Proposer la place » : l'assistant rédige la proposition (groupe, horaires, lieu, début, invitation à répondre OUI/NON), dans la langue de la personne si elle est connue. Relisez, « Envoyer sur WhatsApp » : l'envoi est tracé dans son carnet.",
          "Quand la personne accepte, inscrivez-la avec « Inscrire des apprenants… » juste en dessous : son statut passe « Inscrit » et la carte disparaît une fois le groupe plein.",
        ],
      },
      {
        title: "Brief avant d'appeler",
        steps: [
          "Liste Apprenants ou onglet Admission → icône ✨ à côté du carnet : trois à quatre lignes sur la personne (où elle en est, ce qui s'est passé aux derniers contacts, assiduité), la prochaine étape à proposer, et un point d'attention s'il y en a. Le tout en 20 secondes, sans ouvrir la fiche.",
          "« Copier » met le brief dans le presse-papiers (pour le coller dans la note du contact, par exemple). Le brief ne contient aucune donnée sensible ; il est recalculé à chaque ouverture.",
        ],
      },
    ],
  },
  {
    id: "conformite",
    title: "Preuves et conformité (Qualiopi)",
    roles: TEAM,
    articles: [
      {
        title: "Relancer les absents (Dashboard → « Absents à relancer »)",
        steps: [
          "La carte liste chaque apprenant inscrit qui était absent à son dernier cours émargé (14 derniers jours) et qu'on n'a pas contacté depuis. Les séries d'absences sont en tête, avec un badge rouge.",
          "« WhatsApp » ouvre WhatsApp avec un message prêt : le cours manqué (ou le nombre de cours manqués), le prochain cours avec sa salle, et une invitation à répondre en cas de problème. Relisez, adaptez si besoin, puis envoyez.",
          "« Appelé(e) » : vous avez téléphoné ou vu la personne. La relance est notée sans ouvrir WhatsApp.",
          "Dans les deux cas, la relance est inscrite dans le carnet de contact de l'apprenant (preuve de suivi de l'assiduité pour l'audit) et la personne sort de la liste. Elle y revient seulement si elle manque un nouveau cours.",
          "Elle n'apparaît plus dès qu'elle est revenue en cours (présente ou en retard), ou si son inscription au groupe n'est plus active.",
          "« Excuser » : la personne avait prévenu. Écrivez le motif si vous voulez (facultatif), puis « Valider « Excusé » » : la ligne de la feuille passe « Excusé » sans rouvrir la feuille, et la personne sort de la liste. Une absence excusée n'est jamais relancée et n'allonge pas une série d'absences.",
          "Si elle a aussi manqué un autre cours sans prévenir, elle reste dans la liste pour ce cours-là.",
          "La liste ne regarde que les 14 derniers jours. Rien n'est rattrapé automatiquement pour les absences plus anciennes : pour en excuser une, ouvrez la feuille de la séance (fiche du groupe → la séance → « Feuille d'émargement ») → « Excuser ».",
        ],
      },
      {
        title: "Excuser une absence sur une feuille déjà clôturée",
        steps: [
          "Réservé à l'admin et à la coordination (pas aux formatrices). Deux chemins : Dashboard → « Absents à relancer » → « Excuser », ou la feuille d'émargement de la séance → « Excuser » sur une ligne « Absent ».",
          "Motif facultatif, puis « Valider « Excusé » ». Seule cette ligne change : les autres lignes, les signatures, les heures, le lien et la date de clôture restent tels quels. Pas besoin de « Rouvrir pour correction ».",
          "La ligne garde la trace « excusé le JJ/MM par Prénom ». Erreur ? « Remettre « Absent » » sur la même ligne ; « Modifier le motif » pour le corriger.",
          "Impossible sur une ligne « Présent » ou « Retard » : cela changerait les heures. Pour corriger une présence, il faut toujours rouvrir la feuille.",
          "Feuille déjà envoyée au financeur ? Elle reste juste : une absence justifiée reste une absence pour les heures. Le bilan suivant indiquera « dont X absences justifiées ». Inutile de renvoyer la feuille.",
        ],
      },
      {
        title: "Envoyer chaque semaine les feuilles d'émargement au financeur",
        steps: [
          "Fiche du groupe → carte « Feuilles d'émargement au financeur » : activez l'envoi hebdomadaire, indiquez les destinataires (une adresse par ligne) et les personnes en copie, puis « Enregistrer ». Chez PEF, les trois cours municipaux sont déjà réglés : Cordon → mba@…, Landy → miscache@…, et gfenzi@ + nchahbani@ reçoivent les trois sites.",
          "Chaque vendredi après-midi (16 h l'été, 15 h l'hiver), l'ERP envoie automatiquement un email par groupe avec les feuilles CLÔTURÉES de la semaine en pièces jointes (un PDF signé par séance), la liste des séances avec le nombre de présents, et une copie à la coordination.",
          "Une feuille non clôturée le vendredi n'est pas envoyée : elle est signalée dans l'email et repart la semaine suivante une fois clôturée. Si rien n'est clôturé, le financeur ne reçoit rien et la coordination est prévenue par email. Le cours du samedi matin part avec l'email du vendredi suivant.",
          "Absences excusées : la feuille PDF indique « Excusé » (jamais le motif) et l'email précise, pour la séance, « 2 absents, dont 1 absence justifiée ».",
          "« Envoyer maintenant » envoie tout de suite ce qui est clôturé depuis le dernier envoi (rattrapage, demande du financeur). « M'envoyer un test » envoie le même email à vous seul, sans toucher au dernier envoi : faites-le avant la rentrée pour voir le rendu.",
          "L'historique sous la carte garde chaque envoi : date, statut (envoyé, reporté, rien à envoyer, erreur), nombre de feuilles, destinataires. En cas d'erreur SMTP, réessayez avec « Envoyer maintenant ».",
        ],
      },
      {
        title: "Évaluer les acquis : mi-parcours, fin de parcours, attestation (ind. 11)",
        steps: [
          "Deux jalons par groupe, posés automatiquement : mi-parcours à la moitié des heures planifiées, finale à la dernière séance (fiche groupe → carte « Évaluations de parcours », ou menu « Évaluations » pour tous les groupes). Les dates se changent sur la page du groupe ; vide = automatique.",
          "La formatrice est prévenue par email une semaine avant le jalon, puis la veille, tant que les grilles ne sont pas complètes. Le jalon apparaît aussi dans « À faire aujourd'hui » de la coordination la semaine venue et tant qu'il est incomplet.",
          "La grille (page Évaluations du groupe) : pour chaque inscrit, quatre compétences du référentiel CECRL (comprendre à l'oral, parler, lire, écrire) en trois crans NA / EC / A (non acquis, en cours d'acquisition, acquis), un niveau atteint (A1.1 à B2) et un commentaire. Enregistrement automatique à chaque clic ; cliquer à nouveau efface.",
          "Le test ciblé, en appui : « Lancer les tests » crée pour chaque inscrit un lien de 20 questions au niveau visé du groupe et au niveau suivant (sans bloc littératie), à envoyer par WhatsApp ou à copier. Une fois passé, « Reprendre » pré-remplit la ligne d'après le score (à ajuster : la grille de la formatrice reste la référence). Le test ne modifie jamais le niveau d'entrée de la fiche.",
          "Attestation d'acquis : dès que les quatre compétences de la grille finale sont renseignées, une icône sur la ligne donne le PDF (heures suivies, niveau à l'entrée et niveau atteint, compétences à mi-parcours et en fin de parcours, appréciation). Document de l'organisme, il ne vaut pas certification officielle (DCL, TCF, DELF) : il complète le certificat de réalisation.",
          "Bilan financeur (Rapports) : une section « Acquis en fin de parcours » apparaît dès qu'une grille finale existe : compétences acquises, niveaux atteints, nombre d'apprenants ayant progressé d'au moins un niveau depuis l'entrée.",
        ],
      },
      {
        title: "Produire les documents pour un financeur",
        steps: [
          "Feuille d'émargement PDF : sur la séance clôturée → « Télécharger le PDF » ou « Déposer sur le Drive » (classée par formation dans le Drive partagé).",
          "Certificat de réalisation : fiche du groupe → lien « Certificat » à côté de l'apprenant (dates et heures réellement suivies).",
          "Attestation d'entrée en formation : fiche du groupe → carte « Attestations d'entrée en formation ». Elle liste chaque apprenant présent au moins une fois sur une feuille clôturée, avec sa date d'entrée (première présence). « PDF à imprimer » donne une page par personne, à remettre en cours ; « Envoyer par email et classer » l'envoie à ceux qui ont une adresse et range une copie dans leur dossier administratif. Chaque personne ne la reçoit qu'une fois (« envoyée le … »). La signature du président et le cachet de l'association y sont déjà imprimés.",
          "Export d'assiduité : fiche du groupe → « Export assiduité (CSV) » — s'ouvre dans Excel.",
        ],
      },
      {
        title: "Analyser le besoin à l'entrée (critère 2, ind. 4)",
        steps: [
          "Fiche apprenant → bloc « Analyse du besoin à l'entrée » : objectif visé (menu), besoin exprimé avec ses mots, date de l'entretien d'entrée.",
          "Le test de positionnement complète ce recueil : besoin + niveau = l'analyse demandée par l'auditeur.",
          "« Télécharger le dossier d'entrée (PDF) » (dans le même bloc) : la preuve individuelle — identité, besoin, positionnement — à classer ou imprimer.",
          "Ces colonnes existent aussi dans le modèle Excel (Objectif, Besoin) : le recueil peut se faire dès l'inscription papier/tableur.",
        ],
      },
      {
        title: "Tenir la veille (critère 6, ind. 23-26)",
        steps: [
          "Chaque semaine, le collecteur de veille (Manus) dépose ses fiches dans Qualité → « Registre de veille » avec le badge « À valider » : indicateur (23 légale, 24 métiers, 25 pédagogique, 26 handicap), titre, source, lien, résumé, impact pour ParlerEmploi et exploitation proposée. Un badge rouge « Alerte » signale une échéance ou une action à ne pas manquer.",
          "Relecture hebdomadaire : bouton « À valider (n) » → ouvrez chaque fiche (crayon), lisez, puis passez le statut en « Validée » (on la garde) ou « Écartée » (hors sujet). Une fiche du collecteur n'est jamais modifiée par lui après dépôt : ce que vous validez reste.",
          "Cochez « Diffusée à l'équipe » quand l'info a été partagée (réunion, mail) : c'est la preuve d'exploitation demandée par l'auditeur.",
          "Vous pouvez toujours ajouter une entrée à la main (« Nouvelle entrée de veille ») : type, source, lien, deux lignes sur ce que vous en retenez. Visez au moins une entrée validée par mois ; l'email d'alertes du 1er du mois vous rappelle un mois vide.",
          "Sous le registre : « Exécutions du collecteur de veille » (date, compteurs reçues / créées / doublons, CSV de secours, statut) et « Notes mensuelles de veille » (la synthèse du mois, à présenter en réunion et à l'auditeur). Un résumé par email part à la direction à chaque passage du collecteur.",
          "Sources faciles pour vos propres entrées : lettre Centre Inffo (légale), France Travail / OPCO (métiers), Le français dans le monde ou fil DELF/DCL (pédagogique FLE), Agefiph (handicap).",
        ],
      },
      {
        title: "Déclarer la sous-traitance (ind. 27)",
        steps: [
          "Un formateur freelance qui vous facture = un sous-traitant : sur sa fiche, « Modifier » → contrat « Prestataire (freelance) ».",
          "Déposez ses documents sur sa fiche : contrat de sous-traitance, CV, attestation d'assurance (et certificat Qualiopi si son activité y est soumise).",
          "Qualité → carte « Sous-traitance » : la liste de vos prestataires avec l'état de leur dossier (badge rouge = documents manquants).",
          "Aucun prestataire ? La carte l'affiche : c'est votre réponse à l'indicateur 27.",
        ],
      },
      {
        title: "Tableau de bord d'un financeur (ex. cours municipaux)",
        steps: [
          "Menu « Rapports » → choisissez le financeur (ex. Ville de Saint-Ouen = tous les cours municipaux) : l'onglet « Tableau de bord » s'ouvre, avec la situation du jour. L'onglet « Bilan de la période » garde le bilan habituel.",
          "En haut : inscrits en cours et places libres, entrées et sorties du mois (et depuis la rentrée du 1er septembre), nombre de fiches à compléter.",
          "« Par groupe » : inscrits en cours, places, entrées du mois, abandons depuis la rentrée. Cliquez un chiffre pour voir la liste des personnes.",
          "« Inscrits en fin de mois » : l'effectif de chaque mois depuis la rentrée, avec les entrées et les sorties. Une personne qui change de groupe chez le même financeur ne compte ni en entrée ni en sortie.",
          "Motifs de sortie, niveaux, quartiers et QPV des inscrits actuels : de quoi répondre tout de suite à une question de la Ville.",
          "« Fiches à compléter » : chaque inscrit en cours à qui il manque une information du bilan (quartier, QPV, date de naissance, genre, situation, niveau, téléphone), ou dont la date de naissance ou l'e-mail semble faux. Cliquez le nom, puis le crayon pour compléter.",
          "« Liste des inscrits » ouvre la page Apprenants filtrée sur ce financeur ; « Exporter (tableur) » donne tout le monde (en cours et sortis) dans un fichier Excel.",
        ],
      },
      {
        title: "Lister et exporter les inscrits d'un financeur ou d'un groupe",
        steps: [
          "Page Apprenants → filtre « Tous les cours » : choisissez un financeur (tous ses groupes, ex. Ville de Saint-Ouen) ou un groupe. Le nombre entre parenthèses = inscrits en cours.",
          "Un second filtre apparaît : « En cours », « Sortis (abandon ou terminé) » ou les deux. Une personne passée d'un groupe à un autre du même financeur n'est pas comptée comme sortie.",
          "Les filtres se combinent avec la recherche, le statut d'admission et la provenance. L'adresse de la page garde les filtres : mettez-la en favori.",
          "« Exporter (tableur) » télécharge la liste affichée, avec les mêmes filtres : groupe, statut, dates d'entrée et de sortie, motif, coordonnées, commune, quartier, QPV, situation, niveau, inscription France Travail. S'ouvre directement dans Excel ou Google Sheets.",
          "Fichier nominatif : ne l'envoyez qu'aux personnes qui en ont besoin, et supprimez-le quand il ne sert plus.",
        ],
      },
      {
        title: "Générer le bilan d'un financeur (Rapports)",
        steps: [
          "Menu « Rapports » : choisissez le financeur, ouvrez l'onglet « Bilan de la période », puis la période (presets : année civile, trimestre, année de formation).",
          "Le bilan se calcule tout seul : heures réalisées, bénéficiaires uniques, assiduité moyenne (émargements clôturés), abandons/terminés, et typologie des publics (sexe, âge, situation, QPV, RQTH, scolarisation, communes).",
          "Absences : une absence excusée (la personne a prévenu) compte comme une absence, ses heures ne sont pas réalisées. Elle est montrée à part : « 12 absences, dont 3 absences justifiées » (page Rapports, PDF, colonnes « dont absences justifiées » du CSV).",
          "« Bilan PDF » = le document à joindre au compte-rendu ; « Détail CSV » = le nominatif par groupe et par bénéficiaire ; « Déposer sur le Drive » = classement automatique dans « Bilans financeurs ».",
          "La typologie vient des fiches apprenants (section « Typologie ») : plus elle est remplie, moins le bilan affiche de « Non renseigné ». Complétez-la à l'inscription, c'est 30 secondes par personne.",
          "Un abandon se déclare sur la fiche du groupe (menu ⋯ de l'apprenant → « Marquer en abandon ») : il reste compté dans le bilan — ne supprimez jamais une inscription réelle.",
          "Motif obligatoire : « Marquer en abandon » ouvre une fenêtre avec la liste des motifs (emploi trouvé, autre formation, déménagement, santé, garde d'enfant, horaires, niveau, injoignable après relances, autre + précision). La fiche du groupe affiche ensuite sous le nom : le motif, les absences de suite avant la sortie, les relances notées au carnet (avec leurs dates) et la dernière présence. Notez au carnet ce qui a été proposé à la personne.",
          "Suggestion « n relances sans retour : passer en abandon ? » : elle apparaît à côté d'un inscrit qui a au moins 3 absences de suite ET au moins 2 relances notées depuis la première de ces absences. Un clic ouvre la fenêtre avec le motif « Injoignable après relances » déjà choisi.",
          "Qualiopi (engagement, prévention des ruptures de parcours) : page Qualité → « Registre des ruptures de parcours » : tous les abandons depuis le 1er septembre, motif, suivi avant la sortie, taux d'abandon par groupe ; « Exporter (tableur) » pour l'auditeur. Chaque relance compte : passez par « Absents à relancer » (WhatsApp tracé) ou « Noter un contact » pour un appel.",
        ],
      },
      {
        title: "Mesurer la satisfaction (ind. 30)",
        steps: [
          "Fiche du groupe → « Enquête de satisfaction » → « Ouvrir l'enquête ».",
          "Faites scanner le QR code en fin de séance : questionnaire anonyme d'une minute (5 notes + commentaire).",
          "Les moyennes et commentaires s'affichent sur la fiche ; clôturez l'enquête quand vous avez assez de réponses.",
        ],
      },
      {
        title: "Réclamations et audit",
        steps: [
          "Page Qualité → « Registre des réclamations » : consignez chaque réclamation et surtout l'action corrective (ind. 31-32).",
          "La page Qualité regroupe vos indicateurs (assiduité, heures, satisfaction) et un tableau « où sont les preuves » par indicateur Qualiopi : c'est l'écran à montrer à l'auditeur.",
          "Les alertes assiduité apparaissent sur le Dashboard et la page Qualité : apprenant sous 70 % de présence ou 3 absences de suite. Contactez-le et notez l'action dans sa fiche.",
        ],
      },
    ],
  },
  {
    id: "financements",
    title: "Financements : veille, dossiers, échéances",
    roles: TEAM,
    module: "financements",
    articles: [
      {
        title: "Ma semaine : ce qui presse, en un coup d'œil",
        steps: [
          "Menu « Financements » (administration et coordination seulement). La page d'accueil du module s'appelle « Ma semaine » : ouvrez-la au début de la réunion du lundi.",
          "« Les 30 prochains jours » : chaque échéance avec sa pastille — rouge à moins de 15 jours, orange à moins de 30 jours. Un encadré « En retard » apparaît tant qu'une date passée n'est pas cochée « faite ».",
          "« À trier » : les nouveautés de la veille. Trois boutons par ligne : « Écarter » (une ligne pour dire pourquoi), « À surveiller », « Évaluer ».",
          "« Mes prochaines étapes » : la prochaine étape de chaque dossier dont vous êtes responsable. « En chiffres » : dossiers en rédaction, déposés, accordés dans l'année et montant accordé.",
          "Les cinq onglets du module : Ma semaine, Veille, Dossiers, Calendrier, Financeurs. Sur téléphone, ils défilent sur le côté.",
        ],
      },
      {
        title: "Recherche automatique : de nouveaux financements chaque nuit",
        steps: [
          "Chaque nuit, l'ERP cherche sur le web des appels à projets, des fondations, du mécénat et des marchés publics qui correspondent au profil de l'association, puis dépose les nouveautés dans « À trier » (Ma semaine).",
          "Un axe par jour pour couvrir large : lundi l'État et ses services, mardi les fondations, mercredi les collectivités, jeudi les marchés publics, vendredi le mécénat d'entreprise, samedi l'Europe, dimanche le rattrapage de la semaine.",
          "Onglet « Veille » → carte « Recherche automatique » → « Réglages » : décrivez qui vous êtes, votre public, votre territoire, vos actions et ce qui ne vous intéresse pas. Plus le profil est précis, plus les trouvailles sont justes. L'interrupteur met la recherche en pause.",
          "« Chercher maintenant » lance une recherche tout de suite (une à trois minutes). La carte garde la trace des dernières recherches : nouveautés à trier, appels déjà connus, liens écartés.",
          "Chaque fiche donne la page officielle, la date limite et les montants quand ils sont publiés, pourquoi l'appel vous concerne et ce qui reste à vérifier. L'ERP écarte les liens morts et les appels déjà connus. Vérifiez toujours la page du financeur avant de décider.",
          "Triez chaque nouveauté : « Écarter » (dites pourquoi), « À surveiller » ou « Évaluer », puis « Créer le dossier » pour y répondre dans l'atelier de rédaction.",
          "Un plafond mensuel, séparé de celui de l'écriture, limite la dépense de la recherche ; une fois atteint, elle reprend le 1er du mois.",
        ],
      },
      {
        title: "Veille : ajouter une opportunité et la trier",
        steps: [
          "Onglet « Veille » : une carte par opportunité, dans trois familles — appel à projets, appel d'offres, mécénat. Quatre filtres : famille, statut, financeur, échéance.",
          "« Ajouter » : le titre suffit. Avec le lien de l'appel, la date limite et le montant, la saisie prend moins d'une minute. Sans heure, la date limite vaut 23 h 59.",
          "Une opportunité ajoutée à la main arrive en « À évaluer » : vous l'avez déjà lue. « Nouveau » est réservé à ce que dépose la veille automatique.",
          "Les statuts : Nouveau → À surveiller ou À évaluer → Retenu (un dossier existe) ou Écarté (avec la raison). Une opportunité écartée reste consultable avec le filtre « Toutes, écartées comprises ».",
          "Une date limite crée toute seule son échéance « Dépôt » dans le Calendrier. Elle suit la date si vous la corrigez.",
        ],
      },
      {
        title: "Dossiers : créer un dossier et le faire avancer",
        steps: [
          "Sur la fiche d'une opportunité, « Créer le dossier » : le dossier s'ouvre avec le titre, le financeur, la date limite, le montant et le lien déjà remplis. L'opportunité passe en « Retenu ».",
          "Onglet « Dossiers » : un tableau en colonnes — On y va, En rédaction, Déposé, Accordé, Refusé, Bilan rendu, Abandonné. Glissez une carte d'une colonne à l'autre. Sur téléphone, bouton « Changer de statut » sur chaque carte.",
          "Un dossier avance d'une étape à la fois. On peut revenir d'un cran pour corriger, ou abandonner tant que rien n'est décidé. Un passage impossible (par exemple « On y va » vers « Accordé ») est refusé avec les passages possibles.",
          "Sur la fiche du dossier : responsable, prochaine étape et sa date, montants demandé et accordé, portail et numéro de dossier (bouton « Copier »), « Ouvrir le Word » (le lien du document dans le Drive).",
          "« Historique des statuts » : chaque changement, avec son auteur et l'heure. Vous pouvez ajouter un mot au moment du changement.",
          "Le dossier se rédige dans l'« Atelier de rédaction » (bouton en haut de la fiche). « Exporter en Word » produit le fichier à relire et à ranger dans le Drive ; collez son lien sur la fiche pour le bouton « Ouvrir le Word ».",
        ],
      },
      {
        title: "Atelier de rédaction : écrire un dossier rubrique par rubrique",
        steps: [
          "Fiche du dossier → « Atelier de rédaction ». La première fois, choisissez un modèle : il pose les rubriques dans l'ordre du formulaire du financeur (Dauphin pour la politique de la ville, Cerfa 12156 pour Le Compte Asso, Région, fondation), ou partez d'un dossier libre.",
          "Adaptez les rubriques au formulaire réel : « Ajouter une rubrique », le crayon pour le titre, la consigne et la limite de caractères, les flèches pour l'ordre, la poubelle pour supprimer. Les limites ne sont pas préremplies : recopiez celles du portail.",
          "Écrivez dans chaque rubrique : le texte s'enregistre tout seul (« Enregistré » sous le champ). Le compteur affiche les caractères, espaces comprises ; il passe au rouge avec le nombre de caractères en trop.",
          "« Copier » met la rubrique dans le presse-papiers : collez-la dans le champ du portail. « Tout copier » prend le dossier entier ; « Exporter en Word » produit le fichier à la charte, pour la relecture à deux et l'archive.",
          "« Ce que demande l'appel », en haut de l'atelier, rappelle le résumé, les critères de sélection et les pièces saisis sur la fiche de l'opportunité (Veille → fiche → « Modifier »).",
          "L'horloge d'une rubrique ouvre ses versions gardées : le texte d'avant chaque proposition de l'IA y est conservé, et « Garder le texte actuel » en ajoute une. « Reprendre » revient à une version sans rien perdre.",
        ],
      },
      {
        title: "Écrire avec l'IA : elle propose, vous décidez",
        steps: [
          "Dans une rubrique, « Écrire avec l'IA » : choisissez « Rédiger » pour une première version, ou, à partir de votre texte, « Plus court », « Plus concret », « Adapter à une fondation », « Français plus simple ».",
          "Donnez-lui de la matière : cochez les textes de la bibliothèque à utiliser, choisissez la période des chiffres de l'ERP, ajoutez une précision (« insister sur les femmes du quartier Cordon »). Elle lit aussi les autres rubriques du dossier et les critères de l'appel.",
          "La proposition s'affiche avec son nombre de caractères et, en orange, ce qu'il faut vérifier : information manquante, chiffre à contrôler, limite dépassée. Relisez toujours avant de reprendre un texte.",
          "« Remplacer mon texte », « Ajouter à la suite », « Redemander » ou « Abandonner » : rien ne change sans vous, et le texte d'avant reste dans les versions gardées.",
          "L'IA n'utilise que ce que vous lui donnez : des textes de l'association et des totaux. Elle ne reçoit aucun nom d'apprenant et ne dépose rien chez le financeur.",
          "Un plafond mensuel limite la dépense d'IA du module ; le montant utilisé s'affiche en haut de l'atelier. Une fois le plafond atteint, les boutons d'IA attendent le 1er du mois.",
        ],
      },
      {
        title: "Bibliothèque de textes et chiffres de l'ERP",
        steps: [
          "Onglet « Bibliothèque » : les textes qui reviennent dans chaque dossier, saisis une seule fois — présentation de l'association, description des actions, équipe, partenaires, réponses déjà acceptées par un financeur.",
          "« Ajouter un texte » : un titre, un rangement, le texte. Mettez-le à jour quand il change : la date de mise à jour s'affiche. Aucun nom d'apprenant, aucune donnée de santé ou de séjour.",
          "Dans l'atelier, « Insérer » ajoute un texte de la bibliothèque à la fin de la rubrique : vous le retouchez ensuite pour ce financeur.",
          "« Insérer » → « Chiffres de l'ERP » : choisissez la période (année de formation ou année civile). L'ERP écrit les totaux : personnes accompagnées, heures réalisées, présence, répartition par sexe, âge, quartier prioritaire, commune, niveaux atteints.",
          "Ce sont les mêmes calculs que les bilans financeurs du menu Rapports, pour toute l'association. Les données sensibles (RQTH) n'y figurent jamais.",
        ],
      },
      {
        title: "Calendrier et rappels par e-mail",
        steps: [
          "Onglet « Calendrier » : vue du mois et vue des six prochains mois. Une couleur par type : dépôt, compte rendu ou bilan, versement, rendez-vous, pièce à fournir.",
          "« Ajouter une échéance » : type, date, titre, et le dossier, l'opportunité ou le financeur concerné. Cochez la case d'une échéance quand elle est faite : elle sort des rappels.",
          "Rappels : chaque matin, 30 jours, 15 jours et 3 jours avant la date, un e-mail part aux comptes administration et coordination. Vous pouvez choisir d'autres délais pour une échéance (60, 30, 15, 7, 3 ou 1 jour).",
          "Le lundi, le même e-mail liste les nouvelles opportunités à trier. Il remplace l'ancien mail de veille du lundi.",
          "L'échéance « Dépôt » d'un dossier se coche toute seule quand le dossier passe en « Déposé ».",
        ],
      },
      {
        title: "Fiches des financeurs",
        steps: [
          "Onglet « Financeurs » : la liste avec le type, le portail de dépôt, le nombre de dossiers et le montant accordé.",
          "Sur une fiche : site, portail (Dauphin, Le Compte Asso, Département 93, Région…), compte ou numéros sur le portail, règles habituelles (plafond, cofinancement, pièces), contacts professionnels, dossiers et échéances liés.",
          "Ce sont les mêmes financeurs que dans Paramètres et dans le planning : le nom se saisit une seule fois. La coordination peut créer et compléter une fiche ; seule l'administration peut la supprimer.",
          "Contacts : uniquement des coordonnées professionnelles (nom, fonction, courriel et téléphone du service).",
        ],
      },
    ],
  },
  {
    id: "leads",
    title: "Leads restaurateurs (mini-CRM)",
    roles: ["admin", "coordinator", "setter"],
    module: "leads",
    articles: [
      {
        title: "Rappeler un nouveau lead sous 24 h",
        steps: [
          "Menu « Leads resto » (ou votre Dashboard si vous êtes commercial) : la carte « À rappeler sous 24 h » liste les leads jamais contactés, le plus ancien en premier ; en rouge au-delà de 24 h.",
          "Alerte SMS : à chaque formulaire reçu, le setter reçoit dans la minute un SMS au « Téléphone du setter » des Réglages — « Nouveau lead POEI : restaurant (ville), contact téléphone. Rappelle sous 15 min. » avec le lien de la fiche. Il ne part qu'une fois par lead, jamais au restaurateur, et pas pour une fiche saisie à la main, une fiche « Terrain » ni un doublon. Le journal de la fiche note « Alerte SMS envoyée au setter ».",
          "Regardez d'abord l'horloge du service en haut : vert = c'est l'heure d'appeler (9h30-11h30, 14h30-17h30) ; orange ou gris = emails, SMS et préparation des fiches, pas d'appel.",
          "Ouvrez la fiche, bouton « Appeler » : le téléphone compose le numéro et la fenêtre « Noter » s'ouvre pour enregistrer le résultat dès que vous raccrochez.",
          "Appelez toujours depuis le numéro renseigné dans Réglages → « Téléphone du setter » : c'est celui que les messages annoncent au restaurateur (« enregistrez ce numéro »). Un appel depuis un autre numéro arrive en inconnu et n'est pas décroché.",
          "Messagerie ? Notez « Messagerie », puis SMS → « SMS n°1 — après appel manqué » : le texte est déjà écrit, vous n'avez qu'à envoyer.",
        ],
      },
      {
        title: "Qualifier en 7 questions et noter le résultat",
        steps: [
          "Bouton « Modifier la fiche » : la partie « Qualification » suit l'ordre de l'appel — taille, postes (cuisine ou salle), pour quand, contrat et heures par semaine, ce qui coince, décideur, HACCP.",
          "Un contrat « Extras » ou « CDD < 6 mois » affiche un avertissement : pas de POEI possible, déroulez la cascade (FLE cuisine/salle, AKTO, HACCP) et notez l'offre qui accroche.",
          "Le score est proposé automatiquement (chaud / tiède / froid) d'après ces réponses ; vous pouvez le forcer.",
          "Dans « Noter », choisissez le résultat : le statut suivant est pré-rempli et ne recule jamais ; la prochaine action et sa date sont proposées d'après la cadence, modifiables.",
        ],
      },
      {
        title: "Envoyer un SMS, un WhatsApp ou un email du kit",
        steps: [
          "Sur la fiche : le menu SMS ne contient qu'un modèle à envoyer à la main, « rappel de créneau promis » — il part depuis l'ERP via Twilio, pas depuis votre téléphone, et le journal note l'envoi. Les autres SMS sont automatiques (voir l'article suivant).",
          "WhatsApp : mêmes textes, pour les restaurateurs qui y répondent mieux ; le message s'ouvre dans WhatsApp déjà rempli. Email : six modèles (confirmation, documentation, relance J3, rupture J10, réponse écrite, no-show) qui s'ouvrent dans votre messagerie.",
          "Tout est pré-rempli : prénom du contact, postes, date et heure du RDV, prochain groupe, lien Calendly, votre prénom. Relisez, envoyez. Chaque envoi est tracé dans le journal de la fiche et compte comme une tentative.",
          "Les mots viennent de la campagne parlerresto : « formé directement dans votre restaurant », « 3 jours chez vous / 2 jours chez nous », « 0 € de reste à charge sur la formation ». Ne les remplacez pas par « gratuit ».",
        ],
      },
      {
        title: "Lire le journal d'une fiche avant de rappeler",
        steps: [
          "Le journal, en bas à droite de la fiche, raconte toute l'histoire du lead dans l'ordre, du plus récent au plus ancien.",
          "Une ligne « E-mail envoyé » ou « SMS envoyé » signale un message parti automatiquement. Survolez-la : l'objet et le texte complet s'affichent. Lisez-les avant d'appeler, le restaurateur les a déjà reçus et il s'attend à ce que vous le sachiez.",
          "Une ligne « E-mail programmé » signale un rappel encore à venir, avec la date et l'heure auxquelles il partira. Si le rendez-vous bouge, ces rappels sont annulés puis reprogrammés tout seuls.",
          "La couleur du trait et l'icône disent le type : e-mail, SMS, appel, rendez-vous, changement de statut, note d'équipe. En tête, le compte des messages envoyés et des rappels programmés.",
          "L'aperçu est reconstitué avec les informations actuelles de la fiche : si le rendez-vous a été déplacé depuis, l'aperçu affiche le nouvel horaire. Pour retrouver le message tel qu'il est parti, ouvrez Brevo ou Twilio, l'identifiant figure dans la ligne.",
        ],
      },
      {
        title: "Les messages qui partent tout seuls (emails Brevo, SMS Twilio)",
        steps: [
          "Interrupteur : Leads → Réglages → « Envois automatiques au prospect ». Tant qu'il est sur « Désactivés », l'ERP n'écrit jamais au restaurateur de lui-même — utile pendant les tests. La direction l'active le jour du lancement de la campagne.",
          "Une fois activés : invitation à réserver un créneau, envoyée dix minutes après le formulaire et uniquement à ceux qui n'ont rien réservé dans le Calendly affiché juste après le formulaire ; confirmation par e-mail et par SMS dès qu'un créneau Calendly est réservé ; rappel par email la veille et deux heures avant ; message le jour d'un rendez-vous manqué, avec le lien pour recaler.",
          "Exception : les fiches de source « Terrain / visite » ne reçoivent AUCUN e-mail ni SMS automatique, même interrupteur activé. Le setter a rencontré le restaurateur : la suite se fait à la main (appel, WhatsApp, e-mail du kit, SMS de créneau promis). Choisissez bien la source en créant la fiche.",
          "Il n'y a aucune restriction d'horaire : ces messages répondent à une action que le restaurateur vient de faire, ils partent donc dans la seconde, de jour comme de nuit. Le même message n'est jamais envoyé deux fois à la même fiche : chaque envoi laisse une marque dans le journal.",
          "Si le restaurateur déplace ou annule son créneau Calendly, les rappels déjà programmés chez Brevo sont annulés puis reprogrammés sur le nouvel horaire. La fiche affiche « emails Brevo J-1 et H-2 programmés ».",
          "Le numéro du setter n'apparaît qu'au moment où un appel est annoncé ou vient d'être tenté : invitation à réserver, confirmation du créneau, rappels la veille et deux heures avant, message après appel manqué, relance J3 et réponse à un lead qui écrit. Jamais sur la pub ni sur la landing : un numéro affiché trop tôt génère des appels en plein service et contourne la qualification. Si le réglage est vide, les messages n'en parlent pas.",
          "Un restaurateur ne peut pas répondre à nos SMS : ils partent sous un nom de marque, pas sous un numéro, et un nom de marque ne reçoit rien. Aucun message ne l'invite donc à répondre ; ils renvoient tous vers le lien de modification de son e-mail de confirmation, vers le Calendly, ou annoncent un appel. Les e-mails, eux, sont bien réponsables : les réponses arrivent sur contact@parleremploi.fr.",
          "Avant d'activer : purger les leads de test, vérifier l'expéditeur Brevo (adresse et nom validés) et l'expéditeur Twilio (numéro ou nom d'expéditeur rattaché au service de messagerie). Sans les clés Brevo et Twilio en production, rien ne part, même interrupteur sur « Activés ».",
        ],
      },
      {
        title: "Poser le RDV avec la direction et le faire tenir",
        steps: [
          "Proposez toujours deux créneaux hors service (les créneaux types sont rappelés sur la fiche), jamais « quand êtes-vous disponible ? ». Dans le restaurant, entre les deux services, le rendez-vous tient mieux.",
          "Bouton « Poser le RDV » : date, heure, comment (téléphone, sur place, visio). Le statut passe à « RDV pris » et la prochaine action devient « SMS de rappel la veille ».",
          "Tout de suite après : Email → « Email n°1 — confirmation de RDV ».",
          "La veille : la carte « SMS de rappel à envoyer pour demain » vous le rappelle ; SMS → « SMS n°3 — rappel de RDV ». Le lendemain, notez « RDV tenu », « No-show » ou « Reporté » sur la fiche.",
        ],
      },
      {
        title: "Relancer sans harceler : la cadence J0 → J10",
        steps: [
          "J0 appel + SMS n°1 si messagerie · J1 appel à un autre créneau (matin ↔ coupure) · J3 email n°3 · J6 appel + SMS n°2 « dernière tentative » · J10 email n°4 « je ferme votre dossier ? ».",
          "Après chaque tentative notée, la fiche affiche l'étape suivante et sa date ; la carte « Relances dues » de la page Leads regroupe tout ce qui est à faire aujourd'hui ou en retard.",
          "Au-delà de 5 tentatives sans réponse : statut « Perdu », raison « Injoignable ». Jamais plus de deux messages vocaux sur un même lead.",
        ],
      },
      {
        title: "Importer, exporter, régler (direction)",
        steps: [
          "« Importer » : collez les lignes du Google Sheet de suivi (avec la ligne d'en-têtes) ou une liste simple « Entreprise ; Contact ; Téléphone ; Email ; Ville CP ; Postes ; Nb ; Notes » — un aperçu s'affiche avant l'import.",
          "« Exporter CSV » : les 24 colonnes du Sheet de suivi dans le même ordre, puis les colonnes propres à l'ERP (référence, offre, heures, décideur, HACCP, RDV). Ouvrable dans Excel ou Google Sheets.",
          "« Réglages » (direction) : la date du prochain groupe restauration (l'argument d'urgence des scripts), le lien Calendly de qualification, le lien Calendly de direction, les deux créneaux types, le nom de la personne qui tient le RDV, le téléphone du setter (affiché au restaurateur quand un appel est annoncé, saisi comme « 07 59 11 90 97 », et qui reçoit l'alerte SMS de chaque nouveau lead), l'alerte SMS au setter (activée par défaut, indépendante des envois au prospect) et l'interrupteur des envois automatiques. Ils alimentent tous les modèles.",
          "Paramètres → Utilisateurs → « Inviter » avec le rôle « Commercial (setter) » : la personne ne voit que les leads, la Formation et l'Aide.",
        ],
      },
      {
        title: "Brancher la landing, Brevo, Meta et Calendly : les leads arrivent tout seuls",
        steps: [
          "Leads → Réglages → partie « Leads qui arrivent tout seuls » : choisissez à qui attribuer les nouveaux leads (le setter) et l'email prévenu à chaque arrivée, puis Enregistrer : l'adresse du webhook apparaît (…/api/leads/inbound?token=…). Copiez-la.",
          "Brevo : Automations → nouveau scénario → point d'entrée « Formulaire soumis » (ou « Contact ajouté à la liste ») → action « Appeler un webhook » (POST) avec cette adresse : le contact et ses attributs (PRENOM, NOM, SMS, ENTREPRISE…) créent la fiche.",
          "Formulaire de la landing (Manus) : en plus de Brevo, envoyez le formulaire en POST vers la même adresse (JSON ou formulaire classique) avec entreprise, prénom, nom, téléphone, email, ville, postes, utm_source, utm_campaign, consentement_recontact (la case « J'accepte d'être recontacté ») et, pour Meta, fbclid (ou le cookie _fbc), le cookie _fbp, event_id (le même que celui du pixel), user_agent et page_url.",
          "Meta Lead Ads : dans Make, module « Facebook Lead Ads → Watch leads » puis « HTTP → Make a request » (POST, JSON, corps = le lead) vers l'adresse : le nom du visuel (ad_name) devient la campagne de la fiche.",
          "Calendly (forfait Standard ou plus) : Intégrations → Webhooks → événements « Invitee Created » et « Invitee Canceled » vers la même adresse. Deux cas : le Calendly du setter (l'hôte du créneau = l'email de notification, ou un créneau nommé « appel » / « découverte ») note un appel de qualification réservé (statut « À rappeler », prochaine action à la date du créneau) ; le Calendly de la direction pose le RDV sur la fiche (statut « RDV pris »). La fiche est retrouvée par email ou téléphone, ou créée.",
          "Test : ouvrez l'adresse du webhook dans le navigateur : « Point d'entrée actif » confirme le jeton. Un même téléphone ou email reçu deux fois en 30 jours ne crée pas de doublon : l'événement est noté sur la fiche existante.",
          "Le jeton est un secret : s'il fuit, Réglages → « Régénérer le jeton » (l'ancienne adresse cesse de fonctionner) ; « Fermer le webhook » coupe tout.",
        ],
      },
      {
        title: "Prospection sortante : liste d'appels importée, retours lemlist, API Leads",
        steps: [
          "Les restaurants qu'on démarche sans qu'ils aient rien demandé sont dans « Prospection », une liste par campagne (ex. « POEI resto — prospection sortante nov. 2026 »). Ils ne deviennent des leads que lorsqu'ils sont intéressés.",
          "Les listes peuvent arriver par l'API Leads (import en lot) : un restaurant déjà connu, même SIREN ou même téléphone, n'est jamais recréé. Relancer le même import ne crée rien de plus.",
          "lemlist envoie ses événements à l'ERP : réponse ou « intéressé » → lead « Contacté » à classer le jour même ; RDV pris (lemcal) → lead « RDV pris » à la date du rendez-vous ; « pas intéressé » → prospect « Pas de besoin » et lead « Perdu » ; STOP ou désinscription → « Ne plus appeler », lead « Perdu » pour opposition, numéro et e-mail bloqués dans lemlist ; rebond → note.",
          "Tous ces leads ont la source « Prospection » : aucun e-mail ni SMS automatique ne part vers eux, même avec les envois automatiques activés. Seul ce que vous envoyez vous-même part.",
          "Les agents Claude du QG (Commercial et Bras droit du centre de formation) lisent les leads et les prospects modifiés, et peuvent créer des fiches, par cette même API. Ils n'ont jamais la clé de la base.",
          "Pour les techniciens : contrat de l'API dans docs/integrations/api-leads.md, webhook lemlist dans docs/integrations/lemlist-prospection.md.",
        ],
      },
      {
        title: "Meta : apprendre à la publicité quels leads sont les bons (API Conversions)",
        steps: [
          "L'ERP envoie trois signaux à Meta, côté serveur : « Lead » à la réception du formulaire, « Lead qualifié » quand la fiche passe « Qualifié » (ou directement « RDV pris »), « RDV pris » quand le rendez-vous avec la direction est posé (bouton « Poser le RDV », changement de statut ou Calendly de direction). Dans le Gestionnaire d'événements, « LeadQualifie » et « RdvPris » apparaissent comme événements personnalisés : on peut en faire des conversions personnalisées et y optimiser la campagne.",
          "Conditions : le restaurateur a coché « J'accepte d'être recontacté » sur la landing ; la fiche vient du formulaire (rien pour une fiche saisie à la main, « Terrain », « Prospection », ni pour le bac à sable). Chaque signal ne part qu'une fois par fiche ; le journal note « Signal … transmis à Meta ».",
          "Aucune donnée en clair : e-mail, téléphone, prénom, nom, ville et code postal sont normalisés puis hachés (SHA-256) avant de partir. Partent aussi, non hachés car ils ne nomment personne : l'identifiant de clic publicitaire (fbclid / _fbc), le cookie _fbp et le navigateur, quand la landing les transmet, et la référence de la fiche (L-0021), sa source et sa campagne.",
          "Déduplication avec le pixel : si la landing transmet l'event_id utilisé par le pixel pour son « Lead », Meta ne compte le lead qu'une fois. Sans lui, l'identifiant de la fiche est utilisé et Meta peut compter deux « Lead » (navigateur + serveur) : demandez à la landing de transmettre event_id.",
          "Mise en route (direction) : Gestionnaire d'événements → jeu de données 1407849964096510 → Paramètres → API Conversions → « Générer un jeton d'accès ». Sur Vercel : META_PIXEL_ID = 1407849964096510 et META_CAPI_TOKEN = le jeton. Tant que l'une des deux manque, rien ne part. Pour tester : META_CAPI_TEST_CODE = le code de l'onglet « Tester les événements », à retirer ensuite.",
          "Une panne ou un refus de Meta est écrit dans les journaux du serveur et n'empêche rien : la fiche est créée, le statut change, les messages partent.",
        ],
      },
      {
        title: "Candidats POEI : un lead qui cherche un emploi, un apprenant pour la restauration",
        steps: [
          "Un lead resto rempli par une personne qui cherche du travail : sur sa fiche, « C'est un candidat ». La fiche candidat est créée (nom, téléphone, email, ville, poste indiqué) et le lead passe « Hors cible » avec la raison « Candidat POEI, pas un employeur ». Aucun e-mail automatique ne part.",
          "Un apprenant de l'association intéressé par la restauration (direction) : Apprenants → Admission → bouton « POEI » sur sa ligne. Déjà proposé ? Le bouton ouvre sa fiche candidat.",
          "Menu « Candidats POEI » : la liste, avec la qualification (x/10), le consentement et la prochaine action. Sur la fiche : appeler, WhatsApp (message de premier contact à relire), « Noter un contact », « Qualifier » (les 9 questions).",
          "Question 4, poste visé : salle, cuisine ou polyvalent. Pas de POEI pour la plonge : un candidat qui ne veut que la plonge ne passe pas « Qualifié » pour une POEI.",
          "Consentement : l'association et ParlerEmploi sont deux structures. Tant qu'il n'est pas recueilli, on peut appeler et poser les questions, mais pas passer « Qualifié » ni présenter la personne à un restaurateur, et une fiche venue de l'association reste invisible du setter. « Retiré par la personne » classe la fiche « Sans suite ».",
          "« Présenté(e) chez » : rattache le candidat à un restaurateur (lead resto). La fiche du restaurateur affiche alors la carte « Candidats POEI présentés ».",
        ],
      },
      {
        title: "Ce qu'on ne dit jamais à un restaurateur",
        steps: [
          "Jamais « 100 % gratuit » ni « ça ne vous coûte rien » : dire « financé par France Travail, 0 € de reste à charge sur la formation ».",
          "Jamais « aucun engagement » : « vous ne vous engagez qu'à l'embauche en fin de parcours, si le candidat a le niveau ».",
          "Jamais de POEI pour un poste de plonge : on propose la salle ou la cuisine.",
          "Jamais de promesse sur un montant AKTO, sur l'attestation HACCP réglementaire, sur les titres de séjour ou le travail non déclaré.",
          "Jamais de tarif ni de devis : c'est le rendez-vous de la direction. « Très bonne question — c'est exactement ce qu'on vous détaille en RDV, mardi 10h ou jeudi 15h ? »",
        ],
      },
    ],
  },
];

export type FaqItem = { q: string; a: string; roles: AppRole[]; module?: ModuleKey };

export const FAQ: FaqItem[] = [
  {
    q: "Qui voit le menu « Financements » ? Y trouve-t-on des données d'apprenants ?",
    a: "Seuls les comptes administration et coordination voient le menu et ses pages ; pour les autres rôles, la base refuse aussi les données. L'administration peut aussi retirer ce module à une personne précise (Paramètres → Utilisateurs → « Modules retirés… »). Le module ne contient aucune donnée d'apprenant : des appels publics, les dossiers de l'association, des échéances et des contacts professionnels de financeurs.",
    roles: TEAM,
    module: "financements",
  },
  {
    q: "L'IA de l'atelier de rédaction peut-elle inventer des chiffres ou envoyer des données d'apprenants ?",
    a: "Elle ne reçoit que ce que vous lui donnez : les rubriques du dossier, les textes de la bibliothèque que vous cochez, les critères de l'appel et des totaux de l'ERP (jamais de nom, jamais de RQTH). Sa consigne lui interdit d'inventer un fait ou un chiffre : quand une information manque, elle le signale en orange sous la proposition. Relisez toujours : c'est vous qui reprenez le texte, et c'est vous qui le déposez.",
    roles: TEAM,
    module: "financements",
  },
  {
    q: "Je ne reçois plus le mail de veille du lundi : où sont les nouveaux appels à projets ?",
    a: "Dans Financements → « Ma semaine », bloc « À trier ». L'ERP cherche lui-même de nouveaux financements chaque nuit (onglet Veille → « Recherche automatique »). Le lundi matin, un e-mail liste aussi les nouvelles opportunités de la semaine, avec les échéances à 30, 15 et 3 jours. Triez chaque ligne : « Écarter », « À surveiller » ou « Évaluer ».",
    roles: TEAM,
    module: "financements",
  },
  {
    q: "L'assistant IA envoie-t-il des données personnelles à l'extérieur ? Peut-il écrire dans l'ERP sans moi ?",
    a: "Non et non. Il reçoit le prénom, la référence (A-0001), le groupe, les horaires, l'historique de présence et de contact et la langue — jamais le téléphone, l'email, l'adresse ni les champs sensibles (santé, RQTH, titre de séjour). Il ne fait que rédiger ou proposer : chaque message passe par une fenêtre de relecture avant WhatsApp, chaque action proposée doit être cochée puis enregistrée par vous, et passe par les mêmes contrôles que la saisie manuelle. Paramètres → « Assistant IA » montre s'il est actif et combien il a été utilisé.",
    roles: TEAM,
  },
  {
    q: "Des fiches « À valider » sont apparues dans le registre de veille : d'où viennent-elles ?",
    a: "Du collecteur de veille Qualiopi (Manus), qui lit chaque semaine les sources officielles et dépose ses fiches par l'API de l'ERP. Rien n'est validé à votre place : ouvrez chaque fiche, lisez le résumé et l'impact, passez-la en « Validée » ou « Écartée », puis cochez « Diffusée » quand vous l'avez partagée à l'équipe. La carte « Exécutions du collecteur » montre chaque passage ; la direction reçoit aussi un résumé par email.",
    roles: TEAM,
  },
  {
    q: "Le lien reçu par email (invitation ou mot de passe) ne fonctionne pas.",
    a: "Les liens expirent et ne servent qu'une fois. Refaites une demande : « Mot de passe oublié ? » sur l'écran de connexion, ou demandez à l'administrateur de renvoyer l'invitation depuis votre fiche.",
    roles: ALL,
  },
  {
    q: "Un apprenant a signé pour un autre, ou s'est trompé de nom.",
    a: "Sur l'écran de gestion de la feuille, marquez la bonne personne « Absent » (cela efface la signature erronée), puis faites-la re-signer. Si la feuille est déjà clôturée, un administrateur peut la rouvrir (« Rouvrir pour correction »).",
    roles: ALL,
  },
  {
    q: "Je ne vois pas mes séances sur mon Dashboard (formateur).",
    a: "Votre compte n'est probablement pas relié à votre fiche formateur. Demandez au coordinateur de vous réinviter depuis votre fiche (bouton « Renvoyer l'invitation ») : le lien se fait automatiquement.",
    roles: ALL,
  },
  {
    q: "Mes cours n'apparaissent pas dans mon agenda Google.",
    a: "L'agenda « Cours PEF — votre nom » est partagé avec l'email de votre fiche formateur : connectez-vous à Google avec cette adresse, puis cochez-le sous « Autres agendas » (ordinateur) ou activez « Synchroniser » dans les paramètres de l'application Google Agenda (téléphone). Si l'adresse de votre fiche n'est pas une adresse Google, demandez à la coordination de la corriger : l'agenda est repartagé à la synchronisation suivante. Mode d'emploi complet : Aide → « Voir mes cours dans mon agenda ».",
    roles: ALL,
  },
  {
    q: "Comment scanner la pièce d'identité d'un apprenant avec mon iPhone ?",
    a: "Ouvrez sa fiche depuis la liste Apprenants, bloc « Dossier administratif ». Soit « Photo / scan » (appareil photo, pièce à plat), soit, pour un PDF net et redressé : « Fichier » → « Choisir un fichier » → ⋯ → « Scanner des documents ». La pièce est stockée dans un espace privé réservé à la coordination et supprimée avec la fiche.",
    roles: TEAM,
  },
  {
    q: "Puis-je déplacer une séance depuis mon agenda Google ?",
    a: "Non : l'agenda est en lecture seule et l'ERP le réécrit chaque nuit. Un changement de planning se demande à la coordination, qui le fait dans l'ERP ; votre agenda suit la nuit suivante.",
    roles: ALL,
  },
  {
    q: "Le moteur ne propose pas le formateur que j'attendais.",
    a: "La proposition affiche les alternatives avec la raison exacte (créneau occupé, hors disponibilités, plafond hebdo atteint, absence). Vérifiez la fiche du formateur : disponibilités récurrentes et plafond d'heures. Vous pouvez toujours choisir une alternative dans l'écran de revue.",
    roles: TEAM,
  },
  {
    q: "Comment changer le formateur d'un groupe pour toute la suite ?",
    a: "Fiche du groupe → carte « Formateur » → « Changer de formateur » (« Choisir un formateur » si le groupe est « Non affecté »). Choisissez la personne et la date d'effet (aujourd'hui par défaut) : l'aperçu dit combien de séances lui seront confiées et lesquelles restent à régler (elle a déjà un cours ou un congé à ce moment-là : la séance garde son formateur actuel). Les séances passées, annulées ou à feuille clôturée ne changent jamais. Elle reçoit un email, l'ancienne personne aussi ; les agendas Google suivent la nuit. Pour une seule séance, passez par le Planning ou « Remplacements ».",
    roles: TEAM,
  },
  {
    q: "Je déplace une séance et elle revient à sa place.",
    a: "C'est la protection anti-conflit : la salle ou le formateur est déjà pris sur ce créneau (le message précise lequel). Choisissez un autre créneau, une autre salle, ou déplacez d'abord la séance gênante.",
    roles: TEAM,
  },
  {
    q: "Un groupe doit avoir cours pendant les vacances scolaires.",
    a: "Décochez « Pas de cours pendant les vacances scolaires » à la création du groupe. Les jours fériés et les fermetures de l'organisme restent toujours sans cours.",
    roles: TEAM,
  },
  {
    q: "Qui voit les photos des apprenants ?",
    a: "Uniquement les personnes connectées à l'ERP et la tablette d'émargement. Les photos servent à l'accueil et à l'émargement ; vous pouvez les retirer à tout moment depuis la fiche (bouton « Retirer »).",
    roles: ALL,
  },
  {
    q: "L'apprenant refuse de signer ou n'a pas pu venir : que met-on sur la feuille ?",
    a: "Posez le statut à la main : « Absent », « Retard », ou « Excusé » s'il a prévenu. À la clôture, les inscrits sans signature ni statut sont automatiquement marqués absents — la feuille est donc toujours complète.",
    roles: ALL,
  },
  {
    q: "Une personne a prévenu de son absence : que faire ?",
    a: "Sur la feuille ouverte, bouton bleu « Excusé » sur sa ligne, motif facultatif (« rendez-vous médical », « préfecture », « enfant malade »…), puis « Valider « Excusé » ». Elle ne sera pas relancée et cette absence n'entre ni dans une série d'absences ni dans les alertes. Pour les heures, c'est une absence (heures non réalisées), montrée à part dans les bilans : « dont X absences justifiées ». Feuille déjà clôturée ? La coordination l'excuse sans rouvrir la feuille (« Excuser » sur la ligne, ou depuis « Absents à relancer »).",
    roles: ALL,
  },
  {
    q: "J'excuse une absence après l'envoi de la feuille au financeur : faut-il la renvoyer ?",
    a: "Non. La feuille envoyée reste juste : une absence justifiée reste une absence pour les heures. Le bilan suivant indiquera « dont X absences justifiées ». Rien n'est rattrapé automatiquement pour les anciennes absences : « Absents à relancer » ne regarde que les 14 derniers jours ; pour une absence plus ancienne, passez par la feuille de la séance → « Excuser ».",
    roles: TEAM,
  },
  {
    q: "Où retrouver les feuilles d'émargement des mois passés ?",
    a: "Deux endroits : la fiche du groupe (chaque séance → « Feuille ») pour le détail, et le Drive partagé « Emargements ERPPEF » où les PDF déposés sont classés par formation.",
    roles: TEAM,
  },
  {
    q: "Comment préparer un contrôle ou un audit Qualiopi ?",
    a: "Ouvrez la page Qualité : les indicateurs y sont à jour en continu, et le tableau « où sont les preuves » pointe l'écran qui prouve chaque indicateur (assiduité, satisfaction, réclamations, qualifications des formateurs). Complétez avec les PDF du Drive.",
    roles: TEAM,
  },
  {
    q: "Une séance a été annulée : comment rattraper les heures ?",
    a: "Ouvrez la fiche du groupe : un bandeau rouge indique les heures manquantes par rapport au volume du dispositif. « Replanifier automatiquement » ajoute des séances de rattrapage à la suite du planning (même rythme, mêmes formateur et salle). En cas de conflit, ajustez ensuite dans le planning.",
    roles: TEAM,
  },
  {
    q: "La formatrice est absente au dernier moment : comment annuler la séance sans perdre le fil des kits ?",
    a: "Planning → cliquez la séance → « Annuler la séance » → motif « Absence imprévue du formateur » (précision facultative) → laissez cochée « Décaler les kits » → « Confirmer l'annulation ». Le kit prévu passe à la prochaine séance du groupe, et les kits suivants d'autant : le groupe reprend là où il s'était arrêté. Si toutes les séances restantes ont déjà un kit, rien n'est décalé : ajoutez d'abord un rattrapage (« Replanifier automatiquement » sur la fiche du groupe). Pensez à décaler aussi les dates dans les noms de vos prochains PDF : l'import en masse refuse de remplacer un kit décalé. Si une remplaçante est disponible, ne l'annulez pas : changez la formatrice (Planning → « Remplacements »).",
    roles: TEAM,
  },
  {
    q: "Comment clôturer un groupe terminé ?",
    a: "Fiche du groupe → « Modifier » → statut « Terminé ». Le groupe sort des listes actives mais tout son historique (émargements, assiduité, certificats) reste consultable et exportable.",
    roles: TEAM,
  },
  {
    q: "L'ERP est-il sauvegardé ?",
    a: "Oui : chaque dimanche matin, une sauvegarde complète des données (apprenants, séances, émargements, enquêtes…) est déposée automatiquement dans le Drive partagé, dossier « Sauvegardes ». La base Supabase a en plus ses propres sauvegardes.",
    roles: TEAM,
  },
  {
    q: "Comment fonctionne le test de positionnement ?",
    a: "Chaque apprenant créé sans niveau reçoit un lien personnel (colonne « Test de positionnement » → WhatsApp ou « Copier » : consignes + lien). Le test (version ToFrance depuis le 23/10/2026) dure environ 30 minutes : les questions s'adaptent aux réponses, les réponses orales se font au micro du téléphone (le téléphone écrit ce que la personne dit ; sinon elle écrit), consignes dans 10 langues avec ?lang=. La personne ne voit aucun niveau, seulement « Merci ! Votre test est enregistré. Nous vous contactons dès que possible. ». Pour l'équipe, le niveau global (Pré-alpha à B2) remplit le « Niveau évalué » de la fiche, et « Détail » donne le niveau par compétence et le profil — à confirmer par un formateur. Le niveau reste modifiable après entretien, et « Générer le test » crée une nouvelle tentative si besoin.",
    roles: TEAM,
  },
  {
    q: "Une salle n'est disponible que certains jours ou certaines heures.",
    a: "Page Salles → bouton « Horaires » de la salle : ajoutez ses créneaux d'ouverture (jour + heures). Le moteur de planification n'y placera plus aucune séance en dehors, et l'expliquera dans les alternatives (« Salle fermée le… »).",
    roles: TEAM,
  },
  {
    q: "Le son de bienvenue ne se joue pas à la connexion.",
    a: "Vérifiez le volume de l'appareil et que l'onglet n'est pas en sourdine. Certains navigateurs bloquent le son : il se jouera à la connexion suivante. Ce son est purement décoratif, rien n'est perdu.",
    roles: ALL,
  },
  {
    q: "L'image reste noire quand je prends une photo d'un apprenant.",
    a: "Le navigateur n'a pas donné accès à la caméra. Cliquez l'icône caméra dans la barre d'adresse et autorisez pef-erp.vercel.app, puis réessayez. Sur tablette ou téléphone, l'accès se règle dans les réglages du navigateur. Vous pouvez toujours « Importer » une photo prise avec l'appareil photo de l'appareil.",
    roles: TEAM,
  },
  {
    q: "Le bouton WhatsApp ne fait rien, ou ouvre une page blanche.",
    a: "Sur ordinateur, le lien ouvre WhatsApp Web (ou l'application WhatsApp si elle est installée) : il faut être connecté à WhatsApp sur cet appareil. Sur téléphone, l'application WhatsApp s'ouvre directement. Si le bouton est grisé, le numéro de la fiche est absent ou inexploitable (mettez-le au format 06 12 34 56 78 ou +33 6 12 34 56 78).",
    roles: TEAM,
  },
  {
    q: "Puis-je modifier le message WhatsApp avant de l'envoyer ?",
    a: "Oui : le message n'est que pré-rempli dans WhatsApp. Vous pouvez le relire, le compléter ou le traduire avant d'appuyer sur Envoyer. L'ERP ne voit pas ce que vous envoyez : il note seulement qu'un contact a eu lieu.",
    roles: TEAM,
  },
  {
    q: "Puis-je utiliser l'ERP sur téléphone ?",
    a: "Oui : le menu se replie, le planning passe en vue liste, et l'émargement fonctionne très bien sur téléphone ou tablette. Pour le paramétrage et les imports, l'ordinateur reste plus confortable.",
    roles: ALL,
  },
];
