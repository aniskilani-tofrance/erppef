import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Jetons personnels de l'extension Chrome (table opco_extension_tokens, migration 0064).
// Le jeton n'est montré qu'une fois, à sa création ; la base n'en garde que l'empreinte SHA-256.
// Fonctions pures (sauf le tirage aléatoire) : testées dans tests/opco/jetons.test.ts.

export const PREFIXE_JETON = "opco_";
const MOTIF_JETON = /^opco_[A-Za-z0-9_-]{43}$/;

export type JetonNeuf = { jeton: string; empreinte: string; indice: string };

export function genererJeton(aleatoire: (n: number) => Buffer = randomBytes): JetonNeuf {
  const jeton = `${PREFIXE_JETON}${aleatoire(32).toString("base64url")}`;
  return { jeton, empreinte: empreinteJeton(jeton), indice: jeton.slice(-4) };
}

export function empreinteJeton(jeton: string): string {
  return createHash("sha256").update(jeton, "utf8").digest("hex");
}

export function formeJetonValide(jeton: unknown): jeton is string {
  return typeof jeton === "string" && MOTIF_JETON.test(jeton);
}

// « Authorization: Bearer opco_… » → le jeton, ou null.
export function jetonDeLEntete(entete: string | null | undefined): string | null {
  if (!entete) return null;
  const m = /^Bearer\s+(\S+)\s*$/i.exec(entete);
  return m && formeJetonValide(m[1]) ? m[1] : null;
}

// Comparaison à temps constant de deux empreintes hexadécimales.
export function memeEmpreinte(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
