import { requireSession } from "@/lib/auth";
import { loadDeniedModules } from "@/lib/module-access";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/components/shell/query-provider";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { role, orgId, userId, orgKind } = await requireSession();
  const deniedModules = await loadDeniedModules(userId, orgId);

  const supabase = await createClient();
  const [{ data: org }, { data: mesOrgs }] = await Promise.all([
    supabase.from("organizations").select("name, slug").eq("id", orgId).single(),
    // Migration 0065 : les organisations de la personne, pour passer de l'une à l'autre.
    // Fonction absente (migration pas encore appliquée) : pas de sélecteur.
    supabase.rpc("mes_organisations"),
  ]);
  const autresOrganisations = ((mesOrgs ?? []) as { org_id: string; nom: string; active: boolean }[])
    .filter((o) => !o.active && o.org_id !== orgId)
    .map((o) => ({ id: o.org_id, nom: o.nom }));

  return (
    <QueryProvider>
      <div className="flex min-h-screen">
        <AppSidebar
          role={role}
          orgName={org?.name ?? "Organisation"}
          // Le logo PEF est celui de l'association (organisation « pef ») : jamais sur l'espace d'une autre structure.
          logoPef={org?.slug === "pef"}
          deniedModules={deniedModules}
          orgKind={orgKind}
          autresOrganisations={autresOrganisations}
        />
        {/* pt-16 sur téléphone : la barre supérieure est fixe (h-12), le titre ne doit pas passer dessous. */}
        <main className="flex-1 overflow-x-hidden bg-muted/20 p-4 pt-16 md:p-8">{children}</main>
      </div>
      <Toaster richColors position="top-right" />
    </QueryProvider>
  );
}
