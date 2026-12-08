import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { orgKindFromClaim, type OrgKind } from "@/lib/org-kind";

// setter = commercial prestataire (leads restaurateurs) : accès minimal, jamais les apprenants.
// stagiaire = personne en stage dans l'organisme : uniquement les groupes auxquels la
// coordination l'a rattachée (fiche, émargement, kits, documents du groupe).
export type AppRole = "admin" | "coordinator" | "trainer" | "viewer" | "setter" | "stagiaire";

export type SessionContext = {
  userId: string;
  orgId: string;
  role: AppRole;
  // « interne » pour Parleremploi ; « opco_client » pour un organisme client du module OPCO
  // (migration 0066), qui n'a accès qu'à ce module.
  orgKind: OrgKind;
};

// Lit la session et les claims JWT (org_id + app_role injectés par le hook custom_access_token).
// Redirige vers /login si non connecté, /sans-organisation si aucun membership.
export async function requireSession(): Promise<SessionContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const claims = token ? decodeJwtPayload(token) : null;
  const orgId = claims?.org_id as string | undefined;
  const role = claims?.app_role as AppRole | undefined;

  if (!orgId || !role) redirect("/sans-organisation");

  // Le jeton porte org_kind depuis la migration 0066. Sinon (jeton plus ancien), on relit la
  // base ; si la colonne n'existe pas encore, toutes les organisations sont internes.
  let orgKind = orgKindFromClaim(claims?.org_kind);
  if (!orgKind) {
    const { data, error } = await supabase.from("organizations").select("kind").eq("id", orgId).maybeSingle();
    orgKind = error ? "interne" : (orgKindFromClaim(data?.kind) ?? "interne");
  }

  return { userId: user.id, orgId, role, orgKind };
}

// Toute Server Action d'écriture commence par requireRole([...]).
export async function requireRole(allowed: AppRole[]): Promise<SessionContext> {
  const ctx = await requireSession();
  // Un organisme client du module OPCO n'a accès qu'à ce module, quel que soit son rôle
  // dans sa propre organisation : toutes les actions de l'ERP lui sont refusées.
  if (ctx.orgKind !== "interne") {
    throw new Error("Accès refusé : votre organisation n'a accès qu'au module OPCO.");
  }
  if (!allowed.includes(ctx.role)) {
    throw new Error("Accès refusé : votre rôle ne permet pas cette action.");
  }
  return ctx;
}

// Module OPCO : ouvert à l'équipe (admin, coordinator) de toute organisation, interne ou cliente.
// Les données restent cloisonnées par org_id (RLS des tables opco_*, migration 0064).
export async function requireOpcoAccess(): Promise<SessionContext> {
  const ctx = await requireSession();
  if (ctx.role !== "admin" && ctx.role !== "coordinator") {
    throw new Error("Accès refusé : le module OPCO est réservé à l'administration et à la coordination.");
  }
  return ctx;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
