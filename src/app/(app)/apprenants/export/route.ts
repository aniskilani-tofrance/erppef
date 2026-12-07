import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { filterLearners, type ListEnrollment } from "@/lib/apprenants/liste";
import {
  buildLearnersCsv,
  learnersExportFileName,
  learnersExportTable,
  type ExportEnrollment,
  type ExportLearner,
} from "@/lib/apprenants/export";

// Liste des apprenants en tableur, avec les filtres de la page Apprenants (?q, statut, source,
// cours, parcours). Admin et coordination ; seulement l'organisme de la personne connectée.
export async function GET(request: Request) {
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();
  const p = new URL(request.url).searchParams;
  const params = {
    q: p.get("q"),
    statut: p.get("statut"),
    source: p.get("source"),
    cours: p.get("cours"),
    parcours: p.get("parcours"),
  };

  const [{ data: learners, error }, { data: enrollments, error: enrollError }] = await Promise.all([
    supabase
      .from("learners")
      .select("id, learner_no, first_name, last_name, gender, birth_date, phone, email, city, district, qpv, activity_status, level_assessed, france_travail_id, admission_status, contact_source, contact_source_detail, prescriber")
      .eq("org_id", orgId)
      .order("last_name")
      .order("first_name"),
    supabase
      .from("enrollments")
      .select("learner_id, group_id, status, enrolled_on, left_on, leave_reason, groups!inner(name, funder_id, org_id, funders:funder_id(name))")
      .eq("org_id", orgId)
      .eq("groups.org_id", orgId),
  ]);
  if (error || enrollError) return new Response("Export impossible, réessayez.", { status: 500 });

  type Row = ListEnrollment & ExportEnrollment & { funderName: string | null };
  const rows: Row[] = (enrollments ?? []).map((e) => {
    const g = e.groups as unknown as { name: string; funder_id: string | null; funders: { name: string } | null };
    return {
      learnerId: e.learner_id,
      groupId: e.group_id,
      funderId: g.funder_id,
      funderName: g.funders?.name ?? null,
      status: e.status,
      groupName: g.name,
      enrolledOn: e.enrolled_on,
      leftOn: e.left_on,
      leaveReason: e.leave_reason,
    };
  });

  const { visible, course, matched } = filterLearners(learners ?? [], rows, params);
  const current = new Map<string, string[]>();
  if (!course) {
    for (const r of rows) {
      if (r.status !== "inscrit") continue;
      current.set(r.learnerId, [...(current.get(r.learnerId) ?? []), r.groupName]);
    }
  }
  const label = course
    ? course.kind === "group"
      ? (rows.find((r) => r.groupId === course.id)?.groupName ?? null)
      : (rows.find((r) => r.funderId === course.id)?.funderName ?? null)
    : null;

  const csv = buildLearnersCsv(learnersExportTable(visible as ExportLearner[], matched, current));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${learnersExportFileName(label)}"`,
      "Cache-Control": "no-store",
    },
  });
}
