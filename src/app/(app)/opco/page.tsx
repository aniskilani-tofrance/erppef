import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BellRing, ChevronRight, ClipboardList, Puzzle, Sparkles, UserRound } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parisDay } from "@/lib/financements/echeances";
import { actionPrincipale, destinationSiRefuse, libelleChamp, raisonSansObjet, statutPropose, synthese, texteAvis } from "@/lib/opco/affichage";
import { adaptateurs, LIBELLES_ACTEUR, requisPour } from "@/lib/opco/adaptateurs";
import { chargerDossier, type Dossier } from "@/lib/opco/donnees";
import { prochainesActions, relancesDues } from "@/lib/opco/etat";
import type { Adaptateur, ProchaineAction, Statut } from "@/lib/opco/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Encadre, Engagements, ErreurChargement, PreuveRepliee, StatutBadge } from "@/components/opco/affichage";
import { BoutonExtension, ConfirmerStatut } from "@/components/opco/boutons";
import { cn } from "@/lib/utils";

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

// Tableau de bord : où en est chaque OPCO et quoi faire maintenant, en moins de 10 secondes.
//  1. l'accueil (premier passage, profil jamais enregistré),
//  2. la synthèse en 4 tuiles et la prochaine action conseillée,
//  3. les avis de synchronisation avec le profil,
//  4. une carte par OPCO, dans l'ordre d'action conseillé ; les « sans objet » repliés en bas.
export default async function OpcoTableauDeBord() {
  const { orgId, role, orgKind } = await requireSession();
  const refus = destinationSiRefuse(role, orgKind);
  if (refus) redirect(refus);

  const aujourdHui = parisDay(new Date());
  const supabase = await createClient();
  let dossier: Dossier;
  try {
    dossier = await chargerDossier(supabase, orgId, aujourdHui);
  } catch (e) {
    return <ErreurChargement detail={e instanceof Error ? e.message : String(e)} />;
  }
  const { profil, etat, avis, profilEnregistre } = dossier;

  const actions = new Map(prochainesActions(etat, adaptateurs, profil, aujourdHui, { requisPour }).map((a) => [a.opcoId, a]));
  const relances = new Set(relancesDues(etat, adaptateurs, aujourdHui).map((r) => r.opcoId));
  const s = synthese(etat, adaptateurs, aujourdHui);
  const statutDe = (a: Adaptateur): Statut => etat.opco[a.id]?.statut ?? "a-faire";
  const suivis = adaptateurs.filter((a) => statutDe(a) !== "sans-objet");
  const sansObjet = adaptateurs.filter((a) => statutDe(a) === "sans-objet");

  // Prochaine action conseillée : une relance due d'abord, sinon la première étape qui vous revient.
  const conseil = suivis.find((a) => relances.has(a.id)) ?? suivis.find((a) => actions.get(a.id) && actions.get(a.id)!.acteur !== "opco");
  const actionConseil = conseil ? actions.get(conseil.id) : undefined;

  return (
    <div className="space-y-5">
      {!profilEnregistre && <Accueil />}

      {/* Synthèse */}
      <section aria-labelledby="titre-synthese">
        <h2 id="titre-synthese" className="sr-only">Synthèse</h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tuile libelle="Comptes actifs" valeur={s.actifs} detail={`sur ${pluriel(s.suivis, "OPCO concerné", "OPCO concernés")}`} point="bg-emerald-500" />
          <Tuile libelle="En attente" valeur={s.attente} detail="réponse de l’OPCO attendue" point="bg-sky-500" />
          <Tuile libelle="À faire" valeur={s.aFaire} detail={s.bloques ? `et ${pluriel(s.bloques, "bloqué", "bloqués")}` : "étapes qui vous reviennent"} point="bg-amber-500" />
          <Tuile libelle="Relances dues" valeur={s.relances} detail={s.relances ? "délai dépassé : relancez" : "aucune pour l’instant"} point="bg-red-500" alerte={s.relances > 0} />
        </dl>
      </section>

      {profilEnregistre && conseil && actionConseil && (
        <ProchaineActionConseillee adaptateur={conseil} action={actionConseil} relanceDue={relances.has(conseil.id)} />
      )}
      {profilEnregistre && !conseil && s.suivis > 0 && s.actifs === s.suivis && (
        <Encadre ton="info" titre="Tous vos comptes sont actifs.">Rien à faire pour l’instant.</Encadre>
      )}

      {/* Avis de synchronisation */}
      {avis.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30">
          <CardHeader className="pb-0">
            <CardTitle className="text-base">Votre profil a changé le suivi</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-amber-200 dark:divide-amber-900">
              {avis.map((a) => {
                const propose = statutPropose(a);
                return (
                  <li key={`${a.opcoId}-${a.genre}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <p className="min-w-0 flex-1">
                      <Link href={`/opco/${a.opcoId}`} className="font-medium underline-offset-2 hover:underline">{a.nom}</Link>
                      {texteAvis(a).slice(a.nom.length)}
                    </p>
                    {propose && <ConfirmerStatut opcoId={a.opcoId} statut={propose} />}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Une carte par OPCO */}
      <section aria-labelledby="titre-plan" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-plan" className="text-lg font-semibold">Le plan, OPCO par OPCO</h2>
          <p className="text-xs text-muted-foreground">Dans l’ordre d’action conseillé</p>
        </div>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {suivis.map((a) => (
            <CarteOpco key={a.id} adaptateur={a} statut={statutDe(a)} action={actions.get(a.id)} relanceDue={relances.has(a.id)} />
          ))}
        </ul>
      </section>

      {sansObjet.length > 0 && (
        <details className="group rounded-xl border bg-card p-4 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden />
            {pluriel(sansObjet.length, "OPCO sans objet", "OPCO sans objet")} pour votre organisme
          </summary>
          <ul className="mt-3 space-y-3">
            {sansObjet.map((a) => (
              <li key={a.id} className="rounded-md bg-muted/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/opco/${a.id}`} className="font-medium underline-offset-2 hover:underline">{a.nom}</Link>
                  <StatutBadge statut="sans-objet" />
                </div>
                <p className="mt-1 text-muted-foreground">{raisonSansObjet(etat, a, profil)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Engagements />
    </div>
  );
}

function Accueil() {
  const etapes = [
    { icone: UserRound, titre: "Votre profil en 2 minutes", texte: "Prérempli depuis votre SIRET grâce à l’annuaire public des entreprises." },
    { icone: ClipboardList, titre: "Le plan, OPCO par OPCO", texte: "Chaque OPCO, sa prochaine étape et qui agit : vous, l’assistant ou l’OPCO." },
    { icone: Puzzle, titre: "L’extension préremplit", texte: "L’extension Chrome remplit les formulaires des OPCO ; vous relisez et envoyez." },
  ];
  return (
    <Card className="border-primary/30 bg-primary/5 ring-primary/20">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden />
          Bienvenue : trois étapes pour vos comptes OPCO
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="grid gap-3 sm:grid-cols-3">
          {etapes.map((e, i) => (
            <li key={e.titre} className="flex gap-3 rounded-lg border bg-background p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-medium">
                  <e.icone className="h-4 w-4 text-muted-foreground" aria-hidden />
                  {e.titre}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{e.texte}</p>
              </div>
            </li>
          ))}
        </ol>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href="/opco/profil">
            Commencer par mon profil
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function Tuile({ libelle, valeur, detail, point, alerte = false }: { libelle: string; valeur: number; detail: string; point: string; alerte?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-card p-3", alerte && "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40")}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className={cn("inline-block h-2 w-2 rounded-full", point)} aria-hidden />
        {libelle}
      </dt>
      <dd>
        <span className={cn("text-2xl font-semibold tabular-nums", alerte && "text-red-700 dark:text-red-300")}>{valeur}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </dd>
    </div>
  );
}

function ProchaineActionConseillee({ adaptateur, action, relanceDue }: { adaptateur: Adaptateur; action: ProchaineAction; relanceDue: boolean }) {
  return (
    <section aria-label="Prochaine action conseillée" className="flex flex-col gap-3 rounded-xl border-2 border-primary/40 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">{relanceDue ? "À relancer maintenant" : "À faire maintenant"}</p>
        <p className="mt-0.5 font-medium">
          {adaptateur.nom} : {relanceDue ? "le délai de réponse est dépassé" : action.etape.titre}
        </p>
      </div>
      <BoutonPrincipal adaptateur={adaptateur} action={relanceDue ? undefined : action} libelleFiche={relanceDue ? "Préparer la relance" : undefined} />
    </section>
  );
}

function BoutonPrincipal({ adaptateur, action, libelleFiche }: { adaptateur: Adaptateur; action?: ProchaineAction; libelleFiche?: string }) {
  const principale = actionPrincipale(action?.etape);
  if (principale.genre === "extension") {
    return <BoutonExtension url={principale.url} libelle={principale.libelle} precision={adaptateur.nom} className="w-full sm:w-auto" />;
  }
  const href = principale.genre === "message" || libelleFiche ? `/opco/${adaptateur.id}#prochaine-etape` : `/opco/${adaptateur.id}`;
  return (
    <Button asChild className="w-full sm:w-auto">
      <Link href={href}>
        {libelleFiche ?? principale.libelle}
        <span className="sr-only"> : {adaptateur.nom}</span>
        <ArrowRight aria-hidden />
      </Link>
    </Button>
  );
}

function CarteOpco({ adaptateur, statut, action, relanceDue }: { adaptateur: Adaptateur; statut: Statut; action?: ProchaineAction; relanceDue: boolean }) {
  const etape = action?.etape;
  const principale = actionPrincipale(etape);
  const manquants = action?.bloquePar ?? [];
  return (
    <li className="flex flex-col gap-3 rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold leading-snug">
          <Link href={`/opco/${adaptateur.id}`} className="underline-offset-2 hover:underline">{adaptateur.nom}</Link>
        </h3>
        <StatutBadge statut={statut} />
      </div>
      <PreuveRepliee preuve={adaptateur.preuve} />

      <div className="flex-1 space-y-2">
        {etape ? (
          <div>
            <p className="text-xs text-muted-foreground">Prochaine étape</p>
            <p className="font-medium leading-snug">{etape.titre}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">{LIBELLES_ACTEUR[etape.acteur]}</Badge>
              {!etape.confirme && <Badge variant="outline" className="text-muted-foreground">non confirmée</Badge>}
              {relanceDue && (
                <Link href={`/opco/${adaptateur.id}#prochaine-etape`} className="rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Badge variant="destructive" className="gap-1"><BellRing aria-hidden />Relance due</Badge>
                </Link>
              )}
            </div>
          </div>
        ) : statut === "actif" ? (
          <p className="text-muted-foreground">Compte actif : rien à faire.</p>
        ) : (
          <p className="text-muted-foreground">Toutes les étapes sont notées. Passez le statut à « Actif » quand l’accès fonctionne.</p>
        )}

        {manquants.length > 0 && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            <p>
              <span className="font-medium">Il manque dans votre profil : </span>
              {manquants.map(libelleChamp).join(", ")}.
            </p>
            <Link href="/opco/profil" className="mt-1 inline-flex items-center gap-1 font-medium underline underline-offset-2">
              Compléter le profil <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <BoutonPrincipal adaptateur={adaptateur} action={action} />
        {principale.genre !== "fiche" && (
          <Link href={`/opco/${adaptateur.id}`} className="text-sm text-primary underline-offset-2 hover:underline">
            Voir la fiche<span className="sr-only"> {adaptateur.nom}</span>
          </Link>
        )}
      </div>
    </li>
  );
}
