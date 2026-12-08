"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOpcoAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parisDay } from "@/lib/financements/echeances";
import { trouver } from "@/lib/opco/adaptateurs";
import { chargerDossier, enregistrerEtat, enregistrerProfil as enregistrerProfilEnBase } from "@/lib/opco/donnees";
import { etapesAnterieuresNonFaites, noterEtape, noterRelance, noterStatut, STATUTS } from "@/lib/opco/etat";
import { genererJeton } from "@/lib/opco/jetons";
import { profilSchema, validerProfil } from "@/lib/opco/profil";
import { chercherParSiret, type ProfilDepuisApi } from "@/lib/opco/recherche-entreprises";
import type { Profil } from "@/lib/opco/types";

// Actions du module OPCO. Toutes commencent par requireOpcoAccess (admin ou coordinator, de
// Parleremploi ou d'un organisme client) et utilisent le client de la personne connectée :
// la RLS des tables opco_* (migration 0064) borne tout à son organisation.

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

function aujourdHui(): string {
  return parisDay(new Date());
}

function erreurLisible(e: unknown): string {
  return e instanceof Error ? e.message : "Erreur inconnue.";
}

function rafraichir(opcoId?: string) {
  revalidatePath("/opco");
  if (opcoId) revalidatePath(`/opco/${opcoId}`);
}

// ── Profil ──────────────────────────────────────────────────────────────────

export async function enregistrerProfil(brut: unknown): Promise<ActionResult & { avertissements?: string[] }> {
  const { orgId, userId } = await requireOpcoAccess();
  const lu = profilSchema.safeParse(brut);
  if (!lu.success) return { ok: false, error: "Profil illisible : vérifiez les champs saisis." };
  const profil = lu.data as Profil;
  const { erreurs, avertissements } = validerProfil(profil);
  if (erreurs.length) return { ok: false, error: erreurs.join(" ") };

  const supabase = await createClient();
  try {
    await enregistrerProfilEnBase(supabase, orgId, profil, userId);
    // L'état suit le profil (OPCO devenu sans objet, « déjà fait » ajouté…) : on l'enregistre aussitôt.
    const dossier = await chargerDossier(supabase, orgId, aujourdHui());
    await enregistrerEtat(supabase, dossier, { origine: "ecran", auteurId: userId });
  } catch (e) {
    return { ok: false, error: erreurLisible(e) };
  }
  rafraichir();
  revalidatePath("/opco/profil");
  return { ok: true, message: "Profil enregistré.", avertissements };
}

// Préremplissage depuis l'API publique de l'État (SIRET seulement). N'enregistre rien.
export async function chercherEntreprise(siret: string): Promise<{ ok: true; donnees: ProfilDepuisApi } | { ok: false; error: string }> {
  await requireOpcoAccess();
  const r = await chercherParSiret(String(siret ?? "").replace(/\s+/g, ""));
  return r.ok ? { ok: true, donnees: r.donnees } : { ok: false, error: r.erreur };
}

// ── Avancement ──────────────────────────────────────────────────────────────

const etapeSchema = z.object({
  opcoId: z.string().min(1).max(40),
  etapeId: z.string().min(1).max(80),
  note: z.string().trim().max(500).optional(),
  // Noter une étape alors que des étapes précédentes ne le sont pas : il faut le confirmer.
  forcer: z.boolean().optional(),
});

export type NoterEtapeResult = ActionResult | { ok: false; confirmation: string[] };

export async function noterEtapeFaite(brut: z.infer<typeof etapeSchema>): Promise<NoterEtapeResult> {
  const { orgId, userId } = await requireOpcoAccess();
  const lu = etapeSchema.safeParse(brut);
  if (!lu.success) return { ok: false, error: "Étape inconnue." };
  const adaptateur = trouver(lu.data.opcoId);
  if (!adaptateur || !adaptateur.etapes.some((e) => e.id === lu.data.etapeId)) return { ok: false, error: "Étape inconnue." };

  const supabase = await createClient();
  try {
    const dossier = await chargerDossier(supabase, orgId, aujourdHui());
    const avant = etapesAnterieuresNonFaites(dossier.etat, adaptateur, lu.data.etapeId);
    if (avant.length && !lu.data.forcer) return { ok: false, confirmation: avant.map((e) => e.titre) };
    noterEtape(dossier.etat, adaptateur, lu.data.etapeId, { date: aujourdHui(), note: lu.data.note ?? "" });
    await enregistrerEtat(supabase, dossier, { origine: "ecran", auteurId: userId });
  } catch (e) {
    return { ok: false, error: erreurLisible(e) };
  }
  rafraichir(lu.data.opcoId);
  return { ok: true, message: "Étape notée." };
}

const statutSchema = z.object({
  opcoId: z.string().min(1).max(40),
  statut: z.enum(STATUTS as unknown as [string, ...string[]]),
  note: z.string().trim().max(500).optional(),
});

export async function fixerStatut(brut: z.infer<typeof statutSchema>): Promise<ActionResult> {
  const { orgId, userId } = await requireOpcoAccess();
  const lu = statutSchema.safeParse(brut);
  if (!lu.success || !trouver(lu.data.opcoId)) return { ok: false, error: "Statut ou OPCO inconnu." };

  const supabase = await createClient();
  try {
    const dossier = await chargerDossier(supabase, orgId, aujourdHui());
    noterStatut(dossier.etat, lu.data.opcoId, lu.data.statut, { date: aujourdHui(), note: lu.data.note ?? "" });
    await enregistrerEtat(supabase, dossier, { origine: "ecran", auteurId: userId });
  } catch (e) {
    return { ok: false, error: erreurLisible(e) };
  }
  rafraichir(lu.data.opcoId);
  return { ok: true, message: "Statut mis à jour." };
}

const relanceSchema = z.object({ opcoId: z.string().min(1).max(40), note: z.string().trim().max(500).optional() });

// « J'ai relancé » : redémarre le délai d'attente de la prochaine étape.
export async function noterRelanceFaite(brut: z.infer<typeof relanceSchema>): Promise<ActionResult> {
  const { orgId, userId } = await requireOpcoAccess();
  const lu = relanceSchema.safeParse(brut);
  const adaptateur = lu.success ? trouver(lu.data.opcoId) : undefined;
  if (!lu.success || !adaptateur) return { ok: false, error: "OPCO inconnu." };

  const supabase = await createClient();
  try {
    const dossier = await chargerDossier(supabase, orgId, aujourdHui());
    noterRelance(dossier.etat, adaptateur, { date: aujourdHui(), note: lu.data.note ?? "" });
    await enregistrerEtat(supabase, dossier, { origine: "ecran", auteurId: userId });
  } catch (e) {
    return { ok: false, error: erreurLisible(e) };
  }
  rafraichir(lu.data.opcoId);
  return { ok: true, message: "Relance notée : le délai repart d'aujourd'hui." };
}

// ── Jetons de l'extension Chrome ────────────────────────────────────────────

const jetonSchema = z.object({ libelle: z.string().trim().min(1).max(80).optional() });

// Le jeton n'est renvoyé qu'ici, une seule fois : la base n'en garde que l'empreinte.
export async function creerJeton(brut: z.infer<typeof jetonSchema>): Promise<{ ok: true; jeton: string } | { ok: false; error: string }> {
  const { orgId, userId } = await requireOpcoAccess();
  const lu = jetonSchema.safeParse(brut ?? {});
  if (!lu.success) return { ok: false, error: "Nom du jeton invalide." };
  const { jeton, empreinte, indice } = genererJeton();

  const supabase = await createClient();
  const { error } = await supabase.from("opco_extension_tokens").insert({
    org_id: orgId,
    user_id: userId,
    label: lu.data.libelle || "Extension Chrome",
    token_hash: empreinte,
    token_hint: indice,
  });
  if (error) return { ok: false, error: `Création impossible : ${error.message}` };
  revalidatePath("/opco/extension");
  return { ok: true, jeton };
}

export async function revoquerJeton(id: string): Promise<ActionResult> {
  await requireOpcoAccess();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Jeton inconnu." };
  const supabase = await createClient();
  // La RLS limite la révocation à ses propres jetons (ou à ceux de l'organisation pour l'admin).
  const { data, error } = await supabase
    .from("opco_extension_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("revoked_at", null)
    .select("id");
  if (error) return { ok: false, error: `Révocation impossible : ${error.message}` };
  if (!data?.length) return { ok: false, error: "Jeton introuvable ou déjà révoqué." };
  revalidatePath("/opco/extension");
  return { ok: true, message: "Jeton révoqué : l'extension qui l'utilise est déconnectée." };
}
