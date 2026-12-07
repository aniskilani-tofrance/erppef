import { describe, expect, it } from "vitest";
import { isSaintOuen } from "@/lib/geo/saint-ouen";

describe("commune de Saint-Ouen (saisie du quartier)", () => {
  it("toutes les écritures de la ville comptent, y compris « St Ouen »", () => {
    for (const city of ["Saint-Ouen", "saint ouen", "Saint-Ouen-sur-Seine", "Saint-ouen-sur-seine", "St Ouen", "ST Ouen", "St-Ouen", "st. ouen", "SAINT OUEN"]) {
      expect(isSaintOuen(city), city).toBe(true);
    }
  });

  it("le code postal 93400 suffit ; les autres communes non", () => {
    expect(isSaintOuen("", "93400")).toBe(true);
    expect(isSaintOuen(null, " 93400 ")).toBe(true);
    for (const city of ["Saint-Denis", "Saint-Ouen-l'Aumône", "Saint Ouen l'Aumone", "Paris", "Westouen", "", null]) {
      expect(isSaintOuen(city), String(city)).toBe(false);
    }
  });
});
