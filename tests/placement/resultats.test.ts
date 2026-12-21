import { describe, expect, it } from "vitest";
import { doneTestsList, testsByLearner, toResult, type TestRow } from "@/lib/placement/resultats";

// Données fictives : identifiants et jetons inventés.
const row = (over: Partial<TestRow>): TestRow => ({
  learner_id: "l1",
  status: "fait",
  token: "t1",
  level: "A2",
  score: "62",
  created_at: "2026-11-02T09:00:00Z",
  completed_at: "2026-11-02T09:40:00Z",
  rapport: null,
  abandon: null,
  ...over,
});

const RAPPORT = {
  global: { niveau: "A2", explication: "Bonne compréhension orale.", regle: "" },
  competences: { CO: { niveau: "A2", confiance: "haute" }, CE: { niveau: "A1" }, PO: { niveau: "non_evalue" }, PE: { niveau: "A1" } },
};

describe("résultats des tests de niveau : un résultat ne disparaît jamais", () => {
  it("un nouveau lien envoyé (« Refaire ») ne cache plus le résultat déjà obtenu", () => {
    const t = testsByLearner([
      row({ token: "ancien" }),
      row({ token: "nouveau", status: "en_attente", level: null, score: null, created_at: "2026-12-01T10:00:00Z", completed_at: null }),
    ]).get("l1")!;
    expect(t.done?.token).toBe("ancien");
    expect(t.done?.level).toBe("A2");
    expect(t.done?.score).toBe(62);
    expect(t.pendingToken).toBe("nouveau");
    expect(t.attempts).toBe(1);
  });

  it("le test refait remplace le précédent ; un vieux lien jamais fait n'est pas proposé", () => {
    const t = testsByLearner([
      row({ token: "oublie", status: "en_attente", level: null, score: null, created_at: "2026-10-01T10:00:00Z", completed_at: null }),
      row({ token: "premier", level: "A1" }),
      row({ token: "second", level: "A2", created_at: "2026-12-01T10:00:00Z", completed_at: "2026-12-01T10:30:00Z" }),
    ]).get("l1")!;
    expect(t.done?.token).toBe("second");
    expect(t.pendingToken).toBeNull();
    expect(t.attempts).toBe(2);
  });

  it("aucun test fait : seulement le lien le plus récent", () => {
    const t = testsByLearner([
      row({ token: "a", status: "en_attente", completed_at: null, created_at: "2026-11-01T10:00:00Z" }),
      row({ token: "b", status: "en_attente", completed_at: null, created_at: "2026-11-05T10:00:00Z" }),
    ]).get("l1")!;
    expect(t.done).toBeNull();
    expect(t.pendingToken).toBe("b");
    expect(t.attempts).toBe(0);
  });

  it("liste de tous les tests faits : plus récents d'abord, rang de la tentative", () => {
    const list = doneTestsList([
      row({ learner_id: "l1", token: "l1-a", completed_at: "2026-10-10T10:00:00Z" }),
      row({ learner_id: "l2", token: "l2-a", completed_at: "2026-11-20T10:00:00Z" }),
      row({ learner_id: "l1", token: "l1-b", completed_at: "2026-12-01T10:00:00Z" }),
      row({ learner_id: "l3", token: "l3-pas-fait", status: "en_attente", completed_at: null }),
    ]);
    expect(list.map((t) => [t.token, t.attempt, t.attempts])).toEqual([
      ["l1-b", 2, 2],
      ["l2-a", 1, 1],
      ["l1-a", 1, 2],
    ]);
  });

  it("détail par compétence lu depuis le rapport (version ToFrance) ; ancien test sans détail", () => {
    const withDetail = toResult(row({ rapport: RAPPORT }));
    expect(withDetail.synthese?.global).toBeTruthy();
    expect(withDetail.synthese?.competences.map((c) => c.code)).toEqual(["CO", "CE", "PO", "PE", "LANGUE"]);
    const old = toResult(row({ rapport: null, score: null }));
    expect(old.synthese).toBeNull();
    expect(old.score).toBeNull();
    expect(toResult(row({ score: "pas un nombre" })).score).toBeNull();
    expect(toResult(row({ score: 48.5 })).score).toBe(48.5);
  });
});
