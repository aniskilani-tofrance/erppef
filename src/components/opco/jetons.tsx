"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { KeyRound, Loader2, Plus, ShieldAlert } from "lucide-react";
import { creerJeton, revoquerJeton } from "@/app/(app)/opco/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BoutonCopier } from "./boutons";

// Création d'un jeton personnel : il n'est montré qu'une fois, ici, juste après sa création.
export function CreerJeton() {
  const [libelle, setLibelle] = useState("");
  const [jeton, setJeton] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function creer() {
    startTransition(async () => {
      const r = await creerJeton({ libelle: libelle.trim() || undefined });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setJeton(r.jeton);
      setLibelle("");
    });
  }

  if (jeton) {
    return (
      <div role="status" className="space-y-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
        <p className="flex items-start gap-2 font-medium text-amber-950 dark:text-amber-100">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          Votre jeton : copiez-le maintenant, il ne sera plus jamais affiché.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            readOnly
            value={jeton}
            aria-label="Jeton de l’extension"
            onFocus={(e) => e.currentTarget.select()}
            className="h-10 bg-background font-mono text-sm"
          />
          <BoutonCopier valeur={jeton} libelle="Copier le jeton" variant="default" size="lg" className="h-10" />
        </div>
        <p className="text-sm text-amber-950 dark:text-amber-100">
          Collez-le dans les options de l’extension, puis « Enregistrer et vérifier ». L’ERP n’en garde qu’une empreinte :
          s’il est perdu, révoquez-le et créez-en un autre.
        </p>
        <Button type="button" variant="outline" onClick={() => setJeton(null)}>C’est fait, masquer le jeton</Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        creer();
      }}
    >
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="jeton-libelle">Nom du jeton (facultatif)</Label>
        <Input id="jeton-libelle" value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={80} placeholder="Ex. : Chrome du bureau" className="h-9" />
      </div>
      <Button type="submit" className="h-9" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
        Créer un jeton
      </Button>
    </form>
  );
}

export function RevoquerJeton({ id, libelle }: { id: string; libelle: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [pending, startTransition] = useTransition();

  function revoquer() {
    startTransition(async () => {
      const r = await revoquerJeton(id);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(r.message ?? "Jeton révoqué.");
      setOuvert(false);
    });
  }

  return (
    <>
      <Button type="button" variant="destructive" size="sm" onClick={() => setOuvert(true)}>
        <KeyRound aria-hidden />
        Révoquer<span className="sr-only"> le jeton « {libelle} »</span>
      </Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Révoquer « {libelle} » ?</DialogTitle>
            <DialogDescription>
              L’extension qui utilise ce jeton est déconnectée aussitôt. C’est définitif : pour la reconnecter, il faudra créer un
              nouveau jeton.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOuvert(false)} disabled={pending}>Annuler</Button>
            <Button type="button" variant="destructive" onClick={revoquer} disabled={pending}>
              {pending ? "Révocation…" : "Révoquer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
