"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LEAVE_REASON_CODES, formatLeaveReason } from "@/lib/parcours/sortie";
import { birthDateLooksWrong } from "@/lib/apprenants/fiche-a-completer";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { translatePgError } from "@/lib/pg-errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { DOCUMENT_KINDS, learnerDocumentsPrefix, type LearnerDocumentKind } from "@/lib/dossier/documents";
import { ADMISSION_STATUS_CODES } from "@/lib/admission/status";
import { CONTACT_SOURCES, LEVELS } from "@/lib/referentiels";

const CONTACT_SOURCE_CODES = CONTACT_SOURCES.map((s) => s.code) as [
  (typeof CONTACT_SOURCES)[number]["code"],
  ...(typeof CONTACT_SOURCES)[number]["code"][],
];

export type ActionResult = { ok: true } | { ok: false; error: string };

// Inscription dans un groupe = fin du parcours d'admission : statut « inscrit » (définitif).
async function markEnrolled(learnerIds: string[]): Promise<void> {
  if (!learnerIds.length) return;
  const supabase = await createClient();
  await supabase.from("learners").update({ admission_status: "inscrit" }).in("id", learnerIds);
}

// Crée un test de positionnement en attente pour l'apprenant (tolérant si la
// table n'est pas encore migrée : la création d'apprenant ne doit jamais échouer).
async function createTestFor(orgId: string, learnerIds: string[]): Promise<void> {
  if (!learnerIds.length) return;
  const supabase = await createClient();
  await supabase
    .from("placement_tests")
    .insert(learnerIds.map((id) => ({ org_id: orgId, learner_id: id })))
    .then(() => undefined, () => undefined);
}

const learnerSchema = z.object({
  id: z.string().uuid().optional(),
  photoUrl: z.string().url().nullable(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  firstLanguage: z.string().nullable(),
  levelAssessed: z.string().nullable(),
  franceTravailId: z.string().nullable(),
  notes: z.string().nullable(),
  // Typologie (bilans financeurs) — tout optionnel, saisie progressive.
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  gender: z.enum(["femme", "homme", "autre"]).nullable(),
  nationality: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  postalCode: z.string().nullable(),
  district: z.string().nullable(),
  qpv: z.boolean().nullable(),
  activityStatus: z
    .enum(["demandeur_emploi", "rsa", "salarie", "scolaire_etudiant", "inactif_autre"])
    .nullable(),
  rqth: z.boolean().nullable(),
  educationLevel: z.enum(["non_scolarise", "primaire", "secondaire", "superieur"]).nullable(),
  prescriber: z.string().nullable(),
  // Analyse du besoin à l'entrée (Qualiopi ind. 4)
  entryGoal: z
    .enum(["acces_emploi", "formation_qualifiante", "autonomie", "naturalisation", "examen_certification", "autre"])
    .nullable(),
  entryNeed: z.string().nullable(),
  entryInterviewOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  // Canal par lequel la personne nous a contactés (+ précision libre)
  contactSource: z.enum(CONTACT_SOURCE_CODES).nullable().optional(),
  contactSourceDetail: z.string().nullable().optional(),
  // Parcours d'admission + entretien oral d'entrée
  admissionStatus: z.enum(ADMISSION_STATUS_CODES).optional(),
  whatsappGroupConsent: z.boolean().nullable().optional(),
  oralTestOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  oralTestLevel: z.enum(LEVELS).nullable().optional(),
  oralTestEvaluator: z.string().nullable().optional(),
  oralTestComment: z.string().nullable().optional(),
  // Flux « créer et inscrire » : à la création, inscrit directement dans ce groupe.
  enrollGroupId: z.string().uuid().nullable(),
});

export async function upsertLearner(raw: z.infer<typeof learnerSchema>): Promise<ActionResult> {
  const parsed = learnerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;
  // Année mal tapée (« 0008 », « 2026 ») : fausserait l'âge dans les bilans des financeurs.
  if (birthDateLooksWrong(d.birthDate, new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }))) {
    return { ok: false, error: "Date de naissance invraisemblable : vérifiez l'année (ex. 1985)." };
  }

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const row = {
    org_id: orgId,
    photo_url: d.photoUrl,
    first_name: d.firstName,
    last_name: d.lastName,
    phone: d.phone,
    email: d.email,
    first_language: d.firstLanguage,
    level_assessed: d.levelAssessed,
    france_travail_id: d.franceTravailId,
    notes: d.notes,
    birth_date: d.birthDate,
    gender: d.gender,
    nationality: d.nationality,
    address: d.address,
    city: d.city,
    postal_code: d.postalCode,
    district: d.district,
    qpv: d.qpv,
    activity_status: d.activityStatus,
    rqth: d.rqth,
    education_level: d.educationLevel,
    prescriber: d.prescriber,
    entry_goal: d.entryGoal,
    entry_need: d.entryNeed,
    entry_interview_on: d.entryInterviewOn,
    ...(d.contactSource !== undefined ? { contact_source: d.contactSource } : {}),
    ...(d.contactSourceDetail !== undefined ? { contact_source_detail: d.contactSourceDetail?.trim() || null } : {}),
    ...(d.admissionStatus ? { admission_status: d.enrollGroupId ? "inscrit" : d.admissionStatus } : {}),
    ...(d.whatsappGroupConsent !== undefined ? { whatsapp_group_consent: d.whatsappGroupConsent } : {}),
    ...(d.oralTestOn !== undefined ? { oral_test_on: d.oralTestOn } : {}),
    ...(d.oralTestLevel !== undefined ? { oral_test_level: d.oralTestLevel } : {}),
    ...(d.oralTestEvaluator !== undefined ? { oral_test_evaluator: d.oralTestEvaluator?.trim() || null } : {}),
    ...(d.oralTestComment !== undefined ? { oral_test_comment: d.oralTestComment?.trim() || null } : {}),
  };

  if (d.id) {
    const { error } = await supabase.from("learners").update(row).eq("id", d.id);
    if (error) return { ok: false, error: translatePgError(error) };
  } else {
    const { data: created, error } = await supabase.from("learners").insert(row).select("id").single();
    if (error) return { ok: false, error: translatePgError(error) };

    // Pas de niveau connu → test de positionnement généré automatiquement.
    if (!d.levelAssessed) await createTestFor(orgId, [created.id]);

    if (d.enrollGroupId) {
      const { error: enrollError } = await supabase
        .from("enrollments")
        .insert({ org_id: orgId, group_id: d.enrollGroupId, learner_id: created.id });
      if (enrollError) {
        return { ok: false, error: `Apprenant créé, mais inscription impossible : ${translatePgError(enrollError)}` };
      }
      await markEnrolled([created.id]);
    }
  }

  revalidatePath("/apprenants");
  if (d.enrollGroupId) revalidatePath(`/groupes/${d.enrollGroupId}`);
  return { ok: true };
}

const importSchema = z.object({
  rows: z
    .array(
      z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        phone: z.string().nullable(),
        email: z.string().nullable(),
        firstLanguage: z.string().nullable(),
        levelAssessed: z.string().nullable(),
        // Typologie optionnelle (mêmes codes que la fiche apprenant)
        birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        gender: z.enum(["femme", "homme", "autre"]).nullable().optional(),
        address: z.string().nullable().optional(),
        city: z.string().nullable().optional(),
        postalCode: z.string().nullable().optional(),
        activityStatus: z
          .enum(["demandeur_emploi", "rsa", "salarie", "scolaire_etudiant", "inactif_autre"])
          .nullable()
          .optional(),
        qpv: z.boolean().nullable().optional(),
        rqth: z.boolean().nullable().optional(),
        educationLevel: z.enum(["non_scolarise", "primaire", "secondaire", "superieur"]).nullable().optional(),
        prescriber: z.string().nullable().optional(),
        district: z.string().nullable().optional(),
        entryGoal: z
          .enum(["acces_emploi", "formation_qualifiante", "autonomie", "naturalisation", "examen_certification", "autre"])
          .nullable()
          .optional(),
        entryNeed: z.string().nullable().optional(),
        contactSource: z.enum(CONTACT_SOURCE_CODES).nullable().optional(),
        contactSourceDetail: z.string().nullable().optional(),
      }),
    )
    .min(1)
    .max(200),
  enrollGroupId: z.string().uuid().nullable(),
});

export type ImportResult = { ok: true; imported: number; enrolled: number } | { ok: false; error: string };

// Import en lot (rentrée de cohorte) : création des apprenants + inscription
// optionnelle dans un groupe, en une passe.
export async function importLearners(raw: z.infer<typeof importSchema>): Promise<ImportResult> {
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Lignes invalides (prénom et nom obligatoires)" };
  const d = parsed.data;

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  // QPV automatique : géocodage BAN + périmètres ANCT embarqués (best-effort, ~8 s max)
  const { enrichRowsWithQpv } = await import("@/lib/geo/enrich-qpv");
  await enrichRowsWithQpv(d.rows as Parameters<typeof enrichRowsWithQpv>[0]).catch(() => 0);

  const { data: created, error } = await supabase
    .from("learners")
    .insert(
      d.rows.map((r) => ({
        org_id: orgId,
        first_name: r.firstName,
        last_name: r.lastName,
        phone: r.phone,
        email: r.email,
        first_language: r.firstLanguage,
        level_assessed: r.levelAssessed,
        birth_date: r.birthDate ?? null,
        gender: r.gender ?? null,
        address: r.address ?? null,
        city: r.city ?? null,
        postal_code: r.postalCode ?? null,
        activity_status: r.activityStatus ?? null,
        qpv: r.qpv ?? null,
        rqth: r.rqth ?? null,
        education_level: r.educationLevel ?? null,
        prescriber: r.prescriber ?? null,
        district: r.district ?? null,
        entry_goal: r.entryGoal ?? null,
        entry_need: r.entryNeed ?? null,
        contact_source: r.contactSource ?? null,
        contact_source_detail: r.contactSourceDetail ?? null,
      })),
    )
    .select("id");
  if (error) return { ok: false, error: translatePgError(error) };

  const withoutLevel = (created ?? [])
    .filter((_, i) => !d.rows[i].levelAssessed)
    .map((c) => c.id);
  await createTestFor(orgId, withoutLevel);

  let enrolled = 0;
  if (d.enrollGroupId && created?.length) {
    const { error: enrollError } = await supabase.from("enrollments").insert(
      created.map((c) => ({ org_id: orgId, group_id: d.enrollGroupId!, learner_id: c.id })),
    );
    if (enrollError) {
      return { ok: false, error: `${created.length} apprenants créés, mais inscription impossible : ${translatePgError(enrollError)}` };
    }
    enrolled = created.length;
    await markEnrolled(created.map((c) => c.id));
  }

  revalidatePath("/apprenants");
  if (d.enrollGroupId) revalidatePath(`/groupes/${d.enrollGroupId}`);
  return { ok: true, imported: created?.length ?? 0, enrolled };
}

// (Re)génère un lien de test pour un apprenant (nouveau jeton, nouvelle tentative).
export async function createPlacementTest(learnerId: string): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  if (!z.string().uuid().safeParse(learnerId).success) return { ok: false, error: "Apprenant invalide" };

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("placement_tests")
    .insert({ org_id: orgId, learner_id: learnerId })
    .select("token")
    .single();
  if (error) return { ok: false, error: translatePgError(error) };

  revalidatePath("/apprenants");
  return { ok: true, token: data.token };
}

const enrollSchema = z.object({
  groupId: z.string().uuid(),
  learnerId: z.string().uuid(),
});

export async function enrollLearner(raw: z.infer<typeof enrollSchema>): Promise<ActionResult> {
  const parsed = enrollSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error } = await supabase.from("enrollments").insert({
    org_id: orgId,
    group_id: parsed.data.groupId,
    learner_id: parsed.data.learnerId,
  });

  if (error) return { ok: false, error: translatePgError(error) };
  await markEnrolled([parsed.data.learnerId]);
  revalidatePath(`/groupes/${parsed.data.groupId}`);
  revalidatePath("/apprenants");
  return { ok: true };
}

const qpvSchema = z.object({
  address: z.string().min(3),
  city: z.string(),
  postalCode: z.string(),
});

export type QpvResult =
  | { ok: true; qpv: boolean; qpvName: string | null; matchedAddress: string }
  | { ok: false; error: string };

// Détection QPV : géocodage BAN + périmètres officiels ANCT embarqués (lib/geo/qpv).
export async function detectQpv(raw: z.infer<typeof qpvSchema>): Promise<QpvResult> {
  const parsed = qpvSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Renseignez d'abord l'adresse (rue + commune)." };

  await requireRole(["admin", "coordinator"]);
  const { lookupQpv } = await import("@/lib/geo/qpv");
  return lookupQpv(parsed.data.address, parsed.data.city, parsed.data.postalCode);
}

const enrollmentStatusSchema = z.object({
  enrollmentId: z.string().uuid(),
  status: z.enum(["inscrit", "abandon", "termine"]),
  leftOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  leaveReason: z.enum(LEAVE_REASON_CODES).nullable(),
  leaveDetail: z.string().max(200).nullable().optional(),
});

// Sortie de parcours (abandon/terminé) : changement de statut DATÉ, jamais une
// suppression — les bilans financeurs comptent les sorties. Repasser en « inscrit »
// efface la date et le motif. Un abandon exige un motif (preuve Qualiopi des ruptures de
// parcours) ; « Autre » exige une précision.
export async function updateEnrollmentStatus(
  raw: z.infer<typeof enrollmentStatusSchema>,
): Promise<ActionResult> {
  const parsed = enrollmentStatusSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;
  const leaveReason = d.status === "abandon" && d.leaveReason ? formatLeaveReason(d.leaveReason, d.leaveDetail) : null;
  if (d.status === "abandon" && !leaveReason) {
    return { ok: false, error: d.leaveReason === "autre" ? "Précisez le motif de l'abandon en une ligne." : "Choisissez le motif de l'abandon." };
  }

  await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error } = await supabase
    .from("enrollments")
    .update({
      status: d.status,
      left_on: d.status === "inscrit" ? null : (d.leftOn ?? new Date().toISOString().slice(0, 10)),
      leave_reason: leaveReason,
    })
    .eq("id", d.enrollmentId);

  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath("/groupes", "layout");
  revalidatePath("/apprenants");
  return { ok: true };
}

export async function unenrollLearner(enrollmentId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(enrollmentId).success) return { ok: false, error: "Identifiant invalide" };

  await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error } = await supabase.from("enrollments").delete().eq("id", enrollmentId);

  if (error) return { ok: false, error: translatePgError(error) };
  revalidatePath("/groupes", "layout");
  revalidatePath("/apprenants");
  return { ok: true };
}

// Suppression définitive d'un apprenant : uniquement s'il n'a jamais été inscrit dans
// un groupe (aucune inscription, quel que soit son statut) ni émargé — sinon on détruirait
// l'historique qui sert aux bilans financeurs et aux preuves Qualiopi. Un apprenant
// inscrit se retire d'abord du groupe (fiche groupe), puis devient supprimable.
const DELETE_BLOCKED =
  "Suppression impossible : cet apprenant est ou a été inscrit dans un groupe. Retirez-le du groupe depuis la fiche du groupe, ou marquez sa sortie de parcours pour conserver l'historique.";

async function deleteOneLearner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orgId: string,
  id: string,
): Promise<{ ok: true; name: string } | { ok: false; name: string | null; error: string }> {
  const [{ count: enrollmentCount }, { count: attendanceCount }, { data: learner }] = await Promise.all([
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("learner_id", id),
    supabase.from("attendances").select("id", { count: "exact", head: true }).eq("learner_id", id),
    supabase.from("learners").select("first_name, last_name, photo_url").eq("id", id).eq("org_id", orgId).single(),
  ]);
  if (!learner) return { ok: false, name: null, error: "Apprenant introuvable" };
  const name = `${learner.first_name} ${learner.last_name}`;
  if ((enrollmentCount ?? 0) > 0 || (attendanceCount ?? 0) > 0) return { ok: false, name, error: DELETE_BLOCKED };

  // Le test de positionnement éventuel est supprimé en cascade (FK on delete cascade).
  const { error } = await supabase.from("learners").delete().eq("id", id).eq("org_id", orgId);
  if (error) return { ok: false, name, error: translatePgError(error) };

  // Pièces du dossier administratif (bucket privé « dossiers ») : les lignes partent en
  // cascade, les fichiers se nettoient ici (RGPD : rien ne doit survivre à la fiche).
  await removeLearnerDossierFiles(orgId, id);

  // Photo du bucket public « photos » : nettoyage best-effort (chemin après /photos/).
  const photoPath = learner.photo_url?.split("/storage/v1/object/public/photos/")[1];
  if (photoPath) await supabase.storage.from("photos").remove([decodeURIComponent(photoPath)]).catch(() => undefined);
  return { ok: true, name };
}

async function removeLearnerDossierFiles(orgId: string, learnerId: string): Promise<void> {
  try {
    const storage = createAdminClient().storage.from("dossiers");
    const prefix = learnerDocumentsPrefix(orgId, learnerId);
    const { data } = await storage.list(prefix, { limit: 200 });
    if (data?.length) await storage.remove(data.map((o) => `${prefix}/${o.name}`));
  } catch {
    // Nettoyage best-effort : la fiche est déjà supprimée.
  }
}

// ───────────────── Dossier administratif (pièces scannées / déposées) ─────────────────

export type LearnerDocumentRow = {
  id: string;
  kind: LearnerDocumentKind;
  label: string;
  filePath: string;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
  signedUrl: string | null; // lien de consultation temporaire (1 h)
};

export type LearnerDocumentsResult =
  | { ok: true; orgId: string; documents: LearnerDocumentRow[] }
  | { ok: false; error: string };

// Pièces d'un apprenant avec liens signés : appelé à l'ouverture de la fiche (jamais
// en masse sur la liste, pour ne pas signer des centaines d'URL).
export async function listLearnerDocuments(learnerId: string): Promise<LearnerDocumentsResult> {
  if (!z.string().uuid().safeParse(learnerId).success) return { ok: false, error: "Apprenant invalide" };
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("learner_documents")
    .select("id, kind, label, file_path, mime_type, size_bytes, created_at")
    .eq("learner_id", learnerId)
    .eq("org_id", orgId)
    .order("created_at");
  if (error) return { ok: false, error: translatePgError(error) };

  const documents = await Promise.all(
    (data ?? []).map(async (d) => {
      const { data: signed } = await supabase.storage.from("dossiers").createSignedUrl(d.file_path, 3600);
      return {
        id: d.id,
        kind: d.kind as LearnerDocumentKind,
        label: d.label,
        filePath: d.file_path,
        mimeType: d.mime_type,
        sizeBytes: d.size_bytes,
        createdAt: d.created_at,
        signedUrl: signed?.signedUrl ?? null,
      };
    }),
  );
  return { ok: true, orgId, documents };
}

const addDocumentSchema = z.object({
  learnerId: z.string().uuid(),
  kind: z.enum(DOCUMENT_KINDS as [LearnerDocumentKind, ...LearnerDocumentKind[]]),
  label: z.string().min(1).max(120),
  filePath: z.string().min(1).max(300),
  mimeType: z.string().max(100).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
});

// Référence une pièce déjà uploadée par le navigateur dans le bucket privé « dossiers ».
// Recto, verso et justificatif sont des emplacements uniques : une nouvelle pièce remplace
// l'ancienne (ligne et fichier). « Autre » s'empile.
export async function addLearnerDocument(raw: z.infer<typeof addDocumentSchema>): Promise<ActionResult> {
  const parsed = addDocumentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId, userId } = await requireRole(["admin", "coordinator"]);
  if (!d.filePath.startsWith(`${learnerDocumentsPrefix(orgId, d.learnerId)}/`)) {
    return { ok: false, error: "Chemin de fichier invalide" };
  }
  const supabase = await createClient();
  const storage = createAdminClient().storage.from("dossiers");

  if (d.kind !== "autre") {
    const { data: previous } = await supabase
      .from("learner_documents")
      .select("id, file_path")
      .eq("learner_id", d.learnerId)
      .eq("org_id", orgId)
      .eq("kind", d.kind);
    for (const p of previous ?? []) {
      await supabase.from("learner_documents").delete().eq("id", p.id);
      await storage.remove([p.file_path]).catch(() => undefined);
    }
  }

  const { error } = await supabase.from("learner_documents").insert({
    org_id: orgId,
    learner_id: d.learnerId,
    kind: d.kind,
    label: d.label,
    file_path: d.filePath,
    mime_type: d.mimeType ?? null,
    size_bytes: d.sizeBytes ?? null,
    uploaded_by: userId,
  });
  if (error) {
    await storage.remove([d.filePath]).catch(() => undefined);
    return { ok: false, error: translatePgError(error) };
  }
  revalidatePath("/apprenants");
  return { ok: true };
}

export async function deleteLearnerDocument(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Document invalide" };
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from("learner_documents")
    .select("file_path")
    .eq("id", id)
    .eq("org_id", orgId)
    .single();
  if (!doc) return { ok: false, error: "Document introuvable" };

  const { error } = await supabase.from("learner_documents").delete().eq("id", id);
  if (error) return { ok: false, error: translatePgError(error) };
  await createAdminClient().storage.from("dossiers").remove([doc.file_path]).catch(() => undefined);
  revalidatePath("/apprenants");
  return { ok: true };
}

export async function deleteLearner(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Apprenant invalide" };
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const result = await deleteOneLearner(supabase, orgId, id);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/apprenants");
  return { ok: true };
}

export type BulkDeleteResult =
  | { ok: true; deleted: number; blocked: string[] }
  | { ok: false; error: string };

// Suppression en lot (cases à cocher de la liste) : chaque apprenant passe par les
// mêmes garde-fous ; ceux qui sont inscrits/émargés sont simplement listés comme
// « non supprimés », les autres sont effacés.
export async function deleteLearners(ids: string[]): Promise<BulkDeleteResult> {
  const parsed = z.array(z.string().uuid()).min(1).max(200).safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Sélection invalide" };
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  let deleted = 0;
  const blocked: string[] = [];
  for (const id of parsed.data) {
    const result = await deleteOneLearner(supabase, orgId, id);
    if (result.ok) deleted += 1;
    else blocked.push(result.name ?? "apprenant introuvable");
  }
  revalidatePath("/apprenants");
  return { ok: true, deleted, blocked };
}

const bulkEnrollSchema = z.object({
  groupId: z.string().uuid(),
  learnerIds: z.array(z.string().uuid()).min(1).max(200),
});

export type BulkEnrollResult = { ok: true; enrolled: number } | { ok: false; error: string };

// Inscription en lot depuis le sélecteur filtré de la fiche groupe.
export async function enrollLearners(raw: z.infer<typeof bulkEnrollSchema>): Promise<BulkEnrollResult> {
  const parsed = bulkEnrollSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Données invalides" };
  const d = parsed.data;

  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { error } = await supabase.from("enrollments").insert(
    d.learnerIds.map((learnerId) => ({ org_id: orgId, group_id: d.groupId, learner_id: learnerId })),
  );
  if (error) return { ok: false, error: translatePgError(error) };
  await markEnrolled(d.learnerIds);

  revalidatePath(`/groupes/${d.groupId}`);
  revalidatePath("/apprenants");
  return { ok: true, enrolled: d.learnerIds.length };
}

// Synchronisation manuelle du fichier Drive partagé (le cron tourne chaque nuit).
export async function syncFromDrive(): Promise<{ ok: boolean; message: string }> {
  await requireRole(["admin", "coordinator"]);
  const { syncLearnersFromDrive } = await import("@/lib/drive-sync");
  const result = await syncLearnersFromDrive();
  if (result.ok && result.added > 0) revalidatePath("/apprenants");
  return { ok: result.ok, message: result.message };
}
