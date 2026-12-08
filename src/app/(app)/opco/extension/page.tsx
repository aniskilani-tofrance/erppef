import { redirect } from "next/navigation";
import { Check, KeyRound, Puzzle, X } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { destinationSiRefuse, formulairesPrisEnCharge } from "@/lib/opco/affichage";
import { adaptateurs } from "@/lib/opco/adaptateurs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BoutonCopier } from "@/components/opco/boutons";
import { CreerJeton, RevoquerJeton } from "@/components/opco/jetons";
import { cn } from "@/lib/utils";

export const metadata = { title: "Extension Chrome — OPCO" };

type Jeton = { id: string; label: string; token_hint: string; created_at: string; last_used_at: string | null; revoked_at: string | null };

const FAIT = [
  "Sur le formulaire d’un OPCO pris en charge, et seulement là, elle demande à l’ERP le plan de remplissage de votre organisme.",
  "Au clic sur « Préremplir cette page », elle remplit les champs de texte, les listes et les boutons radio prévus.",
  "Elle affiche dans la page ce qui reste à faire par vous.",
  "« J’ai terminé cette étape » la note comme faite dans l’ERP.",
];
const JAMAIS = [
  "Saisir, lire ou garder un mot de passe.",
  "Toucher à un CAPTCHA.",
  "Cocher une case de consentement, de conditions générales ou de validation.",
  "Cliquer sur un bouton d’envoi : c’est toujours vous qui envoyez.",
  "Agir sur un autre site que celui de l’OPCO prévu pour l’étape.",
];

function dateHeure(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });
}

// Extension Chrome : ce qu'elle fait (et ne fera jamais), son installation, et les jetons qui la relient à l'ERP.
export default async function ExtensionPage() {
  const { userId, role, orgKind } = await requireSession();
  const refus = destinationSiRefuse(role, orgKind);
  if (refus) redirect(refus);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("opco_extension_tokens")
    .select("id, label, token_hint, created_at, last_used_at, revoked_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const jetons = (data ?? []) as Jeton[];
  const formulaires = formulairesPrisEnCharge(adaptateurs);

  return (
    <div className="space-y-5">
      <div className="max-w-2xl">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Puzzle className="h-5 w-5 text-primary" aria-hidden />
          L’extension Chrome « Préremplissage OPCO »
        </h2>
        <p className="text-sm text-muted-foreground">
          Elle remplit pour vous les formulaires de création de compte des OPCO, avec les données de votre profil. Vous relisez,
          complétez et envoyez vous-même. Elle fonctionne dans Google Chrome, sur ordinateur.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-base">Ce qu’elle fait</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {FAIT.map((t) => (
                <li key={t} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-base">Ce qu’elle ne fera jamais</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {JAMAIS.map((t) => (
                <li key={t} className="flex gap-2">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Installation */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="text-base">Installer l’extension</CardTitle>
          <CardDescription>
            Pour l’instant, l’installation est manuelle. La publication sur le Chrome Web Store viendra plus tard : elle se fera
            alors en un clic.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-3 md:grid-cols-3">
            <Etape numero={1} titre="Récupérez le dossier">
              Le dossier <code className="rounded bg-muted px-1 text-xs">extension/</code> est fourni avec l’ERP ; un organisme
              client le demande à l’équipe Parleremploi. Rangez-le à un endroit fixe : Chrome le relit à chaque démarrage.
            </Etape>
            <Etape numero={2} titre="Chargez-la dans Chrome">
              <span className="block">Ouvrez l’adresse ci-dessous dans un nouvel onglet :</span>
              <span className="my-1.5 flex flex-wrap items-center gap-2">
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">chrome://extensions</code>
                <BoutonCopier valeur="chrome://extensions" libelle="Copier" libelleAria="Copier l’adresse chrome://extensions" variant="ghost" />
              </span>
              Activez le « Mode développeur » (en haut à droite), cliquez sur « Charger l’extension non empaquetée » et choisissez
              le dossier.
            </Etape>
            <Etape numero={3} titre="Connectez-la à l’ERP">
              Épinglez l’extension (icône en forme de pièce de puzzle, puis punaise), ouvrez ses options, collez un jeton créé
              ci-dessous et cliquez sur « Enregistrer et vérifier » : le nom de votre organisme s’affiche.
            </Etape>
          </ol>
        </CardContent>
      </Card>

      {/* Jetons */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" aria-hidden />
            Mes jetons
          </CardTitle>
          <CardDescription>
            Un jeton relie l’extension d’un navigateur à votre compte. Créez-en un par ordinateur ; révoquez celui d’un ordinateur
            perdu ou rendu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CreerJeton />
          {error ? (
            <p className="text-sm text-muted-foreground">La liste des jetons n’a pas pu être lue : {error.message}</p>
          ) : jetons.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
              Aucun jeton pour l’instant. Créez-en un pour connecter l’extension de ce navigateur.
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {jetons.map((j) => (
                <li key={j.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm", j.revoked_at && "bg-muted/40")}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      <span className={cn(j.revoked_at && "text-muted-foreground line-through")}>{j.label}</span>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground" aria-label={`se termine par ${j.token_hint}`}>…{j.token_hint}</code>
                      {j.revoked_at && <Badge variant="outline">Révoqué le {dateHeure(j.revoked_at)}</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Créé le {dateHeure(j.created_at)} · {j.last_used_at ? `dernière utilisation le ${dateHeure(j.last_used_at)}` : "jamais utilisé"}
                    </p>
                  </div>
                  {!j.revoked_at && <RevoquerJeton id={j.id} libelle={j.label} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Formulaires pris en charge */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="text-base">Formulaires pris en charge</CardTitle>
          <CardDescription>Les autres OPCO se suivent depuis le tableau de bord : messages prêts à envoyer, relances, étapes.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {formulaires.map((f) => (
              <li key={f.opcoId} className="rounded-md border p-2 text-sm">
                <p className="font-medium">{f.nom}</p>
                <p className="text-xs break-all text-muted-foreground">{f.hotes.join(", ")}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Etape({ numero, titre, children }: { numero: number; titre: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-lg border p-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden>
        {numero}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium">
          <span className="sr-only">Étape {numero} : </span>
          {titre}
        </p>
        <div className="mt-0.5 text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}
