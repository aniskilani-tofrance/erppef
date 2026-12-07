import { describe, expect, it } from "vitest";
import {
  computeFunderDashboard,
  exitLabel,
  monthLabel,
  type DashEnrollment,
  type DashLearner,
  type FunderDashboardData,
} from "@/lib/reports/funder-dashboard";

const person = (id: string, over: Partial<DashLearner> = {}): DashLearner => ({
  id,
  firstName: `Prénom${id}`,
  lastName: "Exemple",
  learnerNo: Number(id),
  gender: "femme",
  birthDate: "1985-04-26",
  phone: "0600000000",
  email: null,
  city: "Saint-Ouen",
  postalCode: "93400",
  district: "Les Docks",
  qpv: false,
  activityStatus: "salarie",
  levelAssessed: "A1",
  ...over,
});
const enr = (learnerId: string, groupId: string, status: string, enrolledOn: string, leftOn: string | null = null, leaveReason: string | null = null): DashEnrollment => ({
  learnerId, groupId, status, enrolledOn, leftOn, leaveReason,
});

function data(over: Partial<FunderDashboardData> = {}): FunderDashboardData {
  return {
    funderId: "ville",
    funderName: "Ville (test)",
    today: "2026-12-07",
    since: "2026-09-01",
    groups: [
      { id: "a1", name: "Groupe A1", status: "ouvert", capacity: 15, startsOn: "2026-10-04" },
      { id: "a2", name: "Groupe A2", status: "ouvert", capacity: 12, startsOn: "2026-10-04" },
    ],
    enrollments: [
      enr("1", "a1", "inscrit", "2026-10-04"),
      enr("2", "a1", "inscrit", "2026-12-02"),
      enr("3", "a2", "abandon", "2026-10-04", "2026-11-23", "emploi"),
      enr("4", "a2", "abandon", "2026-10-07", "2026-12-03", null),
      // 5 : passé du groupe A2 au groupe A1 le 30/11 → ni entrée ni sortie en novembre
      enr("5", "a2", "termine", "2026-10-04", "2026-11-30"),
      enr("5", "a1", "inscrit", "2026-11-30"),
    ],
    learners: [
      person("1"),
      person("2", { city: "St Ouen", postalCode: null, district: null, qpv: null, levelAssessed: "A2" }),
      person("3"),
      person("4"),
      person("5", { birthDate: "0008-11-23" }),
    ],
    ...over,
  };
}

describe("tableau de bord d'un financeur", () => {
  const d = computeFunderDashboard(data());

  it("situation du jour : inscrits en cours (sans doublon), places, entrées et sorties du mois", () => {
    expect(d.totals.current).toBe(3); // 1, 2, 5
    expect(d.totals.capacity).toBe(27);
    expect(d.totals.entriesThisMonth).toBe(1); // 2
    expect(d.totals.exitsThisMonth).toBe(1); // 4
    expect(d.totals.entriesSince).toBe(5);
    expect(d.totals.exitsSince).toBe(2); // 3 et 4 ; 5 a changé de groupe
  });

  it("par groupe : en cours, entrées du mois, abandons depuis la rentrée", () => {
    expect(d.groups.map((g) => [g.name, g.current, g.capacity, g.entriesThisMonth, g.exitsSince])).toEqual([
      ["Groupe A1", 3, 15, 1, 0],
      ["Groupe A2", 0, 12, 0, 2],
    ]);
  });

  it("mois par mois depuis la rentrée : inscrits en fin de mois, entrées, sorties", () => {
    expect(d.monthly.map((m) => [m.month, m.endCount, m.entries, m.exits])).toEqual([
      ["2026-09", 0, 0, 0],
      ["2026-10", 4, 4, 0],
      ["2026-11", 3, 0, 1], // 3 sorti le 23/11 ; 5 change de groupe le 30/11 sans sortir
      ["2026-12", 3, 1, 1], // au 07/12 : 1, 2, 5
    ]);
    expect(monthLabel("2026-09")).toBe("sept. 2026");
  });

  it("motifs de sortie et public actuel", () => {
    expect(d.exitReasons).toEqual([
      { label: "A trouvé un emploi", count: 1 },
      { label: "Motif non renseigné", count: 1 },
    ]);
    expect(d.levels).toEqual([{ label: "A1", count: 2 }, { label: "A2", count: 1 }]);
    expect(d.districts).toEqual([{ label: "Les Docks", count: 2 }, { label: "Non renseigné", count: 1 }]);
  });

  it("fiches à compléter : seulement les inscrits en cours, les plus incomplètes d'abord", () => {
    expect(d.toComplete.map((r) => [r.ref, r.groups, r.missing])).toEqual([
      ["A-0002", ["Groupe A1"], ["Quartier", "QPV"]],
      ["A-0005", ["Groupe A1"], ["Date de naissance à vérifier"]],
    ]);
    expect(d.missingCounts).toEqual([
      { label: "Quartier", count: 1 },
      { label: "QPV", count: 1 },
      { label: "Date de naissance à vérifier", count: 1 },
    ]);
  });

  it("un groupe terminé ne compte plus dans les inscrits ni les places", () => {
    const closed = computeFunderDashboard(
      data({
        groups: [
          { id: "a1", name: "Groupe A1", status: "termine", capacity: 15, startsOn: "2026-10-04" },
          { id: "a2", name: "Groupe A2", status: "ouvert", capacity: null, startsOn: "2026-10-04" },
        ],
      }),
    );
    expect(closed.totals.current).toBe(0);
    expect(closed.totals.capacity).toBeNull();
  });

  it("libellés de sortie", () => {
    expect(exitLabel("termine", null)).toBe("Parcours terminé");
    expect(exitLabel("abandon", "autre : voyage")).toBe("Autre motif");
    expect(exitLabel("abandon", "horaires")).toBe("Horaires incompatibles");
    expect(exitLabel("abandon", "texte libre ancien")).toBe("Autre motif");
    expect(exitLabel("abandon", null)).toBe("Motif non renseigné");
  });
});
