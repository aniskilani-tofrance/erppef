"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, UserPlus } from "lucide-react";
import { creerOrganismeClient, inviterDansOrganisme } from "@/app/(app)/opco/organismes/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NouvelOrganismeDialog() {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState("");
  const [responsableNom, setResponsableNom] = useState("");
  const [responsableEmail, setResponsableEmail] = useState("");
  const [pending, startTransition] = useTransition();

  function envoyer() {
    startTransition(async () => {
      const r = await creerOrganismeClient({ nom, responsableNom, responsableEmail });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(r.message);
      setOpen(false);
      setNom("");
      setResponsableNom("");
      setResponsableEmail("");
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Nouvel organisme client
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvel organisme client</DialogTitle>
          <DialogDescription>
            L&apos;organisme reçoit son propre espace, limité au module OPCO. Son responsable reçoit une invitation pour
            choisir son mot de passe.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            envoyer();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="org-nom">Nom de l&apos;organisme</Label>
            <Input id="org-nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Exemple Formation" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-resp">Nom du responsable</Label>
            <Input id="org-resp" value={responsableNom} onChange={(e) => setResponsableNom(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-email">E-mail du responsable</Label>
            <Input
              id="org-email"
              type="email"
              value={responsableEmail}
              onChange={(e) => setResponsableEmail(e.target.value)}
              placeholder="prenom.nom@organisme.fr"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Création…" : "Créer et inviter"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InviterCollegueDialog({ orgId, orgName }: { orgId: string; orgName: string }) {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [pending, startTransition] = useTransition();

  function envoyer() {
    startTransition(async () => {
      const r = await inviterDansOrganisme({ orgId, nom, email });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(r.message);
      setOpen(false);
      setNom("");
      setEmail("");
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0 gap-1.5" aria-label={`Inviter une personne chez ${orgName}`}>
          <UserPlus className="h-4 w-4" />
          Inviter
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Inviter chez {orgName}</DialogTitle>
          <DialogDescription>La personne aura accès au module OPCO de cet organisme, et à rien d&apos;autre.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            envoyer();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="inv-nom">Nom</Label>
            <Input id="inv-nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-email">E-mail</Label>
            <Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Envoi…" : "Envoyer l'invitation"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
