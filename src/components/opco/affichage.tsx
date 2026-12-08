import { AlertTriangle, ExternalLink, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CLASSES_FAMILLE, segmentsACompleter } from "@/lib/opco/affichage";
import { LIBELLES_PREUVE } from "@/lib/opco/adaptateurs";
import { FAMILLE_STATUT, LIBELLES_STATUT } from "@/lib/opco/etat";
import { formaterDate } from "@/lib/opco/messages";
import type { Adaptateur, Statut } from "@/lib/opco/types";

// Éléments d'affichage du module OPCO (composants serveur), partagés par les pages.

export function StatutBadge({ statut, className }: { statut: Statut; className?: string }) {
  const c = CLASSES_FAMILLE[FAMILLE_STATUT[statut]];
  return (
    <Badge variant="outline" className={cn("gap-1.5", c.pastille, className)}>
      <span className={cn("inline-block h-1.5 w-1.5 rounded-full", c.point)} aria-hidden />
      {LIBELLES_STATUT[statut]}
    </Badge>
  );
}

// Niveau de preuve en petit ; les limites se déplient (lisible au clavier et au doigt, sans survol).
export function PreuveRepliee({ preuve }: { preuve: Adaptateur["preuve"] }) {
  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="cursor-pointer list-none rounded-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="underline decoration-dotted underline-offset-2 group-open:no-underline">
          {LIBELLES_PREUVE[preuve.niveau]} · relevé le {formaterDate(preuve.date)}
        </span>
        <span className="sr-only"> (afficher les limites)</span>
      </summary>
      <p className="mt-1.5 rounded-md bg-muted/60 p-2 leading-relaxed">{preuve.limites || "Aucune limite signalée."}</p>
    </details>
  );
}

// Lien externe : nouvel onglet, annoncé aux lecteurs d'écran.
export function LienExterne({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline", className)}>
      {children}
      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
      <span className="sr-only"> (nouvel onglet)</span>
    </a>
  );
}

// Texte d'un message rendu, avec les « [à compléter : …] » surlignés.
export function TexteMessage({ texte, className }: { texte: string; className?: string }) {
  return (
    <div className={cn("rounded-md border bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-wrap break-words", className)}>
      {segmentsACompleter(texte).map((s, i) =>
        s.aCompleter ? (
          <mark key={i} className="rounded bg-amber-200 px-0.5 text-amber-950 dark:bg-amber-500/30 dark:text-amber-100">{s.texte}</mark>
        ) : (
          <span key={i}>{s.texte}</span>
        ),
      )}
    </div>
  );
}

// Encadré d'avertissement (mise en garde, champs manquants).
export function Encadre({
  ton = "attention", titre, children, className,
}: { ton?: "attention" | "alerte" | "info"; titre?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  const tons = {
    attention: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
    alerte: "border-red-300 bg-red-50 text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100",
    info: "border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100",
  } as const;
  return (
    <div className={cn("flex gap-2 rounded-md border p-3 text-sm", tons[ton], className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1">
        {titre && <p className="font-medium">{titre}</p>}
        {children}
      </div>
    </div>
  );
}

// Rappel des engagements de l'outil.
export function Engagements() {
  return (
    <p className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
      <span>
        L’outil ne saisit jamais de mot de passe, ne coche aucune case et n’envoie rien : il prépare, vous relisez et vous
        envoyez vous-même.
      </span>
    </p>
  );
}

// Lecture impossible (base indisponible, migration absente…) : un message clair plutôt qu'une page d'erreur.
export function ErreurChargement({ detail }: { detail: string }) {
  return (
    <Card>
      <CardContent className="space-y-2 py-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" aria-hidden />
        <p className="font-medium">Vos données OPCO n’ont pas pu être lues.</p>
        <p className="text-sm text-muted-foreground">Rechargez la page dans un instant. Si le problème persiste, prévenez l’administrateur de l’ERP.</p>
        <details className="mx-auto max-w-xl text-left text-xs text-muted-foreground">
          <summary className="cursor-pointer text-center">Détail technique</summary>
          <p className="mt-1 break-words">{detail}</p>
        </details>
      </CardContent>
    </Card>
  );
}
