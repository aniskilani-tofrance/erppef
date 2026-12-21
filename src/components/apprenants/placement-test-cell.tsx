"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { ClipboardCopy, FilePlus2, RotateCcw } from "lucide-react";
import { createPlacementTest } from "@/app/(app)/apprenants/actions";
import { buildPlacementInvitation } from "@/lib/placement/invitation-message";
import { DEFAULT_TEMPLATES } from "@/lib/admission/templates";
import type { SynthesePositionnement } from "@/lib/positionnement/synthese";
import { Button } from "@/components/ui/button";
import { WhatsAppButton } from "@/components/admission/whatsapp-button";
import { PlacementResult } from "@/components/apprenants/placement-result";

export type PlacementInfo = {
  status: "en_attente" | "fait";
  token: string;
  level: string | null;
  score: number | null;
  // Test de positionnement version ToFrance (depuis le 23/10/2026) : détail par compétence.
  // Absent (null) pour les anciens tests : affichage inchangé.
  synthese?: SynthesePositionnement | null;
  completedAt?: string | null;
  // Test fait ET nouveau lien envoyé depuis (« Refaire ») : le résultat reste affiché, le lien
  // en attente est proposé à côté (avant, il cachait le résultat).
  pendingToken?: string | null;
} | null;

// Statut du test de positionnement d'un apprenant : copier l'invitation (consignes +
// lien, signée du prénom de la personne connectée), voir le résultat, (re)générer.
export function PlacementTestCell({
  learnerId,
  test,
  senderFirstName,
  learnerFirstName = null,
  phone = null,
  template,
}: {
  learnerId: string;
  test: PlacementInfo;
  senderFirstName: string | null;
  learnerFirstName?: string | null;
  phone?: string | null;
  // Modèle « test_positionnement » de l'organisme (retouché ou non) ; défaut du code sinon
  template?: string;
}) {
  const [pending, startTransition] = useTransition();

  const templates = template ? { ...DEFAULT_TEMPLATES, test_positionnement: template } : DEFAULT_TEMPLATES;
  function copy(token: string) {
    const message = buildPlacementInvitation({
      url: `${window.location.origin}/test/${token}`,
      senderFirstName,
      learnerFirstName,
      templates,
    });
    navigator.clipboard.writeText(message);
    toast.success("Invitation copiée (consignes + lien) — collez-la dans WhatsApp, SMS ou email.");
  }

  function generate() {
    startTransition(async () => {
      const result = await createPlacementTest(learnerId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      copy(result.token);
    });
  }

  if (test?.status === "fait") {
    const pendingToken = test.pendingToken ?? null;
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <PlacementResult
          result={{ level: test.level, score: test.score, completedAt: test.completedAt ?? null, synthese: test.synthese ?? null }}
        />
        {pendingToken ? (
          <>
            <span className="text-xs text-muted-foreground" title="Un nouveau lien a été envoyé : le résultat ci-contre reste valable tant qu'il n'est pas fait">
              nouveau lien en attente
            </span>
            <WhatsAppButton
              phone={phone}
              message={() =>
                buildPlacementInvitation({ url: `${window.location.origin}/test/${pendingToken}`, senderFirstName, learnerFirstName, templates })
              }
              trace={{ kind: "contact", learnerId, note: "Invitation au test de positionnement (WhatsApp)" }}
              iconOnly
              variant="ghost"
              size="icon"
              title="Renvoyer le nouveau lien du test sur WhatsApp (message pré-rempli)"
            />
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => copy(pendingToken)}
              title="Copie le message avec le nouveau lien du test"
            >
              <ClipboardCopy className="mr-1 h-3 w-3" />
              Copier
            </Button>
          </>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={generate}
            disabled={pending}
            title="Nouvelle tentative (nouveau lien) — l'ancien résultat est conservé et reste affiché"
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            {pending ? "…" : "Refaire"}
          </Button>
        )}
      </span>
    );
  }

  if (test?.status === "en_attente") {
    return (
      <span className="inline-flex items-center gap-1">
        {/* WhatsApp d'abord : l'invitation part pré-remplie, sans copier-coller */}
        <WhatsAppButton
          phone={phone}
          message={() =>
            buildPlacementInvitation({ url: `${window.location.origin}/test/${test.token}`, senderFirstName, learnerFirstName, templates })
          }
          trace={{ kind: "contact", learnerId, note: "Invitation au test de positionnement (WhatsApp)" }}
          label="WhatsApp"
          title="Envoyer l'invitation au test sur WhatsApp (message pré-rempli)"
        />
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => copy(test.token)}
          title="Copie un message prêt à envoyer : consignes + lien personnel du test (SMS, email…)"
        >
          <ClipboardCopy className="mr-1 h-3.5 w-3.5" />
          Copier
        </Button>
      </span>
    );
  }

  return (
    <Button variant="ghost" size="sm" onClick={generate} disabled={pending}>
      <FilePlus2 className="mr-1.5 h-3.5 w-3.5" />
      {pending ? "…" : "Générer le test"}
    </Button>
  );
}
