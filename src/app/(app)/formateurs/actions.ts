"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { translatePgError } from "@/lib/pg-errors";
import { inviteUser } from "@/lib/invitations";
import { teamEntryStatus } from "@/lib/conges/rules";
import { notifyAbsenceToValidate } from "@/lib/conges/notify";

const trainerSchema = z.object({
  id: z.string().uuid().optional(),
  photoUrl: z.string().url().nullable(),
  firstName: z.string().min(1),
  lastName: z.string(),
  email: z.string().email().nullable(),
  phone: z.string().nullable(),
  contractType: z.enum(["salarie", "vacataire", "prestataire", "stagiaire", "benevole"]),
  internshipSchool: z.string().max(200).nullable().optional(),
  internshipEndsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  hourlyCost: z.number().min(0), // 0 = bénévole ou stagiaire non gratifié
  weeklyHoursMax: z.number().positive(),
  priority: z.number().int().min(1),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  isActive: z.boolean(),
});

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
export type TrainerUpsertResult =
  | { ok: true; invitation: "envoyee" | "compte_existant" | "sans_email" | "echec" }
  | { ok: false; error: string };

export async function upsertTrainer(raw: z.infer<typeof trainerSchema>): Promise<TrainerUpsertResult> {
  const parsed = trainerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const row = {
    org_id: orgId,
    photo_url: d.photoUrl,
    first_name: d.firstName,
    last_name: d.lastName,
    email: d.email,
    phone: d.phone,
    contract_type: d.contractType,
    // Stage : établissement et date de fin (vides pour les autres contrats)
    internship_school: d.contractType === "stagiaire" ? d.internshipSchool?.trim() || null : null,
    internship_ends_on: d.contractType === "stagiaire" ? d.internshipEndsOn || null : null,
    hourly_cost: d.contractType === "benevole" ? 0 : d.hourlyCost, // un bénévole n'est jamais rémunéré
    weekly_hours_max: d.weeklyHoursMax,
    priority: d.priority,
    ...(d.color !== undefined ? { color: d.color } : {}),
    skills: d.skills,
    languages: d.languages,
    is_active: d.isActive,
  };

  let trainerId = d.id ?? null;
  if (d.id) {
    const { error } = await supabase.from("trainers").update(row).eq("id", d.id);
    if (error) return { ok: false, error: translatePgError(error) };
  } else {
    const { data: created, error } = await supabase.from("trainers").insert(row).select("id").single();
    if (error) return { ok: false, error: translatePgError(error) };
    trainerId = created.id;
  }

  // Nouveau formateur avec email → compte d'accès invité automatiquement (rôle formateur).
  let invitation: Extract<TrainerUpsertResult, { ok: true }>["invitation"] = "sans_email";
  if (!d.id && d.email && trainerId) {
    const invite = await inviteUser({
      orgId,
      email: d.email,
      fullName: `${d.firstName} ${d.lastName}`.trim(),
      role: "trainer",
      trainerId,
    });
    invitation = invite.ok ? (invite.alreadyHadAccount ? "compte_existant" : "envoyee") : "echec";
  }

  revalidatePath("/formateurs");
  return { ok: true, invitation };
}

// (Ré)invitation d'un formateur existant depuis sa fiche.
export async function inviteTrainerAccount(trainerId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(trainerId).success) return { ok: false, error: "Formateur invalide" };

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const admin = createAdminClient();

  const { data: trainer } = await admin
    .from("trainers")
    .select("id, first_name, last_name, email")
    .eq("id", trainerId)
    .eq("org_id", orgId)
    .single();
  if (!trainer) return { ok: false, error: "Formateur introuvable" };
  if (!trainer.email) return { ok: false, error: "Renseignez d'abord l'email sur la fiche du formateur." };

  const result = await inviteUser({
    orgId,
    email: trainer.email,
    fullName: `${trainer.first_name} ${trainer.last_name ?? ""}`.trim(),
    role: "trainer",
    trainerId: trainer.id,
  });
  if (!result.ok) return result;

  revalidatePath(`/formateurs/${trainerId}`);
  return { ok: true };
}

const documentSchema = z.object({
  trainerId: z.string().uuid(),
  label: z.string().min(1),
  filePath: z.string().min(1).startsWith("formateurs/"),
});

// Référence un document (CV, diplôme…) déjà uploadé dans le bucket privé « documents ».
export async function addTrainerDocument(raw: z.infer<typeof documentSchema>): Promise<ActionResult> {
  const parsed = documentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error } = await supabase.from("trainer_documents").insert({
    org_id: orgId,
    trainer_id: d.trainerId,
    label: d.label,
    file_path: d.filePath,
  });
  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath(`/formateurs/${d.trainerId}`);
  return { ok: true };
}

export async function deleteTrainerDocument(id: string, trainerId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Document invalide" };

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from("trainer_documents")
    .select("file_path")
    .eq("id", id)
    .eq("org_id", orgId)
    .single();
  if (!doc) return { ok: false, error: "Document introuvable" };

  const { error } = await supabase.from("trainer_documents").delete().eq("id", id);
  if (error) return { ok: false, error: translatePgError(error) };
  await createAdminClient().storage.from("documents").remove([doc.file_path]);

  revalidatePath(`/formateurs/${trainerId}`);
  return { ok: true };
}

const availabilitySchema = z.object({
  trainerId: z.string().uuid(),
  slots: z.array(
    z.object({
      weekday: z.number().int().min(1).max(7),
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  ),
});

// Remplace l'ensemble des disponibilités récurrentes du formateur.
export async function setAvailabilities(raw: z.infer<typeof availabilitySchema>): Promise<ActionResult> {
  const parsed = availabilitySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error: delError } = await supabase
    .from("trainer_availabilities")
    .delete()
    .eq("trainer_id", d.trainerId);
  if (delError) return { ok: false, error: translatePgError(delError) };

  if (d.slots.length > 0) {
    const { error } = await supabase.from("trainer_availabilities").insert(
      d.slots.map((s) => ({
        org_id: orgId,
        trainer_id: d.trainerId,
        weekday: s.weekday,
        start_time: s.start,
        end_time: s.end,
      })),
    );
    if (error) return { ok: false, error: translatePgError(error) };
  }

  revalidatePath(`/formateurs/${d.trainerId}`);
  return { ok: true };
}

const absenceSchema = z.object({
  trainerId: z.string().uuid(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["conge", "maladie", "formation", "autre"]),
  note: z.string().nullable(),
});

export async function addAbsence(raw: z.infer<typeof absenceSchema>): Promise<ActionResult> {
  const parsed = absenceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId, role, userId } = await requireRole(["admin", "coordinator", "trainer"]);
  const supabase = await createClient();
  // Congé, maladie, formation : validés par la direction seulement (saisie admin = validée)
  const status = teamEntryStatus(d.kind, role);
  const now = new Date().toISOString();

  const { error } = await supabase.from("trainer_absences").insert({
    org_id: orgId,
    trainer_id: d.trainerId,
    starts_on: d.startsOn,
    ends_on: d.endsOn,
    kind: d.kind,
    note: d.note,
    status,
    requested_by: status === "en_attente" ? userId : null,
    decided_by: role === "admin" ? userId : null,
    decided_at: role === "admin" ? now : null,
  });

  if (error) return { ok: false, error: translatePgError(error) };
  if (status === "en_attente") {
    const admin = createAdminClient();
    const [{ data: t }, { data: me }] = await Promise.all([
      admin.from("trainers").select("first_name, last_name").eq("id", d.trainerId).maybeSingle(),
      admin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    ]);
    await notifyAbsenceToValidate(orgId, {
      trainerId: d.trainerId,
      trainerName: t ? `${t.first_name} ${t.last_name}`.trim() : "Formateur",
      startsOn: d.startsOn,
      endsOn: d.endsOn,
      kind: d.kind,
      enteredBy: (me?.full_name as string | null) ?? null,
    });
  }
  revalidatePath(`/formateurs/${d.trainerId}`);
  revalidatePath("/conges");
  return { ok: true, message: status === "en_attente" ? "Absence enregistrée « À valider » : la direction est prévenue." : "Absence enregistrée." };
}

export async function deleteAbsence(id: string, trainerId: string): Promise<ActionResult> {
  await requireRole(["admin", "coordinator", "trainer"]);
  const supabase = await createClient();
  const { error } = await supabase.from("trainer_absences").delete().eq("id", id);
  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath(`/formateurs/${trainerId}`);
  return { ok: true };
}

// Suppression DÉFINITIVE d'un formateur : possible seulement s'il n'est référencé par
// aucune séance ni aucun groupe (l'historique sert aux coûts et au registre d'assiduité).
// Sinon, la désactivation est la bonne opération : il disparaît du moteur et des listes.
export async function deleteTrainer(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Formateur invalide" };
  const { orgId } = await requireRole(["admin"]);
  const supabase = await createClient();

  const [{ count: sessionCount }, { count: groupCount }] = await Promise.all([
    supabase.from("sessions").select("id", { count: "exact", head: true }).eq("trainer_id", id),
    supabase.from("groups").select("id", { count: "exact", head: true }).eq("trainer_id", id),
  ]);
  if ((sessionCount ?? 0) > 0 || (groupCount ?? 0) > 0) {
    return {
      ok: false,
      error: `Suppression impossible : ce formateur est référencé par ${groupCount ?? 0} groupe(s) et ${sessionCount ?? 0} séance(s). Désactivez-le à la place pour préserver l'historique.`,
    };
  }

  const { error } = await supabase.from("trainers").delete().eq("id", id).eq("org_id", orgId);
  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath("/formateurs");
  return { ok: true };
}

export async function deactivateTrainer(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Formateur invalide" };
  const { orgId } = await requireRole(["admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("trainers")
    .update({ is_active: false })
    .eq("id", id)
    .eq("org_id", orgId);
  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath("/formateurs");
  revalidatePath(`/formateurs/${id}`);
  return { ok: true };
}
