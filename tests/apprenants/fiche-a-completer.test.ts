import { describe, expect, it } from "vitest";
import { ageOn, birthDateLooksWrong, missingOnFiche, type FicheLearner } from "@/lib/apprenants/fiche-a-completer";

const TODAY = "2026-12-07";
const complete: FicheLearner = {
  gender: "femme",
  birthDate: "1985-04-26",
  phone: "06 00 00 00 01",
  email: "prenom.exemple@exemple.fr",
  city: "Saint-Ouen-sur-Seine",
  postalCode: "93400",
  district: "Les Docks",
  qpv: false,
  activityStatus: "demandeur_emploi",
  levelAssessed: "A2",
};

describe("fiches à compléter", () => {
  it("une fiche complète : rien à signaler", () => {
    expect(missingOnFiche(complete, TODAY)).toEqual([]);
  });

  it("habitant de Saint-Ouen sans quartier (même écrit « St Ouen ») : quartier à compléter", () => {
    expect(missingOnFiche({ ...complete, city: "St Ouen", postalCode: null, district: null }, TODAY)).toEqual(["Quartier"]);
    expect(missingOnFiche({ ...complete, city: "Saint-Denis", postalCode: "93200", district: null }, TODAY)).toEqual([]);
  });

  it("fiche vide : tout est listé dans l'ordre des bilans", () => {
    const empty: FicheLearner = {
      gender: null, birthDate: null, phone: null, email: null, city: null, postalCode: null,
      district: null, qpv: null, activityStatus: null, levelAssessed: null,
    };
    expect(missingOnFiche(empty, TODAY)).toEqual(["Commune", "QPV", "Date de naissance", "Genre", "Situation", "Niveau", "Téléphone"]);
  });

  it("année mal tapée et e-mail sans @ : à vérifier", () => {
    expect(missingOnFiche({ ...complete, birthDate: "0008-11-23", email: "prenomexemple" }, TODAY)).toEqual([
      "Date de naissance à vérifier",
      "E-mail à vérifier",
    ]);
  });

  it("âge plausible de 15 à 100 ans, au jour près", () => {
    expect(ageOn("1985-12-08", TODAY)).toBe(40);
    expect(ageOn("1985-12-07", TODAY)).toBe(41);
    expect(birthDateLooksWrong("2026-10-01", TODAY)).toBe(true);
    expect(birthDateLooksWrong("2011-12-07", TODAY)).toBe(false);
    expect(birthDateLooksWrong("2011-12-08", TODAY)).toBe(true);
    expect(birthDateLooksWrong("1926-01-01", TODAY)).toBe(false);
    expect(birthDateLooksWrong("1925-12-01", TODAY)).toBe(true);
    expect(birthDateLooksWrong(null, TODAY)).toBe(false);
    expect(birthDateLooksWrong("pas une date", TODAY)).toBe(true);
  });
});
