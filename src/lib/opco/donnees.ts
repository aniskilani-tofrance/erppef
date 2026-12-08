import type { SupabaseClient } from "@supabase/supabase-js";
import { adaptateurs } from "./adaptateurs";
import { initialiserEtat, synchroniserEtat } from "./etat";
import { profilSchema, profilVide } from "./profil";
import type { Avis, Etat, EtatOpco, Evenement, Profil, Statut } from "./types";

// Accès aux données du module OPCO (tables de la migration 0064). Côté serveur uniquement.
// La logique (étapes, statuts, relances) reste dans les fonctions pures de src/lib/opco/ :
// ici, on charge un « dossier » (profil + état) et on enregistre ce qui a changé.
//
// Le client passé est soit celui de la personne connectée (RLS : son organisation, admin ou
// coordinator), soit le compte de service pour l'API de l'extension, qui a vérifié le jeton
// et l'organisation AVANT d'appeler ces fonctions. Chaque requête filtre de toute façon org_id.

type Client = SupabaseClient;

export type Origine = "ecran" | "extension" | "import";

export type Dossier = {
  orgId: string;
  profil: Profil;
  // Faux tant que l'organisme n'a jamais enregistré son profil (premier passage : accueil).
  profilEnregistre: boolean;
  etat: Etat;
  // Nombre d'événements déjà en base, par OPCO : ce qui dépasse est nouveau et sera inséré.
  dejaEnBase: Record<string, number>;
  // Changements apportés par la synchronisation avec le profil (OPCO devenu sans objet…).
  avis: Avis[];
};

type LigneAvancement = { opco_id: string; statut: string; depuis: string; etapes_faites: string[] | null };
type LigneEvenement = { opco_id: string; date: string; type: string; etape: string | null; statut: string | null; note: string | null; origine: string };

function lireProfil(data: unknown): Profil {
  const lu = profilSchema.safeParse(data ?? {});
  return lu.success ? (lu.data as Profil) : profilVide();
}

function versEvenement(l: LigneEvenement): Evenement {
  const e: Evenement = { date: l.date, type: l.type as Evenement["type"], note: l.note ?? "" };
  if (l.etape) e.etape = l.etape;
  if (l.statut) e.statut = l.statut as Statut;
  if (l.origine === "dejaFait" || l.origine === "applicable") e.auto = l.origine;
  return e;
}

export async function chargerDossier(supabase: Client, orgId: string, aujourdHui: string): Promise<Dossier> {
  const [{ data: ligneProfil, error: e1 }, { data: avancement, error: e2 }, { data: evenements, error: e3 }] = await Promise.all([
    supabase.from("opco_profiles").select("data").eq("org_id", orgId).maybeSingle(),
    supabase.from("opco_progress").select("opco_id, statut, depuis, etapes_faites").eq("org_id", orgId),
    supabase
      .from("opco_events")
      .select("opco_id, date, type, etape, statut, note, origine")
      .eq("org_id", orgId)
      .order("date", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  const erreur = e1 ?? e2 ?? e3;
  if (erreur) throw new Error(`Lecture du module OPCO impossible : ${erreur.message}`);

  const profil = lireProfil(ligneProfil?.data);
  const lignes = (avancement ?? []) as LigneAvancement[];
  const dejaEnBase: Record<string, number> = {};
  const avis: Avis[] = [];

  let etat: Etat;
  if (lignes.length === 0) {
    etat = initialiserEtat(profil, adaptateurs, aujourdHui, { profilId: orgId });
  } else {
    const opco: Record<string, EtatOpco> = {};
    for (const l of lignes) {
      opco[l.opco_id] = { statut: l.statut as Statut, depuis: l.depuis, etapesFaites: l.etapes_faites ?? [], evenements: [] };
      dejaEnBase[l.opco_id] = 0;
    }
    for (const e of (evenements ?? []) as LigneEvenement[]) {
      const entree = opco[e.opco_id];
      if (!entree) continue;
      entree.evenements.push(versEvenement(e));
      dejaEnBase[e.opco_id] = (dejaEnBase[e.opco_id] ?? 0) + 1;
    }
    etat = { profil: orgId, majLe: aujourdHui, opco };
    synchroniserEtat(etat, profil, adaptateurs, aujourdHui, { avis });
  }

  return { orgId, profil, profilEnregistre: Boolean(ligneProfil), etat, dejaEnBase, avis };
}

// Enregistre l'état : une ligne d'avancement par OPCO (11 lignes au plus) et les événements
// nouveaux. Les événements ne sont jamais réécrits (journal).
export async function enregistrerEtat(
  supabase: Client,
  dossier: Pick<Dossier, "orgId" | "etat" | "dejaEnBase">,
  { origine, auteurId }: { origine: Origine; auteurId: string | null },
): Promise<void> {
  const { orgId, etat, dejaEnBase } = dossier;
  const lignes = Object.entries(etat.opco).map(([opcoId, e]) => ({
    org_id: orgId,
    opco_id: opcoId,
    statut: e.statut,
    depuis: e.depuis,
    etapes_faites: e.etapesFaites,
  }));
  const { error: e1 } = await supabase.from("opco_progress").upsert(lignes, { onConflict: "org_id,opco_id" });
  if (e1) throw new Error(`Enregistrement de l'avancement impossible : ${e1.message}`);

  const nouveaux = Object.entries(etat.opco).flatMap(([opcoId, e]) =>
    e.evenements.slice(dejaEnBase[opcoId] ?? 0).map((ev) => ({
      org_id: orgId,
      opco_id: opcoId,
      date: ev.date,
      type: ev.type,
      etape: ev.etape ?? null,
      statut: ev.statut ?? null,
      note: ev.note ?? "",
      origine: ev.auto ?? origine,
      author_id: ev.auto ? null : auteurId,
    })),
  );
  if (nouveaux.length) {
    const { error: e2 } = await supabase.from("opco_events").insert(nouveaux);
    if (e2) throw new Error(`Enregistrement du journal impossible : ${e2.message}`);
  }
  for (const [opcoId, e] of Object.entries(etat.opco)) dejaEnBase[opcoId] = e.evenements.length;
}

export async function enregistrerProfil(supabase: Client, orgId: string, profil: Profil, auteurId: string): Promise<void> {
  const { error } = await supabase
    .from("opco_profiles")
    .upsert({ org_id: orgId, data: profil, updated_by: auteurId }, { onConflict: "org_id" });
  if (error) throw new Error(`Enregistrement du profil impossible : ${error.message}`);
}
