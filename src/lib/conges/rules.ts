// Règles du module congés (pur, testable).
//   congé, maladie, formation → TOUJOURS à valider par la direction (admin), quel que soit le
//                               contrat (décision d'Anis du 30/11/2026)
//   autre : salarié → demande à valider (« en_attente ») ; vacataire / prestataire / stagiaire /
//           bénévole → absence enregistrée directement (« approuvee »)

export type ContractType = "salarie" | "vacataire" | "prestataire" | "stagiaire" | "benevole";
export type AbsenceStatus = "en_attente" | "approuvee" | "refusee";
export type AbsenceKind = "conge" | "maladie" | "formation" | "autre";

export const KIND_LABELS: Record<AbsenceKind, string> = {
  conge: "Congé",
  maladie: "Maladie",
  formation: "Formation",
  autre: "Autre",
};

export const STATUS_LABELS: Record<AbsenceStatus, string> = {
  en_attente: "À valider",
  approuvee: "Validée",
  refusee: "Refusée",
};

// Types d'absence toujours validés par la direction, quel que soit le contrat.
export const ALWAYS_VALIDATED: readonly AbsenceKind[] = ["conge", "maladie", "formation"];

export function needsApproval(contract: ContractType, kind?: AbsenceKind): boolean {
  if (kind && ALWAYS_VALIDATED.includes(kind)) return true;
  return contract === "salarie";
}

export function initialStatus(contract: ContractType, kind?: AbsenceKind): AbsenceStatus {
  return needsApproval(contract, kind) ? "en_attente" : "approuvee";
}

// Absence ajoutée par l'équipe depuis la fiche formateur : validée seulement si la direction
// (admin) la saisit ; congé, maladie ou formation saisi par la coordination ou la formatrice
// → « À valider ». La base applique la même règle (migration 0063).
export function teamEntryStatus(kind: AbsenceKind, role: string): AbsenceStatus {
  if (role === "admin") return "approuvee";
  return ALWAYS_VALIDATED.includes(kind) ? "en_attente" : "approuvee";
}

// Libellé du bouton et du message de confirmation selon le contrat et le type d'absence
export function requestWording(contract: ContractType, kind?: AbsenceKind): { button: string; done: string } {
  return needsApproval(contract, kind)
    ? { button: "Demander une absence", done: "Demande envoyée : la direction vous répond par e-mail." }
    : { button: "Déclarer une absence", done: "Absence enregistrée : la coordination est prévenue." };
}

// Nombre de jours inclus entre deux dates YYYY-MM-DD
export function daysBetween(startsOn: string, endsOn: string): number {
  const a = new Date(`${startsOn}T12:00:00Z`).getTime();
  const b = new Date(`${endsOn}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000) + 1;
}

// Séances (dates locales) qui tombent dans la période : à déplacer par la coordination
export function sessionsInRange(sessionDays: string[], startsOn: string, endsOn: string): number {
  return sessionDays.filter((d) => d >= startsOn && d <= endsOn).length;
}
