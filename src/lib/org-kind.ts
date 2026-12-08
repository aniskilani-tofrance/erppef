// Type d'organisation (migration 0066, colonne organizations.kind).
//   interne     : Parleremploi et son bac à sable : tout l'ERP, selon le rôle.
//   opco_client : organisme de formation extérieur, client du module OPCO : rien d'autre.
// Fichier sans dépendance serveur : testable (tests/opco-clients/acces.test.ts).
//
// Trois verrous indépendants enferment une organisation cliente dans le module OPCO :
//   1. la base : politiques *_interne_seulement et storage_interne_seulement (migration 0066) ;
//   2. le proxy : clientPathAllowed, pour toutes les méthodes (src/proxy.ts) ;
//   3. l'application : requireRole refuse toute organisation non interne (src/lib/auth.ts).

export type OrgKind = "interne" | "opco_client";

export const ORG_KINDS: readonly OrgKind[] = ["interne", "opco_client"];

// Adresses ouvertes à une organisation cliente. Tout le reste est refusé, toutes méthodes
// confondues : une Server Action part en POST vers l'adresse de la page qui l'appelle.
const CLIENT_ALLOWED_PREFIXES = ["/opco", "/compte", "/api/opco", "/sans-organisation"];

export function clientPathAllowed(pathname: string): boolean {
  return CLIENT_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Le jeton porte org_kind depuis la migration 0066. Absent (jeton plus ancien, migration pas
// encore appliquée) : on ne conclut rien ici, l'appelant relit la base.
export function orgKindFromClaim(value: unknown): OrgKind | null {
  return typeof value === "string" && (ORG_KINDS as readonly string[]).includes(value) ? (value as OrgKind) : null;
}

// Page d'arrivée après connexion selon le type d'organisation.
export function homePathFor(kind: OrgKind): string {
  return kind === "opco_client" ? "/opco" : "/dashboard";
}
