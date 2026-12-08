"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Changer d'organisation (migration 0065) : pour une personne membre de plusieurs organisations,
// par exemple l'association ParlerEmploi Formation et la SASU ParlerEmploi Centre de formation.
// La base marque le choix (seulement si la personne en est membre), puis le jeton de session est
// rafraîchi : il porte alors la nouvelle organisation et le rôle qu'on y a. Toute la RLS suit.

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function changerOrganisation(orgId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(orgId).success) return { ok: false, error: "Organisation inconnue." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Session expirée : reconnectez-vous." };

  const { data, error } = await supabase.rpc("choisir_organisation", { p_org_id: orgId });
  if (error) return { ok: false, error: "Changement d'organisation indisponible pour le moment." };
  if (data !== true) return { ok: false, error: "Vous n'êtes pas membre de cette organisation." };

  const { error: eJeton } = await supabase.auth.refreshSession();
  if (eJeton) return { ok: false, error: "Choix enregistré : déconnectez-vous puis reconnectez-vous pour l'appliquer." };
  return { ok: true };
}
