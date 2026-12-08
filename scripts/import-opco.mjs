// Reprend dans le module OPCO le profil et l'avancement de l'outil en ligne de commande
// « opco-parleremploi » (profils/<id>.json et etat/<id>.json).
//
//   node scripts/import-opco.mjs <profil.json> <etat.json> <slug-org> [--dry-run]
//
// Lit NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY dans .env.local (comme les autres
// scripts). Écrit dans opco_profiles, opco_progress et opco_events (migration 0064) de
// l'organisation désignée. Avec --dry-run : affiche ce qui serait écrit.
// N'écrase pas un avancement déjà saisi dans l'ERP : s'arrête si l'organisation en a un.
//
// Pas d'organisation par défaut : le profil OPCO est celui d'une personne morale précise
// (SIRET, NDA). L'organisation « pef » de l'ERP est l'association ParlerEmploi Formation ;
// la SASU ParlerEmploi Centre de formation est une autre personne morale. Ne pas les confondre.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const [cheminProfil, cheminEtat, slug] = args.filter((a) => !a.startsWith("--"));
if (!cheminProfil || !cheminEtat || !slug) {
  console.error("Usage : node scripts/import-opco.mjs <profil.json> <etat.json> <slug-org> [--dry-run]");
  console.error("L'organisation est obligatoire : elle doit être la personne morale décrite par le profil.");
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

const o = profil.organisme ?? {};
console.log(`Organisation de l'ERP qui recevra l'import : ${org.name} (${slug})`);
console.log(`Personne morale décrite par le profil : ${o.denomination ?? "?"} ${o.formeJuridique ?? ""}, SIRET ${o.siret ?? "?"}`);
console.log("Vérifiez que c'est la même personne morale avant d'importer sans --dry-run.");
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

const { data: profilExistant } = await admin.from("opco_profiles").select("data").eq("org_id", org.id).maybeSingle();
if (profilExistant) {
  const d = profilExistant.data?.organisme ?? {};
  console.error(`L'organisation a déjà un profil OPCO (${d.denomination ?? "?"}, SIRET ${d.siret ?? "?"}) : import arrêté pour ne rien écraser.`);
  process.exit(1);
}
const { error: e1 } = await admin.from("opco_profiles").insert({ org_id: org.id, data: profil });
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
