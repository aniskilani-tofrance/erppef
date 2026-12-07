import { describe, expect, it } from "vitest";
import { learnerFormInitial } from "@/lib/apprenants/form-initial";

describe("fiche apprenant ouverte depuis une liste (Apprenants ou liste d'attente)", () => {
  it("reprend la fiche telle quelle, notes comprises", () => {
    const v = learnerFormInitial({
      id: "l1",
      first_name: "Prénom",
      last_name: "Exemple",
      phone: "0600000001",
      email: "prenom@exemple.fr",
      level_assessed: "A2",
      notes: "Dispo mardi après-midi",
      entry_need: "Pour le travail",
      birth_date: "1985-04-26",
      gender: "femme",
      city: "Saint-Ouen",
      postal_code: "93400",
      district: "Les Docks",
      qpv: true,
      rqth: false,
      whatsapp_group_consent: true,
      admission_status: "liste_attente",
      oral_test_level: "A2",
    });
    expect(v).toMatchObject({
      id: "l1",
      firstName: "Prénom",
      phone: "0600000001",
      notes: "Dispo mardi après-midi",
      entryNeed: "Pour le travail",
      birthDate: "1985-04-26",
      district: "Les Docks",
      qpv: "oui",
      rqth: "non",
      whatsappGroupConsent: "oui",
      admissionStatus: "liste_attente",
      oralTestLevel: "A2",
    });
  });

  it("champs absents : « non renseigné » partout", () => {
    const v = learnerFormInitial({ id: "l2", first_name: "A", last_name: "B", phone: null, email: null, level_assessed: null });
    expect(v).toMatchObject({
      phone: "",
      email: "",
      notes: "",
      gender: "nc",
      district: "nc",
      qpv: "nc",
      rqth: "nc",
      activityStatus: "nc",
      contactSource: "nc",
      admissionStatus: "nouveau",
      whatsappGroupConsent: "nc",
      oralTestLevel: "nd",
    });
  });
});
