// Tableau de bord d'un financeur (Rapports → financeur → « Tableau de bord ») : la situation du
// jour de tous ses groupes (ex. Ville de Saint-Ouen = les cours municipaux) — inscrits en cours,
// places, entrées et sorties du mois et depuis la rentrée (1er septembre), effectifs mois par
// mois, motifs de sortie, public actuel, fiches à compléter pour les bilans.
// Le calcul (computeFunderDashboard) est PUR, testé sans base ; le chargement est à part.
//
// Entrées et sorties se comptent par personne et pour le financeur : passer d'un groupe à un
// autre du même financeur n'est ni une entrée ni une sortie.

import { createAdminClient } from "@/lib/supabase/admin";
import { learnerRef } from "@/lib/refs";
import { isSaintOuen } from "@/lib/geo/saint-ouen";
import { LEAVE_REASONS } from "@/lib/parcours/sortie";
import { schoolYearStart } from "@/lib/parcours/registre";
import { FICHE_CHECKS, missingOnFiche, type FicheCheck, type FicheLearner } from "@/lib/apprenants/fiche-a-completer";
import { distribute, UNKNOWN_LABEL, type Distribution } from "@/lib/reports/funder-report";

export type DashGroup = { id: string; name: string; status: string; capacity: number | null; startsOn: string };
export type DashEnrollment = {
  learnerId: string;
  groupId: string;
  status: string; // inscrit | abandon | termine
  enrolledOn: string | null; // AAAA-MM-JJ
  leftOn: string | null;
  leaveReason: string | null;
};
export type DashLearner = FicheLearner & { id: string; firstName: string; lastName: string; learnerNo: number | null };

export type FunderDashboardData = {
  funderId: string;
  funderName: string;
  today: string; // AAAA-MM-JJ, heure de Paris
  since: string; // début de l'année de formation (1er septembre)
  groups: DashGroup[];
  enrollments: DashEnrollment[];
  learners: DashLearner[];
};

export type MonthRow = { month: string; label: string; entries: number; exits: number; endCount: number };

export type FunderDashboard = {
  funderId: string;
  funderName: string;
  today: string;
  since: string;
  monthStart: string;
  totals: {
    current: number;
    capacity: number | null; // places des groupes ouverts ou en attente (null si aucune capacité saisie)
    entriesThisMonth: number;
    exitsThisMonth: number;
    entriesSince: number;
    exitsSince: number;
  };
  groups: { id: string; name: string; status: string; current: number; capacity: number | null; entriesThisMonth: number; exitsSince: number }[];
  monthly: MonthRow[];
  exitReasons: Distribution;
  levels: Distribution;
  qpv: Distribution;
  districts: Distribution;
  toComplete: { learnerId: string; name: string; ref: string; groups: string[]; missing: FicheCheck[] }[];
  missingCounts: { label: FicheCheck; count: number }[];
};

const OPEN = new Set(["ouvert", "en_attente"]);

const monthOf = (day: string) => day.slice(0, 7);
const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const nextMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** Libellé de la sortie d'une personne : motif d'abandon, ou « Parcours terminé ». */
export function exitLabel(status: string, leaveReason: string | null): string {
  if (status === "termine") return "Parcours terminé";
  const code = (leaveReason ?? "").split(" : ")[0].trim();
  if (!code) return "Motif non renseigné";
  const reason = LEAVE_REASONS.find((r) => r.code === code);
  return reason ? (reason.code === "autre" ? "Autre motif" : reason.label) : "Autre motif";
}

export function computeFunderDashboard(data: FunderDashboardData): FunderDashboard {
  const { today, since } = data;
  const monthStart = `${monthOf(today)}-01`;
  const groupById = new Map(data.groups.map((g) => [g.id, g]));
  const startOf = (e: DashEnrollment) => e.enrolledOn ?? groupById.get(e.groupId)?.startsOn ?? null;
  const isCurrent = (e: DashEnrollment) => e.status === "inscrit" && OPEN.has(groupById.get(e.groupId)?.status ?? "");

  const byLearner = new Map<string, DashEnrollment[]>();
  for (const e of data.enrollments) {
    if (!groupById.has(e.groupId)) continue;
    byLearner.set(e.learnerId, [...(byLearner.get(e.learnerId) ?? []), e]);
  }

  // Par personne : première entrée chez ce financeur, sortie (si plus aucun groupe en cours).
  type Path = { learnerId: string; firstIn: string | null; current: boolean; exit: DashEnrollment | null };
  const paths: Path[] = [...byLearner.entries()].map(([learnerId, list]) => {
    const starts = list.map(startOf).filter((d): d is string => Boolean(d)).sort();
    const current = list.some(isCurrent);
    const exits = list.filter((e) => e.status !== "inscrit" && e.leftOn).sort((a, b) => a.leftOn!.localeCompare(b.leftOn!));
    return { learnerId, firstIn: starts[0] ?? null, current, exit: current ? null : (exits.at(-1) ?? null) };
  });
  const between = (d: string | null | undefined, from: string, to: string) => Boolean(d && d >= from && d <= to);

  const currentIds = new Set(paths.filter((p) => p.current).map((p) => p.learnerId));
  const openGroups = data.groups.filter((g) => OPEN.has(g.status));
  const capacities = openGroups.map((g) => g.capacity).filter((c): c is number => c != null && c > 0);

  // Effectif à une date : inscription commencée et pas encore quittée ce jour-là.
  const activeOn = (day: string) => {
    const ids = new Set<string>();
    for (const e of data.enrollments) {
      if (!groupById.has(e.groupId)) continue;
      const start = startOf(e);
      if (!start || start > day) continue;
      const stillIn = e.leftOn ? e.leftOn > day : e.status === "inscrit";
      if (stillIn) ids.add(e.learnerId);
    }
    return ids.size;
  };

  const monthly: MonthRow[] = [];
  for (let m = monthOf(since); m <= monthOf(today); m = nextMonth(m)) {
    const end = m === monthOf(today) ? today : monthEnd(m);
    const from = `${m}-01`;
    monthly.push({
      month: m,
      label: monthLabel(m),
      entries: paths.filter((p) => between(p.firstIn, from, end) && p.firstIn! >= since).length,
      exits: paths.filter((p) => between(p.exit?.leftOn, from, end)).length,
      endCount: activeOn(end),
    });
  }

  const groups = [...data.groups]
    .filter((g) => OPEN.has(g.status) || data.enrollments.some((e) => e.groupId === g.id && between(e.leftOn, since, today)))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((g) => {
      const mine = data.enrollments.filter((e) => e.groupId === g.id);
      return {
        id: g.id,
        name: g.name,
        status: g.status,
        current: new Set(mine.filter(isCurrent).map((e) => e.learnerId)).size,
        capacity: g.capacity,
        entriesThisMonth: mine.filter((e) => between(startOf(e), monthStart, today)).length,
        exitsSince: mine.filter((e) => e.status === "abandon" && between(e.leftOn, since, today)).length,
      };
    });

  const learners = data.learners.filter((l) => currentIds.has(l.id));
  const groupNames = (id: string) =>
    (byLearner.get(id) ?? []).filter(isCurrent).map((e) => groupById.get(e.groupId)!.name).sort((a, b) => a.localeCompare(b, "fr"));

  const toComplete = learners
    .map((l) => ({
      learnerId: l.id,
      name: `${l.firstName} ${l.lastName}`.trim(),
      ref: learnerRef(l.learnerNo),
      groups: groupNames(l.id),
      missing: missingOnFiche(l, today),
    }))
    .filter((r) => r.missing.length > 0)
    .sort((a, b) => b.missing.length - a.missing.length || a.name.localeCompare(b.name, "fr"));
  const missingCounts = FICHE_CHECKS.map((label) => ({ label, count: toComplete.filter((r) => r.missing.includes(label)).length })).filter((c) => c.count > 0);

  const exited = paths.filter((p) => p.exit && between(p.exit.leftOn, since, today));

  return {
    funderId: data.funderId,
    funderName: data.funderName,
    today,
    since,
    monthStart,
    totals: {
      current: currentIds.size,
      capacity: capacities.length ? capacities.reduce((a, b) => a + b, 0) : null,
      entriesThisMonth: paths.filter((p) => between(p.firstIn, monthStart, today)).length,
      exitsThisMonth: paths.filter((p) => between(p.exit?.leftOn, monthStart, today)).length,
      entriesSince: paths.filter((p) => between(p.firstIn, since, today)).length,
      exitsSince: exited.length,
    },
    groups,
    monthly,
    exitReasons: distribute(exited, (p) => exitLabel(p.exit!.status, p.exit!.leaveReason)),
    levels: distribute(learners, (l) => l.levelAssessed?.trim() || null),
    qpv: distribute(learners, (l) => (l.qpv == null ? null : l.qpv ? "Résidents QPV" : "Hors QPV")),
    districts: distribute(learners, (l) =>
      isSaintOuen(l.city, l.postalCode) ? (l.district?.trim() || UNKNOWN_LABEL) : l.city?.trim() || l.postalCode?.trim() ? "Hors Saint-Ouen" : null,
    ),
    toComplete,
    missingCounts,
  };
}

// Charge la donnée brute. À appeler APRÈS requireRole (client service_role, org_id explicite).
export async function loadFunderDashboardData(orgId: string, funderId: string, now: Date = new Date()): Promise<FunderDashboardData | null> {
  const supabase = createAdminClient();
  const today = now.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const since = schoolYearStart(now);

  const { data: funder } = await supabase.from("funders").select("name").eq("id", funderId).eq("org_id", orgId).single();
  if (!funder) return null;

  // Groupes du financeur en cours ou terminés depuis la rentrée (les annulés ne comptent pas)
  const { data: groups } = await supabase
    .from("groups")
    .select("id, name, status, capacity, starts_on")
    .eq("org_id", orgId)
    .eq("funder_id", funderId)
    .neq("status", "annule")
    .or(`ends_on.gte.${since},ends_on.is.null,status.in.(ouvert,en_attente)`);
  const groupIds = (groups ?? []).map((g) => g.id);

  const { data: enrollments } = groupIds.length
    ? await supabase
        .from("enrollments")
        .select("learner_id, group_id, status, enrolled_on, left_on, leave_reason")
        .eq("org_id", orgId)
        .in("group_id", groupIds)
    : { data: [] };
  const learnerIds = [...new Set((enrollments ?? []).map((e) => e.learner_id))];
  const { data: learners } = learnerIds.length
    ? await supabase
        .from("learners")
        .select("id, first_name, last_name, learner_no, gender, birth_date, phone, email, city, postal_code, district, qpv, activity_status, level_assessed")
        .eq("org_id", orgId)
        .in("id", learnerIds)
    : { data: [] };

  return {
    funderId,
    funderName: funder.name,
    today,
    since,
    groups: (groups ?? []).map((g) => ({ id: g.id, name: g.name, status: g.status, capacity: g.capacity, startsOn: g.starts_on })),
    enrollments: (enrollments ?? []).map((e) => ({
      learnerId: e.learner_id,
      groupId: e.group_id,
      status: e.status,
      enrolledOn: e.enrolled_on,
      leftOn: e.left_on,
      leaveReason: e.leave_reason,
    })),
    learners: (learners ?? []).map((l) => ({
      id: l.id,
      firstName: l.first_name,
      lastName: l.last_name,
      learnerNo: l.learner_no ?? null,
      gender: l.gender,
      birthDate: l.birth_date,
      phone: l.phone,
      email: l.email,
      city: l.city,
      postalCode: l.postal_code,
      district: l.district ?? null,
      qpv: l.qpv,
      activityStatus: l.activity_status,
      levelAssessed: l.level_assessed,
    })),
  };
}
