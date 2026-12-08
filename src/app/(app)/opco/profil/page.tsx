import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parisDay } from "@/lib/financements/echeances";
import { destinationSiRefuse } from "@/lib/opco/affichage";
import { chargerDossier, type Dossier } from "@/lib/opco/donnees";
import { ErreurChargement } from "@/components/opco/affichage";
import { ProfilForm } from "@/components/opco/profil-form";

export const metadata = { title: "Profil — OPCO" };

// Profil de l'organisme : la source unique des formulaires préremplis et des demandes rédigées.
export default async function ProfilOpcoPage() {
  const { orgId, role, orgKind } = await requireSession();
  const refus = destinationSiRefuse(role, orgKind);
  if (refus) redirect(refus);

  const supabase = await createClient();
  let dossier: Dossier;
  try {
    dossier = await chargerDossier(supabase, orgId, parisDay(new Date()));
  } catch (e) {
    return <ErreurChargement detail={e instanceof Error ? e.message : String(e)} />;
  }

  return (
    <div className="space-y-5">
      <div className="max-w-2xl">
        <h2 className="text-lg font-semibold">Profil de l’organisme</h2>
        <p className="text-sm text-muted-foreground">
          Saisi une fois, il sert à préremplir les formulaires des OPCO et à rédiger vos demandes. Commencez par le SIRET :
          le reste se remplit en grande partie tout seul.
        </p>
      </div>
      <ProfilForm initial={dossier.profil} etat={dossier.etat} premiereFois={!dossier.profilEnregistre} />
    </div>
  );
}
