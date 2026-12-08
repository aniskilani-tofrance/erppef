import { z } from "zod";
import { authentifier, refus, repondre } from "@/lib/opco/api-extension";
import { chargerDossier, enregistrerEtat } from "@/lib/opco/donnees";
import { trouver } from "@/lib/opco/adaptateurs";
import { noterEtape } from "@/lib/opco/etat";
import { parisDay } from "@/lib/financements/echeances";
import { createAdminClient } from "@/lib/supabase/admin";

const corpsSchema = z.object({
  opcoId: z.string().min(1).max(40),
  etapeId: z.string().min(1).max(80),
  note: z.string().max(500).optional(),
});

// « J'ai terminé cette étape » depuis l'extension. Seules les étapes à formulaire, celles que
// l'extension préremplit, peuvent être notées par ce chemin ; les autres se notent dans l'ERP.
export async function POST(request: Request) {
  const auth = await authentifier(request);
  if (!auth.ok) return auth.reponse;

  let brut: unknown;
  try {
    brut = await request.json();
  } catch {
    return refus("Corps de requête illisible.", 400);
  }
  const lu = corpsSchema.safeParse(brut);
  if (!lu.success) return refus("Requête incomplète : OPCO ou étape manquant.", 400);

  const adaptateur = trouver(lu.data.opcoId);
  const etape = adaptateur?.etapes.find((e) => e.id === lu.data.etapeId);
  if (!adaptateur || !etape) return refus("OPCO ou étape inconnu.", 400);
  if (!etape.formulaire) return refus("Cette étape se note dans l'ERP, pas depuis l'extension.", 400);

  const admin = createAdminClient();
  const aujourdHui = parisDay(new Date());
  try {
    const dossier = await chargerDossier(admin, auth.appelant.orgId, aujourdHui);
    noterEtape(dossier.etat, adaptateur, etape.id, { date: aujourdHui, note: lu.data.note ?? "Noté depuis l'extension Chrome" });
    await enregistrerEtat(admin, dossier, { origine: "extension", auteurId: auth.appelant.userId });
  } catch {
    return refus("Enregistrement impossible pour le moment. Réessayez dans un instant.", 503);
  }
  return repondre({ ok: true });
}
