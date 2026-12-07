import { describe, expect, it } from "vitest";
import { availabilityLabel, excerpt, profilOf } from "@/lib/admission/profil";
import { telLink } from "@/lib/leads/templates";

describe("liste d'attente : ce qu'on sait de la personne", () => {
  it("notes de la fiche, besoin et dernier échange noté, nettoyés", () => {
    const p = profilOf(
      { notes: "  Dispo mardi après-midi   et vendredi matin\n\n\n\npréfère le matin ", entry_need: "Pour le travail", availability: null },
      { contactedAt: "2026-11-23T09:30:00Z", note: " Rappeler en janvier " },
    );
    expect(p).toEqual({
      notes: "Dispo mardi après-midi et vendredi matin\n\npréfère le matin",
      need: "Pour le travail",
      availability: null,
      lastExchange: { day: "23/11/2026", text: "Rappeler en janvier" },
    });
  });

  it("rien de noté : tout est vide (l'écran invite à ouvrir la fiche)", () => {
    expect(profilOf({ notes: "  ", entry_need: null }, { contactedAt: "2026-11-23T09:30:00Z", note: null })).toEqual({
      notes: null,
      need: null,
      availability: null,
      lastExchange: null,
    });
  });

  it("disponibilités cochées sur l'ancien formulaire : libellés dans l'ordre de la journée", () => {
    expect(availabilityLabel(["soir", "matin"])).toBe("Le matin, Le soir");
    expect(availabilityLabel([])).toBeNull();
    expect(availabilityLabel("matin")).toBeNull();
    expect(availabilityLabel(null)).toBeNull();
  });

  it("texte long : le début coupé sur un mot, le reste se déplie", () => {
    expect(excerpt("court")).toEqual({ short: "court", truncated: false });
    const long = "Disponible le matin sauf le mercredi ".repeat(8).trim();
    const { short, truncated } = excerpt(long, 60);
    expect(truncated).toBe(true);
    expect(short.endsWith("…")).toBe(true);
    expect(short.length).toBeLessThanOrEqual(61);
    expect(long.startsWith(short.slice(0, -1))).toBe(true);
    expect(short.slice(0, -1).endsWith(" ")).toBe(false);
  });

  it("appeler : lien tel: au format international, rien si le numéro est inexploitable", () => {
    expect(telLink("06 00 00 00 01")).toBe("tel:+33600000001");
    expect(telLink("+44 7700 900000")).toBe("tel:+447700900000");
    expect(telLink("12")).toBeNull();
    expect(telLink(null)).toBeNull();
  });
});
