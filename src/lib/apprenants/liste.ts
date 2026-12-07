// Filtres de la liste des apprenants (page Apprenants et son export tableur) : recherche,
// statut d'admission, provenance, et — nouveau — cours suivi : un financeur (« f:<id> », ex.
// Ville de Saint-Ouen = tous les cours municipaux) ou un groupe (« g:<id> »), avec le parcours
// (en cours / sortis / tous). Fonctions pures, partagées par la page et l'export, testées sans base.

import { matchesSourceFilter, resolveProvenance, type ProvenanceInput } from "@/lib/admission/sources";
import { learnerRef } from "@/lib/refs";

export type CourseFilter = { kind: "funder" | "group"; id: string };
export type Parcours = "en_cours" | "sortis" | "tous";

export const PARCOURS_OPTIONS: { value: Parcours; label: string }[] = [
  { value: "en_cours", label: "En cours" },
  { value: "sortis", label: "Sortis (abandon ou terminé)" },
  { value: "tous", label: "En cours et sortis" },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCourseFilter(raw: string | null | undefined): CourseFilter | null {
  const m = /^([fg]):(.+)$/.exec((raw ?? "").trim());
  if (!m || !UUID.test(m[2])) return null;
  return { kind: m[1] === "f" ? "funder" : "group", id: m[2].toLowerCase() };
}

export function parseParcours(raw: string | null | undefined): Parcours {
  return raw === "sortis" || raw === "tous" ? raw : "en_cours";
}

export type ListEnrollment = {
  learnerId: string;
  groupId: string;
  funderId: string | null;
  status: string; // inscrit | abandon | termine
};

function parcoursMatches(status: string, parcours: Parcours): boolean {
  if (parcours === "en_cours") return status === "inscrit";
  if (parcours === "sortis") return status === "abandon" || status === "termine";
  return true;
}

/** Inscriptions d'un apprenant qui répondent au filtre de cours (groupe ou financeur + parcours). */
export function matchingEnrollments<E extends ListEnrollment>(
  enrollments: readonly E[],
  filter: CourseFilter,
  parcours: Parcours,
): E[] {
  return enrollments.filter(
    (e) =>
      (filter.kind === "group" ? e.groupId === filter.id : e.funderId === filter.id) &&
      parcoursMatches(e.status, parcours),
  );
}

export type ListLearner = ProvenanceInput & {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  learner_no: number | null;
  admission_status: string | null;
};

export type ListParams = {
  q?: string | null;
  statut?: string | null;
  source?: string | null;
  cours?: string | null;
  parcours?: string | null;
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Apprenants visibles avec ces filtres (ordre conservé) et, quand un cours est choisi, leurs
 * inscriptions retenues (pour l'export : une ligne par inscription).
 * « Sortis » ne retient pas quelqu'un qui suit encore un autre groupe du même financeur
 * (changement de groupe) : il n'est pas sorti du dispositif.
 */
export function filterLearners<L extends ListLearner, E extends ListEnrollment>(
  learners: readonly L[],
  enrollments: readonly E[],
  params: ListParams,
): { visible: L[]; course: CourseFilter | null; parcours: Parcours; matched: Map<string, E[]> } {
  const course = parseCourseFilter(params.cours);
  const parcours = parseParcours(params.parcours);
  const byLearner = new Map<string, E[]>();
  for (const e of enrollments) {
    const list = byLearner.get(e.learnerId) ?? [];
    list.push(e);
    byLearner.set(e.learnerId, list);
  }
  const matched = new Map<string, E[]>();
  const words = (params.q ?? "").trim().split(/\s+/).filter(Boolean).map(norm);
  const visible = learners.filter((l) => {
    if (params.statut && (l.admission_status ?? "nouveau") !== params.statut) return false;
    if (!matchesSourceFilter(resolveProvenance(l), params.source)) return false;
    if (words.length) {
      const hay = norm(`${l.first_name} ${l.last_name} ${l.phone ?? ""} ${learnerRef(l.learner_no)} a${l.learner_no ?? ""}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (course) {
      const mine = byLearner.get(l.id) ?? [];
      const hits = matchingEnrollments(mine, course, parcours);
      if (hits.length === 0) return false;
      if (parcours === "sortis" && matchingEnrollments(mine, course, "en_cours").length > 0) return false;
      matched.set(l.id, hits);
    }
    return true;
  });
  return { visible, course, parcours, matched };
}

export type CourseOption = { value: string; label: string; count: number };

/**
 * Choix du filtre « Cours » : les financeurs puis les groupes ouverts ou en attente, chacun avec
 * le nombre d'apprenants en cours (inscrits). Un financeur sans groupe en cours n'apparaît pas.
 */
export function courseOptions(
  funders: readonly { id: string; name: string }[],
  groups: readonly { id: string; name: string; funderId: string | null; status: string }[],
  enrollments: readonly ListEnrollment[],
): { funders: CourseOption[]; groups: CourseOption[] } {
  const current = enrollments.filter((e) => e.status === "inscrit");
  const uniq = (list: ListEnrollment[]) => new Set(list.map((e) => e.learnerId)).size;
  const openGroups = groups.filter((g) => g.status === "ouvert" || g.status === "en_attente");
  const funderIds = new Set(openGroups.map((g) => g.funderId).filter((id): id is string => Boolean(id)));
  return {
    funders: funders
      .filter((f) => funderIds.has(f.id))
      .map((f) => ({ value: `f:${f.id}`, label: f.name, count: uniq(current.filter((e) => e.funderId === f.id)) }))
      .sort((a, b) => a.label.localeCompare(b.label, "fr")),
    groups: openGroups
      .map((g) => ({ value: `g:${g.id}`, label: g.name, count: uniq(current.filter((e) => e.groupId === g.id)) }))
      .sort((a, b) => a.label.localeCompare(b.label, "fr")),
  };
}
