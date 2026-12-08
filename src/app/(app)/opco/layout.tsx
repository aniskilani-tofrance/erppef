import { redirect } from "next/navigation";
import { Landmark } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { destinationSiRefuse } from "@/lib/opco/affichage";
import { OpcoNav } from "@/components/opco/opco-nav";

export const metadata = { title: "OPCO — ERP PEF" };

// Module « OPCO » : comptes prestataire auprès des 11 OPCO. Ouvert à l'administration et à la
// coordination, de Parleremploi comme d'un organisme client. Toutes les pages passent par ce
// layout (garde de rôle + onglets) ; chaque page refait la garde, les deux s'exécutant en parallèle.
export default async function OpcoLayout({ children }: { children: React.ReactNode }) {
  const { role, orgKind } = await requireSession();
  const refus = destinationSiRefuse(role, orgKind);
  if (refus) redirect(refus);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start gap-3">
        <Landmark className="mt-1 h-6 w-6 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">OPCO</h1>
          <p className="text-sm text-muted-foreground">Vos comptes prestataire auprès des 11 OPCO, étape par étape.</p>
        </div>
      </div>
      <OpcoNav organismes={orgKind === "interne" && role === "admin"} />
      {children}
    </div>
  );
}
