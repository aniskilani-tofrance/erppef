import { describe, expect, it } from "vitest";
import {
  LEARNER_EXPORT_COLUMNS,
  buildLearnersCsv,
  dayFr,
  learnersExportFileName,
  learnersExportTable,
  type ExportEnrollment,
  type ExportLearner,
} from "@/lib/apprenants/export";

const learner = (id: string, over: Partial<ExportLearner> = {}): ExportLearner => ({
  id,
  learner_no: 7,
  first_name: "Prénom",
  last_name: "EXEMPLE",
  gender: "femme",
  birth_date: "1985-04-26",
  phone: "0600000001",
  email: "prenom@exemple.fr",
  city: "Saint-Ouen-sur-Seine",
  district: "Les Docks",
  qpv: true,
  activity_status: "demandeur_emploi",
  level_assessed: "A1",
  france_travail_id: "123",
  admission_status: "inscrit",
  ...over,
});
const enr = (over: Partial<ExportEnrollment>): ExportEnrollment => ({
  groupName: "Groupe A1",
  status: "inscrit",
  enrolledOn: "2026-10-04",
  leftOn: null,
  leaveReason: null,
  ...over,
});
const lines = (csv: string) => csv.replace(/^﻿/, "").split("\r\n");

describe("liste des apprenants → tableur", () => {
  it("avec un cours choisi : une ligne par inscription, en cours d'abord, motif de sortie lisible", () => {
    const rows = learnersExportTable(
      [learner("a")],
      new Map([["a", [enr({ groupName: "Groupe A2", status: "abandon", leftOn: "2026-11-23", leaveReason: "autre : voyage" }), enr({})]]]),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].slice(0, 5)).toEqual(["Groupe A1", "En cours", "04/10/2026", "", ""]);
    expect(rows[1].slice(0, 5)).toEqual(["Groupe A2", "Abandon", "04/10/2026", "23/11/2026", "Autre (voyage)"]);
    expect(rows[0].slice(5)).toEqual([
      "A-0007", "EXEMPLE", "Prénom", "Femme", "26/04/1985", "06 00 00 00 01", "prenom@exemple.fr",
      "Saint-Ouen-sur-Seine", "Les Docks", "Oui", "Demandeur d'emploi", "A1", "Oui", "Inscrit",
    ]);
    expect(rows[0]).toHaveLength(LEARNER_EXPORT_COLUMNS.length);
  });

  it("sans cours choisi : une ligne par personne avec ses groupes en cours ; champs vides laissés vides", () => {
    const rows = learnersExportTable(
      [learner("a"), learner("b", { phone: null, qpv: null, gender: null, birth_date: null, france_travail_id: null, admission_status: null })],
      new Map(),
      new Map([["a", ["Groupe A1", "Atelier"]]]),
    );
    expect(rows[0].slice(0, 2)).toEqual(["Groupe A1, Atelier", "En cours"]);
    expect(rows[1].slice(0, 2)).toEqual(["", ""]);
    expect(rows[1][8]).toBe(""); // genre
    expect(rows[1][10]).toBe(""); // téléphone
    expect(rows[1][14]).toBe(""); // QPV
    expect(rows[1][17]).toBe("Non"); // France Travail
    expect(rows[1][18]).toBe("Nouveau"); // admission
  });

  it("CSV pour Excel : BOM, « ; », CRLF, formules neutralisées", () => {
    const csv = buildLearnersCsv(learnersExportTable([learner("a", { last_name: "=HYPERLINK(1)" })], new Map(), new Map()));
    expect(csv.startsWith("﻿")).toBe(true);
    const [head, row] = lines(csv);
    expect(head).toBe(LEARNER_EXPORT_COLUMNS.join(";"));
    expect(row).toContain(";'=HYPERLINK(1);");
  });

  it("dates sans décalage de fuseau, nom de fichier en lettres simples", () => {
    expect(dayFr("2026-12-01")).toBe("01/12/2026");
    expect(dayFr(null)).toBe("");
    const day = new Date("2026-12-07T10:00:00Z");
    expect(learnersExportFileName("Ville de Saint-Ouen", day)).toBe("apprenants_ville-de-saint-ouen_2026-12-07.csv");
    expect(learnersExportFileName("Cours municipaux A1 — Cordon", day)).toBe("apprenants_cours-municipaux-a1-cordon_2026-12-07.csv");
    expect(learnersExportFileName(null, day)).toBe("apprenants_2026-12-07.csv");
  });
});
