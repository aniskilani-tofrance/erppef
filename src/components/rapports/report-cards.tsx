import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Cartes communes des rapports : un chiffre clé, et une répartition (libellé, effectif, %).

export function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-semibold">{value}</p>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export function DistTable({ title, dist }: { title: string; dist: { label: string; count: number }[] }) {
  const total = dist.reduce((s, d) => s + d.count, 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {dist.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {dist.map((d) => (
              <li key={d.label} className="flex items-baseline justify-between gap-2">
                <span className={d.label === "Non renseigné" ? "text-muted-foreground" : ""}>{d.label}</span>
                <span className="whitespace-nowrap font-medium">
                  {d.count}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    {total > 0 ? `${Math.round((d.count / total) * 100)} %` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
