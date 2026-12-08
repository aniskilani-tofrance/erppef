import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chargerDossier, enregistrerEtat } from "@/lib/opco/donnees";
import { trouver } from "@/lib/opco/adaptateurs";
import { noterEtape, noterStatut } from "@/lib/opco/etat";
import exemple from "./fixtures/exemple.json";

// Faux client Supabase en mémoire : juste les appels utilisés par donnees.ts
// (select/eq/order/maybeSingle, upsert sur conflit, insert). Il vérifie aussi que chaque
// lecture filtre bien l'organisation.
type Ligne = Record<string, unknown>;

function fauxSupabase(tables: Record<string, Ligne[]>) {
  const lectures: { table: string; filtres: Record<string, unknown> }[] = [];
  function requete(table: string) {
    const filtres: Record<string, unknown> = {};
    const lignes = () => (tables[table] ?? []).filter((l) => Object.entries(filtres).every(([k, v]) => l[k] === v));
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => {
        filtres[k] = v;
        return q;
      },
      order: () => q,
      maybeSingle: async () => {
        lectures.push({ table, filtres: { ...filtres } });
        return { data: lignes()[0] ?? null, error: null };
      },
      then: (resoudre: (r: { data: Ligne[]; error: null }) => unknown) => {
        lectures.push({ table, filtres: { ...filtres } });
        return Promise.resolve({ data: lignes(), error: null }).then(resoudre);
      },
      upsert: async (nouvelles: Ligne[] | Ligne, { onConflict }: { onConflict: string }) => {
        const cles = onConflict.split(",");
        for (const n of Array.isArray(nouvelles) ? nouvelles : [nouvelles]) {
          const t = (tables[table] ??= []);
          const i = t.findIndex((l) => cles.every((c) => l[c] === n[c]));
          if (i >= 0) t[i] = { ...t[i], ...n };
          else t.push({ ...n });
        }
        return { error: null };
      },
      insert: async (nouvelles: Ligne[]) => {
        (tables[table] ??= []).push(...nouvelles.map((n, i) => ({ ...n, created_at: `${Date.now()}-${i}` })));
        return { error: null };
      },
    };
    return q;
  }
  return { client: { from: requete } as unknown as SupabaseClient, tables, lectures };
}

const ORG = "11111111-1111-4111-8111-111111111111";
const AUTRE = "22222222-2222-4222-8222-222222222222";
const JOUR = "2026-12-08";

describe("chargerDossier / enregistrerEtat", () => {
  it("premier passage : profil vide, état initialisé pour les 11 OPCO, rien d'enregistré", async () => {
    const { client, tables } = fauxSupabase({});
    const d = await chargerDossier(client, ORG, JOUR);
    expect(d.profilEnregistre).toBe(false);
    expect(Object.keys(d.etat.opco)).toHaveLength(11);
    expect(d.etat.profil).toBe(ORG);
    expect(tables.opco_progress).toBeUndefined();
  });

  it("aller-retour : une étape notée est relue à l'identique, le journal n'est jamais réécrit", async () => {
    const { client, tables } = fauxSupabase({ opco_profiles: [{ org_id: ORG, data: exemple }] });
    const d1 = await chargerDossier(client, ORG, JOUR);
    expect(d1.profilEnregistre).toBe(true);
    noterEtape(d1.etat, trouver("mobilites")!, "creer-compte", { date: JOUR, note: "fait" });
    await enregistrerEtat(client, d1, { origine: "ecran", auteurId: "u1" });

    expect(tables.opco_progress).toHaveLength(11);
    // Deux événements : l'étape notée, et OPCO Santé « sans objet » posé par l'outil (formation continue).
    expect(tables.opco_events).toHaveLength(2);
    expect(tables.opco_events.find((e) => e.opco_id === "mobilites")).toMatchObject({ org_id: ORG, type: "etape-faite", etape: "creer-compte", origine: "ecran", author_id: "u1" });
    expect(tables.opco_events.find((e) => e.opco_id === "sante")).toMatchObject({ type: "statut", statut: "sans-objet", origine: "applicable", author_id: null });

    // Deuxième enregistrement sans changement : aucun événement en double.
    await enregistrerEtat(client, d1, { origine: "ecran", auteurId: "u1" });
    expect(tables.opco_events).toHaveLength(2);

    const d2 = await chargerDossier(client, ORG, JOUR);
    expect(d2.etat.opco.mobilites.etapesFaites).toEqual(["creer-compte"]);
    expect(d2.etat.opco.mobilites.statut).toBe(d1.etat.opco.mobilites.statut);
    expect(d2.dejaEnBase.mobilites).toBe(1);

    // Un statut fixé à la main, puis relu : seul le nouvel événement est ajouté.
    noterStatut(d2.etat, "mobilites", "actif", { date: JOUR, note: "" });
    await enregistrerEtat(client, d2, { origine: "extension", auteurId: "u2" });
    expect(tables.opco_events).toHaveLength(3);
    expect(tables.opco_events[2]).toMatchObject({ opco_id: "mobilites", type: "statut", statut: "actif", origine: "extension", author_id: "u2" });
  });

  it("chaque lecture filtre l'organisation, et un autre organisme ne voit rien", async () => {
    const { client, lectures } = fauxSupabase({
      opco_profiles: [{ org_id: AUTRE, data: exemple }],
      opco_progress: [{ org_id: AUTRE, opco_id: "akto", statut: "actif", depuis: JOUR, etapes_faites: [] }],
    });
    const d = await chargerDossier(client, ORG, JOUR);
    expect(d.profilEnregistre).toBe(false);
    expect(d.etat.opco.akto.statut).not.toBe("actif");
    for (const l of lectures) expect(l.filtres.org_id, l.table).toBe(ORG);
  });

  it("un profil illisible en base n'empêche pas d'ouvrir le module", async () => {
    const { client } = fauxSupabase({ opco_profiles: [{ org_id: ORG, data: { organisme: { siret: 42 } } }] });
    const d = await chargerDossier(client, ORG, JOUR);
    expect(d.profilEnregistre).toBe(true);
    expect(Object.keys(d.etat.opco)).toHaveLength(11);
  });

  it("les événements posés par l'outil gardent leur origine et n'ont pas d'auteur", async () => {
    const profil = { ...exemple, dejaFait: { akto: { statut: "compte-cree", date: "2026-12-01", note: "déjà fait" } } };
    const { client, tables } = fauxSupabase({ opco_profiles: [{ org_id: ORG, data: profil }] });
    const d = await chargerDossier(client, ORG, JOUR);
    await enregistrerEtat(client, d, { origine: "ecran", auteurId: "u1" });
    const auto = (tables.opco_events ?? []).filter((e) => e.origine === "dejaFait");
    expect(auto.length).toBeGreaterThan(0);
    for (const e of auto) expect(e.author_id).toBeNull();
    const relu = await chargerDossier(client, ORG, JOUR);
    expect(relu.etat.opco.akto.statut).toBe("compte-cree");
  });
});
