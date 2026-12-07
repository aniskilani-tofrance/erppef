import { describe, expect, it } from "vitest";
import {
  courseOptions,
  filterLearners,
  parseCourseFilter,
  parseParcours,
  type ListEnrollment,
  type ListLearner,
} from "@/lib/apprenants/liste";

// Identifiants factices au format UUID (le filtre refuse le reste)
const VILLE = "00000000-0000-4000-8000-00000000f001";
const AUTRE = "00000000-0000-4000-8000-00000000f002";
const G_A1 = "00000000-0000-4000-8000-0000000000a1";
const G_A2 = "00000000-0000-4000-8000-0000000000a2";
const G_PEF = "00000000-0000-4000-8000-0000000000b1";

const learner = (id: string, over: Partial<ListLearner> = {}): ListLearner => ({
  id,
  first_name: `Prénom${id}`,
  last_name: "Exemple",
  phone: null,
  learner_no: null,
  admission_status: "inscrit",
  contact_source: null,
  contact_source_detail: null,
  prescriber: null,
  ...over,
});
const enr = (learnerId: string, groupId: string, status: string): ListEnrollment => ({
  learnerId,
  groupId,
  funderId: groupId === G_PEF ? AUTRE : VILLE,
  status,
});

const learners = ["1", "2", "3", "4", "5"].map((id) => learner(id));
const enrollments: ListEnrollment[] = [
  enr("1", G_A1, "inscrit"),
  enr("2", G_A2, "inscrit"),
  enr("3", G_A2, "abandon"),
  // 4 : passé du groupe A2 au groupe A1 de la Ville — n'est pas sorti du dispositif
  enr("4", G_A2, "termine"),
  enr("4", G_A1, "inscrit"),
  enr("5", G_PEF, "inscrit"),
];
const ids = (list: ListLearner[]) => list.map((l) => l.id);

describe("filtre « Cours » de la liste des apprenants", () => {
  it("lit f:<financeur> et g:<groupe>, refuse le reste ; parcours « en cours » par défaut", () => {
    expect(parseCourseFilter(`f:${VILLE}`)).toEqual({ kind: "funder", id: VILLE });
    expect(parseCourseFilter(`g:${G_A1.toUpperCase()}`)).toEqual({ kind: "group", id: G_A1 });
    expect(parseCourseFilter("f:pas-un-id")).toBeNull();
    expect(parseCourseFilter("")).toBeNull();
    expect(parseParcours(undefined)).toBe("en_cours");
    expect(parseParcours("sortis")).toBe("sortis");
    expect(parseParcours("n'importe quoi")).toBe("en_cours");
  });

  it("par financeur : tous ses groupes, inscrits en cours seulement", () => {
    const r = filterLearners(learners, enrollments, { cours: `f:${VILLE}` });
    expect(ids(r.visible)).toEqual(["1", "2", "4"]);
    expect(r.matched.get("4")?.map((e) => e.groupId)).toEqual([G_A1]);
  });

  it("sortis : un changement de groupe chez le même financeur n'est pas une sortie", () => {
    expect(ids(filterLearners(learners, enrollments, { cours: `f:${VILLE}`, parcours: "sortis" }).visible)).toEqual(["3"]);
    // … mais au niveau du groupe A2, la personne 4 en est bien sortie
    expect(ids(filterLearners(learners, enrollments, { cours: `g:${G_A2}`, parcours: "sortis" }).visible)).toEqual(["3", "4"]);
    expect(ids(filterLearners(learners, enrollments, { cours: `f:${VILLE}`, parcours: "tous" }).visible)).toEqual(["1", "2", "3", "4"]);
  });

  it("se combine avec la recherche et le statut d'admission", () => {
    const withNames = [learner("1", { first_name: "Amina", learner_no: 43 }), learner("2", { admission_status: "liste_attente" }), ...learners.slice(2)];
    expect(ids(filterLearners(withNames, enrollments, { cours: `f:${VILLE}`, q: "amina" }).visible)).toEqual(["1"]);
    expect(ids(filterLearners(withNames, enrollments, { cours: `f:${VILLE}`, q: "A-0043" }).visible)).toEqual(["1"]);
    expect(ids(filterLearners(withNames, enrollments, { cours: `f:${VILLE}`, statut: "liste_attente" }).visible)).toEqual(["2"]);
    // Sans filtre de cours : la liste complète, rien de retenu pour l'export détaillé
    const all = filterLearners(withNames, enrollments, {});
    expect(all.visible).toHaveLength(5);
    expect(all.course).toBeNull();
    expect(all.matched.size).toBe(0);
  });

  it("choix proposés : financeurs avec un groupe ouvert, groupes ouverts, effectifs en cours", () => {
    const opts = courseOptions(
      [{ id: VILLE, name: "Ville (test)" }, { id: AUTRE, name: "Association (test)" }, { id: "x", name: "Sans groupe" }],
      [
        { id: G_A1, name: "Groupe A1", funderId: VILLE, status: "ouvert" },
        { id: G_A2, name: "Groupe A2", funderId: VILLE, status: "ouvert" },
        { id: G_PEF, name: "Groupe B", funderId: AUTRE, status: "en_attente" },
      ],
      enrollments,
    );
    expect(opts.funders).toEqual([
      { value: `f:${AUTRE}`, label: "Association (test)", count: 1 },
      { value: `f:${VILLE}`, label: "Ville (test)", count: 3 },
    ]);
    expect(opts.groups.map((g) => [g.label, g.count])).toEqual([["Groupe A1", 2], ["Groupe A2", 1], ["Groupe B", 1]]);
  });
});
