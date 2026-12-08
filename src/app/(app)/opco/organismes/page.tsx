import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { syntheseAvancement } from "@/lib/opco-clients";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NouvelOrganismeDialog, InviterCollegueDialog } from "@/components/opco/organismes-dialogs";

export const metadata = { title: "Organismes clients — OPCO" };

type Ligne = {
  id: string;
  name: string;
  created_at: string;
  memberships: { role: string; profiles: { full_name: string | null } | null }[];
  opco_progress: { statut: string }[];
};

// Administration de Parleremploi seulement : les organismes de formation clients du module.
// Lecture par le compte de service (les organismes clients sont d'autres organisations) :
// la garde ci-dessous est donc la seule barrière, et elle exige un admin interne.
export default async function OrganismesPage() {
  const { role, orgKind } = await requireSession();
  if (orgKind !== "interne" || role !== "admin") redirect("/opco");

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("organizations")
    .select("id, name, created_at, memberships(role, profiles(full_name)), opco_progress(statut)")
    .eq("kind", "opco_client")
    .order("created_at", { ascending: false });
  const organismes = (data ?? []) as unknown as Ligne[];
  const migrationManquante = Boolean(error?.message.includes("kind"));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-lg font-semibold">Organismes clients</h2>
          <p className="text-sm text-muted-foreground">
            Des organismes de formation extérieurs qui utilisent le module OPCO pour leurs propres comptes. Chacun
            ne voit que ses données et n&apos;a accès à rien d&apos;autre dans l&apos;ERP.
          </p>
        </div>
        {!migrationManquante && <NouvelOrganismeDialog />}
      </div>

      {migrationManquante && (
        <Card className="border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
          <CardContent className="pt-6 text-sm">
            La migration <strong>0065 · organismes clients</strong> n&apos;est pas encore appliquée à la base. Elle pose
            les verrous qui isolent un organisme client : à appliquer avant toute invitation.
          </CardContent>
        </Card>
      )}

      {!migrationManquante && organismes.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <Building2 className="h-8 w-8" />
            Aucun organisme client pour l&apos;instant.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {organismes.map((o) => {
          const s = syntheseAvancement(o.opco_progress.map((p) => p.statut));
          const responsables = o.memberships.map((m) => m.profiles?.full_name?.trim() || "Sans nom");
          return (
            <Card key={o.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="min-w-0">
                  <CardTitle className="truncate text-base">{o.name}</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Client depuis le {new Date(o.created_at).toLocaleDateString("fr-FR")}
                  </p>
                </div>
                <InviterCollegueDialog orgId={o.id} orgName={o.name} />
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{s.actifs} compte{s.actifs > 1 ? "s" : ""} actif{s.actifs > 1 ? "s" : ""}</Badge>
                  <Badge variant="outline">{s.enCours} en cours</Badge>
                  <Badge variant="outline">{s.total} OPCO suivis</Badge>
                </div>
                <p className="text-muted-foreground">
                  {responsables.length ? responsables.join(", ") : "Aucun utilisateur pour l'instant."}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
