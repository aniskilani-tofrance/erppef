"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteUser } from "@/lib/invitations";
import { slugOrganisme } from "@/lib/opco-clients";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

// Organismes clients du module OPCO : créés et invités par l'administration de Parleremploi.
// requireRole refuse toute organisation non interne : un client ne peut pas en créer d'autres.

const creationSchema = z.object({
  nom: z.string().trim().min(2, "Nom de l'organisme trop court.").max(120),
  responsableNom: z.string().trim().min(2, "Nom du responsable trop court.").max(120),
  responsableEmail: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
});

export async function creerOrganismeClient(raw: z.infer<typeof creationSchema>): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = creationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Saisie invalide." };
  const { nom, responsableNom, responsableEmail } = parsed.data;

  const admin = createAdminClient();
  const { data: org, error } = await admin
    .from("organizations")
    .insert({ name: nom, slug: slugOrganisme(nom, crypto.randomUUID().slice(0, 6)), kind: "opco_client" })
    .select("id")
    .single();
  if (error || !org) {
    return {
      ok: false,
      error: error?.message.includes("kind")
        ? "La migration 0066 (organismes clients) n'est pas encore appliquée à la base."
        : `Création impossible : ${error?.message ?? "erreur inconnue"}`,
    };
  }

  // Le responsable devient administrateur de SON organisation : il n'a accès qu'au module OPCO.
  const invitation = await inviteUser({ orgId: org.id, email: responsableEmail, fullName: responsableNom, role: "admin" });
  if (!invitation.ok) {
    await admin.from("organizations").delete().eq("id", org.id);
    return { ok: false, error: invitation.error };
  }

  revalidatePath("/opco/organismes");
  return {
    ok: true,
    message: invitation.alreadyHadAccount
      ? `${nom} est créé. ${responsableEmail} avait déjà un compte : il est rattaché à l'organisme.`
      : `${nom} est créé. Une invitation est partie à ${responsableEmail}.`,
  };
}

const inviteSchema = z.object({
  orgId: z.string().uuid(),
  nom: z.string().trim().min(2, "Nom trop court.").max(120),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
});

// Un collègue de plus dans un organisme client (rôle coordinator : module OPCO, sans gérer l'équipe).
export async function inviterDansOrganisme(raw: z.infer<typeof inviteSchema>): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = inviteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Saisie invalide." };

  const admin = createAdminClient();
  const { data: org } = await admin.from("organizations").select("id, kind").eq("id", parsed.data.orgId).maybeSingle();
  if (!org || org.kind !== "opco_client") return { ok: false, error: "Organisme client introuvable." };

  const invitation = await inviteUser({ orgId: org.id, email: parsed.data.email, fullName: parsed.data.nom, role: "coordinator" });
  if (!invitation.ok) return { ok: false, error: invitation.error };
  revalidatePath("/opco/organismes");
  return { ok: true, message: `Invitation envoyée à ${parsed.data.email}.` };
}
