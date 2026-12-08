import { describe, expect, it } from "vitest";
import { empreinteJeton, formeJetonValide, genererJeton, jetonDeLEntete, memeEmpreinte, PREFIXE_JETON } from "@/lib/opco/jetons";

describe("jetons de l'extension Chrome", () => {
  it("génère un jeton préfixé, son empreinte SHA-256 et ses 4 derniers caractères", () => {
    const { jeton, empreinte, indice } = genererJeton();
    expect(jeton.startsWith(PREFIXE_JETON)).toBe(true);
    expect(formeJetonValide(jeton)).toBe(true);
    expect(empreinte).toMatch(/^[0-9a-f]{64}$/);
    expect(empreinte).toBe(empreinteJeton(jeton));
    expect(indice).toBe(jeton.slice(-4));
    // Le format accepté par la base (migration 0064).
    expect(indice).toHaveLength(4);
  });

  it("ne génère jamais deux fois le même jeton", () => {
    const vus = new Set(Array.from({ length: 50 }, () => genererJeton().jeton));
    expect(vus.size).toBe(50);
  });

  it("est déterministe pour un tirage donné (32 octets d'aléa)", () => {
    const fixe = (n: number) => Buffer.alloc(n, 7);
    expect(genererJeton(fixe).jeton).toBe(genererJeton(fixe).jeton);
    expect(genererJeton(fixe).jeton).toHaveLength(PREFIXE_JETON.length + 43);
  });

  it("lit l'en-tête Authorization et refuse tout le reste", () => {
    const { jeton } = genererJeton();
    expect(jetonDeLEntete(`Bearer ${jeton}`)).toBe(jeton);
    expect(jetonDeLEntete(`bearer ${jeton}  `)).toBe(jeton);
    for (const mauvais of [null, undefined, "", jeton, `Basic ${jeton}`, "Bearer ", "Bearer opco_court", `Bearer ${jeton} autre`, `Bearer x${jeton}`]) {
      expect(jetonDeLEntete(mauvais as string | null | undefined), String(mauvais)).toBeNull();
    }
  });

  it("compare deux empreintes sans fuite de temps et sans planter sur des longueurs différentes", () => {
    const a = empreinteJeton("opco_a");
    expect(memeEmpreinte(a, a)).toBe(true);
    expect(memeEmpreinte(a, empreinteJeton("opco_b"))).toBe(false);
    expect(memeEmpreinte(a, a.slice(2))).toBe(false);
  });
});
