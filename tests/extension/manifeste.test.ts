// Contrôles statiques de l'extension : manifeste, fichiers, absence de code distant ou évalué, jeton tenu hors de la page.

import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { ERP_PAR_DEFAUT, HOTES_FORMULAIRES } from "../../extension/lib/hotes.js";
import { lireLibelles, remplir } from "../../extension/remplir.js";

const ICI = dirname(fileURLToPath(import.meta.url));
const EXTENSION = join(ICI, "..", "..", "extension");
const manifeste = JSON.parse(readFileSync(join(EXTENSION, "manifest.json"), "utf8"));
const lire = (chemin: string) => readFileSync(join(EXTENSION, chemin), "utf8");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [relative(EXTENSION, chemin)];
  });
}
const SOURCES = fichiers(EXTENSION).filter((f) => /\.(js|html|css|json)$/.test(f));

function taillePng(chemin: string) {
  const octets = readFileSync(join(EXTENSION, chemin));
  expect(octets.subarray(0, 8).toString("hex"), chemin).toBe("89504e470d0a1a0a");
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}

describe("manifeste", () => {
  it("Manifest V3, permissions limitées à activeTab, scripting et storage", () => {
    expect(manifeste.manifest_version).toBe(3);
    expect([...manifeste.permissions].sort()).toEqual(["activeTab", "scripting", "storage"]);
    expect(manifeste.optional_permissions).toBeUndefined();
    expect(manifeste.optional_host_permissions).toBeUndefined();
    expect(manifeste.content_scripts, "aucun script posé d'office dans les pages").toBeUndefined();
    expect(manifeste.web_accessible_resources, "aucune ressource exposée aux pages").toBeUndefined();
    expect(manifeste.externally_connectable).toBeUndefined();
  });

  it("host_permissions : les hôtes des formulaires du contrat, plus l'ERP, en https", () => {
    const attendus = [...HOTES_FORMULAIRES.map((h: string) => `https://${h}/*`), `${ERP_PAR_DEFAUT}/*`].sort();
    expect([...manifeste.host_permissions].sort()).toEqual(attendus);
    expect(attendus).toContain("https://pef-erp.vercel.app/*");
  });

  it("CSP par défaut de MV3 : aucune politique assouplie", () => {
    expect(manifeste.content_security_policy).toBeUndefined();
  });

  it("popup, options et icônes 16/32/48/128 présents", () => {
    expect(existsSync(join(EXTENSION, manifeste.action.default_popup))).toBe(true);
    expect(existsSync(join(EXTENSION, manifeste.options_ui.page))).toBe(true);
    for (const taille of ["16", "32", "48", "128"]) {
      for (const jeu of [manifeste.icons, manifeste.action.default_icon]) {
        const { largeur, hauteur } = taillePng(jeu[taille]);
        expect([largeur, hauteur], `${jeu[taille]}`).toEqual([Number(taille), Number(taille)]);
      }
    }
  });
});

describe("sources de l'extension", () => {
  it("aucun eval, aucun code construit à partir de texte, aucun innerHTML", () => {
    for (const fichier of SOURCES.filter((f) => f.endsWith(".js"))) {
      // Code seulement : commentaires retirés (les annotations JSDoc citent import('./plan.js')).
      const texte = lire(fichier).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"])\/\/.*$/gm, "$1");
      for (const motif of [/\beval\s*\(/, /new\s+Function\s*\(/, /\binnerHTML\b/, /\bouterHTML\b/, /insertAdjacentHTML/, /document\.write/, /setTimeout\(\s*['"`]/, /\bimport\s*\(/]) {
        expect(motif.test(texte), `${fichier} : ${motif}`).toBe(false);
      }
      // Imports locaux seulement : aucun code chargé depuis le réseau.
      for (const [, chemin] of texte.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        expect(chemin.startsWith("./") || chemin.startsWith("../"), `${fichier} importe ${chemin}`).toBe(true);
      }
    }
  });

  it("pages HTML : scripts locaux en modules, aucun script en ligne ni distant, aucun gestionnaire on…", () => {
    for (const fichier of SOURCES.filter((f) => f.endsWith(".html"))) {
      const texte = lire(fichier);
      const scripts = [...texte.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
      expect(scripts.length, fichier).toBeGreaterThan(0);
      for (const [, attributs, corps] of scripts) {
        expect(corps.trim(), `${fichier} : script en ligne`).toBe("");
        expect(attributs).toMatch(/type="module"/);
        expect(attributs).toMatch(/src="[a-z0-9-]+\.js"/);
      }
      expect(/\son[a-z]+\s*=/i.test(texte), `${fichier} : gestionnaire en ligne`).toBe(false);
      expect(/(src|href)="(https?:)?\/\/(?!pef-erp\.vercel\.app)/.test(texte), `${fichier} : ressource distante`).toBe(false);
    }
  });

  it("le jeton ne quitte jamais le popup et les options : ni le script injecté ni ses arguments ne le voient", () => {
    // Texte exact des fonctions que Chrome sérialise et exécute dans la page.
    for (const fonction of [remplir, lireLibelles]) {
      expect(/jeton|authorization|bearer|chrome\.|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/i.test(fonction.toString()), fonction.name).toBe(false);
    }
    const popup = lire("popup.js");
    const injections = [...popup.matchAll(/executeScript\(\{([\s\S]*?)\}\)/g)].map((m) => m[1]);
    expect(injections).toHaveLength(2);
    for (const injection of injections) expect(injection).not.toMatch(/jeton|etat\.base/);
    expect(injections.some((i) => /world: 'MAIN'[\s\S]*func: remplir[\s\S]*args: \[planPourInjection\(verifie\.plan\)\]/.test(i))).toBe(true);
    expect(injections.some((i) => /func: lireLibelles/.test(i) && !/world/.test(i))).toBe(true);
    // Le jeton n'est rangé que dans chrome.storage.local.
    for (const fichier of SOURCES.filter((f) => f.endsWith(".js"))) {
      expect(/storage\.(sync|session)\.set\([^)]*jeton/.test(lire(fichier)), fichier).toBe(false);
    }
  });

  it("aucune dépendance ni étape de construction : seulement des fichiers servis tels quels", () => {
    expect(existsSync(join(EXTENSION, "package.json"))).toBe(false);
    expect(existsSync(join(EXTENSION, "node_modules"))).toBe(false);
    expect(lire("README.md")).toMatch(/Charger l'extension non empaquetée/);
  });
});
