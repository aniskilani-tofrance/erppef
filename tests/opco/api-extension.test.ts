import { beforeEach, describe, expect, it, vi } from "vitest";
import { empreinteJeton, genererJeton } from "@/lib/opco/jetons";

// L'API de l'extension n'a pas de cookie de session : la vérification du jeton est sa seule porte.
// Faux compte de service : deux tables (jetons, adhésions) et le suivi des mises à jour.
const etat = {
  jetons: [] as { id: string; org_id: string; user_id: string; token_hash: string; revoked_at: string | null }[],
  adhesions: [] as { org_id: string; user_id: string; role: string }[],
  misesAJour: [] as { table: string; valeurs: Record<string, unknown>; id: unknown }[],
};

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      const filtres: Record<string, unknown> = {};
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => {
          filtres[k] = v;
          return q;
        },
        maybeSingle: async () => {
          const source: Record<string, unknown>[] = table === "opco_extension_tokens" ? etat.jetons : etat.adhesions;
          const l = source.find((x) => Object.entries(filtres).every(([k, v]) => x[k] === v));
          return { data: l ?? null, error: null };
        },
        update: (valeurs: Record<string, unknown>) => ({
          eq: async (_k: string, id: unknown) => {
            etat.misesAJour.push({ table, valeurs, id });
            return { error: null };
          },
        }),
      };
      return q;
    },
  }),
}));

const { authentifier } = await import("@/lib/opco/api-extension");

const ORG = "org-1";
const USER = "user-1";

function requete(entete?: string) {
  return new Request("https://pef-erp.vercel.app/api/opco/extension/moi", { headers: entete ? { authorization: entete } : {} });
}

describe("authentifier (API de l'extension)", () => {
  let jeton: string;
  beforeEach(() => {
    jeton = genererJeton().jeton;
    etat.jetons = [{ id: "j1", org_id: ORG, user_id: USER, token_hash: empreinteJeton(jeton), revoked_at: null }];
    etat.adhesions = [{ org_id: ORG, user_id: USER, role: "coordinator" }];
    etat.misesAJour = [];
  });

  it("accepte un jeton valide d'une personne de l'équipe, et note sa dernière utilisation", async () => {
    const r = await authentifier(requete(`Bearer ${jeton}`));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.appelant).toEqual({ orgId: ORG, userId: USER, jetonId: "j1" });
    expect(etat.misesAJour).toHaveLength(1);
    expect(etat.misesAJour[0].table).toBe("opco_extension_tokens");
    expect(etat.misesAJour[0].valeurs).toHaveProperty("last_used_at");
  });

  async function statut(entete?: string) {
    const r = await authentifier(requete(entete));
    expect(r.ok).toBe(false);
    return r.ok ? 0 : r.reponse.status;
  }

  it("refuse sans en-tête, avec un mauvais format ou un jeton inconnu (401)", async () => {
    expect(await statut()).toBe(401);
    expect(await statut(jeton)).toBe(401);
    expect(await statut(`Bearer ${genererJeton().jeton}`)).toBe(401);
    expect(etat.misesAJour).toHaveLength(0);
  });

  it("refuse un jeton révoqué", async () => {
    etat.jetons[0].revoked_at = "2026-12-08T00:00:00Z";
    expect(await statut(`Bearer ${jeton}`)).toBe(401);
  });

  it("refuse si la personne a quitté l'organisation ou n'est plus admin ni coordinator", async () => {
    etat.adhesions = [];
    expect(await statut(`Bearer ${jeton}`)).toBe(401);
    for (const role of ["trainer", "viewer", "setter", "stagiaire"]) {
      etat.adhesions = [{ org_id: ORG, user_id: USER, role }];
      expect(await statut(`Bearer ${jeton}`), role).toBe(401);
    }
    // Une adhésion dans une AUTRE organisation ne compte pas.
    etat.adhesions = [{ org_id: "org-2", user_id: USER, role: "admin" }];
    expect(await statut(`Bearer ${jeton}`)).toBe(401);
  });

  it("répond sans cache et sans dire quelle vérification a échoué", async () => {
    const r = await authentifier(requete(`Bearer ${genererJeton().jeton}`));
    if (r.ok) throw new Error("attendu : refus");
    expect(r.reponse.headers.get("cache-control")).toBe("no-store");
    const corps = await r.reponse.json();
    expect(corps.ok).toBe(false);
    expect(corps.erreur).toMatch(/Jeton absent, inconnu ou révoqué/);
  });
});
