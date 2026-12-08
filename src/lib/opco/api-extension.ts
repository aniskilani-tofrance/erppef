import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { empreinteJeton, jetonDeLEntete } from "./jetons";

// API de l'extension Chrome (/api/opco/extension/*). Pas de cookie de session : un jeton
// personnel Bearer, vérifié ici avec le compte de service. Le proxy laisse passer ces adresses
// (src/proxy.ts) ; toute la vérification est donc dans ce fichier.
//
// Un jeton n'est valable que si : il existe, n'est pas révoqué, et la personne est encore
// admin ou coordinator de l'organisation du jeton. Sinon : 401, sans dire lequel des trois.

export type Appelant = { orgId: string; userId: string; jetonId: string };

export function repondre(corps: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(corps, { status, headers: { "Cache-Control": "no-store" } });
}

export function refus(erreur: string, status: number): NextResponse {
  return repondre({ ok: false, erreur }, status);
}

const REFUS_JETON = "Jeton absent, inconnu ou révoqué. Créez-en un nouveau dans l'ERP, page OPCO → Extension Chrome.";

export async function authentifier(request: Request): Promise<{ ok: true; appelant: Appelant } | { ok: false; reponse: NextResponse }> {
  const jeton = jetonDeLEntete(request.headers.get("authorization"));
  if (!jeton) return { ok: false, reponse: refus(REFUS_JETON, 401) };

  const admin = createAdminClient();
  const { data: ligne } = await admin
    .from("opco_extension_tokens")
    .select("id, org_id, user_id, revoked_at")
    .eq("token_hash", empreinteJeton(jeton))
    .maybeSingle();
  if (!ligne || ligne.revoked_at) return { ok: false, reponse: refus(REFUS_JETON, 401) };

  const { data: adhesion } = await admin
    .from("memberships")
    .select("role")
    .eq("org_id", ligne.org_id)
    .eq("user_id", ligne.user_id)
    .maybeSingle();
  if (!adhesion || !["admin", "coordinator"].includes(adhesion.role as string)) {
    return { ok: false, reponse: refus(REFUS_JETON, 401) };
  }

  await admin.from("opco_extension_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", ligne.id);
  return { ok: true, appelant: { orgId: ligne.org_id as string, userId: ligne.user_id as string, jetonId: ligne.id as string } };
}
