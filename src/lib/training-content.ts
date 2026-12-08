// Parcours de formation interactifs de l'ERP PEF.
// Pédagogie : objectifs annoncés → leçons courtes en étapes → exercice réel
// (« À vous de jouer ») → quiz de validation avec explication de la bonne réponse.

export type QuizQuestion = {
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};

export type Lesson = {
  id: string;
  title: string;
  intro?: string;
  steps: string[];
  tip?: string;
  practice?: { instruction: string; href?: string; hrefLabel?: string };
};

export type TrainingModule = {
  id: string;
  track: "formateur" | "coordinateur" | "commercial";
  order: number;
  title: string;
  duration: string; // estimation affichée
  objectives: string[];
  lessons: Lesson[];
  quiz: QuizQuestion[];
};

export const TRAINING_MODULES: TrainingModule[] = [
  // ───────────────────────── PARCOURS FORMATEUR ─────────────────────────
  {
    id: "f1-prise-en-main",
    track: "formateur",
    order: 1,
    title: "Prise en main",
    duration: "10 min",
    objectives: [
      "Me connecter et retrouver mes cours du jour",
      "Savoir où changer mon mot de passe",
      "Afficher mes cours dans mon agenda personnel (Google, iPhone, Outlook…)",
      "Comprendre ce que l'ERP fait pour moi",
    ],
    lessons: [
      {
        id: "connexion",
        title: "Ma première connexion",
        intro: "L'ERP est votre outil quotidien : planning, feuilles d'émargement, suivi de vos groupes.",
        steps: [
          "Ouvrez pef-erp.vercel.app (ordinateur, tablette ou téléphone).",
          "Connectez-vous avec votre email professionnel et votre mot de passe (défini via l'email d'invitation).",
          "Votre Dashboard s'ouvre : il n'affiche QUE ce qui vous concerne — vos séances du jour, vos feuilles à clôturer, votre semaine.",
          "Mot de passe perdu ? « Mot de passe oublié ? » sur l'écran de connexion : un lien arrive par email.",
        ],
        tip: "Ajoutez la page à l'écran d'accueil de votre téléphone : elle s'utilise comme une application.",
        practice: {
          instruction: "Ouvrez « Mon compte » (en bas du menu) et vérifiez votre email. Si vous utilisez encore un mot de passe temporaire, changez-le maintenant.",
          href: "/compte",
          hrefLabel: "Ouvrir Mon compte",
        },
      },
      {
        id: "dashboard",
        title: "Lire mon Dashboard",
        steps: [
          "« Aujourd'hui » : vos séances du jour (celles que vous animez et celles que vous co-animez) avec l'heure, la salle, le nombre d'inscrits et ce qui avait été noté la dernière fois. Le grand bouton « Émargement et cahier de séance » ouvre tout ce qu'il faut pour la séance. Pas de cours aujourd'hui ? Le prochain est annoncé.",
          "Un encadré rouge « Feuilles à clôturer » apparaît si une feuille d'émargement des 7 derniers jours n'est pas clôturée : traitez-le en priorité. Un email vous le rappelle aussi le soir même, vers 19h30.",
          "Vous êtes aussi coordinatrice ? Votre Dashboard commence par « Mes cours aujourd'hui » (les mêmes informations), puis le pilotage en dessous.",
          "« Ma semaine » : toutes vos séances, avec un badge « émargée » quand la feuille est close.",
          "Vos cours sont aussi dans votre agenda Google personnel « Cours PEF — votre nom », mis à jour chaque nuit.",
        ],
        tip: "Le badge « émargée » est votre liste de contrôle : en fin de semaine, toutes vos séances passées doivent l'avoir.",
      },
      {
        id: "agenda",
        title: "Mes cours dans mon agenda personnel",
        intro:
          "Vous n'avez rien à recopier : l'ERP tient pour vous un agenda Google « Cours PEF — votre nom », partagé avec l'email de votre fiche, et le met à jour chaque nuit (séances déplacées ou annulées comprises).",
        steps: [
          "Sur ordinateur : calendar.google.com avec l'adresse de votre fiche → colonne de gauche, « Autres agendas » → cochez « Cours PEF — votre nom ».",
          "Application Google Agenda (Android ou iPhone) : ☰ → « Paramètres » → touchez « Cours PEF — votre nom » sous votre compte → « Synchroniser ». Ajoutez une notification par défaut pour être prévenu(e) avant chaque cours.",
          "Calendrier Apple sur iPhone : ouvrez calendar.google.com/calendar/syncselect dans Safari, cochez l'agenda, enregistrez. Outlook ou autre : copiez l'« Adresse secrète au format iCal » (Paramètres Google Agenda → l'agenda → « Intégrer l'agenda ») et ajoutez-la comme calendrier « depuis Internet ».",
          "Chaque événement indique le groupe et la salle, avec l'adresse et « Comment trouver la salle » quand la coordination les a renseignées.",
          "L'agenda est en lecture seule : un changement de planning se demande à la coordination, votre agenda suit la nuit suivante. Vous ne le trouvez pas ? Votre fiche doit porter une adresse Google (Gmail ou @parleremploi.fr) : demandez la correction, il sera repartagé.",
        ],
        tip: "Le détail pas à pas, appareil par appareil, est dans Aide → « Voir mes cours dans mon agenda (Google, iPhone, Outlook…) ».",
        practice: {
          instruction:
            "Ouvrez Google Agenda avec l'adresse de votre fiche et affichez « Cours PEF — votre nom ». Sur téléphone, activez « Synchroniser » dans les paramètres de l'application.",
          href: "/aide",
          hrefLabel: "Le pas à pas par appareil (Aide)",
        },
      },
      {
        id: "stagiaire",
        title: "Vous êtes stagiaire",
        intro: "Un compte « Stagiaire » ne voit que les groupes auxquels la coordination l'a rattaché.",
        steps: [
          "Votre Dashboard affiche « Mes groupes » et les séances de la semaine, avec le lien « Émargement → » de chaque séance.",
          "Fiche du groupe : apprenants inscrits, taux de présence, séances, planning à diffuser et documents administratifs (attestations d'entrée, certificats de réalisation, export d'assiduité, feuilles d'émargement envoyées au financeur).",
          "Émargement : vous ouvrez la feuille, posez les statuts (présent, retard, absent), clôturez avec votre signature et remplissez le cahier de séance, comme une formatrice.",
          "Kit de séance : dans le Planning, cliquez sur une séance de votre groupe → « Télécharger le kit (PDF) ».",
          "Vous ne voyez pas les autres groupes, les dossiers scannés (pièces d'identité), les tests, les évaluations ni les formateurs : c'est voulu, ces données ne vous concernent pas.",
        ],
        tip: "Un groupe manque dans votre liste ? Demandez à la coordination de vous rattacher depuis la fiche de ce groupe.",
        practice: { instruction: "Ouvrez votre Dashboard et repérez la prochaine séance de votre groupe.", href: "/dashboard" },
      },
    ],
    quiz: [
      {
        question: "Où retrouvez-vous vos séances du jour en un coup d'œil ?",
        choices: ["Sur mon Dashboard, dès la connexion", "Dans le menu Planning uniquement", "En demandant au coordinateur"],
        answerIndex: 0,
        explanation: "Le Dashboard du formateur affiche directement vos séances du jour avec le bouton Émargement.",
      },
      {
        question: "Un encadré rouge apparaît sur votre Dashboard. Que signale-t-il ?",
        choices: ["Une panne de l'ERP", "Une feuille d'émargement passée non clôturée", "Un message du coordinateur"],
        answerIndex: 1,
        explanation: "L'encadré rouge liste vos feuilles d'émargement oubliées : ce sont des documents obligatoires, clôturez-les au plus vite.",
      },
      {
        question: "Comment changer votre mot de passe quand vous êtes connecté(e) ?",
        choices: ["Impossible, il faut demander à l'admin", "En se réinscrivant", "Menu « Mon compte » en bas à gauche"],
        answerIndex: 2,
        explanation: "« Mon compte » permet de changer son mot de passe à tout moment (l'actuel est demandé par sécurité).",
      },
      {
        question: "La coordination a déplacé une de vos séances. Que faites-vous pour votre agenda Google ?",
        choices: ["Rien : il se met à jour dans la nuit", "Je la déplace moi-même dans Google Agenda", "Je supprime l'agenda et je le recrée"],
        answerIndex: 0,
        explanation: "L'agenda « Cours PEF — votre nom » est tenu par l'ERP : chaque nuit, il pousse les séances déplacées ou annulées. Vous n'avez rien à faire (et il est en lecture seule).",
      },
    ],
  },
  {
    id: "f2-emargement",
    track: "formateur",
    order: 2,
    title: "L'émargement de A à Z",
    duration: "15 min",
    objectives: [
      "Faire signer un groupe en début de séance",
      "Gérer retards, absences (prévenues ou non) et cas particuliers",
      "Clôturer proprement (et pourquoi c'est important)",
    ],
    lessons: [
      {
        id: "ouvrir",
        title: "Ouvrir la feuille et faire signer",
        intro: "La feuille d'émargement électronique remplace le papier : mêmes signatures, plus de valeur (horodatage), zéro classeur.",
        steps: [
          "Depuis le Dashboard ou le Planning, ouvrez la séance → « Feuille d'émargement » → « Ouvrir l'émargement ».",
          "Un QR code s'affiche : scannez-le avec la tablette (ou votre téléphone) — la liste des apprenants apparaît, avec leurs photos.",
          "Faites circuler la tablette : chacun touche son nom, signe au doigt, valide. La ligne se verrouille (coche verte).",
          "Sur votre écran, la liste se met à jour toute seule : vous voyez qui a signé en temps réel.",
          "Cours PEF et ateliers : à la première séance, chaque nouvel inscrit signe aussi l'adhésion, le contrat et le règlement, avec la même feuille. Lisez les trois documents au groupe, puis touchez « Documents à signer » en haut de la feuille d'émargement : chacun touche son nom, coche chaque document, signe au doigt et passe le téléphone. Pour une personne seule (arrivée en cours de route), la fiche du groupe garde « Faire signer ici » et « Lien WhatsApp ».",
        ],
        tip: "Les photos des apprenants rendent la liste très rapide à utiliser, même avec un public peu à l'aise en lecture.",
      },
      {
        id: "cas-particuliers",
        title: "Retards, absents, excusés, erreurs",
        steps: [
          "Un retardataire ? Le lien reste valable jusqu'à la clôture : il signe en arrivant. Posez-lui le statut « Retard » pour la traçabilité.",
          "Un absent ? Rien à faire : à la clôture, tout inscrit sans signature ni statut est marqué absent automatiquement. Vous pouvez aussi poser « Absent » à la main.",
          "Une personne a prévenu (rendez-vous médical, préfecture, enfant malade…) ? Bouton bleu « Excusé » sur sa ligne, motif facultatif en une ligne, puis « Valider « Excusé » ». Elle ne sera pas relancée et l'absence n'entre pas dans une série d'absences. Pour les heures, c'est une absence : les bilans la montrent à part (« dont 1 absence justifiée »).",
          "Feuille déjà clôturée quand vous apprenez qu'elle avait prévenu ? Dites-le à la coordination : elle l'excuse sans rouvrir la feuille.",
          "Quelqu'un a signé sur la mauvaise ligne ? Marquez cette ligne « Absent » (la signature erronée s'efface) puis faites re-signer au bon endroit.",
          "La signature refuse de partir ? Vérifiez la connexion de la tablette et réessayez : rien n'est perdu tant que la feuille est ouverte.",
        ],
      },
      {
        id: "cloturer",
        title: "Clôturer : le geste qui compte",
        intro: "La clôture transforme la feuille en document légal et met tout l'ERP à jour.",
        steps: [
          "Vérifiez la liste : chacun doit avoir une signature ou un statut.",
          "« Contre-signer et clôturer » : signez à votre tour (votre signature est obligatoire sur la feuille).",
          "À la clôture : la séance passe automatiquement en « réalisée », l'assiduité de chaque apprenant se met à jour, et la feuille PDF devient disponible.",
          "Après clôture, seule l'équipe de coordination peut rouvrir la feuille pour correction.",
          "Juste en dessous, le « Cahier de séance » : deux lignes, « Ce qu'on a fait » et « Pour la prochaine fois », puis « Enregistrer ». Il reste modifiable après la clôture. À la séance suivante, l'encadré « La dernière fois » vous le remontre, ainsi qu'à une remplaçante ou une co-animatrice.",
          "Oubli ? Si la feuille d'une séance du jour n'est pas clôturée le soir, vous recevez un email vers 19h30 avec le lien direct ; puis un rappel le lendemain matin.",
        ],
        tip: "Clôturez à la fin de chaque séance, pas en fin de semaine : c'est 30 secondes, et le suivi d'assiduité reste exact en continu. Profitez-en pour écrire vos deux lignes de cahier : la séance est encore fraîche.",
        practice: {
          instruction: "Repérez votre prochaine séance dans le planning et localisez son bouton « Feuille d'émargement » (sans l'ouvrir si la séance n'a pas lieu).",
          href: "/planning",
          hrefLabel: "Ouvrir le planning",
        },
      },
    ],
    quiz: [
      {
        question: "Que deviennent les inscrits qui n'ont ni signé ni reçu de statut au moment de la clôture ?",
        choices: ["Ils restent « en attente »", "La clôture est bloquée", "Ils sont marqués absents automatiquement"],
        answerIndex: 2,
        explanation: "La clôture complète la feuille : les non-signés sans statut deviennent absents — la feuille est toujours complète.",
      },
      {
        question: "Une apprenante vous a prévenue qu'elle a un rendez-vous à la préfecture. Que posez-vous sur sa ligne ?",
        choices: ["Rien : elle sera « Absent » à la clôture", "« Retard »", "« Excusé », avec le motif « préfecture »"],
        answerIndex: 2,
        explanation: "« Excusé » = absence justifiée : pas de relance, pas de série d'absences. Pour les heures, cela reste une absence, montrée à part dans les bilans.",
      },
      {
        question: "Un apprenant arrive 40 minutes en retard. Que faites-vous ?",
        choices: ["Il signe à son arrivée et vous posez le statut « Retard »", "Il ne peut plus signer", "Vous signez à sa place"],
        answerIndex: 0,
        explanation: "Le lien reste actif jusqu'à la clôture. On ne signe JAMAIS à la place d'un apprenant.",
      },
      {
        question: "Pourquoi clôturer la feuille à chaque fin de séance ?",
        choices: [
          "Pour libérer la tablette",
          "Parce que la séance passe en « réalisée », l'assiduité se met à jour et le document devient officiel",
          "Ce n'est pas nécessaire",
        ],
        answerIndex: 1,
        explanation: "La clôture est le geste qui alimente tout : heures réalisées, assiduité, alertes décrochage, documents financeurs.",
      },
    ],
  },
  {
    id: "f3-reflexes",
    track: "formateur",
    order: 3,
    title: "Les bons réflexes",
    duration: "5 min",
    objectives: [
      "Savoir réagir aux imprévus (absence, changement de salle)",
      "Savoir où trouver de l'aide",
    ],
    lessons: [
      {
        id: "imprevus",
        title: "Imprévus et changements",
        steps: [
          "Un congé, une maladie, une formation : menu « Congés ». C'est une demande validée par la direction, quel que soit votre contrat (réponse par e-mail). Une autre absence d'un vacataire, prestataire ou bénévole est enregistrée directement.",
          "Vous serez absent(e) ? Prévenez le coordinateur au plus tôt : il enregistre l'absence et déplace ou réaffecte les séances.",
          "Changement de salle ou d'horaire : c'est aussi le coordinateur qui modifie le planning ; votre agenda Google se met à jour dans la nuit.",
          "Un doute sur un apprenant (absences répétées…) : signalez-le — l'ERP le détecte aussi (alerte à 3 absences de suite), mais votre œil humain reste irremplaçable.",
          "Les numéros de vos apprenants dans votre téléphone : fiche du groupe → carte « Contacts du groupe » → « Ouvrir sur mon téléphone », scannez le QR code, puis « Ajouter les contacts » (iPhone) ou Contacts → Importer (Android). Chacun est enregistré « Prénom NOM · G-n ». Un nouvel inscrit ? Le bouton « Nouveaux depuis mon dernier import » n'ajoute que lui. Un départ apparaît dans « À retirer » : supprimez-le à la main. À la fin du groupe, effacez ces contacts.",
        ],
      },
      {
        id: "evaluations",
        title: "Évaluer mes apprenants (mi-parcours, fin de parcours)",
        intro: "Deux jalons par groupe, posés automatiquement : à la moitié des heures et à la dernière séance. Vous êtes prévenu(e) par email une semaine avant, puis la veille.",
        steps: [
          "Menu « Évaluations » (ou le lien de l'email) → votre groupe : une ligne par apprenant, quatre compétences CECRL en trois crans NA / EC / A, le niveau atteint, un commentaire. Enregistré à chaque clic.",
          "Le test en appui : « Lancer les tests » puis le bouton WhatsApp de chaque ligne envoie un lien de 20 questions au niveau du groupe. Une fois passé, « Reprendre » pré-remplit la ligne : ajustez d'après la classe, votre regard prime.",
          "Fin de parcours : l'icône attestation sur la ligne donne le PDF d'acquis à remettre à l'apprenant (heures, niveau d'entrée, niveau atteint, compétences).",
        ],
        tip: "Pas de note sur 20 : trois crans par compétence, c'est ce que comprennent l'apprenant, le financeur et l'auditeur Qualiopi.",
        practice: {
          instruction: "Ouvrez le menu Évaluations et repérez les dates de vos deux jalons.",
          href: "/evaluations",
          hrefLabel: "Ouvrir les évaluations",
        },
      },
      {
        id: "aide",
        title: "Trouver de l'aide",
        steps: [
          "À chaque mise à jour de l'outil, vous recevez un email « Quoi de neuf », un bandeau « Nouveau » défile en haut de votre Dashboard, et la carte du même nom en haut de la page Formation vous dit quelle leçon refaire (5 minutes).",
          "Menu « Aide » (en bas à gauche) : mode d'emploi par tâche et questions fréquentes, adaptés à votre rôle.",
          "Le manuel complet imprimable est dans Aide → « Manuel complet imprimable ».",
          "Cette formation reste accessible à tout moment : refaites un module quand vous voulez.",
        ],
        practice: {
          instruction: "Ouvrez la page Aide et parcourez la section « Au quotidien (formateur) » : c'est votre antisèche.",
          href: "/aide",
          hrefLabel: "Ouvrir l'Aide",
        },
      },
    ],
    quiz: [
      {
        question: "Vous êtes malade demain matin. Quel est le bon réflexe ?",
        choices: ["Annuler la séance moi-même dans l'ERP", "Ne rien faire, l'ERP le détectera", "Prévenir le coordinateur au plus tôt"],
        answerIndex: 2,
        explanation: "C'est le coordinateur qui gère le planning (annulation, remplacement, rattrapage) : prévenez-le dès que possible.",
      },
      {
        question: "Où trouvez-vous le mode d'emploi de l'ERP à tout moment ?",
        choices: ["Menu « Aide », en bas à gauche", "Il faut demander par email", "Sur Google"],
        answerIndex: 0,
        explanation: "La page Aide (et son manuel imprimable) est toujours accessible et adaptée à votre rôle.",
      },
    ],
  },

  // ──────────────────────── PARCOURS COORDINATEUR ────────────────────────
  {
    id: "c1-tour-proprietaire",
    track: "coordinateur",
    order: 1,
    title: "Le tour du propriétaire",
    duration: "10 min",
    objectives: [
      "Comprendre la logique de l'ERP (qui fait quoi)",
      "Connaître les rôles et leurs droits",
    ],
    lessons: [
      {
        id: "philosophie",
        title: "La logique de l'outil",
        intro: "Un principe : vous décrivez le besoin, le moteur propose, vous validez — et la base garantit qu'aucun conflit n'est possible.",
        steps: [
          "Vous paramétrez une fois : dispositifs, financeurs, salles (et leurs horaires), formateurs (et leurs disponibilités).",
          "À la création d'un groupe, le moteur calcule un planning complet : formateur le moins coûteux disponible, plus petite salle suffisante, vacances et fériés sautés.",
          "Vous gardez toujours la main : alternatives affichées avec les raisons, préférences possibles, ajustements au glisser-déposer.",
          "Impossible de créer un conflit : si une salle ou un formateur est déjà pris, l'ERP refuse et vous l'explique.",
        ],
      },
      {
        id: "roles",
        title: "Les 4 rôles",
        steps: [
          "Administrateur : tout, y compris Paramètres et gestion des comptes (vous).",
          "Coordinateur : tout le quotidien (groupes, planning, apprenants, émargements, qualité) sauf les Paramètres.",
          "Formateur : SON planning, SES feuilles d'émargement, son compte. Il ne voit ni les coûts ni les autres formateurs.",
          "Lecture seule : consultation générale sans modification (partenaire, direction).",
          "En plus du rôle, vous pouvez retirer un module à une personne précise (Financements, Leads resto, Prospection, Candidats POEI) : Paramètres → Utilisateurs → menu ⋯ → « Modules retirés… ». Le menu, les pages, les données et les e-mails du module lui sont alors retirés.",
        ],
        tip: "Un changement de rôle s'applique à la prochaine connexion de la personne.",
      },
    ],
    quiz: [
      {
        question: "Que se passe-t-il si vous déplacez une séance sur un créneau où la salle est déjà prise ?",
        choices: ["L'ERP refuse le déplacement et explique le conflit", "Les deux séances cohabitent", "La première séance est écrasée"],
        answerIndex: 0,
        explanation: "La base de données elle-même interdit les conflits : la séance revient à sa place avec un message explicite.",
      },
      {
        question: "Un formateur peut-il voir le coût horaire de ses collègues ?",
        choices: ["Oui, tout est partagé", "Non : les coûts sont réservés à l'équipe de coordination", "Seulement s'il le demande"],
        answerIndex: 1,
        explanation: "Le rôle formateur ne voit que son propre quotidien — jamais les données économiques.",
      },
    ],
  },
  {
    id: "c2-parametrage",
    track: "coordinateur",
    order: 2,
    title: "Paramétrer l'organisme",
    duration: "15 min",
    objectives: [
      "Créer un dispositif complet (niveaux, rythme, formateur privilégié)",
      "Configurer financeurs, salles et fermetures",
    ],
    lessons: [
      {
        id: "dispositifs",
        title: "Les dispositifs (vos formations)",
        steps: [
          "Paramètres → Catalogue des dispositifs → « Nouveau dispositif » : code, nom, volume total d'heures, rythme hebdo par défaut.",
          "Niveau de base (entrée) : le niveau visé se remplit tout seul avec le niveau CECRL suivant (modifiable, jusqu'au C2).",
          "« Formateur à privilégier » : il sera présélectionné à chaque groupe créé sur ce dispositif.",
          "Un dispositif utilisé par des groupes ne peut pas être supprimé (l'historique est protégé) : désactivez-le à la place.",
        ],
      },
      {
        id: "financeurs-salles",
        title: "Financeurs, salles, fermetures",
        steps: [
          "Financeurs : chaque financeur a une couleur — celle de ses séances dans le planning. Un regard suffit pour voir qui finance quoi.",
          "Salles : capacité et équipements. Si une salle n'est pas disponible en continu, bouton « Horaires » : définissez ses créneaux d'ouverture, le moteur les respectera.",
          "Fermetures : vos fermetures exceptionnelles (l'ERP connaît déjà fériés et vacances zone C jusqu'en 2028).",
        ],
        practice: {
          instruction: "Vérifiez que chacun de vos dispositifs a bien ses deux niveaux (entrée → visé) et son volume d'heures exact.",
          href: "/parametres",
          hrefLabel: "Ouvrir les Paramètres",
        },
      },
    ],
    quiz: [
      {
        question: "Vous choisissez « A2 » comme niveau de base d'un dispositif. Que fait l'ERP ?",
        choices: ["Rien de plus", "Il refuse sans niveau visé saisi", "Il propose automatiquement « B1 » comme niveau visé"],
        answerIndex: 2,
        explanation: "Le niveau visé se préremplit avec le niveau CECRL suivant — modifiable si votre formation vise plus loin.",
      },
      {
        question: "La salle du 2e étage n'est disponible que le matin. Comment l'indiquer ?",
        choices: ["En le notant dans les équipements", "Page Salles → « Horaires » → créneaux d'ouverture", "Impossible, il faut y penser à chaque groupe"],
        answerIndex: 1,
        explanation: "Les horaires d'ouverture par salle sont une contrainte dure : le moteur n'y placera jamais de séance en dehors.",
      },
      {
        question: "Pourquoi ne peut-on pas supprimer un dispositif déjà utilisé par des groupes ?",
        choices: ["Pour préserver l'historique légal (séances, émargements)", "Un bug connu", "Il faut être administrateur"],
        answerIndex: 0,
        explanation: "Les émargements sont un registre légal : on désactive le dispositif (il disparaît des nouveaux groupes), on ne détruit jamais l'historique.",
      },
    ],
  },
  {
    id: "c3-equipe",
    track: "coordinateur",
    order: 3,
    title: "Formateurs, apprenants et comptes",
    duration: "15 min",
    objectives: [
      "Créer un formateur opérationnel (dispos, coût, compte)",
      "Inscrire des apprenants un par un ou en masse",
      "Mener l'admission : contact WhatsApp, réunion d'information, entretien oral",
    ],
    lessons: [
      {
        id: "formateurs",
        title: "Un formateur prêt à planifier",
        steps: [
          "Formateurs → « Nouveau formateur » : photo, contrat (salarié, vacataire, prestataire, stagiaire ou bénévole), coût horaire chargé, plafond d'heures hebdo, priorité (1 = premier choix).",
          "Sur sa fiche : ses disponibilités récurrentes (jours + heures). C'est LA donnée que le moteur respecte à la lettre.",
          "Email renseigné = invitation automatique : il reçoit un lien, choisit son mot de passe, et voit son planning.",
          "Stagiaire : même fiche, contrat « Stagiaire » (établissement, fin de stage). Il co-anime un groupe (fiche groupe → carte Formateur → Co-animation, appliqué aux séances à venir) ou tient son propre atelier (groupe dont il est le formateur, choisi à la main : le moteur ne le propose jamais d'office).",
          "Bénévole : contrat « Bénévole », coût horaire 0 €. Il anime un atelier (lecture-écriture, conversation, alphabétisation : groupe dont il est le formateur, choisi à la main) ou épaule une formatrice en co-animation. Il fait l'appel et signe l'émargement de ses ateliers.",
          "Déposez ses CV et diplômes (« Qualifications ») : preuve Qualiopi ind. 21-22 toujours prête.",
          "Menu « Congés » : les demandes des salariés à valider en un clic, les absences déclarées par les vacataires, l'historique. Seules les absences validées bloquent le moteur.",
        ],
        tip: "Le moteur choisit dans l'ordre : salarié avant vacataire, coût croissant, puis votre priorité manuelle.",
      },
      {
        id: "positionnement",
        title: "Le test de positionnement",
        intro: "Fini le test papier : chaque apprenant reçoit un lien personnel, et son niveau arrive tout seul dans sa fiche. Depuis le 23/10/2026, c'est la version de ToFrance : plus courte et adaptée à chacun.",
        steps: [
          "Créez un apprenant sans renseigner son niveau : un test est généré automatiquement (visible colonne « Test de positionnement »). Une personne inscrite par le formulaire en ligne reçoit son lien tout de suite, dans la langue du formulaire.",
          "« WhatsApp » ou « Copier » → un message complet (consignes + lien personnel, signé de votre prénom). Pas besoin de compte pour l'apprenant.",
          "Environ 30 minutes, sur téléphone. Les questions s'adaptent aux réponses : on ne pose que les questions utiles à son niveau. Pour parler : la personne touche 🎤, le téléphone écrit ce qu'elle dit (aucun enregistrement gardé). Pas de micro possible ? Elle écrit sa réponse.",
          "Le test commence par un bloc « lire et écrire » 100 % audio et tactile (petit entraînement, consignes lues, grandes tuiles). Il repère les très bas niveaux (Pré-alpha, Alpha, Alpha avancé, Post-alpha). Il ne s'arrête que si la personne ne reconnaît pas les lettres ; sinon il continue et l'étape de lecture est notée.",
          "Consignes dans 10 langues : ajoutez ?lang=en (ou ar, es, pt, ru, uk, tr, ps, fa) au lien. Les questions restent en français.",
          "La personne peut s'arrêter et reprendre plus tard avec le même lien. À la fin, elle voit « Merci ! Votre test est enregistré. Nous vous contactons dès que possible. » et le numéro de l'association : JAMAIS de niveau.",
          "Pour vous : « Test fait · niveau » dans la liste et le « Niveau évalué » de la fiche rempli tout seul. « Détail » : niveau par compétence (comprendre à l'oral, comprendre à l'écrit, parler, écrire, grammaire), palier « lire et écrire », profil. Le même détail est sur la fiche (Parcours d'admission) et dans le dossier d'entrée PDF.",
          "Niveau global = le plus haut niveau atteint dans au moins 3 compétences sur 4. A1 non atteint → « A1.1 » sur la fiche ; « Illettrisme probable » → « Alpha » (repère dans le détail : savoirs de base, ANLCI) ; « À évaluer avec un accompagnant » = difficulté avec l'écran, pas un niveau de français. Lecture pas acquise : « Alpha avancé · oral B1 » dans le détail, « Alpha avancé » seul sur la fiche.",
          "C'est un repérage à confirmer par un formateur : complétez toujours par votre entretien oral. Le niveau reste modifiable à la main.",
          "Re-tester quelqu'un (après plusieurs mois de cours) : bouton « Refaire » à côté du résultat — nouveau lien, l'ancien résultat est conservé.",
        ],
        tip: "Pour un import CSV de cohorte, laissez la colonne Niveau vide : tous les apprenants auront leur test généré d'un coup — il ne reste qu'à envoyer les liens.",
        practice: {
          instruction: "Sur la liste Apprenants, repérez la colonne « Test de positionnement » et copiez un lien de test (ou générez-en un sur une fiche de test).",
          href: "/apprenants",
          hrefLabel: "Ouvrir les Apprenants",
        },
      },
      {
        id: "admission",
        title: "L'admission : WhatsApp, réunion d'information, entretien oral",
        intro: "Entre la demande de cours et l'inscription, tout se passe dans l'onglet Admission de la page Apprenants — WhatsApp d'abord, parce que c'est là que le public répond.",
        steps: [
          "Les demandes arrivent aussi toutes seules : lien d'inscription rapide envoyé sur WhatsApp (bouton « Lien d'inscription ») et même formulaire sur le site parleremploiformation.pro. La personne y répond seule ; sa fiche arrive dans « À contacter » avec ses réponses au journal et la provenance (« Formulaire en ligne · Site internet » pour le site).",
          "Onglet Admission → « À contacter » : les nouveaux jamais contactés et les injoignables à relancer, par ordre d'inscription (la demande la plus ancienne en haut, « arrivé le … » sous le nom). « Écrire » ouvre WhatsApp avec le premier message déjà rédigé ; vous relisez et envoyez. Le statut passe à « Contacté » tout seul.",
          "Un appel ou une réponse : icône carnet « Noter un contact » (canal, résultat, note). Le journal garde la mémoire de l'équipe.",
          "Sur la fiche, renseignez « Nous a contactés par » (bouche-à-oreille, France Travail, réseaux sociaux…) : la carte « D'où viennent les demandes » et le bilan financeur montrent quels canaux amènent du monde. Dans les listes, une pastille devant le nom donne la famille de provenance d'un coup d'œil : bleu marine = maison de quartier (cours municipaux BOP104), vert = contact direct (cours PEF A1 / A2), orange = prescripteur ou partenaire, creuse = à renseigner. Elle se déduit aussi du champ Prescripteur (« MDQ Landy » suffit), et le filtre « provenances » isole une famille ou un canal.",
          "Juste après, une deuxième pastille dit le groupe : creuse et grise = pas encore inscrit·e, colorée = inscrit·e, de la couleur de la formatrice du groupe (comme sur le Planning). Dès l'accueil, un coup d'œil suffit : d'où vient la personne, et où elle en est.",
          "Le message WhatsApp change à chaque étape (premier contact, relance, lien du test, convocation, place proposée, inscription, porte ouverte) et se remplit tout seul : date et lieu de la réunion, groupe et premier cours. Bouton « Messages » de l'onglet Admission pour retoucher les textes, avec aperçu.",
          "« Nouvelle réunion » : date, heure, salle ou lieu, capacité. Puis « Ajouter des convoqués » (cases à cocher) ou, depuis Apprenants, cochez → « Convoquer (n) ».",
          "Sur la réunion, chaque ligne a « Convoquer » : WhatsApp s'ouvre avec la convocation complète (date, lieu, entretien oral annoncé sans stress, réponse OUI/NON). Email possible pour ceux qui préfèrent.",
          "Places limitées ? Dans « Nouvelle réunion », fixez les places maximum et activez « Inscription en ligne par lien » : la page de la réunion donne un lien et son message WhatsApp, à envoyer dans un groupe. Chaque personne s'inscrit seule en 2 minutes, « Confirmée » d'office et « Convoquée », jusqu'à la dernière place ; ensuite la page dit « Complet » et garde son numéro pour la prochaine réunion. « Fermer l'inscription » arrête le lien.",
          "Plusieurs jours possibles ? « Ajouter un créneau » : le même lien propose « Quel jour ? » et chaque créneau garde ses places. Pour l'oral individuel, « Espacer les heures » donne à chacun SON heure de convocation (une toutes les 15 minutes, par exemple) : elle part dans le message, l'email et le rappel. Et le test de niveau ? Le lien PERSONNEL de chaque convoqué qui ne l'a pas fait est ajouté tout seul à la convocation : son résultat remplit sa fiche.",
          "Réponse OUI → « Confirmée ». La veille → « Rappel » WhatsApp (l'email de rappel part seul). Le jour J → « Présent(e) » puis « Entretien oral » : niveau à l'oral en 20 secondes, recopié dans la fiche. La date remplit aussi celle de l'entretien d'entrée, puisque tout a lieu le même jour.",
          "Place refusée (horaire, garde d'enfant…) ou aucun groupe compatible : carnet « Noter un contact » → « Place refusée — liste d'attente », puis choisissez le motif (obligatoire). La fiche passe en « Liste d'attente — à reproposer » (carte dédiée dans l'onglet Admission, motif sous le nom, message WhatsApp « Liste d'attente ») : c'est la première liste à regarder quand une place se libère.",
          "Ne confondez pas avec « Sans suite » : la liste d'attente, c'est quelqu'un qui VEUT venir ; « Sans suite », c'est un dossier CLOS (plus intéressé, déménagé, injoignable après plusieurs relances, autre formation, hors public). Résultat « Ne donne pas suite — dossier clos » + motif obligatoire. La fiche rejoint la carte grise « Sans suite — dossiers clos » en bas de l'onglet Admission, disparaît des convocations et n'est plus relancée. Si la personne revient, notez le contact : elle reprend le parcours.",
          "Sur la carte « Liste d'attente », chaque personne montre ses notes (disponibilités), son besoin et le dernier échange. Touchez son numéro pour l'appeler ; le crayon ouvre sa fiche complète. Notez ses disponibilités dans « Notes » : elles s'afficheront ici au prochain appel.",
          "Besoin de la liste d'attente dans Google Sheets ou Excel ? « Exporter (tableur) » sur la carte « Liste d'attente » : même ordre que l'écran (premier arrivé, premier reproposé), avec le motif et le dernier contact.",
          "Pour une liste toujours à jour dans Google Sheets : « Relier un Google Sheet » sur la même carte. L'onglet « Liste d'attente (ERP) » est réécrit chaque lundi matin ; vos notes vont dans un autre onglet.",
          "Inscription dans un groupe = statut « Inscrit » automatique. Dossier d'entrée PDF : besoin, test de positionnement en ligne, entretien oral, réunion suivie — la preuve complète.",
        ],
        tip: "Le message WhatsApp n'est que pré-rempli : adaptez-le, traduisez-le si besoin. L'ERP note seulement qu'un contact a eu lieu.",
        practice: {
          instruction: "Ouvrez Apprenants → onglet Admission, repérez la liste « À contacter » et le bouton « Nouvelle réunion » (sans envoyer de message).",
          href: "/apprenants/admission",
          hrefLabel: "Ouvrir l'onglet Admission",
        },
      },
      {
        id: "apprenants",
        title: "Apprenants : fiche, photo, import",
        steps: [
          "Un par un : « Nouvel apprenant » — photo à la caméra (webcam ou tablette, aperçu en direct), langue première, niveau évalué (positionnement d'entrée, ind. 8), et inscription immédiate à un groupe.",
          "Typologie (section dédiée) : c'est elle qui remplit les bilans financeurs. Astuce : saisissez l'adresse puis « Détecter depuis l'adresse » — la case QPV se coche seule (périmètres officiels). Si la commune est Saint-Ouen, le champ Quartier apparaît (6 quartiers).",
          "Chaque apprenant reçoit une référence unique A-0001 (sous son nom) : c'est elle qu'on met sur les dossiers papier — tapez-la dans la recherche ⌘K pour retrouver la fiche instantanément.",
          "Cours PEF et ateliers (jamais les cours municipaux) : chaque inscrit signe au doigt le bulletin d'adhésion (40 € par an, du 1er septembre au 31 août), le contrat de formation et le règlement intérieur. Fiche groupe → carte « Adhésion, contrat et règlement intérieur » (ou fiche apprenant → même bloc) : « Faire signer ici » sur la tablette, ou « Lien WhatsApp » pour signer chez soi. Le PDF signé et horodaté va dans le dossier ; « Cotisation payée » enregistre montant, date et mode, et donne le reçu.",
          "Dossier administratif (fiche → bloc dédié) : pièce d'identité recto et verso, justificatif de domicile, autres documents. Sur téléphone, « Photo / scan » ouvre l'appareil photo ; sur iPhone, « Fichier » → ⋯ → « Scanner des documents » donne un PDF redressé. Visible par la coordination seulement, supprimé avec la fiche ; le compteur « 3 / 3 pièces » dit que le dossier est complet.",
          "En masse : « Importer une liste » — collez les colonnes depuis Excel (6 colonnes de base + typologie complète jusqu'à 17 colonnes), aperçu, et inscription groupée. Une cohorte de 12 en 30 secondes.",
          "Sans niveau renseigné, un test de positionnement est généré automatiquement : copiez son lien depuis la liste et envoyez-le à l'apprenant — son niveau remplira sa fiche tout seul (« Test fait »).",
          "La colonne Assiduité de la liste se remplit toute seule au fil des émargements.",
          "Filtre « Tous les cours » : un financeur (ex. Ville de Saint-Ouen = tous les cours municipaux) ou un groupe, puis « En cours » ou « Sortis ». « Exporter (tableur) » télécharge la liste affichée, avec les mêmes filtres, pour Excel ou Google Sheets.",
        ],
        practice: {
          instruction: "Ouvrez « Importer une liste » et regardez le format attendu (sans importer) : vous serez prêt(e) le jour de la rentrée.",
          href: "/apprenants",
          hrefLabel: "Ouvrir les Apprenants",
        },
      },
    ],
    quiz: [
      {
        question: "Quelle donnée du formateur le moteur respecte-t-il de façon absolue ?",
        choices: ["Sa photo", "Ses disponibilités récurrentes (et son plafond hebdo)", "Son ancienneté"],
        answerIndex: 1,
        explanation: "Disponibilités, absences et plafond hebdo sont des contraintes dures : jamais de séance en dehors.",
      },
      {
        question: "Vous créez un apprenant sans renseigner son niveau. Que se passe-t-il ?",
        choices: [
          "Un test de positionnement est généré automatiquement, prêt à être envoyé",
          "Rien : il faut demander un test par email",
          "L'ERP refuse de créer la fiche",
        ],
        answerIndex: 0,
        explanation: "Sans niveau connu, l'ERP prépare le test tout seul : il ne reste qu'à copier le lien et l'envoyer à l'apprenant.",
      },
      {
        question: "L'apprenant a terminé son test de positionnement. Où atterrit son niveau ?",
        choices: [
          "Nulle part : il faut le recopier depuis un email",
          "Uniquement dans un rapport PDF",
          "Directement dans le « Niveau évalué » de sa fiche, avec « Test fait » et le détail par compétence",
        ],
        answerIndex: 2,
        explanation: "Le résultat remplit la fiche automatiquement (l'apprenant, lui, ne voit aucun niveau) — et reste modifiable après votre entretien oral.",
      },
      {
        question: "Un nouvel apprenant est arrivé du Drive hier. Quel est le premier geste ?",
        choices: [
          "L'inscrire tout de suite dans un groupe",
          "Apprenants → onglet Admission → « À contacter » → « Écrire » : WhatsApp s'ouvre avec le premier message prêt",
          "Attendre qu'il appelle",
        ],
        answerIndex: 1,
        explanation: "Le public répond sur WhatsApp : le premier contact part en un clic, et le statut passe à « Contacté » tout seul.",
      },
      {
        question: "Une nouvelle inscrite du groupe « Cours municipaux A1 » doit-elle signer l'adhésion à 40 € et le contrat de l'association ?",
        choices: [
          "Oui, comme tout le monde",
          "Non : seuls les cours PEF et les ateliers (financés par l'association) les demandent ; les cours municipaux ont leur propre cadre",
          "Seulement si elle a plus de 25 ans",
        ],
        answerIndex: 1,
        explanation: "La carte « Adhésion, contrat et règlement intérieur » n'apparaît que sur les groupes financés par l'association (financeur PEF) : cours PEF et ateliers bénévoles.",
      },
      {
        question: "Comment inscrire 12 nouveaux apprenants le jour de la rentrée ?",
        choices: ["Fiche par fiche obligatoirement", "Demander au formateur", "« Importer une liste » : coller le tableau Excel + inscription groupée"],
        answerIndex: 2,
        explanation: "L'import CSV crée les fiches et inscrit tout le monde dans le groupe choisi, en une seule opération.",
      },
    ],
  },
  {
    id: "c4-groupes",
    track: "coordinateur",
    order: 4,
    title: "Créer un groupe et son calendrier",
    duration: "20 min",
    objectives: [
      "Cadrer un calendrier type (rythme, jours, préférences)",
      "Lire et arbitrer la proposition du moteur",
    ],
    lessons: [
      {
        id: "cadrage",
        title: "Le cadrage en 5 questions",
        steps: [
          "Groupes → « Nouveau groupe » : dispositif (le financeur et le formateur privilégié se préremplissent), date de début, effectif.",
          "Vacances scolaires : cochée = pas de cours pendant les vacances (cas le plus courant). Décochez pour un public qui continue l'été.",
          "Rythme : Matins (9h-12h), Après-midis (13h-16h), Journées, ou Personnalisé (créneaux libres dans le cadre 9h-12h/13h-20h).",
          "Jours de cours : décochez un jour (ex. mercredi) pour limiter les déplacements des apprenants.",
          "Formateur/salle à privilégier : le moteur les favorise sans les imposer.",
        ],
      },
      {
        id: "revue",
        title: "Lire la proposition avant de valider",
        intro: "L'écran de revue est votre moment de contrôle : tout y est expliqué.",
        steps: [
          "Le formateur retenu, avec le coût total projeté, et TOUTES les alternatives : chaque formateur écarté affiche la raison exacte (indisponible, plafond atteint, conflit).",
          "La salle retenue (la plus petite suffisante) et les alternatives.",
          "Les avertissements : dernière séance raccourcie, créneau hors horaires, aucune solution… Lisez-les, ils évitent les surprises.",
          "Les séances sautées (vacances, fériés) sont listées : vous savez pourquoi le groupe finit à telle date.",
          "Validez : toutes les séances sont créées d'un coup, la salle est réservée, le formateur affecté.",
          "Le formateur n'est pas figé : plus tard, « Changer de formateur » (fiche du groupe, carte Formateur) confie toutes les séances à venir à une autre personne.",
        ],
        practice: {
          instruction: "Lancez une proposition de groupe test (sans la valider !) et lisez les alternatives de formateurs : repérez les raisons d'exclusion.",
          href: "/groupes/nouveau",
          hrefLabel: "Ouvrir le wizard",
        },
      },
      {
        id: "stagiaires",
        title: "Donner accès à un stagiaire",
        intro: "Le rôle « Stagiaire » ouvre un groupe précis, et seulement lui.",
        steps: [
          "Paramètres → Utilisateurs → « Inviter un utilisateur » : rôle « Stagiaire — ses groupes uniquement ». Il reçoit un email pour choisir son mot de passe.",
          "Ouvrez la fiche du groupe → carte « Stagiaires du groupe » → choisissez-le → « Ajouter ». Répétez sur chaque groupe où il intervient.",
          "Il voit alors la fiche du groupe, le planning, l'émargement (y compris la clôture et le cahier de séance), les kits de séance et les documents administratifs du groupe.",
          "Jamais : les autres groupes, les dossiers scannés, l'historique d'admission, les tests, les évaluations, les formateurs, les leads.",
          "Fin de stage : retirez-le du groupe (croix à côté de son nom) ou retirez son accès dans Paramètres.",
        ],
        tip: "Dans Paramètres, un badge orange « Aucun groupe rattaché » signale un stagiaire invité mais encore sans groupe.",
        practice: { instruction: "Ouvrez la fiche d'un groupe et repérez la carte « Stagiaires du groupe ».", href: "/groupes" },
      },
    ],
    quiz: [
      {
        question: "Le moteur propose le vacataire alors que Marie est salariée. Où trouver l'explication ?",
        choices: ["Nulle part, c'est une boîte noire", "Dans les alternatives de l'écran de revue : la raison exacte y est affichée", "Dans les logs techniques"],
        answerIndex: 1,
        explanation: "Chaque formateur écarté affiche sa raison : plafond hebdo atteint, indisponibilité, absence, conflit de créneau…",
      },
      {
        question: "Un groupe de salariés doit avoir cours uniquement mardi et jeudi après le travail. Quel cadrage ?",
        choices: [
          "Rythme « Personnalisé » avec des créneaux mardi/jeudi en fin de journée (dans le cadre 13h-20h)",
          "Impossible dans l'ERP",
          "Créer deux groupes",
        ],
        answerIndex: 0,
        explanation: "Le rythme Personnalisé accepte n'importe quels créneaux dans les fenêtres d'ouverture — ex. mardi et jeudi 18h-20h.",
      },
      {
        question: "Valider la proposition d'un groupe crée…",
        choices: ["Uniquement le groupe, les séances restent à créer", "Un brouillon", "Le groupe ET toutes ses séances, salle réservée et formateur affecté"],
        answerIndex: 2,
        explanation: "La validation est transactionnelle : tout est créé d'un coup, ou rien (en cas de conflit apparu entre-temps).",
      },
    ],
  },
  {
    id: "c5-vie-quotidienne",
    track: "coordinateur",
    order: 5,
    title: "Faire vivre le planning et prouver la qualité",
    duration: "20 min",
    objectives: [
      "Ajuster le planning au quotidien (déplacements, rattrapages)",
      "Produire les documents financeurs en 2 clics",
      "Piloter l'assiduité et préparer un audit",
    ],
    lessons: [
      {
        id: "ajustements",
        title: "Ajustements quotidiens",
        steps: [
          "Déplacer une séance : glisser-déposer dans le planning. En cas de conflit, elle revient avec l'explication.",
          "Séance ponctuelle (rattrapage isolé) : sélectionnez un créneau vide dans la vue semaine.",
          "Annuler une séance : cliquez-la dans le planning → « Annuler la séance » → un motif obligatoire (absence imprévue du formateur, fermeture du lieu, effectif insuffisant, autre). « Décaler les kits » (cochée par défaut) fait glisser son kit sur la séance suivante, et les kits suivants d'autant : le groupe reprend là où il s'était arrêté. Erreur ? « Rétablir » sur la fiche du groupe.",
          "Annulation le jour même ou la veille : les inscrits ont déjà reçu le rappel. L'ERP leur envoie alors un e-mail « Cours annulé » (si le groupe a les rappels activés) ; prévenez sur WhatsApp ceux qui n'ont pas d'e-mail.",
          "Séances annulées : la fiche du groupe affiche un bandeau « X h manquantes » — « Replanifier automatiquement » ajoute les rattrapages à la suite du planning.",
          "Fin de parcours : fiche du groupe → « Modifier » → statut « Terminé ».",
          "Formatrice absente : Planning → « Remplacements » (ou la ligne « séances à remplacer » de « À faire aujourd'hui »). Chaque séance des 3 prochaines semaines dont la formatrice a un congé validé (ou une demande encore à valider), et chaque séance sans formateur, avec les personnes libres sur le créneau, classées comme le fait le moteur (salariées d'abord, stagiaires et bénévoles en dernier). « Confier à … » change la formatrice et la prévient par email ; son agenda se met à jour la nuit. Personne de libre ? Déplacez ou annulez la séance dans le Planning.",
          "Changer de formateur pour toute la suite (départ, absence longue, groupe « Non affecté ») : fiche du groupe → carte « Formateur » → « Changer de formateur ». Choisissez la personne et la date d'effet (aujourd'hui par défaut). L'aperçu annonce « 12 séances confiées à Anne, 2 restent à régler » : une séance où elle a déjà un cours ou un congé garde son formateur actuel, à régler ensuite dans le Planning. Plafond d'heures ou disponibilités : simple avertissement. Les séances passées, annulées ou à feuille clôturée ne bougent jamais ; les deux personnes sont prévenues par email, les agendas suivent la nuit.",
        ],
      },
      {
        id: "documents",
        title: "Les documents financeurs",
        steps: [
          "Feuille d'émargement PDF : depuis la séance clôturée — « Télécharger » ou « Déposer sur le Drive » (classement automatique par formation).",
          "Certificat de réalisation : fiche du groupe → « Certificat » à côté de l'apprenant (dates et heures réellement suivies).",
          "Attestation d'entrée en formation : fiche du groupe → carte « Attestations d'entrée en formation ». Elle liste chaque apprenant présent au moins une fois sur une feuille clôturée, avec sa date d'entrée (première présence). « PDF à imprimer » donne une page par personne, à remettre en cours ; « Envoyer par email et classer » l'envoie à ceux qui ont une adresse et range une copie dans leur dossier administratif. Chaque personne ne la reçoit qu'une fois (« envoyée le … »).",
          "Export d'assiduité CSV par groupe : le récapitulatif chiffré à joindre aux factures France Travail/OPCO.",
          "Planning à diffuser (fiche du groupe → « Diffuser le planning ») : PDF apprenants, PDF financeur, CSV, calendrier .ics, WhatsApp par inscrit et email groupé avec le PDF. Renseignez l'adresse des salles et « Comment trouver la salle » pour qu'ils apparaissent dessus et dans les messages aux apprenants.",
          "Plusieurs groupes d'un coup : page Planning → « Télécharger les plannings » (tous les groupes en cours, par financeur, par groupe), Rapports → financeur → « Plannings des groupes (PDF) » (sommaire + planning de chaque groupe, pour la Ville par exemple), et liste Apprenants → icône calendrier à côté des groupes d'une personne pour son planning à elle.",
          "Feuilles d'émargement au financeur (fiche groupe, carte dédiée) : activez l'envoi hebdomadaire et les destinataires ; chaque vendredi après-midi les feuilles clôturées de la semaine partent en PDF. Clôturez les feuilles dans la semaine : une feuille non clôturée est signalée et repart la semaine suivante. « M'envoyer un test » montre le rendu.",
          "Évaluations de parcours (menu Évaluations, ou fiche groupe) : deux jalons automatiques (mi-parcours, finale), grille par compétence CECRL en trois crans remplie par la formatrice, test ciblé en appui, attestation d'acquis en fin de parcours, et section « Acquis » dans le bilan financeur. Les formatrices sont prévenues par email une semaine avant et la veille ; les jalons incomplets remontent dans « À faire aujourd'hui ».",
        ],
        tip: "Tout est calculé depuis les émargements réels : si les feuilles sont clôturées au fil de l'eau, vos documents sont toujours justes.",
      },
      {
        id: "groupe-whatsapp",
        title: "Le groupe WhatsApp de la classe",
        intro: "Un groupe par classe pour le collectif ; l'individuel reste en message privé tracé. Le groupe est créé depuis le téléphone de l'organisme, l'ERP garde le lien, le QR code et l'accord de chacun.",
        steps: [
          "Les groupes vivent dans la Communauté WhatsApp de l'organisme, un par classe, créés depuis le téléphone de l'organisme. Dans un groupe de classe, les membres voient les numéros des autres (seul le groupe d'annonces commun de la Communauté les cache) : on n'ajoute donc que les personnes qui ont dit oui. Réglez « Seuls les admins peuvent envoyer des messages » si vous voulez que seules la coordination et la formatrice écrivent.",
          "Fiche du groupe → « Modifier » → collez le lien d'invitation (chat.whatsapp.com/…). La carte « Groupe WhatsApp de la classe » affiche le QR code à montrer au premier cours et le lien à copier ; le message « Planning » envoyé aux inscrits le contient aussi (sauf refus).",
          "Pour inviter toute la classe à distance : « Inviter tout le groupe » sur la même carte. Un toucher par personne : WhatsApp s'ouvre avec le message et le lien, vous appuyez sur Envoyer, vous revenez au suivant. Ceux qui ont refusé ne sont jamais dans la liste ; ceux déjà invités sont décochés. Comptez 2 minutes pour 15 personnes.",
          "Fiche apprenant → « Parcours d'admission » → « Groupe WhatsApp de la classe » : accepte / refuse / pas encore demandé. Posez la question à l'admission ou au premier cours ; la date de l'accord est conservée.",
          "La carte du groupe dit qui ajouter (avec le numéro), qui n'a pas répondu, qui a refusé, et qui retirer (abandon, fin de parcours). Ajouts et retraits se font depuis le téléphone : l'ERP ne peut pas écrire dans un groupe WhatsApp.",
          "« Prévenir le groupe » → « Copier pour le groupe » : le français puis chaque langue en un seul texte, à coller dans le groupe d'annonces. Gardez l'envoi individuel pour ceux qui n'y sont pas.",
          "Pour ajouter quelqu'un au groupe, son numéro doit être dans les contacts du téléphone de l'organisme : carte « Contacts du groupe » → « Ouvrir sur mon téléphone » (QR code, usage unique, 15 min) importe tous les inscrits d'un coup, enregistrés « Prénom NOM · G-n ». Ensuite, « Nouveaux depuis mon dernier import » n'ajoute que les nouveaux inscrits (pas de doublons), et « À retirer » liste les départs.",
          "Règle : collectif dans le groupe (rappels, salle, consignes) ; individuel en privé et tracé (absence, place, convocation, test).",
        ],
        tip: "Le vrai point de vigilance : dans un groupe de classe, chacun voit le numéro des autres. L'accord enregistré sur la fiche est votre preuve.",
      },
      {
        id: "qualite",
        title: "Assiduité et audit Qualiopi",
        steps: [
          "Registre des ruptures de parcours (preuve de l'indicateur sur l'engagement et la prévention des ruptures) : chaque abandon depuis le 1er septembre avec son motif, les absences et relances qui l'ont précédé, la dernière présence ; « Exporter (tableur) » pour l'auditeur.",
          "Le Dashboard affiche le taux de présence global et les apprenants en alerte (moins de 70 % ou 3 absences de suite) : appelez-les, notez l'action dans leur fiche.",
          "« Absents à relancer » (Dashboard) : chaque apprenant absent à son dernier cours émargé et pas encore contacté depuis. « WhatsApp » ouvre un message prêt (le cours manqué, le prochain cours et sa salle) à relire puis envoyer ; « Appelé(e) » note un appel. La relance est tracée dans son carnet de contact et la personne sort de la liste ; elle y revient si elle manque encore un cours. Relancer dès la première absence est le meilleur moyen d'éviter le décrochage.",
          "Elle avait prévenu ? « Excuser » sur sa ligne (motif facultatif) : l'absence devient « Excusé » sur la feuille, sans la rouvrir, et ne se relance plus. Même geste sur la feuille d'une séance clôturée (« Excuser » sur une ligne « Absent », « Remettre « Absent » » pour annuler). Réservé à l'admin et à la coordination ; jamais sur une ligne présente (il faut rouvrir la feuille). Une absence excusée ne compte ni dans les séries ni dans les alertes, mais reste une absence pour les heures : « dont X absences justifiées » dans les bilans.",
          "Enquête de satisfaction : fiche du groupe → QR code anonyme en fin de session (1 minute). Les moyennes s'affichent sur la fiche.",
          "Réclamations : page Qualité → registre — consignez la réclamation ET l'action corrective (c'est elle qui compte en audit).",
          "Analyse du besoin (ind. 4) : sur la fiche apprenant, objectif visé + besoin exprimé + date d'entretien, puis « Télécharger le dossier d'entrée (PDF) » — la preuve individuelle.",
          "Veille (critère 6, ind. 23-26) : chaque semaine le collecteur de veille dépose ses fiches dans Qualité → registre de veille, badge « À valider ». Relisez-les (bouton « À valider (n) »), passez chacune en « Validée » ou « Écartée », cochez « Diffusée » une fois partagée à l'équipe. Les cartes « Exécutions du collecteur » et « Notes mensuelles » en dessous sont vos preuves de régularité ; vous pouvez toujours ajouter une entrée à la main. L'email d'alertes du 1er du mois vous rappelle un mois vide.",
          "Sous-traitance (ind. 27) : un formateur freelance = contrat « Prestataire » sur sa fiche + ses documents ; la carte Sous-traitance de la page Qualité signale les dossiers incomplets.",
          "Jour d'audit : ouvrez la page Qualité — le tableau « où sont les preuves » guide l'auditeur indicateur par indicateur.",
        ],
        practice: {
          instruction: "Ouvrez la page Qualité et parcourez le tableau des indicateurs : associez chaque preuve à l'écran qui la produit.",
          href: "/qualite",
          hrefLabel: "Ouvrir la page Qualité",
        },
      },
      {
        id: "assistant",
        title: "L'assistant IA : il propose, vous validez",
        intro: "Les boutons ✨ font écrire ou proposer par l'assistant ce que vous feriez à la main ; rien ne part et rien ne s'enregistre sans votre relecture. Il n'apparaît que si l'organisme l'a activé (Paramètres → « Assistant IA »).",
        steps: [
          "Prévenir le groupe (fiche du groupe) : séance annulée, déplacée (nouvelle date, salle), formatrice remplacée, information pratique → un message en français simple + sa traduction dans chaque langue du groupe, une ligne WhatsApp par inscrit, envoi tracé dans les carnets.",
          "Relance d'absence adaptée (Dashboard → « Absents à relancer » → « Message adapté ») : ton selon l'historique (première absence ou série), langue de la personne, relecture avant envoi.",
          "Dire ce qui s'est passé (Dashboard) : « Fatima vient jeudi, Ali a changé de numéro, Sabrina malade vendredi, rappeler Amina lundi après 17h » → actions proposées (contact, statut, numéro, absence de formatrice, confirmation de réunion, rappel), vous cochez, « Enregistrer ». Mêmes contrôles que la saisie manuelle.",
          "Rappels datés : « rappeler jeudi après 17h » dans une note de contact devient une ligne datée en tête de « À faire aujourd'hui » (rouge si dépassée) ; coche = fait ; « Ajouter un rappel » à la main.",
          "Place libérée (fiche du groupe, carte verte) : candidats compatibles (liste d'attente / évalués, bon niveau, pas de chevauchement) et « Proposer la place » rédigé dans leur langue ; l'inscription reste à vous.",
          "Brief avant d'appeler (icône ✨ dans Apprenants et Admission) : 3 lignes, la prochaine étape, un point d'attention. Sans donnée sensible.",
          "Données : l'assistant ne reçoit jamais téléphone, email, adresse, santé, RQTH ou titre de séjour. Coût : quelques centimes par message, visible dans Paramètres.",
        ],
        tip: "Relisez toujours : l'assistant se trompe parfois sur une date ou un homonyme. Il vous fait gagner la rédaction, pas la décision.",
        practice: {
          instruction: "Sur le Dashboard, écrivez une note de test dans « Dire ce qui s'est passé » (« Rappeler [un prénom du Bac à sable] demain matin »), analysez, cochez le rappel et enregistrez : il apparaît dans « À faire aujourd'hui » demain.",
          href: "/dashboard",
          hrefLabel: "Ouvrir le Dashboard",
        },
      },
    ],
    quiz: [
      {
        question: "3 séances d'un groupe ont été annulées (formateur malade). Comment maintenir le volume d'heures ?",
        choices: [
          "Recréer un groupe",
          "Fiche du groupe → bandeau « heures manquantes » → « Replanifier automatiquement »",
          "Modifier le volume du dispositif",
        ],
        answerIndex: 1,
        explanation: "La replanification ajoute les séances de rattrapage à la suite du planning, sur le même rythme.",
      },
      {
        question: "France Travail demande la preuve d'assiduité d'un stagiaire. Vous produisez…",
        choices: [
          "Une attestation sur l'honneur",
          "Une capture d'écran du planning",
          "Le certificat de réalisation + l'export d'assiduité, générés depuis les émargements signés",
        ],
        answerIndex: 2,
        explanation: "Ces documents sont calculés depuis les signatures horodatées : c'est la preuve la plus solide possible.",
      },
      {
        question: "Un apprenant apparaît en rouge sur le Dashboard avec « 62 % de présence ». Le bon réflexe ?",
        choices: [
          "Le contacter rapidement et tracer l'action (risque de décrochage, ind. 12 Qualiopi)",
          "Le désinscrire",
          "Attendre la fin du parcours",
        ],
        answerIndex: 0,
        explanation: "L'alerte sert à agir tôt : un appel tracé dans sa fiche est à la fois la bonne pratique pédagogique et la preuve du suivi.",
      },
      {
        question: "Anne reprend le groupe de Marie à partir de lundi. Après « Changer de formateur », l'aperçu affiche « 12 séances confiées à Anne, 2 restent à régler ». Que deviennent ces 2 séances ?",
        choices: [
          "Elles sont annulées",
          "Elles sont confiées à Anne quand même",
          "Elles gardent leur formateur actuel (Anne a déjà un cours ou un congé ce jour-là) : à régler une par une dans le Planning",
        ],
        answerIndex: 2,
        explanation: "Une séance en conflit (autre cours au même moment, congé validé ou demandé) n'est jamais confiée : elle reste à Marie, ou sans formateur, et se règle dans le Planning ou « Remplacements ».",
      },
    ],
  },
  {
    id: "c6-pilotage",
    track: "coordinateur",
    order: 6,
    title: "Piloter vite et rendre compte aux financeurs",
    duration: "15 min",
    objectives: [
      "Naviguer en 2 secondes (recherche globale, références, À faire)",
      "Composer des groupes de niveau et inscrire en lot avec filtres",
      "Générer un bilan financeur complet en 3 clics",
      "Suivre les financements : veille, dossiers, échéances",
      "Écrire un dossier de financement dans l'atelier, avec la bibliothèque et l'IA",
      "Créer nos comptes prestataire auprès des OPCO, étape par étape",
    ],
    lessons: [
      {
        id: "navigation-express",
        title: "Navigation express",
        steps: [
          "⌘K (ou Ctrl+K, ou la loupe du menu) : tapez un nom d'apprenant, de groupe, de formateur ou de salle — accès direct. Tapez une référence (« A-42 », « G-7 ») pour ouvrir la fiche exacte.",
          "Le Dashboard commence par « À faire aujourd'hui » : feuilles d'émargement à clôturer, groupes qui démarrent sans salle ou sans formateur — chaque ligne mène à l'action.",
          "Les rappels automatiques travaillent pour vous : email la veille aux apprenants (à activer par groupe dans « Modifier ») et relance des formateurs sur leurs feuilles oubliées.",
        ],
        practice: {
          instruction: "Faites ⌘K et tapez « G-1 » : vous devez arriver sur votre premier groupe.",
        },
      },
      {
        id: "groupes-niveau",
        title: "Groupes de niveau et inscriptions filtrées",
        steps: [
          "À la création d'un groupe dont le dispositif a un niveau d'entrée, l'encadré « Groupe de niveau » liste les apprenants de ce niveau sans groupe actif, tous cochés : décochez au besoin, ils seront inscrits avec le planning.",
          "Sur une fiche de groupe, « Inscrire des apprenants… » ouvre le sélecteur filtré : recherche + filtres niveau, langue, quartier, commune, QPV, sexe, âge, situation, scolarisation, prescripteur — cochez, inscrivez en lot.",
          "Sorties de parcours : menu ⋯ d'un inscrit → « Marquer en abandon » ou « terminé » (daté, compté dans les bilans). Ne supprimez une inscription QUE pour une erreur de saisie.",
          "Un abandon demande un motif (liste) : c'est la preuve Qualiopi, avec les relances notées au carnet. Le registre complet est sur la page Qualité (« Registre des ruptures de parcours », exportable).",
          "« Reconduire » (fiche du groupe) : la session suivante à l'identique, planning régénéré depuis la nouvelle date, vacances sautées.",
        ],
        tip: "Le niveau vient du test de positionnement : plus vos apprenants sont testés, plus les groupes de niveau se composent tout seuls.",
      },
      {
        id: "bilans-financeurs",
        title: "Tableau de bord et bilan d'un financeur",
        steps: [
          "Menu « Rapports » → choisissez le financeur : l'onglet « Tableau de bord » montre la situation du jour (inscrits en cours, places libres, entrées et sorties du mois, effectifs mois par mois depuis la rentrée, motifs de sortie, quartiers, QPV).",
          "Sa carte « Fiches à compléter » liste les inscrits à qui il manque une information du bilan (quartier, QPV, date de naissance…) : complétez-les avant le bilan, c'est lui qui en profite.",
          "Onglet « Bilan de la période » : choisissez la période (presets : année civile, trimestre, année de formation).",
          "Tout se calcule seul : heures réalisées (émargements clôturés), bénéficiaires uniques, assiduité, abandons/terminés, et la typologie complète (sexe, âge, situation, QPV, quartiers de Saint-Ouen, scolarisation…).",
          "« Bilan PDF » à joindre au compte-rendu, « Détail CSV » pour le nominatif (avec les références A-XXXX), « Déposer sur le Drive » pour l'archivage automatique.",
          "Moins de « Non renseigné » = un bilan plus convaincant : la typologie se complète en 30 secondes à l'inscription de chaque apprenant.",
        ],
        practice: {
          instruction: "Ouvrez Rapports, choisissez la Ville de Saint-Ouen : regardez le tableau de bord et ses fiches à compléter, puis l'onglet « Bilan de la période » et téléchargez le PDF.",
          href: "/rapports",
          hrefLabel: "Ouvrir les Rapports",
        },
      },
      {
        id: "financements",
        title: "Suivre les financements : veille, dossiers, échéances",
        intro: "Le menu « Financements » réunit ce qui était éparpillé : la veille des appels, le suivi des dossiers, les dates et les fiches des financeurs.",
        steps: [
          "« Ma semaine » s'ouvre en premier : les échéances des 30 prochains jours (rouge à moins de 15 jours), les nouveautés « À trier » et vos prochaines étapes.",
          "Chaque nuit, l'ERP cherche lui-même de nouveaux financements sur le web (un axe par jour : État, fondations, collectivités, marchés publics, mécénat, Europe) et les dépose dans « À trier ». Réglez votre profil dans Veille → « Recherche automatique » → « Réglages ».",
          "Triez chaque nouveauté : « Écarter » (dites pourquoi en une ligne), « À surveiller » ou « Évaluer ». Pour un appel que vous avez repéré vous-même : Veille → « Ajouter », le titre suffit.",
          "Vous y allez ? Sur la fiche de l'opportunité, « Créer le dossier » : il s'ouvre déjà rempli. Indiquez le responsable et la prochaine étape.",
          "Onglet « Dossiers » : glissez la carte d'une colonne à l'autre — On y va, En rédaction, Déposé, Accordé, Bilan rendu. Une étape à la fois ; chaque changement est gardé dans l'historique.",
          "Onglet « Calendrier » : ajoutez les bilans à rendre, les versements attendus et les rendez-vous. Un e-mail vous prévient 30, 15 et 3 jours avant. Cochez l'échéance quand elle est faite.",
          "Onglet « Financeurs » : le portail, le numéro de dossier (bouton « Copier ») et les règles de chaque financeur, saisis une seule fois.",
        ],
        tip: "Les dossiers restent des fichiers Word dans le Drive : collez leur lien sur la fiche du dossier, le bouton « Ouvrir le Word » y mène en un clic.",
        practice: {
          instruction: "Ouvrez Financements : regardez « Ma semaine », puis glissez un dossier de « On y va » à « En rédaction » et vérifiez son historique.",
          href: "/financements",
          hrefLabel: "Ouvrir Financements",
        },
      },
      {
        id: "atelier-ecriture",
        title: "Écrire un dossier dans l'atelier",
        intro: "Un dossier se rédige rubrique par rubrique, dans l'ordre du formulaire du financeur, puis se colle dans le portail en un clic par rubrique.",
        steps: [
          "Fiche du dossier → « Atelier de rédaction ». Choisissez le modèle qui correspond au portail (Dauphin, Cerfa 12156, Région, fondation) : les rubriques se posent dans l'ordre.",
          "Recopiez les limites de caractères du formulaire avec le crayon de chaque rubrique. Le compteur vous prévient dès que vous dépassez.",
          "Écrivez, ou partez de l'existant : « Insérer » ajoute un texte de la bibliothèque ou les chiffres de l'ERP (des totaux, jamais de nom).",
          "« Écrire avec l'IA » propose une première version ou retravaille votre texte (plus court, plus concret, plus simple). Lisez les remarques en orange, puis décidez : remplacer, ajouter, abandonner.",
          "Quand une rubrique est prête : « Copier », puis collez-la dans le champ du portail. « Exporter en Word » garde une trace du dossier dans le Drive.",
          "Alimentez la « Bibliothèque » après chaque dossier accepté : la prochaine réponse sera plus rapide.",
        ],
        tip: "L'IA n'invente pas vos chiffres : plus la bibliothèque et l'ERP sont à jour, plus ses propositions sont justes.",
        practice: {
          instruction: "Ouvrez la Bibliothèque et ajoutez la présentation de l'association en dix lignes : c'est le texte que tous les dossiers réutilisent.",
          href: "/financements/bibliotheque",
          hrefLabel: "Ouvrir la Bibliothèque",
        },
      },
      {
        id: "opco",
        title: "Créer nos comptes auprès des OPCO",
        intro: "Le menu « OPCO » suit nos comptes prestataire auprès des 11 OPCO : pour chacun, la prochaine étape, qui agit et ce qui manque.",
        steps: [
          "Onglet « Profil » : tapez le SIRET puis « Préremplir depuis le SIRET » (dénomination, adresse, représentant légal). Ce que vous aviez déjà saisi n'est jamais écrasé. Complétez le NDA, Qualiopi et le contact, avec une adresse e-mail nominative, puis « Enregistrer ».",
          "« Tableau de bord » : une carte par OPCO, dans l'ordre conseillé. Chaque carte n'a qu'un bouton principal : « Préremplir avec l'extension », « Voir la demande » ou « Ouvrir la fiche ».",
          "Formulaire en ligne : le bouton ouvre la page de l'OPCO ; cliquez alors sur l'icône de l'extension Chrome. Elle remplit les champs ; vous saisissez le mot de passe, cochez les cases et envoyez vous-même.",
          "Demande par e-mail ou par téléphone : la fiche de l'OPCO affiche le message rédigé à partir du profil. « Copier le message » ou « Ouvrir dans ma messagerie », relisez, envoyez. Les passages surlignés sont à compléter.",
          "Après chaque étape : « Marquer comme fait ». Quand c'est à l'OPCO de répondre, l'ERP compte les jours ; passé le délai, « Relance due » apparaît avec le message de relance, puis « J'ai relancé ».",
          "Onglet « Extension Chrome » : installation en trois étapes, puis « Créer un jeton ». Le jeton ne s'affiche qu'une fois : collez-le tout de suite dans les options de l'extension.",
        ],
        tip: "Chaque fiche indique ce qui a été vérifié à l'écran et ce qui ne l'est pas (« non confirmée ») : en cas de doute, fiez-vous au portail de l'OPCO.",
        practice: {
          instruction: "Ouvrez OPCO → « Profil », préremplissez depuis le SIRET de l'association et enregistrez : regardez la jauge, puis la première carte du tableau de bord.",
          href: "/opco/profil",
          hrefLabel: "Ouvrir le profil OPCO",
        },
      },
    ],
    quiz: [
      {
        question: "Le plus court chemin vers la fiche du groupe G-0007 ?",
        choices: ["Menu Groupes puis chercher dans la liste", "⌘K puis taper « G-7 »", "Demander au formateur"],
        answerIndex: 1,
        explanation: "La recherche globale comprend les références : « G-7 » ou « A-42 » ouvrent directement la bonne fiche.",
      },
      {
        question: "La Ville veut le bilan de ses financements avec la répartition par quartier. Vous faites…",
        choices: [
          "Un tableau Excel à la main pendant deux jours",
          "Rapports → financeur Ville → onglet « Bilan de la période » → période → « Bilan PDF »",
          "Une capture d'écran du Dashboard",
        ],
        answerIndex: 1,
        explanation: "Le bilan agrège heures, bénéficiaires, assiduité et typologie (quartiers compris) depuis les données réelles — en quelques secondes.",
      },
      {
        question: "Un apprenant arrête sa formation en cours de route. Le bon geste ?",
        choices: [
          "Supprimer son inscription du groupe",
          "Menu ⋯ → « Marquer en abandon » : daté, conservé, compté dans les bilans",
          "Ne rien faire",
        ],
        answerIndex: 1,
        explanation: "La suppression efface l'historique ; l'abandon daté le préserve — les financeurs demandent le nombre de sorties.",
      },
      {
        question: "Comment composer un groupe « femmes niveau Alpha du quartier Les Docks » ?",
        choices: [
          "C'est impossible sans export Excel",
          "« Inscrire des apprenants… » → filtres Sexe + Niveau + Quartier → « Cocher tous les filtrés » → Inscrire",
          "Créer un dispositif spécial",
        ],
        answerIndex: 1,
        explanation: "Le sélecteur filtré croise tous les critères de la fiche apprenant et inscrit en lot.",
      },
      {
        question: "Lundi matin, vous voulez savoir quels dossiers de subvention pressent. Où regardez-vous ?",
        choices: [
          "Dans vos e-mails, en cherchant l'ancien mail de veille",
          "Dans le dossier Drive, fichier par fichier",
          "Financements → « Ma semaine » : les échéances des 30 prochains jours, en rouge à moins de 15 jours",
        ],
        answerIndex: 2,
        explanation: "« Ma semaine » réunit les échéances, les nouveautés à trier et vos prochaines étapes ; un e-mail vous prévient aussi 30, 15 et 3 jours avant chaque date.",
      },
      {
        question: "L'IA vous propose un texte pour la rubrique « Public visé ». Que faites-vous ?",
        choices: [
          "Je lis la proposition et ses remarques en orange, je vérifie les chiffres, puis je choisis de la reprendre ou non",
          "Je la colle directement dans le portail : l'IA ne se trompe pas",
          "Je lui demande d'ajouter les noms des apprenants pour faire plus vrai",
        ],
        answerIndex: 0,
        explanation: "L'IA propose, vous décidez : elle signale ce qui manque ou reste à vérifier. Aucun nom d'apprenant ne va dans un dossier.",
      },
    ],
  },
  // ───────────────────────── PARCOURS COMMERCIAL ─────────────────────────
  {
    id: "m1-leads",
    track: "commercial",
    order: 1,
    title: "Le mini-CRM des leads restaurateurs",
    duration: "20 min",
    objectives: [
      "Rappeler chaque nouveau lead sous 24 h, aux bonnes heures",
      "Qualifier en 7 questions et noter le résultat en 2 minutes",
      "Savoir quels messages partent tout seuls et lesquels restent de votre main",
      "Poser un RDV qui se tient, et relancer J0 → J10 sans harceler",
    ],
    lessons: [
      {
        id: "journee",
        title: "Ma journée de setter",
        intro: "Votre Dashboard, c'est votre journée : l'horloge du service, les leads à rappeler, les relances dues, les rappels de RDV. Le reste de l'ERP ne vous concerne pas.",
        steps: [
          "Ouvrez pef-erp.vercel.app sur votre téléphone (ajoutez-le à l'écran d'accueil) et connectez-vous : vous arrivez sur votre journée.",
          "L'horloge du service en haut : vert = appelez (9h30-11h30, 14h30-17h30) ; orange = service du midi, pas d'appel ; gris = trop tôt ou trop tard. Restauration collective : 9h-11h et 14h-16h.",
          "« À rappeler sous 24 h » : les leads jamais contactés, le plus ancien en premier. La pub promet un rappel sous 24 h — en rouge, c'est déjà trop tard.",
          "Les leads arrivent tout seuls : quand un restaurateur remplit le formulaire (landing, Meta) ou prend un créneau Calendly, sa fiche se crée et vous recevez un email avec le lien. Rien à recopier — juste rappeler.",
          "Pour un formulaire, vous recevez aussi un SMS dans la minute, au numéro des Réglages (« Téléphone du setter ») : « Nouveau lead POEI : restaurant (ville), contact téléphone. Rappelle sous 15 min. » et le lien de la fiche. Pendant les heures d'appel, rappelez dans le quart d'heure ; pendant le service, à la reprise.",
          "« Relances dues » : ce que la cadence prévoit aujourd'hui ou en retard. « SMS de rappel à envoyer pour demain » : les RDV de demain sans SMS n°3.",
          "17h30 : message court à la direction — nombre d'appels, de joignables, de RDV pris, blocages. Le lundi, le point hebdo lit les chiffres en haut de la page Leads.",
        ],
        tip: "Un lead reçu à 12h se rappelle à 14h30, pas à 12h05. Entre les deux services : emails, SMS, préparation des fiches (20 secondes sur Google Maps par restaurant).",
        practice: { instruction: "Ouvrez votre Dashboard et repérez l'horloge du service et la carte « À rappeler sous 24 h ».", href: "/dashboard", hrefLabel: "Ouvrir mon Dashboard" },
      },
      {
        id: "qualifier",
        title: "Appeler et qualifier en 7 questions",
        intro: "Le restaurateur parle 70 % du temps. Vous posez les 7 questions, vous notez, vous closez. La fiche suit l'ordre de l'appel.",
        steps: [
          "Sur la fiche, « Appeler » compose le numéro et ouvre « Noter » : dès que vous raccrochez, le résultat s'enregistre (joint, messagerie, barrage, rappel convenu, refus…).",
          "« Modifier la fiche » → Qualification : 1 taille (couverts, équipe) · 2 postes, cuisine ou salle, combien · 3 pour quand · 4 contrat et heures par semaine · 5 ce qui coince · 6 décideur ? · HACCP à jour ?",
          "Contrat « Extras » ou « CDD < 6 mois » : pas de POEI — la fiche vous le dit. Déroulez la cascade (FLE cuisine/salle → AKTO → HACCP) et notez l'« Offre qui accroche ».",
          "Temps partiel sous 24 h/semaine : notez les heures, ne promettez rien — la direction valide en RDV.",
          "Le score (chaud / tiède / froid) est proposé d'après vos réponses : chaud = poste ferme + échéance < 3 mois + contrat éligible + décideur au téléphone.",
        ],
        tip: "Question qui ouvre tout : « Vous êtes bien le décideur pour les embauches — franchisé, gérant ? » Si non, demandez le portable du décideur : c'est lui le lead.",
        practice: { instruction: "Créez un lead d'essai (« Test — à supprimer »), remplissez les 7 questions avec un contrat « Extras » et observez l'avertissement, puis supprimez-le (ou demandez à la direction).", href: "/leads", hrefLabel: "Ouvrir les leads" },
      },
      {
        id: "messages",
        title: "SMS, WhatsApp, email : ce qui part tout seul et ce que vous envoyez",
        intro: "Quand la direction a activé les envois automatiques, l'ERP écrit lui-même au restaurateur aux moments clés. Vous, vous gardez la parole : l'appel, les emails du kit et un SMS d'exception.",
        steps: [
          "Ce qui part sans vous : invitation à réserver un créneau dix minutes après le formulaire s'il n'a rien réservé, confirmation du créneau Calendly, rappel la veille et deux heures avant, message après un rendez-vous manqué. Chaque envoi est écrit dans le journal de la fiche, et le survol d'une ligne affiche le message complet — lisez-le avant de rappeler, le restaurateur l'a déjà reçu.",
          "Tout part dans la seconde, à toute heure : un restaurateur qui remplit le formulaire à minuit après son service reçoit son SMS aussitôt. Un même message n'est jamais envoyé deux fois à la même fiche.",
          "Une ligne « Signal … transmis à Meta » dans le journal n'est pas un message au restaurateur : l'ERP dit à Meta que ce lead est arrivé, qu'il est qualifié ou qu'il a pris rendez-vous, pour que la publicité trouve des restaurateurs qui avancent. Passer la fiche « Qualifié » ou « RDV pris » au bon moment, c'est donc aussi améliorer les prochains leads.",
          "Prospection terrain : quand vous créez la fiche d'un restaurant visité, choisissez la source « Terrain / visite ». Aucun e-mail ni SMS automatique ne partira vers lui, rendez-vous posé compris : vous gardez la relation en main, par appel, WhatsApp ou e-mail du kit.",
          "Les messages qui annoncent un appel montrent votre numéro (Réglages → « Téléphone du setter ») avec « enregistrez ce numéro » : invitation à réserver, confirmation du créneau, rappels, SMS après appel manqué. Appelez donc toujours depuis ce numéro — un appel depuis un autre téléphone arrive en inconnu et n'est pas décroché. Le numéro n'est jamais montré avant qu'un appel soit annoncé.",
          "Ce que vous envoyez à la main : le menu SMS ne garde que « rappel de créneau promis » (le jour où vous avez promis d'appeler à 15h) et il part depuis l'ERP, pas depuis votre téléphone. WhatsApp reste disponible pour les restaurateurs qui y répondent mieux.",
          "Email : confirmation de RDV (n°1), documentation (n°2), relance J3 (n°3), rupture J10 (n°4), réponse écrite (n°5), no-show (n°6) — toujours pré-remplis, toujours relus par vous.",
          "Les mots viennent de la pub parlerresto : « formé directement dans votre restaurant », « 3 jours chez vous / 2 jours chez nous », « 0 € de reste à charge sur la formation ». Interdits, même par écrit : « 100 % gratuit », « aucun engagement », un tarif, un montant AKTO, une promesse sur l'attestation HACCP ou les titres de séjour.",
        ],
        tip: "Question technique par écrit ? Ne répondez pas sur le fond : proposez l'appel de 5 minutes hors service.",
        practice: { instruction: "Ouvrez une fiche et survolez une ligne « E-mail envoyé » ou « SMS envoyé » du journal : le message exact reçu par le restaurateur s'affiche. Ouvrez ensuite le menu SMS : un seul modèle, « rappel de créneau promis ».", href: "/leads", hrefLabel: "Ouvrir les leads" },
      },
      {
        id: "rdv",
        title: "Poser le RDV et le faire tenir",
        intro: "Deux créneaux précis, hors service — jamais « quand êtes-vous disponible ? ». Puis confirmation immédiate et SMS la veille : un restaurateur oublie vite.",
        steps: [
          "« Donc si je résume : 2 commis pour novembre, en CDI. Notre prochain groupe restauration démarre [date] — il faut définir le poste maintenant. Anis vous propose mardi 10h ou jeudi 15h ? »",
          "Bouton « Poser le RDV » : date, heure, comment (dans le restaurant entre les deux services = meilleur show rate). Le statut passe à « RDV pris ».",
          "Tout de suite : Email → n°1 confirmation. La veille : la carte du Dashboard vous le rappelle → SMS n°3. Le jour J : « RDV tenu », « No-show » ou « Reporté » sur la fiche.",
          "No-show : Email n°6 + SMS no-show le jour même, sans culpabiliser (« un coup de feu, ça arrive »), et deux nouveaux créneaux.",
        ],
        tip: "Prévenez la direction avec 5 infos : segment, postes, volume, échéance, contrat. Tout est sur la fiche.",
        practice: { instruction: "Sur votre lead d'essai, posez un RDV demain 15h « dans le restaurant » et vérifiez que la prochaine action devient « SMS de rappel la veille ».", href: "/leads", hrefLabel: "Ouvrir les leads" },
      },
      {
        id: "relances",
        title: "Relancer : la cadence J0 → J10",
        intro: "Cinq tentatives sur dix jours, multicanal, puis on classe. La fiche calcule l'étape suivante à chaque tentative notée.",
        steps: [
          "J0 appel (+ SMS n°1 si messagerie) · J1 appel à un autre créneau (matin ↔ coupure) · J3 email n°3 · J6 appel + SMS n°2 « dernière tentative » · J10 email n°4 « je ferme votre dossier ? ».",
          "Après chaque « Noter », la prochaine action et sa date sont proposées ; vous pouvez les changer (un rappel convenu à 15h remplace la cadence).",
          "Jamais plus de deux messages vocaux. Meilleurs jours : mardi, mercredi, jeudi. Le lundi, beaucoup de restaurants sont fermés ; le vendredi après-midi et le samedi, c'est le rush.",
          "Cinquième tentative sans réponse : statut « Perdu », raison « Injoignable après 5 tentatives ». On passe au suivant.",
        ],
        tip: "L'email de rupture J10 est souvent celui qui fait répondre. Ne le sautez pas.",
        practice: { instruction: "Sur un lead « À rappeler », notez un appel « Messagerie » et regardez la prochaine action proposée : elle doit être « J1 — rappeler à un autre créneau ».", href: "/leads?statut=a_rappeler", hrefLabel: "Leads à rappeler" },
      },
      {
        id: "prospection",
        title: "Prospection : appeler la liste des restaurants et suivre les retours lemlist",
        intro: "Un prospect est un restaurant qu'on appelle sans qu'il ait rien demandé. Il reste dans « Prospection » tant qu'il n'est pas intéressé ; il devient un lead quand il dit oui.",
        steps: [
          "Menu « Prospection » : ouvrez la liste « POEI resto — prospection sortante nov. 2026 » puis « Appeler ». L'écran donne un restaurant à la fois, avec son téléphone, la fiche Google et le contact dans les notes.",
          "Appelez entre 14 h 30 et 17 h 30, jamais pendant le service. Notez chaque appel : Pas de réponse, Barrage, Rappeler (avec la date), Intéressé, Pas de besoin, Ne plus appeler.",
          "Ce qu'on dit : 2 jours par semaine en entreprise et 3 jours de formation chez nous, pendant 3 mois ; le stagiaire est indemnisé par France Travail ; la formation peut être entièrement financée, sous conditions.",
          "« Intéressé » ouvre la fiche de qualification et crée le lead (source « Prospection »). Ensuite, tout se passe dans « Leads resto » comme d'habitude.",
          "Les retours de lemlist arrivent tout seuls : une réponse ou un « intéressé » crée le lead à classer le jour même ; un RDV pris par lemcal passe le lead « RDV pris » ; « pas intéressé » passe le prospect « Pas de besoin » ; un STOP ou une désinscription passe le prospect « Ne plus appeler ».",
          "Aucun e-mail ni SMS automatique ne part vers ces restaurants : tout message vient de vous. SMS seulement après le 3e appel manqué, avec STOP dans le texte.",
        ],
        tip: "« Ne plus appeler » est définitif : la personne a refusé. Le numéro part aussi dans la liste de blocage lemlist, et un nouvel import ne le reprend jamais.",
        practice: { instruction: "Ouvrez « Prospection », choisissez la liste POEI et lancez « Appeler » : notez un premier appel.", href: "/prospection", hrefLabel: "Ouvrir la Prospection" },
      },
      {
        id: "candidats",
        title: "Candidats POEI : les personnes à placer",
        intro: "Un lead resto est un EMPLOYEUR. Un candidat POEI est une PERSONNE qui cherche un emploi en restauration. Les deux se rejoignent quand on présente un candidat à un restaurateur.",
        steps: [
          "Un « lead » qui dit « je cherche du travail » ou « je veux la formation » n'est pas un employeur : sur sa fiche, « C'est un candidat » crée sa fiche candidat (coordonnées reprises) et classe le lead « Hors cible », sans e-mail automatique.",
          "La coordination propose aussi des apprenants de l'association : bouton « POEI » sur la page Admission. Leur fiche reste invisible du setter tant que la personne n'a pas donné son accord.",
          "Menu « Candidats POEI » : premier contact par WhatsApp (message prêt, à relire) ou par appel, puis « Noter un contact ». Messagerie ou rappel convenu : la fiche passe « À rappeler ».",
          "« Qualifier » : les 9 questions dans l'ordre de l'appel (France Travail, ressources, projet, poste visé, expérience, disponibilités, mobilité, autorisation de travail, contraintes).",
          "Poste visé : salle, cuisine ou polyvalent. La POEI ne s'applique pas à la plonge : on ne qualifie ni ne présente personne pour un poste de plongeur.",
          "Question 10, le consentement : « Acceptez-vous que ParlerEmploi transmette vos coordonnées à un restaurateur pour la POEI ? ». Seulement si c'est oui : « Consentement recueilli ». Sans lui, impossible de passer « Qualifié » ou de présenter la personne.",
          "« Présenté(e) chez » : choisissez le restaurateur (lead resto). Le candidat passe « Positionné » et apparaît sur la fiche du restaurateur, carte « Candidats POEI présentés ».",
        ],
        tip: "Pas inscrit(e) à France Travail = pas de POEI : notez-le et demandez à la personne de s'inscrire avant tout positionnement.",
        practice: { instruction: "Ouvrez « Candidats POEI » et repérez les fiches « sans consentement » : ce sont les premiers appels à faire.", href: "/candidats-poei", hrefLabel: "Ouvrir les candidats POEI" },
      },
    ],
    quiz: [
      {
        question: "Un lead arrive à 12h10. Quand l'appelez-vous ?",
        choices: ["Tout de suite, la pub promet 24 h", "À 14h30, à la coupure", "Demain matin à 9h30"],
        answerIndex: 1,
        explanation: "Sous 24 h, oui — mais jamais pendant le service du midi (11h30-14h30). La coupure à 14h30 est le meilleur créneau.",
      },
      {
        question: "Le restaurateur ne prend que des extras. Que faites-vous ?",
        choices: ["Vous promettez que la POEI marche quand même", "Vous notez « Extras », vous déroulez la cascade FLE → AKTO → HACCP et vous posez le RDV", "Vous classez le lead « Perdu »"],
        answerIndex: 1,
        explanation: "Extras = pas de contrat éligible à la POEI, mais un lead n'est jamais jeté : les offres de repli se vendent au même RDV.",
      },
      {
        question: "Que dit-on à la place de « c'est 100 % gratuit » ?",
        choices: ["« Ça ne vous coûte rien »", "« Financé par France Travail, 0 € de reste à charge sur la formation »", "« C'est pris en charge à 100 % par votre OPCO »"],
        answerIndex: 1,
        explanation: "Ce sont les mots de la campagne. Le cofinancement OPCO sur une POEI n'existe pas.",
      },
      {
        question: "Un restaurateur propose un CDI de 20 h par semaine. Que répondez-vous ?",
        choices: ["« Aucun problème, ça passe »", "« Ça ne passe pas, désolé »", "« Ça se regarde : Anis vérifie le volume d'heures avec vous en RDV » — et vous notez les heures"],
        answerIndex: 2,
        explanation: "Le temps partiel se valide poste par poste avec France Travail : on note, on ne promet rien.",
      },
      {
        question: "RDV posé pour jeudi 15h. Que fait la fiche mercredi ?",
        choices: ["Rien, le RDV est posé", "Elle rappelle d'envoyer le SMS n°3 la veille", "Elle envoie le SMS toute seule"],
        answerIndex: 1,
        explanation: "Le SMS de rappel la veille est obligatoire — la fiche et le Dashboard le rappellent, mais c'est vous qui l'envoyez (un tap).",
      },
    ],
  },
];

export const TRACKS = [
  { id: "formateur", label: "Parcours Formateur", description: "Prise en main, émargement, bons réflexes — 30 minutes.", roles: ["trainer", "admin", "coordinator", "stagiaire"] },
  { id: "coordinateur", label: "Parcours Coordinateur", description: "Paramétrage, groupes, planning, qualité, bilans — 1 h 35 au total, à votre rythme.", roles: ["admin", "coordinator", "viewer"] },
  { id: "commercial", label: "Parcours Commercial (leads restaurateurs)", description: "Le mini-CRM : rappeler sous 24 h, qualifier, poser le RDV, relancer — 20 minutes.", roles: ["setter", "admin", "coordinator"] },
] as const;
