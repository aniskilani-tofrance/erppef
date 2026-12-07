"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PARCOURS_OPTIONS, type CourseOption } from "@/lib/apprenants/liste";

// Filtre de la liste des apprenants par cours suivi (?cours=f:<financeur> ou g:<groupe>) et,
// une fois un cours choisi, par parcours (?parcours=en_cours | sortis | tous). Se combine avec
// la recherche, le statut d'admission et la provenance.
export function CourseFilter({
  value,
  parcours,
  funders,
  groups,
}: {
  value: string;
  parcours: string;
  funders: CourseOption[];
  groups: CourseOption[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function go(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, v] of Object.entries(patch)) {
      if (v) next.set(key, v);
      else next.delete(key);
    }
    const qs = next.toString();
    router.push(qs ? `/apprenants?${qs}` : "/apprenants");
  }

  return (
    <>
      <Select
        value={value || "tous"}
        onValueChange={(v) => go(v === "tous" ? { cours: null, parcours: null } : { cours: v })}
      >
        <SelectTrigger className="h-8 w-[240px] text-xs" title="Filtrer par cours : un financeur (tous ses groupes) ou un groupe">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="tous">Tous les cours</SelectItem>
          {funders.length > 0 && (
            <SelectGroup>
              <SelectLabel>Par financeur</SelectLabel>
              {funders.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label} <span className="ml-1 text-muted-foreground">({f.count})</span>
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          {groups.length > 0 && (
            <SelectGroup>
              <SelectLabel>Par groupe</SelectLabel>
              {groups.map((g) => (
                <SelectItem key={g.value} value={g.value}>
                  {g.label} <span className="ml-1 text-muted-foreground">({g.count})</span>
                </SelectItem>
              ))}
            </SelectGroup>
          )}
        </SelectContent>
      </Select>
      {value && (
        <Select value={parcours} onValueChange={(v) => go({ parcours: v === "en_cours" ? null : v })}>
          <SelectTrigger className="h-8 w-[200px] text-xs" title="Apprenants en cours, sortis, ou les deux">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PARCOURS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}
