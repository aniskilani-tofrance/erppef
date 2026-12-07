import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  computeFunderReport,
  loadFunderReportData,
  type FunderReport,
} from "@/lib/reports/funder-report";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ReportFilters } from "@/components/rapports/report-filters";
import { DistTable, Kpi } from "@/components/rapports/report-cards";
import { FunderDashboardView } from "@/components/rapports/funder-dashboard-view";
import { computeFunderDashboard, loadFunderDashboardData, type FunderDashboard } from "@/lib/reports/funder-dashboard";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { DepositReportButton } from "@/components/rapports/deposit-report-button";
import { CalendarDays, Download, FileText } from "lucide-react";
import { absencesSummary, excusedAbsencesLabel } from "@/lib/attendance-status";

// Par financeur, deux vues : le tableau de bord (situation du jour : inscrits, places, entrées et
// sorties, effectifs mois par mois, fiches à compléter) et le bilan d'activité d'une période —
// LA restitution attendue par la Ville, France Travail, le FSE… (heures, bénéficiaires,
// assiduité des émargements clôturés, typologie).
export default async function RapportsPage({
  searchParams,
}: {
  searchParams: Promise<{ funder?: string; from?: string; to?: string; vue?: string }>;
}) {
  const params = await searchParams;
  const { orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();

  const { data: funders } = await supabase
    .from("funders")
    .select("id, name, color")
    .eq("is_active", true)
    .order("name");

  const year = new Date().getFullYear();
  const from = isDay(params.from) ? params.from! : `${year}-01-01`;
  const to = isDay(params.to) ? params.to! : `${year}-12-31`;
  const funderId = params.funder && (funders ?? []).some((f) => f.id === params.funder)
    ? params.funder
    : null;

  const vue = params.vue === "bilan" ? "bilan" : "tableau";
  let report: FunderReport | null = null;
  let dashboard: FunderDashboard | null = null;
  if (funderId && vue === "bilan") {
    const data = await loadFunderReportData(orgId, funderId, from, to);
    if (data) report = computeFunderReport(data);
  }
  if (funderId && vue === "tableau") {
    const data = await loadFunderDashboardData(orgId, funderId);
    if (data) dashboard = computeFunderDashboard(data);
  }
  const tabHref = (v: "tableau" | "bilan") => {
    const q = new URLSearchParams({ funder: funderId ?? "", ...(params.from ? { from } : {}), ...(params.to ? { to } : {}) });
    if (v === "bilan") q.set("vue", "bilan");
    return `/rapports?${q.toString()}`;
  };

  const exportQuery = `?from=${from}&to=${to}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Rapports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Par financeur : le tableau de bord du jour (inscrits, places, entrées et sorties, fiches à compléter) et le bilan d&apos;activité d&apos;une période (heures, bénéficiaires, assiduité, typologie).
        </p>
      </div>

      <ReportFilters funders={funders ?? []} funderId={funderId} from={from} to={to} showPeriod={vue === "bilan"} />

      {funderId && (
        <nav className="flex gap-1 border-b" aria-label="Vues du financeur">
          {([
            ["tableau", "Tableau de bord"],
            ["bilan", "Bilan de la période"],
          ] as const).map(([key, label]) => (
            <Link
              key={key}
              href={tabHref(key)}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                vue === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
              aria-current={vue === key ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}

      {dashboard && <FunderDashboardView d={dashboard} />}

      {!funderId && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Choisissez un financeur pour voir son tableau de bord et son bilan.
          </CardContent>
        </Card>
      )}

      {report && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={`/rapports/financeur/${funderId}/pdf${exportQuery}`}>
                <FileText className="mr-2 h-4 w-4" />
                Bilan PDF
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/rapports/financeur/${funderId}/csv${exportQuery}`}>
                <Download className="mr-2 h-4 w-4" />
                Détail CSV
              </a>
            </Button>
            <DepositReportButton funderId={funderId!} from={from} to={to} />
            <span className="mx-1 hidden h-5 border-l sm:inline-block" aria-hidden />
            <Button asChild variant="outline" size="sm" title="Page de garde récapitulative + planning prévisionnel de chaque groupe en cours ou à venir de ce financeur">
              <a href={`/rapports/financeur/${funderId}/planning`}>
                <CalendarDays className="mr-2 h-4 w-4" />
                Plannings des groupes (PDF)
              </a>
            </Button>
            <Button asChild variant="ghost" size="sm" title="Toutes les séances des groupes de ce financeur, une ligne par séance">
              <a href={`/rapports/financeur/${funderId}/planning?format=csv`}>CSV</a>
            </Button>
            <Button asChild variant="ghost" size="sm" title="Calendrier .ics à ouvrir dans Google Agenda / Outlook">
              <a href={`/rapports/financeur/${funderId}/planning?format=ics`}>.ics</a>
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Groupes" value={String(report.totals.groupCount)} />
            <Kpi label="Heures réalisées" value={`${report.totals.hoursDone.toLocaleString("fr-FR")} h`} />
            <Kpi label="Bénéficiaires uniques" value={String(report.totals.uniqueLearners)} />
            <Kpi
              label="Assiduité moyenne"
              value={report.totals.averageAttendanceRate != null ? `${report.totals.averageAttendanceRate} %` : "—"}
              sub={report.totals.absences ? absencesSummary(report.totals.absences, report.totals.excusedAbsences) : undefined}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DistTable title="Sexe" dist={report.distributions.gender} />
            <DistTable title="Âge" dist={report.distributions.age} />
            <DistTable title="Situation" dist={report.distributions.activity} />
            <DistTable title="Quartiers prioritaires" dist={report.distributions.qpv} />
            <DistTable title="Scolarisation" dist={report.distributions.education} />
            <DistTable title="Communes" dist={report.distributions.cities.slice(0, 8)} />
            <DistTable title="Quartiers (Saint-Ouen)" dist={report.distributions.districts.filter((d) => d.label !== "Non renseigné").slice(0, 8)} />
            <DistTable title="Canal de premier contact" dist={report.distributions.sources} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Détail par groupe
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {report.totals.exits.abandon} abandon{report.totals.exits.abandon > 1 ? "s" : ""} ·{" "}
                  {report.totals.exits.termine} parcours terminé{report.totals.exits.termine > 1 ? "s" : ""} ·{" "}
                  {report.totals.hoursPlanned.toLocaleString("fr-FR")} h encore planifiées sur la période
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Groupe</TableHead>
                    <TableHead>Dispositif</TableHead>
                    <TableHead className="text-right">Inscrits</TableHead>
                    <TableHead className="text-right">Séances réalisées</TableHead>
                    <TableHead className="text-right">Heures</TableHead>
                    <TableHead className="text-right">Assiduité</TableHead>
                    <TableHead className="text-right">Absences</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.groupDetails.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                        Aucun groupe pour ce financeur sur la période.
                      </TableCell>
                    </TableRow>
                  )}
                  {report.groupDetails.map((g) => (
                    <TableRow key={g.groupId}>
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell>{g.programName ?? "—"}</TableCell>
                      <TableCell className="text-right">{g.learnerCount}</TableCell>
                      <TableCell className="text-right">{g.sessionsDone}</TableCell>
                      <TableCell className="text-right">{g.hoursDone.toLocaleString("fr-FR")} h</TableCell>
                      <TableCell className="text-right">
                        {g.attendanceRate != null ? `${g.attendanceRate} %` : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {g.absences}
                        {g.excusedAbsences > 0 && (
                          <span className="block text-xs text-muted-foreground">{excusedAbsencesLabel(g.excusedAbsences)}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function isDay(v: string | undefined): boolean {
  return Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
}
