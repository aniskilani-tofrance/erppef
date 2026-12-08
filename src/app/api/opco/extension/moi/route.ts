import { authentifier, repondre } from "@/lib/opco/api-extension";
import { createAdminClient } from "@/lib/supabase/admin";

// Vérifie le jeton et dit à l'extension pour quel organisme et quelle personne elle travaille.
export async function GET(request: Request) {
  const auth = await authentifier(request);
  if (!auth.ok) return auth.reponse;
  const { orgId, userId } = auth.appelant;

  const admin = createAdminClient();
  const [{ data: org }, { data: utilisateur }] = await Promise.all([
    admin.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);
  return repondre({ ok: true, organisme: { nom: org?.name ?? "Organisme" }, utilisateur: { email: utilisateur?.user?.email ?? "" } });
}
