import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { clientPathAllowed, homePathFor, orgKindFromClaim } from "@/lib/org-kind";
import { slugOrganisme, syntheseAvancement } from "@/lib/opco-clients";

describe("slugOrganisme", () => {
  it("donne un identifiant d'URL propre et unique", () => {
    expect(slugOrganisme("Formation Évolution & Cie", "Ab12Cd")).toBe("formation-evolution-cie-ab12cd");
    expect(slugOrganisme("   ", "x9")).toBe("organisme-x9");
    expect(slugOrganisme("a".repeat(80), "zz").length).toBeLessThanOrEqual(43);
  });
});

describe("syntheseAvancement", () => {
  it("compte les comptes actifs et en cours, sans les OPCO sans objet", () => {
    expect(syntheseAvancement(["actif", "a-faire", "compte-cree", "sans-objet", "demande-envoyee"])).toEqual({ actifs: 1, enCours: 2, total: 4 });
    expect(syntheseAvancement([])).toEqual({ actifs: 0, enCours: 0, total: 0 });
  });
});

// Organismes clients du module OPCO (migration 0066) : seules les adresses du module répondent.

describe("clientPathAllowed", () => {
  it("ouvre le module OPCO, son API et la page Mon compte", () => {
    for (const p of ["/opco", "/opco/profil", "/opco/mobilites", "/opco/extension", "/api/opco/extension/plan", "/compte", "/sans-organisation"]) {
      expect(clientPathAllowed(p), p).toBe(true);
    }
  });

  it("ferme tout le reste de l'ERP", () => {
    const erp = [
      "/", "/dashboard", "/apprenants", "/apprenants/123", "/groupes", "/planning", "/seances/1/emargement",
      "/formateurs", "/conges", "/salles", "/qualite", "/rapports", "/financements", "/leads", "/prospection",
      "/candidats-poei", "/formation", "/aide", "/evaluations", "/parametres", "/recherche", "/assistant",
      "/api/cron/alertes", "/api/leads", "/api/financements/opportunites", "/api/veille/entries",
    ];
    for (const p of erp) expect(clientPathAllowed(p), p).toBe(false);
  });

  it("ne se laisse pas tromper par un préfixe ressemblant", () => {
    for (const p of ["/opcox", "/opco-admin", "/comptes", "/compte-rendu", "/api/opcox", "/api/opco-old"]) {
      expect(clientPathAllowed(p), p).toBe(false);
    }
  });
});

describe("orgKindFromClaim", () => {
  it("reconnaît les deux types et rien d'autre", () => {
    expect(orgKindFromClaim("interne")).toBe("interne");
    expect(orgKindFromClaim("opco_client")).toBe("opco_client");
    for (const v of [undefined, null, "", "admin", "OPCO_CLIENT", 1, {}]) expect(orgKindFromClaim(v)).toBeNull();
  });
});

describe("homePathFor", () => {
  it("envoie un client sur le module, l'équipe sur le tableau de bord", () => {
    expect(homePathFor("opco_client")).toBe("/opco");
    expect(homePathFor("interne")).toBe("/dashboard");
  });
});

// Les trois verrous sont branchés : garde-fou contre une régression silencieuse.
describe("verrous branchés", () => {
  const lire = (f: string) => readFileSync(path.resolve(__dirname, "../..", f), "utf8");

  it("le proxy filtre les organisations clientes pour toutes les méthodes", () => {
    const proxy = lire("src/proxy.ts");
    expect(proxy).toMatch(/jwtClaim\(session\?\.access_token, "org_kind"\) === "opco_client" && !clientPathAllowed/);
    // Le bloc client ne dépend pas de la méthode (contrairement au filtre stagiaire, GET seulement).
    const bloc = proxy.slice(proxy.indexOf("Organisme client du module OPCO"), proxy.indexOf("// Stagiaire"));
    expect(bloc).toContain("if (user && !isAuthRoute) {");
    expect(bloc).toContain('request.method !== "GET"');
    expect(bloc).toContain("status: 403");
  });

  it("requireRole refuse toute organisation non interne avant de regarder le rôle", () => {
    const auth = lire("src/lib/auth.ts");
    const fn = auth.slice(auth.indexOf("export async function requireRole"), auth.indexOf("export async function requireOpcoAccess"));
    expect(fn.indexOf('ctx.orgKind !== "interne"')).toBeGreaterThan(-1);
    expect(fn.indexOf('ctx.orgKind !== "interne"')).toBeLessThan(fn.indexOf("allowed.includes"));
  });

  it("la migration 0066 pose le verrou de la base et du stockage", () => {
    const sql = lire("supabase/migrations/20261208000066_opco_clients.sql");
    expect(sql).toContain("as restrictive for all to authenticated");
    expect(sql).toContain("storage_interne_seulement");
    expect(sql).toContain("organizations_kind_guard");
    expect(sql).toMatch(/order by mb\.choisie_le desc nulls last, \(o\.kind = 'interne'\) desc, mb\.created_at asc/);
  });
});
