// Organismes clients du module OPCO : règles pures (testées dans tests/opco-clients/).

// Identifiant d'URL d'une organisation : minuscules sans accents, tirets, suffixe aléatoire
// pour rester unique (organizations.slug est unique).
export function slugOrganisme(nom: string, suffixe: string): string {
  const base = nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  const propre = suffixe.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${base || "organisme"}-${propre || "x"}`;
}

export type SyntheseClient = { actifs: number; enCours: number; total: number };

// Avancement d'un organisme client, pour la liste d'administration.
export function syntheseAvancement(statuts: string[]): SyntheseClient {
  const actifs = statuts.filter((s) => s === "actif").length;
  const enCours = statuts.filter((s) => s !== "actif" && s !== "a-faire" && s !== "sans-objet").length;
  return { actifs, enCours, total: statuts.filter((s) => s !== "sans-objet").length };
}
