import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Changer d'organisation (migration 0065) : la base décide (membre ou non), puis le jeton est
// rafraîchi. Le comportement de la base est vérifié en rejouant les migrations dans PGlite ;
// ici, l'action serveur et le texte de la migration.

const etat = {
  utilisateur: { id: "u1" } as { id: string } | null,
  rpc: { data: true as unknown, error: null as null | { message: string } },
  appels: [] as { nom: string; args: unknown }[],
  rafraichi: 0,
  erreurRafraichissement: null as null | { message: string },
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: etat.utilisateur } }),
      refreshSession: async () => {
        etat.rafraichi++;
        return { error: etat.erreurRafraichissement };
      },
    },
    rpc: async (nom: string, args: unknown) => {
      etat.appels.push({ nom, args });
      return etat.rpc;
    },
  }),
}));

const { changerOrganisation } = await import("@/components/shell/organisation-actions");
const ORG = "6f1c1f3e-8f0a-4b8e-9a51-0d6c3a2b1e77";

describe("changerOrganisation", () => {
  beforeEach(() => {
    etat.utilisateur = { id: "u1" };
    etat.rpc = { data: true, error: null };
    etat.appels = [];
    etat.rafraichi = 0;
    etat.erreurRafraichissement = null;
  });

  it("marque le choix en base puis rafraîchit le jeton", async () => {
    expect(await changerOrganisation(ORG)).toEqual({ ok: true });
    expect(etat.appels).toEqual([{ nom: "choisir_organisation", args: { p_org_id: ORG } }]);
    expect(etat.rafraichi).toBe(1);
  });

  it("refuse un identifiant mal formé sans rien appeler", async () => {
    const r = await changerOrganisation("pef");
    expect(r.ok).toBe(false);
    expect(etat.appels).toHaveLength(0);
  });

  it("refuse sans session", async () => {
    etat.utilisateur = null;
    expect((await changerOrganisation(ORG)).ok).toBe(false);
    expect(etat.appels).toHaveLength(0);
  });

  it("ne rafraîchit pas le jeton si la personne n'est pas membre", async () => {
    etat.rpc = { data: false, error: null };
    const r = await changerOrganisation(ORG);
    expect(r).toEqual({ ok: false, error: "Vous n'êtes pas membre de cette organisation." });
    expect(etat.rafraichi).toBe(0);
  });

  it("reste prudent si la fonction manque (migration pas appliquée)", async () => {
    etat.rpc = { data: null, error: { message: "function not found" } };
    expect((await changerOrganisation(ORG)).ok).toBe(false);
    expect(etat.rafraichi).toBe(0);
  });
});

describe("migrations 0065 et 0066 : même ordre de choix de l'organisation", () => {
  const m65 = readFileSync("supabase/migrations/20261208000065_organisation_active.sql", "utf8");
  const m66 = readFileSync("supabase/migrations/20261208000066_opco_clients.sql", "utf8");

  it("le hook prend d'abord l'organisation choisie, puis un ordre stable", () => {
    expect(m65).toMatch(/order by mb\.choisie_le desc nulls last, mb\.created_at asc/);
    expect(m66).toMatch(/order by mb\.choisie_le desc nulls last, \(o\.kind = 'interne'\) desc, mb\.created_at asc/);
    expect(m65).not.toMatch(/limit 1;\s*\n\s*claims[\s\S]*limit 1/); // un seul select dans le hook
  });

  it("0065 ne dépend pas de 0066 (pas de colonne kind)", () => {
    expect(m65).not.toMatch(/\bkind\b/);
  });

  it("les fonctions ne sont ouvertes qu'aux personnes connectées", () => {
    expect(m65).toMatch(/revoke execute on function public\.mes_organisations\(\) from public, anon/);
    expect(m65).toMatch(/revoke execute on function public\.choisir_organisation\(uuid\) from public, anon/);
    expect(m65).toMatch(/where user_id = auth\.uid\(\) and org_id = p_org_id/);
  });
});
