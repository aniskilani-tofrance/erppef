import { describe, expect, it } from "vitest";
import { daysBetween, initialStatus, needsApproval, requestWording, sessionsInRange } from "@/lib/conges/rules";

describe("règles du module congés", () => {
  it("salarié = demande à valider ; vacataire et prestataire = enregistrée directement", () => {
    expect(needsApproval("salarie")).toBe(true);
    expect(needsApproval("vacataire")).toBe(false);
    expect(needsApproval("prestataire")).toBe(false);
    expect(initialStatus("salarie")).toBe("en_attente");
    expect(initialStatus("vacataire")).toBe("approuvee");
    expect(requestWording("salarie").button).toBe("Demander une absence");
    expect(requestWording("prestataire").button).toBe("Déclarer une absence");
  });

  it("compte les jours inclus et les séances impactées", () => {
    expect(daysBetween("2026-10-05", "2026-10-05")).toBe(1);
    expect(daysBetween("2026-10-05", "2026-10-09")).toBe(5);
    expect(sessionsInRange(["2026-10-05", "2026-10-06", "2026-10-12"], "2026-10-05", "2026-10-09")).toBe(2);
  });
});

describe("règles du module congés — stagiaires", () => {
  it("un stagiaire déclare ses absences sans validation, comme un vacataire", () => {
    expect(needsApproval("stagiaire")).toBe(false);
    expect(initialStatus("stagiaire")).toBe("approuvee");
    expect(requestWording("stagiaire").button).toBe("Déclarer une absence");
  });
});

describe("règles du module congés — bénévoles", () => {
  it("un bénévole déclare ses absences sans validation, comme un vacataire", () => {
    expect(needsApproval("benevole")).toBe(false);
    expect(initialStatus("benevole")).toBe("approuvee");
    expect(requestWording("benevole").button).toBe("Déclarer une absence");
  });
});

describe("règles du module congés — congé, maladie, formation validés par la direction (30/11/2026)", () => {
  it("congé, maladie, formation : à valider quel que soit le contrat", () => {
    for (const contract of ["salarie", "vacataire", "prestataire", "stagiaire", "benevole"] as const) {
      for (const kind of ["conge", "maladie", "formation"] as const) {
        expect(needsApproval(contract, kind), `${contract} / ${kind}`).toBe(true);
        expect(initialStatus(contract, kind)).toBe("en_attente");
        expect(requestWording(contract, kind).button).toBe("Demander une absence");
      }
    }
  });

  it("« autre » : à valider pour un salarié, déclarée directement pour les autres contrats", () => {
    expect(initialStatus("salarie", "autre")).toBe("en_attente");
    expect(initialStatus("prestataire", "autre")).toBe("approuvee");
    expect(requestWording("benevole", "autre").button).toBe("Déclarer une absence");
  });
});

describe("absence ajoutée depuis la fiche formateur (07/12/2026)", () => {
  it("direction (admin) : validée ; coordination ou formatrice : congé, maladie, formation « À valider »", async () => {
    const { teamEntryStatus } = await import("@/lib/conges/rules");
    expect(teamEntryStatus("conge", "admin")).toBe("approuvee");
    for (const role of ["coordinator", "trainer"]) {
      for (const kind of ["conge", "maladie", "formation"] as const) expect(teamEntryStatus(kind, role), `${role} / ${kind}`).toBe("en_attente");
      expect(teamEntryStatus("autre", role)).toBe("approuvee");
    }
  });
});
