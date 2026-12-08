// Reprend dans le module OPCO le profil et l'avancement de l'outil en ligne de commande
// « opco-parleremploi » (profils/<id>.json et etat/<id>.json).
//
//   node scripts/import-opco.mjs <profil.json> [etat.json] [slug-org] [--dry-run]
//
// Exemple :
//   node scripts/import-opco.mjs ~/Desktop/opco-parleremploi/profils/parleremploi.json \
//        ~/Desktop/opco-parleremploi/etat/parleremploi.json pef --dry-run
//
// Lit NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY dans .env.local (comme les autres
// scripts). Écrit dans opco_profiles, opco_progress et opco_events (migration 0064) de
// l'organisation choisie (par défaut « pef »). Avec --dry-run : affiche ce qui serait écrit.
// N'écrase pas un avancement déjà saisi dans l'ERP : s'arrête si l'organisation en a un.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const [cheminProfil, cheminEtat, slug = "pef"] = args.filter((a) => !a.startsWith("--"));
if (!cheminProfil) {
  console.error("Usage : node scripts/import-opco.mjs <profil.json> [etat.json] [slug-org] [--dry-run]");
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    }),
);
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY absent de .env.local.");
  process.exit(1);
}

const profil = JSON.parse(readFileSync(cheminProfil, "utf8"));
delete profil.id; // dans l'ERP, le profil appartient à l'organisation : pas d'identifiant propre
const etat = cheminEtat ? JSON.parse(readFileSync(cheminEtat, "utf8")) : null;

const OPCO = ["akto", "opco2i", "atlas", "opcommerce", "mobilites", "ocapiat", "constructys", "opcoep", "afdas", "uniformation", "sante"];

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: org, error: eOrg } = await admin.from("organizations").select("id, name").eq("slug", slug).maybeSingle();
if (eOrg || !org) {
  console.error(`Organisation « ${slug} » introuvable${eOrg ? ` : ${eOrg.message}` : ""}.`);
  process.exit(1);
}

const avancement = [];
const evenements = [];
for (const [opcoId, e] of Object.entries(etat?.opco ?? {})) {
  if (!OPCO.includes(opcoId)) continue;
  avancement.push({ org_id: org.id, opco_id: opcoId, statut: e.statut, depuis: e.depuis, etapes_faites: e.etapesFaites ?? [] });
  for (const ev of e.evenements ?? []) {
    evenements.push({
      org_id: org.id,
      opco_id: opcoId,
      date: ev.date,
      type: ev.type,
      etape: ev.etape ?? null,
      statut: ev.statut ?? null,
      note: ev.note ?? "",
      origine: ev.auto === "dejaFait" || ev.auto === "applicable" ? ev.auto : "import",
      author_id: null,
    });
  }
}

console.log(`Organisation : ${org.name} (${slug})`);
console.log(`Profil : ${profil.organisme?.denomination ?? "?"}, SIRET ${profil.organisme?.siret ?? "?"}`);
console.log(`Avancement : ${avancement.length} OPCO, ${evenements.length} événement(s)`);
if (dryRun) {
  console.log("\n--dry-run : rien n'est écrit.");
  console.log(JSON.stringify({ avancement, evenements }, null, 2));
  process.exit(0);
}

const { count } = await admin.from("opco_progress").select("id", { count: "exact", head: true }).eq("org_id", org.id);
if (count && avancement.length) {
  console.error(`L'organisation a déjà un avancement OPCO (${count} lignes) : import arrêté pour ne rien écraser.`);
  process.exit(1);
}

const { error: e1 } = await admin.from("opco_profiles").upsert({ org_id: org.id, data: profil }, { onConflict: "org_id" });
if (e1) throw new Error(`Profil : ${e1.message}`);
if (avancement.length) {
  const { error: e2 } = await admin.from("opco_progress").insert(avancement);
  if (e2) throw new Error(`Avancement : ${e2.message}`);
}
if (evenements.length) {
  const { error: e3 } = await admin.from("opco_events").insert(evenements);
  if (e3) throw new Error(`Journal : ${e3.message}`);
}
console.log("Import terminé. Ouvrez /opco pour vérifier.");
