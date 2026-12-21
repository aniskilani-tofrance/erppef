// Résultats des tests de positionnement pour l'équipe : un résultat ne disparaît jamais.
// Avant, la liste des apprenants montrait seulement le DERNIER test : un nouveau lien envoyé
// (« Refaire ») cachait le résultat déjà obtenu. Ici, on garde le dernier test FAIT et, à côté,
// le lien plus récent encore en attente. Fonctions pures, testées sans base.

import { synthesePositionnement, type SynthesePositionnement } from "@/lib/positionnement/synthese";

export type TestRow = {
  learner_id: string;
  status: string; // en_attente | fait
  token: string;
  level: string | null;
  score: number | string | null;
  created_at: string;
  completed_at: string | null;
  rapport?: unknown; // answers->rapport (version ToFrance, depuis le 23/10/2026)
  abandon?: unknown; // answers->interface_abandon
};

export type TestResult = {
  learnerId: string;
  token: string;
  level: string | null;
  score: number | null;
  createdAt: string;
  completedAt: string | null;
  synthese: SynthesePositionnement | null; // détail par compétence (version ToFrance), sinon null
};

export type LearnerTests = {
  done: TestResult | null; // le test fait le plus récent
  pendingToken: string | null; // un lien plus récent que ce résultat, pas encore fait
  attempts: number; // nombre de tests faits
};

const when = (r: TestRow) => r.completed_at ?? r.created_at;

export function toResult(r: TestRow): TestResult {
  const score = r.score === null || r.score === "" ? null : Number(r.score);
  return {
    learnerId: r.learner_id,
    token: r.token,
    level: r.level,
    score: score === null || Number.isNaN(score) ? null : score,
    createdAt: r.created_at,
    completedAt: r.completed_at,
    synthese: synthesePositionnement({ rapport: r.rapport ?? null, interface_abandon: r.abandon ?? null }),
  };
}

/** Par apprenant : dernier test fait, lien plus récent en attente, nombre de tests faits. */
export function testsByLearner(rows: readonly TestRow[]): Map<string, LearnerTests> {
  const byLearner = new Map<string, TestRow[]>();
  for (const r of rows) byLearner.set(r.learner_id, [...(byLearner.get(r.learner_id) ?? []), r]);
  const out = new Map<string, LearnerTests>();
  for (const [learnerId, list] of byLearner) {
    const done = list.filter((r) => r.status === "fait").sort((a, b) => when(b).localeCompare(when(a)));
    const last = done[0] ?? null;
    const pending = list
      .filter((r) => r.status !== "fait" && (!last || r.created_at > last.created_at))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    out.set(learnerId, { done: last ? toResult(last) : null, pendingToken: pending?.token ?? null, attempts: done.length });
  }
  return out;
}

export type DoneTest = TestResult & { attempt: number; attempts: number };

/** Tous les tests faits, du plus récent au plus ancien, avec le rang de la tentative (1er, 2e…). */
export function doneTestsList(rows: readonly TestRow[]): DoneTest[] {
  const done = rows.filter((r) => r.status === "fait");
  const ranked = new Map<string, TestRow[]>();
  for (const r of done) ranked.set(r.learner_id, [...(ranked.get(r.learner_id) ?? []), r]);
  for (const list of ranked.values()) list.sort((a, b) => when(a).localeCompare(when(b)));
  return done
    .map((r) => {
      const list = ranked.get(r.learner_id)!;
      return { ...toResult(r), attempt: list.indexOf(r) + 1, attempts: list.length };
    })
    .sort((a, b) => (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt));
}
