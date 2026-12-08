// Modèles de messages : copie à l'identique des fichiers modeles/<id>.md de l'outil opco-parleremploi
// (en-tête entre lignes « --- » avec « objet: … », puis le corps). Chaînes TypeScript : aucune lecture de fichier.
// Variables entre doubles accolades, rendues par messages.ts (rendre, rendreMessage).

export const IDS_MODELES = ["ocapiat-demande", "constructys-demande", "opcoep-demande", "relance"] as const;

export type IdModele = (typeof IDS_MODELES)[number];

/** Texte brut de chaque modèle, identique au fichier Markdown de l'outil. */
export const MODELES: Readonly<Record<string, string>> = Object.freeze({
  "ocapiat-demande": `---
objet: Demande de création de compte PartNet pour un organisme de formation, SIRET {{siretFormate}}
---
Bonjour,

Je vous écris pour demander la création d'un compte PartNet pour notre organisme de formation.

{{presentationOrganisme}} Notre numéro de déclaration d'activité est le {{organisme.nda}}. Notre siège est situé en région {{organisme.adresse.region}}. Nous n'avons encore jamais travaillé avec OCAPIAT.

Votre page « Services en ligne » indique que, dans ce cas, la demande d'accès à PartNet doit être adressée à la direction régionale. Je vous remercie donc de bien vouloir transmettre cette demande à la direction régionale dont nous dépendons, afin de :

1. créer la fiche de notre organisme dans votre système d'information ;
2. ouvrir un accès PartNet pour le contact indiqué ci-dessous ;
3. m'indiquer les pièces à vous transmettre et le délai habituel de traitement.

Pourriez-vous aussi me préciser dans quels cas le paiement direct au prestataire reste possible depuis le 1er octobre 2026 ?

{{blocIdentification}}

Je reste à votre disposition pour tout complément.

Cordialement,
{{signature}}
`,
  "constructys-demande": `---
objet: Demande d'accès à oGestion pour un organisme de formation, SIRET {{siretFormate}}
---
Bonjour,

{{presentationOrganisme}} Notre numéro de déclaration d'activité est le {{organisme.nda}}. Notre siège est situé en région {{organisme.adresse.region}}. Nous ne disposons pas encore de compte oGestion.

Je n'ai pas trouvé sur votre site la procédure de première création de compte pour un organisme de formation. Je vous remercie de bien vouloir m'indiquer :

1. la marche à suivre pour obtenir un accès oGestion ;
2. si cet accès peut être ouvert avant un premier dossier déposé par une entreprise adhérente ;
3. les pièces à vous transmettre et le délai habituel de traitement.

Pourriez-vous aussi me confirmer les règles de facturation applicables aux nouveaux dossiers depuis le 1er octobre 2026 ?

Si notre demande relève d'une autre direction régionale que la vôtre, je vous remercie de me l'indiquer.

{{blocIdentification}}

Je reste à votre disposition pour tout complément.

Cordialement,
{{signature}}
`,
  "opcoep-demande": `---
objet: Création de notre compte « Mes services en ligne » pour un organisme de formation, SIRET {{siretFormate}}
---
TRAME D'APPEL AU CENTRE DE CONTACT

À utiliser seulement si l'inscription en ligne bloque. À garder sous les yeux : SIRET {{siretFormate}}, numéro de déclaration d'activité {{organisme.nda}}.

1. Vous présenter : « Bonjour, {{contact.prenom}} {{contact.nom}}, {{contact.fonction}}. J'appelle pour l'organisme de formation {{organisme.denomination}}, dont le siège est en région {{organisme.adresse.region}}. Notre SIRET est le {{siretFormate}}. »

2. Dire pourquoi vous appelez : « Nous créons notre compte sur "Mes services en ligne" pour les organismes de formation, et l'inscription en ligne bloque. » Décrivez ce qui bloque : SIRET refusé, « Référence Opco EP » demandée alors que vous n'en avez pas, compte en attente sans nouvelle.

3. Demander :
- notre « Référence Opco EP », si le formulaire la demande et que nous n'en avons pas ;
- si une validation par vos services suit la création du compte, et son délai habituel ;
- dans quels cas le paiement direct au prestataire reste possible depuis le 1er octobre 2026.

4. Noter avant de raccrocher : le nom du conseiller, l'adresse e-mail à laquelle écrire, le numéro de dossier s'il y en a un, et la date de l'appel.

TEXTE À ENVOYER SI LE CONSEILLER VOUS DONNE UNE ADRESSE

Bonjour,

Je fais suite à mon appel au centre de contact.

{{presentationOrganisme}} Notre numéro de déclaration d'activité est le {{organisme.nda}}. Notre siège est situé en région {{organisme.adresse.region}}. Nous créons notre compte sur « Mes services en ligne » pour les organismes de formation, et l'inscription en ligne n'aboutit pas.

Je vous remercie de bien vouloir m'indiquer :

1. notre « Référence Opco EP », si elle est nécessaire pour l'inscription ;
2. la marche à suivre pour finaliser la création du compte ;
3. le délai habituel de validation, s'il y en a une.

Pourriez-vous aussi me préciser dans quels cas le paiement direct au prestataire reste possible depuis le 1er octobre 2026 ?

{{blocIdentification}}

Je reste à votre disposition pour tout complément.

Cordialement,
{{signature}}
`,
  "relance": `---
objet: Relance de notre demande d'accès prestataire du {{dateDemande}}, SIRET {{siretFormate}}
---
Bonjour,

Je me permets de revenir vers vous au sujet de la demande d'accès à vos services en ligne destinés aux organismes de formation, que nous vous avons adressée le {{dateDemande}} pour {{organisme.denomination}}. Sauf erreur de ma part, elle est restée sans réponse à ce jour.

Pourriez-vous m'indiquer où en est son traitement et, s'il manque une pièce ou une information, ce que je dois vous transmettre ?

Pour retrouver notre demande :

{{blocIdentification}}

Je vous remercie par avance de votre retour et reste à votre disposition pour tout complément.

Cordialement,
{{signature}}
`,
});
