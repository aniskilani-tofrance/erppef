import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { LearnersTabs } from "@/components/apprenants/learners-tabs";
import { AdmissionBadge } from "@/components/admission/admission-badge";
import { PlacementResult } from "@/components/apprenants/placement-result";
import { doneTestsList, testsByLearner, type TestRow } from "@/lib/placement/resultats";
import { filterLearners } from "@/lib/apprenants/liste";
import { learnerRef } from "@/lib/refs";

// Résultats de TOUS les tests de niveau faits (demande de la coordination, 21/12/2026) : à lire
// avant les entretiens, et qui restent disponibles — un nouveau lien envoyé ne cache rien.
// Plus récents d'abord ; une personne qui a refait le test apparaît une fois par tentative.

const dayFr = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" }) : "—";
const dayOnly = (day: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};

export default async function TestsDeNiveauPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const { q } = await searchParams;
  const supabase = await createClient();

  const [{ data: testRows }, { data: learners }] = await Promise.all([
    supabase
      .from("placement_tests")
      .select("learner_id, status, token, level, score, created_at, completed_at, rapport:answers->rapport, abandon:answers->interface_abandon")
      .eq("org_id", orgId)
      .eq("purpose", "positionnement"),
    supabase
      .from("learners")
      .select("id, first_name, last_name, learner_no, phone, level_assessed, oral_test_level, oral_test_on, admission_status, contact_source, contact_source_detail, prescriber")
      .eq("org_id", orgId),
  ]);

  const rows = (testRows ?? []) as TestRow[];
  const learnerById = new Map((learners ?? []).map((l) => [l.id as string, l]));
  const toContact = (learners ?? []).filter((l) => l.admission_status === "nouveau" || l.admission_status === "injoignable").length;

  // Recherche : nom, téléphone ou n° A-0000, comme la liste des apprenants
  const visibleIds = new Set(filterLearners(learners ?? [], [], { q }).visible.map((l) => l.id as string));
  const done = doneTestsList(rows).filter((t) => learnerById.has(t.learnerId) && visibleIds.has(t.learnerId));
  const people = new Set(done.map((t) => t.learnerId)).size;
  // Liens envoyés, pas encore faits, par des personnes sans aucun résultat
  const waiting = [...testsByLearner(rows)].filter(([id, t]) => !t.done && t.pendingToken && learnerById.has(id)).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Apprenants</h1>
      </div>

      <LearnersTabs active="tests" toContact={toContact} />

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              Résultats des tests de niveau
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {done.length} test{done.length > 1 ? "s" : ""} fait{done.length > 1 ? "s" : ""} par {people} personne{people > 1 ? "s" : ""}
                {waiting > 0 && ` · ${waiting} lien${waiting > 1 ? "s" : ""} envoyé${waiting > 1 ? "s" : ""}, pas encore fait${waiting > 1 ? "s" : ""}`}
              </span>
            </CardTitle>
            <form className="flex items-center gap-2" action="/apprenants/tests">
              <Input name="q" defaultValue={q ?? ""} placeholder="Nom, téléphone ou A-0000" className="h-8 w-56 text-sm" />
              {q && (
                <Link href="/apprenants/tests" className="text-xs text-muted-foreground underline-offset-2 hover:underline">
                  Tout afficher
                </Link>
              )}
            </form>
          </div>
          <p className="text-xs text-muted-foreground">
            Plus récents d&apos;abord. « Détail » donne le niveau par compétence (tests depuis le 23/10/2026). Le niveau du test est une indication :
            c&apos;est l&apos;entretien oral qui confirme. Un nouveau lien envoyé ne cache jamais un résultat déjà obtenu.
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fait le</TableHead>
                <TableHead>Apprenant</TableHead>
                <TableHead>Résultat du test</TableHead>
                <TableHead className="hidden md:table-cell">Niveau sur la fiche</TableHead>
                <TableHead className="hidden md:table-cell">Entretien oral</TableHead>
                <TableHead className="hidden lg:table-cell">Admission</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {done.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    {q ? "Aucun test fait pour cette recherche." : "Aucun test de niveau fait pour l'instant."}
                  </TableCell>
                </TableRow>
              )}
              {done.map((t) => {
                const l = learnerById.get(t.learnerId)!;
                const ref = learnerRef(l.learner_no);
                const oral = dayOnly(l.oral_test_on);
                return (
                  <TableRow key={t.token}>
                    <TableCell className="whitespace-nowrap text-sm">{dayFr(t.completedAt ?? t.createdAt)}</TableCell>
                    <TableCell className="font-medium">
                      <Link href={`/apprenants?q=${encodeURIComponent(ref !== "—" ? ref : `${l.first_name} ${l.last_name}`)}`} className="hover:underline">
                        {l.first_name} {l.last_name}
                      </Link>
                      <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                        {ref}
                        {t.attempts > 1 && <span className="font-sans"> · tentative {t.attempt} sur {t.attempts}</span>}
                      </span>
                    </TableCell>
                    <TableCell>
                      <PlacementResult
                        result={{ level: t.level, score: t.score, completedAt: t.completedAt, synthese: t.synthese }}
                        label="Test"
                        showDate={false}
                      />
                    </TableCell>
                    <TableCell className="hidden text-sm md:table-cell">{l.level_assessed ?? "—"}</TableCell>
                    <TableCell className="hidden text-sm md:table-cell">
                      {l.oral_test_level && l.oral_test_level !== "nd" ? (
                        <>
                          {l.oral_test_level}
                          {oral && <span className="block text-xs text-muted-foreground">le {oral}</span>}
                        </>
                      ) : (
                        <span className="text-muted-foreground">pas encore</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <AdmissionBadge status={l.admission_status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
