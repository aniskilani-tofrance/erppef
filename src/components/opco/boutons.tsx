"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, Check, CheckCircle2, Copy, ExternalLink, Puzzle, RotateCcw } from "lucide-react";
import { fixerStatut, noterEtapeFaite, noterRelanceFaite } from "@/app/(app)/opco/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LIBELLES_STATUT, STATUTS } from "@/lib/opco/etat";
import type { Statut } from "@/lib/opco/types";

type Taille = "sm" | "default" | "lg";
type Variante = "default" | "outline" | "secondary" | "ghost";

// ── Copier ───────────────────────────────────────────────────────────────────

export function BoutonCopier({
  valeur, libelle = "Copier", libelleAria, variant = "outline", size = "sm", className,
}: { valeur: string; libelle?: string; libelleAria?: string; variant?: Variante; size?: Taille; className?: string }) {
  const [copie, setCopie] = useState(false);
  async function copier() {
    try {
      await navigator.clipboard.writeText(valeur);
      setCopie(true);
      toast.success("Copié dans le presse-papiers.");
      setTimeout(() => setCopie(false), 1800);
    } catch {
      toast.error("Copie impossible : sélectionnez le texte et copiez-le à la main.");
    }
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={copier} aria-label={libelleAria} className={className}>
      {copie ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copie ? "Copié" : libelle}
    </Button>
  );
}

// ── Ouvrir le formulaire pour l'extension ────────────────────────────────────

// Ouvre le formulaire de l'OPCO dans un nouvel onglet ; l'infobulle rappelle de cliquer ensuite sur l'icône de
// l'extension. Le rappel est aussi lu par les lecteurs d'écran (aria-describedby n'existe qu'à l'ouverture).
export function BoutonExtension({
  url, libelle, precision, variant = "default", size = "default", className,
}: { url: string; libelle: string; precision?: string; variant?: Variante; size?: Taille; className?: string }) {
  const rappel = "Dans la page qui s’ouvre, cliquez sur l’icône de l’extension « Préremplissage OPCO » dans la barre de Chrome.";
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant={variant} size={size} className={className}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <Puzzle aria-hidden />
              {libelle}
              {precision && <span className="sr-only"> : {precision}</span>}
              <ExternalLink className="opacity-70" aria-hidden />
              <span className="sr-only"> (nouvel onglet). {rappel}</span>
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-64 text-balance">{rappel}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ── Marquer une étape comme faite ────────────────────────────────────────────

export function MarquerFait({
  opcoId, etapeId, titre, enAvant = false,
}: { opcoId: string; etapeId: string; titre: string; enAvant?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [note, setNote] = useState("");
  const [aConfirmer, setAConfirmer] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();

  function fermer(v: boolean) {
    setOuvert(v);
    if (!v) {
      setAConfirmer(null);
      setNote("");
    }
  }

  function envoyer(forcer: boolean) {
    startTransition(async () => {
      const r = await noterEtapeFaite({ opcoId, etapeId, note: note.trim() || undefined, forcer });
      if (!r.ok) {
        if ("confirmation" in r) {
          setAConfirmer(r.confirmation);
          return;
        }
        toast.error(r.error);
        return;
      }
      toast.success(r.message ?? "Étape notée.");
      fermer(false);
    });
  }

  const idNote = `note-${opcoId}-${etapeId}`;
  return (
    <>
      <Button type="button" size={enAvant ? "default" : "sm"} variant={enAvant ? "default" : "outline"} onClick={() => setOuvert(true)}>
        <CheckCircle2 aria-hidden />
        Marquer comme fait
        <span className="sr-only"> : {titre}</span>
      </Button>
      <Dialog open={ouvert} onOpenChange={fermer}>
        <DialogContent className="sm:max-w-md">
          {aConfirmer ? (
            <>
              <DialogHeader>
                <DialogTitle>Des étapes précédentes ne sont pas notées</DialogTitle>
                <DialogDescription>
                  Avant « {titre} », ces étapes ne sont pas marquées comme faites :
                </DialogDescription>
              </DialogHeader>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {aConfirmer.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <p className="text-sm text-muted-foreground">
                Si vous les avez faites, notez-les d’abord : le suivi des délais en dépend. Sinon, vous pouvez noter celle-ci
                quand même.
              </p>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => fermer(false)} disabled={pending}>Annuler</Button>
                <Button type="button" onClick={() => envoyer(true)} disabled={pending}>
                  {pending ? "Enregistrement…" : "Noter quand même"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                envoyer(false);
              }}
            >
              <DialogHeader>
                <DialogTitle>Marquer comme fait</DialogTitle>
                <DialogDescription>« {titre} »</DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor={idNote}>Note pour l’historique (facultatif)</Label>
                <Textarea id={idNote} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ex. : identifiant reçu par e-mail, nom de l’interlocuteur…" />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => fermer(false)} disabled={pending}>Annuler</Button>
                <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Valider"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Changer le statut à la main ──────────────────────────────────────────────

export function ChangerStatut({ opcoId, statut }: { opcoId: string; statut: Statut }) {
  const [cible, setCible] = useState<Statut | null>(null);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  function valider() {
    if (!cible) return;
    startTransition(async () => {
      const r = await fixerStatut({ opcoId, statut: cible, note: note.trim() || undefined });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Statut : ${LIBELLES_STATUT[cible]}.`);
      setCible(null);
      setNote("");
    });
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            <ArrowRightLeft aria-hidden />
            Changer le statut
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuLabel>Passer à…</DropdownMenuLabel>
          {STATUTS.map((s) => (
            <DropdownMenuItem key={s} disabled={s === statut} onSelect={() => setCible(s)}>
              <Check className={cn("h-4 w-4", s === statut ? "opacity-100" : "opacity-0")} aria-hidden />
              {LIBELLES_STATUT[s]}
              {s === statut && <span className="sr-only"> (statut actuel)</span>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={cible !== null} onOpenChange={(v) => !v && setCible(null)}>
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              valider();
            }}
          >
            <DialogHeader>
              <DialogTitle>Passer à « {cible ? LIBELLES_STATUT[cible] : ""} »</DialogTitle>
              <DialogDescription>
                Le statut fixé à la main est gardé : noter une étape ne le modifiera plus s’il vaut « Actif », « Bloqué » ou « Sans objet ».
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor={`statut-note-${opcoId}`}>Note pour l’historique (facultatif)</Label>
              <Textarea id={`statut-note-${opcoId}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ex. : accès PartNet reçu le 4 décembre" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCible(null)} disabled={pending}>Annuler</Button>
              <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Valider"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Avis de synchronisation : confirmer le statut proposé ────────────────────

export function ConfirmerStatut({ opcoId, statut }: { opcoId: string; statut: Statut }) {
  const [pending, startTransition] = useTransition();
  function confirmer() {
    startTransition(async () => {
      const r = await fixerStatut({ opcoId, statut, note: "Confirmé d’après le profil." });
      if (!r.ok) toast.error(r.error);
      else toast.success(`Statut : ${LIBELLES_STATUT[statut]}.`);
    });
  }
  return (
    <Button type="button" size="sm" variant="outline" onClick={confirmer} disabled={pending}>
      {pending ? "Enregistrement…" : `Passer à « ${LIBELLES_STATUT[statut]} »`}
    </Button>
  );
}

// ── Relance faite ────────────────────────────────────────────────────────────

export function JaiRelance({ opcoId, nom }: { opcoId: string; nom: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  function valider() {
    startTransition(async () => {
      const r = await noterRelanceFaite({ opcoId, note: note.trim() || undefined });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(r.message ?? "Relance notée.");
      setOuvert(false);
      setNote("");
    });
  }

  return (
    <>
      <Button type="button" onClick={() => setOuvert(true)}>
        <RotateCcw aria-hidden />
        J’ai relancé
      </Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              valider();
            }}
          >
            <DialogHeader>
              <DialogTitle>Relance de {nom}</DialogTitle>
              <DialogDescription>Le délai d’attente repart d’aujourd’hui.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor={`relance-note-${opcoId}`}>Note pour l’historique (facultatif)</Label>
              <Textarea id={`relance-note-${opcoId}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ex. : appel au standard, rappel promis sous 48 h" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOuvert(false)} disabled={pending}>Annuler</Button>
              <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Noter la relance"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
