import Link from "next/link";
import { Download, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DistTable, Kpi } from "@/components/rapports/report-cards";
import type { FunderDashboard } from "@/lib/reports/funder-dashboard";

// Tableau de bord d'un financeur : situation du jour, effectifs mois par mois depuis la
// rentrée, motifs de sortie, public actuel, fiches à compléter. Composant serveur, sans état.

const dayLong = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthLong = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", timeZone: "UTC" });
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export function FunderDashboardView({ d }: { d: FunderDashboard }) {
  const cours = `f:${d.funderId}`;
  const maxCount = Math.max(1, ...d.monthly.map((m) => m.endCount));
  const free = d.totals.capacity != null ? Math.max(0, d.totals.capacity - d.totals.current) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Situation au <span className="font-medium text-foreground">{dayLong(d.today)}</span> — tous les groupes de {d.funderName}, depuis la rentrée du {dayLong(d.since)}.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/apprenants?cours=${cours}`}>
              <Users className="mr-2 h-4 w-4" />
              Liste des inscrits
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" title="Inscrits en cours et sortis, une ligne par groupe suivi, à ouvrir dans Excel ou Google Sheets">
            <a href={`/apprenants/export?cours=${cours}&parcours=tous`}>
              <Download className="mr-2 h-4 w-4" />
              Exporter (tableur)
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Inscrits en cours"
          value={String(d.totals.current)}
          sub={d.totals.capacity != null ? `${d.totals.capacity} places · ${plural(free!, "place libre", "places libres")}` : undefined}
        />
        <Kpi label={`Entrées en ${monthLong(d.monthStart)}`} value={String(d.totals.entriesThisMonth)} sub={`${d.totals.entriesSince} depuis la rentrée`} />
        <Kpi label={`Sorties en ${monthLong(d.monthStart)}`} value={String(d.totals.exitsThisMonth)} sub={`${d.totals.exitsSince} depuis la rentrée`} />
        <Kpi
          label="Fiches à compléter"
          value={String(d.toComplete.length)}
          sub={d.totals.current ? `sur ${plural(d.totals.current, "inscrit", "inscrits")} en cours` : undefined}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Par groupe</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Groupe</TableHead>
                <TableHead className="text-right">En cours</TableHead>
                <TableHead className="text-right">Places</TableHead>
                <TableHead className="text-right">Entrées ce mois</TableHead>
                <TableHead className="text-right">Abandons depuis la rentrée</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.groups.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                    Aucun groupe en cours pour ce financeur.
                  </TableCell>
                </TableRow>
              )}
              {d.groups.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="font-medium">
                    <Link href={`/groupes/${g.id}`} className="hover:underline">{g.name}</Link>
                    {g.status === "termine" && <span className="ml-2 text-xs text-muted-foreground">(terminé)</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/apprenants?cours=g:${g.id}`} className="hover:underline">{g.current}</Link>
                  </TableCell>
                  <TableCell className="text-right">
                    {g.capacity != null ? (
                      <>
                        {g.capacity}
                        <span className="ml-1 text-xs text-muted-foreground">({Math.max(0, g.capacity - g.current)} libres)</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right">{g.entriesThisMonth}</TableCell>
                  <TableCell className="text-right">{g.exitsSince}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Inscrits en fin de mois</CardTitle>
          <p className="text-xs text-muted-foreground">
            Une personne qui change de groupe chez ce financeur n&apos;est comptée ni en entrée ni en sortie. Mois en cours : au {dayLong(d.today)}.
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Mois</TableHead>
                <TableHead>Inscrits</TableHead>
                <TableHead className="w-20 text-right">Entrées</TableHead>
                <TableHead className="w-20 text-right">Sorties</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.monthly.map((m) => (
                <TableRow key={m.month} title={`${m.label} : ${plural(m.endCount, "inscrit", "inscrits")}, ${plural(m.entries, "entrée", "entrées")}, ${plural(m.exits, "sortie", "sorties")}`}>
                  <TableCell className="capitalize">{m.label}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 flex-1">
                        <div
                          className="h-full rounded-r-[4px] bg-primary"
                          style={{ width: `${Math.round((m.endCount / maxCount) * 100)}%`, minWidth: m.endCount ? 4 : 0 }}
                        />
                      </div>
                      <span className="w-8 text-right text-sm font-medium tabular-nums">{m.endCount}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{m.entries}</TableCell>
                  <TableCell className="text-right tabular-nums">{m.exits}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DistTable title="Motifs de sortie (depuis la rentrée)" dist={d.exitReasons} />
        <DistTable title="Niveau des inscrits" dist={d.levels} />
        <DistTable title="Quartiers des inscrits" dist={d.districts} />
        <DistTable title="Quartiers prioritaires (QPV)" dist={d.qpv} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Fiches à compléter
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {d.toComplete.length === 0 ? "toutes les fiches des inscrits sont complètes" : `${d.toComplete.length} inscrit${d.toComplete.length > 1 ? "s" : ""} en cours`}
            </span>
          </CardTitle>
          {d.missingCounts.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {d.missingCounts.map((c) => (
                <Badge key={c.label} variant="secondary" className="font-normal">
                  {c.label} : {c.count}
                </Badge>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Ces informations nourrissent le bilan du financeur (âge, quartier, QPV, situation). Cliquez sur un nom : la liste s&apos;ouvre sur la personne, puis le crayon ouvre sa fiche.
          </p>
        </CardHeader>
        {d.toComplete.length > 0 && (
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Apprenant</TableHead>
                  <TableHead>Groupe</TableHead>
                  <TableHead>À compléter</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.toComplete.map((r) => (
                  <TableRow key={r.learnerId}>
                    <TableCell className="font-medium">
                      <Link href={`/apprenants?q=${encodeURIComponent(r.ref !== "—" ? r.ref : r.name)}`} className="hover:underline">
                        {r.name}
                      </Link>
                      <span className="block font-mono text-[11px] font-normal text-muted-foreground">{r.ref}</span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.groups.join(", ")}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {r.missing.map((m) => (
                          <Badge key={m} variant={m.endsWith("à vérifier") ? "destructive" : "outline"} className="font-normal">
                            {m}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
