// La commune de Saint-Ouen-sur-Seine (93400) : seule commune où l'on saisit le quartier
// (découpage de la Ville, bilans du financeur municipal). Les fiches écrivent la commune de
// mille façons : « Saint-Ouen », « saint ouen », « St Ouen », « ST-Ouen », « Saint-Ouen-sur-Seine »…
// Toutes comptent ; Saint-Ouen-l'Aumône (95) non.

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function isSaintOuen(city: string | null | undefined, postalCode?: string | null): boolean {
  if ((postalCode ?? "").trim() === "93400") return true;
  const c = norm(city ?? "");
  return /(^|[^a-z])(saint|st)\.?[\s-]*ouen([^a-z]|$)/.test(c) && !c.includes("aumone");
}
