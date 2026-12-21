"use client";

import { Info } from "lucide-react";
import type { SynthesePositionnement } from "@/lib/positionnement/synthese";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PositionnementDetail } from "@/components/apprenants/positionnement-detail";

// Résultat d'un test de positionnement, pour l'équipe : « Test fait · A2 · 12/11 » et, à côté,
// « Détail » (niveau par compétence, profil — version ToFrance) ou le score des anciens tests.
// Utilisé par la liste des apprenants, la page d'une réunion d'information (avant l'entretien
// oral) et l'onglet « Tests de niveau ».

export type PlacementResultView = {
  level: string | null;
  score: number | null;
  completedAt: string | null;
  synthese: SynthesePositionnement | null;
};

const shortDay = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Paris" }) : null;

export function PlacementResult({
  result,
  showDate = true,
  label = "Test fait",
}: {
  result: PlacementResultView;
  showDate?: boolean;
  label?: string;
}) {
  const day = showDate ? shortDay(result.completedAt) : null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant="secondary" title={day ? `Test fait le ${day}` : undefined}>
        {label} · {result.level ?? "niveau non calculé"}
        {day ? <span className="ml-1 font-normal text-muted-foreground">{day}</span> : null}
      </Badge>
      {result.synthese ? (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" title="Niveau par compétence, profil (à confirmer par un formateur)">
              <Info className="mr-1 h-3 w-3" />
              Détail
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-96">
            <PositionnementDetail synthese={result.synthese} level={result.level} completedAt={result.completedAt} />
            {result.score !== null && (
              <p className="text-xs text-muted-foreground">
                Réussite : {Math.round(result.score)} % des questions posées. Le test s&apos;adapte à chacun : comparez les niveaux, pas ce chiffre.
              </p>
            )}
          </PopoverContent>
        </Popover>
      ) : (
        result.score !== null && <span className="text-xs text-muted-foreground">{Math.round(result.score)}/100</span>
      )}
    </span>
  );
}
