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
  const { data: org } = await supabase
    .from("organizations")
    .select("name")
    .eq("id", orgId)
    .single();

  return (
    <QueryProvider>
      <div className="flex min-h-screen">
        <AppSidebar role={role} orgName={org?.name ?? "Organisation"} deniedModules={deniedModules} orgKind={orgKind} />
        {/* pt-16 sur téléphone : la barre supérieure est fixe (h-12), le titre ne doit pas passer dessous. */}
        <main className="flex-1 overflow-x-hidden bg-muted/20 p-4 pt-16 md:p-8">{children}</main>
      </div>
      <Toaster richColors position="top-right" />
    </QueryProvider>
  );
}
