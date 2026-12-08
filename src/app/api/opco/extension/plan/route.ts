import { authentifier, refus, repondre } from "@/lib/opco/api-extension";
import { chargerDossier } from "@/lib/opco/donnees";
import { adaptateurs } from "@/lib/opco/adaptateurs";
import { etapePourUrl, planPourExtension } from "@/lib/opco/plan-remplissage";
import { parisDay } from "@/lib/financements/echeances";
import { createAdminClient } from "@/lib/supabase/admin";

// Ce que l'extension peut remplir sur la page ouverte : champs et valeurs, calculés ici avec les
// mêmes règles que l'outil (jamais de mot de passe, de case, de CAPTCHA ni de bouton d'envoi).
export async function GET(request: Request) {
  const auth = await authentifier(request);
  if (!auth.ok) return auth.reponse;

  const url = new URL(request.url).searchParams.get("url");
  if (!url) return refus("Adresse de la page manquante.", 400);

  let dossier;
  try {
    dossier = await chargerDossier(createAdminClient(), auth.appelant.orgId, parisDay(new Date()));
  } catch {
    return refus("Lecture du module OPCO impossible pour le moment. Réessayez dans un instant.", 503);
  }

  const trouve = etapePourUrl(dossier.etat, adaptateurs, url);
  if (!trouve) {
    return repondre({ ok: false, erreur: "Cette page n'est pas un formulaire OPCO pris en charge par l'extension." });
  }
  const plan = planPourExtension(trouve.adaptateur, trouve.etape, dossier.profil);
  if (!plan) {
    return repondre({ ok: false, erreur: "Rien à préremplir sur cette page : l'étape n'a pas de formulaire relevé." });
  }
  return repondre({ ok: true, ...plan });
}
