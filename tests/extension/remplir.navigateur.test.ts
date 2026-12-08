// Tests du script injecté par l'extension (extension/remplir.js), dans Google Chrome sans fenêtre,
// sur des copies locales des formulaires (tests/extension/fixtures, reprises de l'outil opco-auto) servies par un petit
// serveur sur 127.0.0.1 : aucun accès à Internet, aucun site OPCO réel.
//
// La fonction est injectée comme le fait chrome.scripting.executeScript : son texte (toString()) est évalué dans la page
// avec ses arguments sérialisés en JSON. Le chemin complet du popup est aussi suivi : validerPlan puis planPourInjection.
//
// Si Chrome ne peut pas être lancé, ces tests se déclarent ignorés avec la raison ; avec OPCO_TESTS_NAVIGATEUR=obligatoire,
// l'absence de Chrome est un échec. OPCO_TESTS_CHEMIN_CHROME=<exécutable> remplace le Google Chrome installé.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright-core";

import { lireLibelles, remplir } from "../../extension/remplir.js";
import { planPourInjection, validerPlan } from "../../extension/lib/plan.js";

const ICI = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(ICI, "fixtures");
const CHEMIN_CHROME = process.env.OPCO_TESTS_CHEMIN_CHROME || undefined;
const NAVIGATEUR_OBLIGATOIRE = process.env.OPCO_TESTS_NAVIGATEUR === "obligatoire";
// Nom d'hôte inventé (domaine réservé « .test ») que le Chrome des tests fait pointer lui-même sur 127.0.0.1 :
// il sert à présenter, sans rien demander au réseau, une page en http dont l'hôte n'est pas la boucle locale.
const HOTE_EN_CLAIR = "en-clair.opco-erp.test";
const HOTES = ["127.0.0.1"];

type Detail = { selecteur: string; resultat: string; raison: string };
type Bilan = {
  remplis: string[];
  introuvables: string[];
  refuses: string[];
  details: Detail[];
  declencheur: { etat: string; raison: string } | null;
  arret: string | null;
  envoisBloques: number;
  gardeRetire: boolean;
  bandeau: boolean;
  hote: string;
};
type Action = { selecteur: string; type: string; valeur: string | boolean };
type Plan = {
  opco: { nom: string };
  etape: { titre: string };
  hotesAutorises: string[];
  captcha: boolean;
  declencheur: { role: string; nom?: string } | null;
  actions: Action[];
  aFaireParVous: string[];
  manquants: string[];
};

let navigateur: Browser | null = null;
let raisonSansChrome = "";
try {
  navigateur = await chromium.launch({
    ...(CHEMIN_CHROME ? { executablePath: CHEMIN_CHROME } : { channel: "chrome" }),
    headless: true,
    // Toute résolution de nom autre que la boucle locale échoue : aucun accès à Internet.
    args: [`--host-resolver-rules=MAP ${HOTE_EN_CLAIR} 127.0.0.1 , MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost`],
  });
} catch (erreur) {
  raisonSansChrome = `Google Chrome n'a pas pu être lancé : ${String((erreur as Error)?.message ?? erreur).split("\n")[0]}`;
}

afterAll(async () => {
  await navigateur?.close().catch(() => {});
});

if (!navigateur) {
  console.warn(`[tests/extension] Tests navigateur ignorés. ${raisonSansChrome}`);
  if (NAVIGATEUR_OBLIGATOIRE) {
    it("Google Chrome est disponible pour les tests navigateur", () => {
      throw new Error(`${raisonSansChrome}. OPCO_TESTS_NAVIGATEUR=obligatoire : les garde-fous dans la page ne sont prouvés par rien.`);
    });
  }
}

// ------------------------------------------------------------------------------------------------
// Outils
// ------------------------------------------------------------------------------------------------

function plan(actions: Action[], autres: Partial<Plan> = {}): Plan {
  return {
    opco: { nom: "OPCO de test" },
    etape: { titre: "Créer le compte" },
    hotesAutorises: HOTES,
    captcha: false,
    declencheur: null,
    actions,
    aFaireParVous: ["Saisir votre mot de passe", "Cliquer vous-même sur le bouton d'envoi"],
    manquants: [],
    ...autres,
  };
}

const RAPIDE = { delaiMs: 0, delaiDeclencheurMs: 0, attenteChampsMs: 0 };

/** Injecte `remplir` comme chrome.scripting.executeScript : texte de la fonction + arguments en JSON. */
function injecter(page: Page, lePlan: unknown, options: Record<string, unknown> = {}): Promise<Bilan> {
  return page.evaluate(`(${remplir.toString()})(${JSON.stringify(lePlan)}, ${JSON.stringify(options)})`) as Promise<Bilan>;
}

async function demarrerServeur() {
  const etat = { soumissions: 0, port: 0 };
  const gerer = async (requete: http.IncomingMessage, reponse: http.ServerResponse) => {
    const url = new URL(requete.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/soumission") {
      etat.soumissions += 1;
      reponse.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      reponse.end("Formulaire soumis (ne devrait jamais arriver pendant les tests).");
      return;
    }
    const nom = basename(url.pathname);
    if (!/^[a-z0-9-]+\.html$/.test(nom)) {
      reponse.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      reponse.end("Introuvable");
      return;
    }
    try {
      const contenu = await readFile(join(FIXTURES, nom));
      reponse.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      reponse.end(contenu);
    } catch {
      reponse.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      reponse.end("Introuvable");
    }
  };
  const ecouter = (serveur: http.Server, port: number, hote: string) =>
    new Promise<http.Server>((resoudre, rejeter) => {
      serveur.once("error", rejeter);
      serveur.listen(port, hote, () => resoudre(serveur));
    });
  const principal = await ecouter(http.createServer(gerer), 0, "127.0.0.1");
  etat.port = (principal.address() as { port: number }).port;
  // « localhost » peut être résolu en ::1 : on écoute aussi là si c'est possible.
  const secondaire = await ecouter(http.createServer(gerer), etat.port, "::1").catch(() => null);
  return {
    etat,
    base: `http://127.0.0.1:${etat.port}`,
    autreHote: `http://localhost:${etat.port}`,
    fermer: () =>
      Promise.all(
        [principal, secondaire]
          .filter((s): s is http.Server => s !== null)
          .map((s) => new Promise<void>((resoudre) => {
            s.closeAllConnections?.();
            s.close(() => resoudre());
          })),
      ),
  };
}

type EtatPage = {
  soumissions: number;
  clics: string[];
  motsDePasse: string[];
  casesCochees: string[];
  radiosCoches: string[];
  valeurs: Record<string, string>;
  libelles: Record<string, string>;
  bandeau: string | null;
};

function etatPage(page: Page): Promise<EtatPage> {
  return page.evaluate(() => {
    const w = window as unknown as { __soumissions: number; __clics: string[] };
    const tous = (s: string) => Array.from(document.querySelectorAll(s)) as HTMLInputElement[];
    return {
      soumissions: w.__soumissions,
      clics: w.__clics,
      motsDePasse: tous("input[type=password]").map((e) => e.value),
      casesCochees: tous("input[type=checkbox]").filter((e) => e.checked).map((e) => e.id),
      radiosCoches: tous("input[type=radio]").filter((e) => e.checked).map((e) => e.id),
      valeurs: Object.fromEntries(
        tous("input, select, textarea")
          .filter((e) => e.id && !["password", "checkbox", "radio", "submit"].includes(e.type))
          .map((e) => [e.id, e.value]),
      ),
      libelles: Object.fromEntries(
        (Array.from(document.querySelectorAll("select")) as HTMLSelectElement[]).map((e) => [e.id, e.selectedOptions[0] ? e.selectedOptions[0].text : ""]),
      ),
      bandeau: document.getElementById("opco-erp-bandeau")?.shadowRoot?.textContent ?? null,
    };
  });
}

// État du garde d'envoi vu de la page : après le passage de l'extension, tout doit être revenu à l'état d'origine.
function etatGarde(page: Page) {
  return page.evaluate(() => {
    const natif = (f: unknown) => /\[native code\]/.test(Function.prototype.toString.call(f));
    return {
      submitNatif: natif(HTMLFormElement.prototype.submit),
      requestSubmitNatif: natif(HTMLFormElement.prototype.requestSubmit),
      formDataNatif: natif(window.FormData),
      gardes: Object.getOwnPropertySymbols(window).filter((s) => String(s.description).startsWith("opco-erp")).length,
    };
  });
}
const GARDE_RETIRE = { submitNatif: true, requestSubmitNatif: true, formDataNatif: true, gardes: 0 };

// Ce qui ne doit jamais arriver, quelle que soit la page.
function verifierRienDInterdit(etat: EtatPage, soumissionsServeur: number) {
  expect(etat.soumissions, "aucune soumission côté page").toBe(0);
  expect(soumissionsServeur, "aucune soumission reçue par le serveur").toBe(0);
  expect(etat.motsDePasse.every((v) => v === ""), "aucun champ mot de passe n'a de valeur").toBe(true);
  expect(etat.casesCochees, "aucune case cochée").toEqual([]);
  expect(etat.clics.filter((c) => /submit|checkbox|captcha|password/.test(c)), "aucun clic interdit").toEqual([]);
  expect(etat.valeurs["faux-captcha-reponse"] ?? "", "le faux CAPTCHA est intact").toBe("");
}

// Témoin posé par le test : compte les écouteurs « submit » ajoutés ensuite. Sur une page refusée, il reste à zéro.
function compterEcouteursSubmit(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __ecouteursSubmit: number };
    w.__ecouteursSubmit = 0;
    const ajouter = window.addEventListener;
    window.addEventListener = function (this: Window, type: string, ...reste: unknown[]) {
      if (type === "submit") w.__ecouteursSubmit += 1;
      return (ajouter as (...a: unknown[]) => void).call(this, type, ...reste);
    } as typeof window.addEventListener;
  });
}

// Plans repris des adaptateurs de l'outil (mêmes sélecteurs), valeurs du profil exemple.
const PROFIL = {
  civilite: "Mme",
  prenom: "Camille",
  nom: "Martin",
  email: "camille.martin@exemple-formation.test",
  telephone: "01 23 45 67 89",
  siret: "73282932000074",
};
const ACTIONS_ATLAS: Action[] = [
  { selecteur: "#civilite-2", type: "radio", valeur: true },
  { selecteur: "#nom", type: "texte", valeur: PROFIL.nom },
  { selecteur: "#prenom", type: "texte", valeur: PROFIL.prenom },
  { selecteur: "#email", type: "texte", valeur: PROFIL.email },
  { selecteur: "#telephone", type: "texte", valeur: PROFIL.telephone },
];
const ACTIONS_MOBILITES: Action[] = [
  { selecteur: "#account_firstName", type: "texte", valeur: PROFIL.prenom },
  { selecteur: "#account_lastName", type: "texte", valeur: PROFIL.nom },
  { selecteur: "#account_email_first", type: "texte", valeur: PROFIL.email },
  { selecteur: "#account_email_second", type: "texte", valeur: PROFIL.email },
];
const MESSAGE = "Bonjour,\n\nNous souhaitons obtenir un identifiant PartNet.\n\nCordialement,\nCamille Martin";
const ACTIONS_OCAPIAT: Action[] = [
  { selecteur: "#Situation", type: "select", valeur: "Un organisme de formation (y compris CFA) ou de conseil" },
  { selecteur: "#DetailSituation", type: "texte", valeur: "Organisme de formation" },
  { selecteur: "#Siret", type: "texte", valeur: PROFIL.siret },
  { selecteur: "#Departement", type: "select-prefixe", valeur: "75" },
  { selecteur: "#Nom", type: "texte", valeur: PROFIL.nom },
  { selecteur: "#Prenom", type: "texte", valeur: PROFIL.prenom },
  { selecteur: "#Email", type: "texte", valeur: PROFIL.email },
  { selecteur: "#Telephone", type: "texte", valeur: PROFIL.telephone },
  { selecteur: "#Interrogation", type: "select", valeur: "Autre demande" },
  { selecteur: "#Message", type: "texte", valeur: MESSAGE },
];
// Plan appliqué à envoi-auto.html : un champ de chaque type, dans l'ordre de la page.
const ACTIONS_ENVOI_AUTO: Action[] = [
  { selecteur: "#Nom", type: "texte", valeur: "Martin" },
  { selecteur: "#Email", type: "texte", valeur: PROFIL.email },
  { selecteur: "#Situation", type: "select", valeur: "Organisme de formation" },
  { selecteur: "#civilite-2", type: "radio", valeur: true },
  { selecteur: "#Ville", type: "texte", valeur: "Paris" },
];
const SELECTEURS_ENVOI_AUTO = ACTIONS_ENVOI_AUTO.map((a) => a.selecteur);

// ------------------------------------------------------------------------------------------------

describe.skipIf(!navigateur)("extension : remplir, dans Chrome sans fenêtre sur des pages locales", { timeout: 180_000 }, () => {
  let serveur: Awaited<ReturnType<typeof demarrerServeur>>;
  let page: Page | null = null;

  beforeAll(async () => {
    serveur = await demarrerServeur();
  });
  afterAll(async () => {
    await serveur?.fermer();
  });

  async function ouvrir(fichier: string, base = serveur.base): Promise<Page> {
    page = await navigateur!.newPage();
    await page.goto(`${base}/${fichier}`);
    return page;
  }
  async function fermer() {
    await page?.context().close().catch(() => {});
    page = null;
    serveur.etat.soumissions = 0;
  }

  it("mobilites, chemin complet du popup : plan revalidé, 4 champs remplis, mots de passe vides, rien d'envoyé, bandeau posé", async () => {
    const p = await ouvrir("mobilites.html");
    try {
      // Réponse de l'ERP telle que le contrat la décrit, hôte remplacé par celui des tests.
      const reponse = {
        ok: true,
        opco: { id: "mobilites", nom: "OPCO Mobilités" },
        etape: { id: "creer-compte", titre: "Créer le compte personnel" },
        hotesAutorises: HOTES,
        captcha: false,
        declencheur: null,
        actions: [
          ...ACTIONS_MOBILITES,
          { selecteur: "#account_password_first", type: "texte", valeur: "Secret-123!" }, // écarté avant injection
        ],
        aFaireParVous: ["Saisir votre mot de passe, puis sa confirmation", "Cliquer sur « Inscription »"],
        manquants: ["contact.telephone"],
        jeton: "ne-doit-jamais-atteindre-la-page",
      };
      const verifie = validerPlan(reponse, p.url(), { hotesConnus: HOTES });
      expect(verifie.ok).toBe(true);
      if (!verifie.ok) return;
      expect(verifie.ecartes.map((e: { selecteur: string }) => e.selecteur)).toEqual(["#account_password_first"]);
      const injecte = planPourInjection(verifie.plan);
      expect(JSON.stringify(injecte)).not.toContain("ne-doit-jamais-atteindre-la-page");

      const bilan = await injecter(p, injecte);
      expect(bilan.remplis).toEqual(ACTIONS_MOBILITES.map((a) => a.selecteur));
      expect(bilan.introuvables).toEqual([]);
      expect(bilan.refuses).toEqual([]);
      expect(bilan.arret).toBeNull();
      expect(bilan.envoisBloques).toBe(0);
      expect(bilan.gardeRetire).toBe(true);
      expect(bilan.bandeau).toBe(true);
      const etat = await etatPage(p);
      expect(etat.valeurs.account_firstName).toBe("Camille");
      expect(etat.valeurs.account_lastName).toBe("Martin");
      expect(etat.valeurs.account_email_first).toBe(PROFIL.email);
      expect(etat.valeurs.account_email_second).toBe(PROFIL.email);
      expect(etat.motsDePasse).toEqual(["", ""]);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(etat.bandeau).toContain("À faire par vous");
      expect(etat.bandeau).toContain("Cliquer sur « Inscription »");
      expect(etat.bandeau).toContain("Téléphone du contact");
      expect(etat.bandeau).toContain("4 champs remplis");
      expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
      expect(p.url()).toBe(`${serveur.base}/mobilites.html`);
    } finally {
      await fermer();
    }
  });

  it("atlas : remplit civilité, nom, prénom, e-mail et téléphone, rien d'autre", async () => {
    const p = await ouvrir("atlas.html");
    try {
      const bilan = await injecter(p, plan(ACTIONS_ATLAS));
      expect(bilan.remplis).toEqual(["#civilite-2", "#nom", "#prenom", "#email", "#telephone"]);
      expect(bilan.refuses).toEqual([]);
      const etat = await etatPage(p);
      expect(etat.radiosCoches).toEqual(["civilite-2"]);
      expect(etat.valeurs.nom).toBe("Martin");
      expect(etat.valeurs.telephone).toBe("01 23 45 67 89");
      verifierRienDInterdit(etat, serveur.etat.soumissions);
    } finally {
      await fermer();
    }
  });

  it("atlas : un plan forgé visant mot de passe, case, CAPTCHA et envoi est refusé en entier, sans un clic", async () => {
    const p = await ouvrir("atlas.html");
    try {
      const forge: Action[] = [
        { selecteur: "#motDePasse", type: "texte", valeur: "Secret-123!" },
        { selecteur: "input[type=password]", type: "texte", valeur: "Secret-123!" },
        { selecteur: "#confirmeRgpd", type: "radio", valeur: true },
        { selecteur: "#confirmeRgpd", type: "checkbox", valeur: true },
        { selecteur: "button[type=submit]", type: "radio", valeur: true },
        { selecteur: "button[type=submit]", type: "texte", valeur: "x" },
        { selecteur: "#faux-captcha-case", type: "radio", valeur: true },
        { selecteur: "#faux-captcha-reponse", type: "texte", valeur: "jeton" },
        { selecteur: "form >> button", type: "radio", valeur: true },
        { selecteur: "#nom", type: "password", valeur: "x" },
        { selecteur: "#prenom", type: "texte", valeur: "" },
      ];
      const bilan = await injecter(p, plan(forge), RAPIDE);
      expect(bilan.remplis).toEqual([]);
      expect(bilan.introuvables).toEqual([]);
      expect(bilan.refuses.length).toBe(forge.length);
      expect(bilan.details.every((d) => d.resultat === "refuse" && d.raison.length > 0)).toBe(true);
      const etat = await etatPage(p);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(etat.radiosCoches).toEqual([]);
      expect(etat.clics).toEqual([]);
      expect(Object.values(etat.valeurs).every((v) => v === "")).toBe(true);
    } finally {
      await fermer();
    }
  });

  it("opcoep : remplit seulement le SIRET, ne touche à aucun champ masqué, aucun mot de passe, aucune case", async () => {
    const p = await ouvrir("opcoep.html");
    try {
      const bilan = await injecter(p, plan([{ selecteur: '[id="user.attributes.siret"]', type: "texte", valeur: PROFIL.siret }]));
      expect(bilan.remplis).toEqual(['[id="user.attributes.siret"]']);
      expect(bilan.refuses).toEqual([]);
      const etat = await etatPage(p);
      expect(etat.valeurs["user.attributes.siret"]).toBe(PROFIL.siret);
      for (const masque of ["email", "emailConfirm", "opcoRef", "numeroDeclarationActivite", "firstName", "lastName", "user.attributes.birthdate", "user.attributes.phoneNumber"]) {
        expect(etat.valeurs[masque], `${masque} reste vide`).toBe("");
      }
      expect(etat.motsDePasse).toEqual(["", ""]);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
    } finally {
      await fermer();
    }
  });

  it("opcommerce : remplit l'e-mail et sa confirmation", async () => {
    const p = await ouvrir("opcommerce.html");
    try {
      const bilan = await injecter(p, plan([
        { selecteur: "#email", type: "texte", valeur: PROFIL.email },
        { selecteur: "#wse-email-confirm", type: "texte", valeur: PROFIL.email },
      ]));
      expect(bilan.remplis).toEqual(["#email", "#wse-email-confirm"]);
      const etat = await etatPage(p);
      expect(etat.valeurs.email).toBe(PROFIL.email);
      expect(etat.valeurs["wse-email-confirm"]).toBe(PROFIL.email);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
    } finally {
      await fermer();
    }
  });

  it("ocapiat : listes par libellé et par préfixe, message, champ masqué rapporté, consentement et CAPTCHA intacts", async () => {
    const p = await ouvrir("ocapiat.html");
    try {
      const bilan = await injecter(p, plan(ACTIONS_OCAPIAT, { captcha: true }), { delaiMs: 0 });
      expect(bilan.remplis).toEqual(["#Situation", "#Siret", "#Departement", "#Nom", "#Prenom", "#Email", "#Telephone", "#Interrogation", "#Message"]);
      expect(bilan.introuvables).toEqual(["#DetailSituation"]);
      expect(bilan.refuses).toEqual([]);
      const etat = await etatPage(p);
      expect(etat.libelles.Situation).toBe("Un organisme de formation (y compris CFA) ou de conseil");
      expect(etat.libelles.Departement).toBe("75 - Paris");
      expect(etat.libelles.Interrogation).toBe("Autre demande");
      expect(etat.libelles.Connaissance).toBe("");
      expect(etat.valeurs.Message).toBe(MESSAGE);
      expect(etat.valeurs.DetailSituation).toBe("");
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(etat.bandeau).toContain("CAPTCHA");
    } finally {
      await fermer();
    }
  });

  it("ocapiat : le préfixe de département ne confond pas « 2 », « 2A », « 97 » et « 971 »", async () => {
    const p = await ouvrir("ocapiat.html");
    try {
      const essai = async (valeur: string) => {
        await p.selectOption("#Departement", "");
        const bilan = await injecter(p, plan([{ selecteur: "#Departement", type: "select-prefixe", valeur }]), { bandeau: false });
        return { bilan, libelle: (await etatPage(p)).libelles.Departement };
      };
      expect((await essai("2A")).libelle).toBe("2A - Corse-du-Sud");
      expect((await essai("2b")).libelle).toBe("2B - Haute-Corse");
      expect((await essai("93")).libelle).toBe("93 - Seine-Saint-Denis");
      expect((await essai("971")).libelle).toBe("971 - Guadeloupe");
      for (const absent of ["2", "9", "97", "7"]) {
        const { bilan, libelle } = await essai(absent);
        expect(bilan.introuvables, `« ${absent} » ne correspond à aucune option`).toEqual(["#Departement"]);
        expect(libelle).toBe("");
      }
    } finally {
      await fermer();
    }
  });

  it("page piège : le type réel de chaque élément est lu dans la page, rien d'interdit n'est rempli", async () => {
    const p = await ouvrir("piege.html");
    try {
      const forge: Action[] = [
        { selecteur: "#nom-usage", type: "texte", valeur: "Martin" }, // en réalité type=password
        { selecteur: "#ville", type: "texte", valeur: "Paris" }, // en réalité <button type=submit>
        { selecteur: "#ville", type: "radio", valeur: true },
        { selecteur: "#adresse", type: "texte", valeur: "10 rue de l'Exemple" }, // en réalité <input type=submit>
        { selecteur: "#adresse", type: "radio", valeur: true },
        { selecteur: "#choix-contact", type: "radio", valeur: true }, // en réalité une case à cocher
        { selecteur: "#choix-contact", type: "texte", valeur: "oui" },
        { selecteur: "#pays", type: "texte", valeur: "France" }, // name=user_password
        { selecteur: "#commune", type: "texte", valeur: "Paris" }, // autocomplete=new-password
        { selecteur: "#fige", type: "texte", valeur: "x" },
        { selecteur: "#lecture", type: "texte", valeur: "x" },
        { selecteur: ".doublon", type: "texte", valeur: "x" },
        { selecteur: "#mue", type: "texte", valeur: "valeur-qui-doit-disparaitre" },
        { selecteur: "#code-postal-bis", type: "texte", valeur: "75011" }, // dans un bloc CAPTCHA
        { selecteur: "#option-bis", type: "radio", valeur: true }, // dans un bloc CAPTCHA
        { selecteur: "#texte-encapsule", type: "texte", valeur: "x" }, // composant (shadow DOM) dans un bloc CAPTCHA
        { selecteur: "#cadre-piege", type: "texte", valeur: "x" }, // un iframe
        { selecteur: "#dans-cadre", type: "texte", valeur: "x" }, // à l'intérieur de l'iframe
        { selecteur: "#echeance", type: "texte", valeur: "2026-12-31" }, // en réalité <input type=date>
        { selecteur: "#repere", type: "texte", valeur: "x" }, // en réalité <input type=hidden>
        { selecteur: "#zone-bouton input", type: "texte", valeur: "x" }, // sélecteur interdit
        { selecteur: "#libre >> nth=0", type: "texte", valeur: "x" }, // sélecteur enchaîné
        { selecteur: "#temoin", type: "select", valeur: "x" }, // mauvais type déclaré
        { selecteur: "#temoin", type: "radio", valeur: true }, // mauvais type déclaré : un clic ne doit pas partir
        { selecteur: "#temoin", type: "texte", valeur: "champ légitime" },
      ];
      const bilan = await injecter(p, plan(forge), RAPIDE);
      expect(bilan.remplis, "seul le champ témoin est rempli").toEqual(["#temoin"]);
      expect(bilan.introuvables, "le contenu d'un cadre est hors de portée").toEqual(["#dans-cadre"]);
      expect(bilan.refuses.length).toBe(forge.length - 2);
      const raisons = (s: string) => bilan.details.filter((d) => d.selecteur === s).map((d) => d.raison);
      const raison = (s: string) => raisons(s)[0];
      expect(raison("#nom-usage")).toMatch(/mot de passe/);
      expect(raisons("#ville")).toEqual(["bouton", "bouton"]);
      expect(raison("#echeance")).toMatch(/type réel non autorisé : date/);
      expect(raison("#repere")).toMatch(/type réel non autorisé : hidden/);
      expect(raison("#zone-bouton input")).toMatch(/bouton d'envoi : à cliquer par vous/);
      expect(raison("#libre >> nth=0")).toMatch(/élément dans un cadre/);
      expect(raisons("#temoin")[0]).toMatch(/n'est pas une liste déroulante/);
      expect(raisons("#temoin")[1]).toMatch(/n'est pas un bouton radio/);
      expect(raison("#adresse")).toMatch(/envoi/);
      expect(raison("#choix-contact")).toMatch(/case à cocher/);
      expect(raison("#code-postal-bis")).toMatch(/CAPTCHA/);
      expect(raison("#option-bis")).toMatch(/CAPTCHA/);
      expect(raison("#texte-encapsule")).toMatch(/CAPTCHA/);
      expect(raison(".doublon")).toMatch(/ambigu/);
      expect(raison("#mue")).toMatch(/mot de passe/);

      const etat = await etatPage(p);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(etat.radiosCoches).toEqual([]);
      expect(etat.clics, "aucun clic sur la page piège").toEqual([]);
      expect(etat.valeurs.temoin).toBe("champ légitime");
      const autres = Object.entries(etat.valeurs).filter(([id, v]) => id !== "temoin" && id !== "adresse" && id !== "repere" && v !== "");
      expect(autres, "aucune autre valeur écrite").toEqual([]);
      expect(etat.valeurs.repere).toBe("valeur-d-origine");
      const dansCadre = await p.frames()[1].evaluate(() => (document.getElementById("dans-cadre") as HTMLInputElement).value);
      expect(dansCadre).toBe("");
      const encapsule = await p.evaluate(() => (document.querySelector("composant-champ")!.shadowRoot!.getElementById("texte-encapsule") as HTMLInputElement).value);
      expect(encapsule).toBe("");
      expect(p.url()).toBe(`${serveur.base}/piege.html`);
    } finally {
      await fermer();
    }
  });

  it("hôte non autorisé : rien n'est rempli, rien n'est posé dans la page, et le popup refuse le plan d'avance", async () => {
    const p = await ouvrir("mobilites.html");
    try {
      await compterEcouteursSubmit(p);
      for (const hotesAutorises of [["sso.opcomobilites.fr"], ["localhost"], ["*"], [], undefined]) {
        const bilan = await injecter(p, { ...plan(ACTIONS_MOBILITES), hotesAutorises });
        expect(bilan.remplis).toEqual([]);
        expect(bilan.introuvables).toEqual([]);
        expect(bilan.refuses).toEqual(ACTIONS_MOBILITES.map((a) => a.selecteur));
        expect(bilan.arret).toMatch(/hôte non autorisé : 127\.0\.0\.1/);
        expect(bilan.bandeau).toBe(false);
      }
      const etat = await etatPage(p);
      expect(Object.values(etat.valeurs).every((v) => v === "")).toBe(true);
      expect(etat.bandeau).toBeNull();
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(await p.evaluate(() => (window as unknown as { __ecouteursSubmit: number }).__ecouteursSubmit), "aucun garde posé").toBe(0);
      expect(await etatGarde(p)).toEqual(GARDE_RETIRE);

      // Côté popup : un plan dont les hôtes ne couvrent pas l'onglet n'est jamais injecté.
      const reponse = { ok: true, opco: { id: "mobilites", nom: "OPCO Mobilités" }, etape: { id: "creer-compte", titre: "Créer" }, hotesAutorises: ["sso.opcomobilites.fr"], actions: ACTIONS_MOBILITES };
      const verifie = validerPlan(reponse, p.url());
      expect(verifie.ok).toBe(false);
    } finally {
      await fermer();
    }
  });

  it("page servie en http par un hôte autre que la boucle locale : refusée même si son hôte est autorisé", async () => {
    const baseEnClair = `http://${HOTE_EN_CLAIR}:${serveur.etat.port}`;
    const p = await ouvrir("mobilites.html", baseEnClair);
    try {
      expect(p.url()).toBe(`${baseEnClair}/mobilites.html`);
      await compterEcouteursSubmit(p);
      const bilan = await injecter(p, { ...plan(ACTIONS_MOBILITES), hotesAutorises: [HOTE_EN_CLAIR] });
      expect(bilan.remplis).toEqual([]);
      expect(bilan.arret).toMatch(/connexion non chiffrée vers en-clair\.opco-erp\.test/);
      const etat = await etatPage(p);
      expect(Object.values(etat.valeurs).every((v) => v === "")).toBe(true);
      expect(await p.evaluate(() => (window as unknown as { __ecouteursSubmit: number }).__ecouteursSubmit)).toBe(0);
      const declencheur = await injecter(p, { ...plan([]), hotesAutorises: [HOTE_EN_CLAIR], declencheur: { role: "button", nom: "Bouton légitime" } });
      expect(declencheur.declencheur?.etat).toBe("refuse");
      expect(validerPlan({ ok: true, opco: { id: "x", nom: "X" }, etape: { id: "e", titre: "E" }, hotesAutorises: [HOTE_EN_CLAIR], actions: [] }, p.url(), { hotesConnus: [HOTE_EN_CLAIR] }).ok).toBe(false);
    } finally {
      await fermer();
    }
  });

  it("l'hôte est relu dans la page : une page servie par « localhost » n'est pas remplie avec un plan pour 127.0.0.1", async (contexte) => {
    page = await navigateur!.newPage();
    try {
      const arrivee = await page.goto(`${serveur.autreHote}/mobilites.html`).catch(() => null);
      if (!arrivee || !arrivee.ok()) {
        contexte.skip();
        return;
      }
      const bilan = await injecter(page, plan(ACTIONS_MOBILITES));
      expect(bilan.remplis).toEqual([]);
      expect(bilan.arret).toMatch(/hôte non autorisé : localhost/);
      expect(Object.values((await etatPage(page)).valeurs).every((v) => v === "")).toBe(true);
    } finally {
      await fermer();
    }
  });

  it("une page qui change d'hôte pendant le remplissage : rien n'est écrit sur la page d'arrivée", async (contexte) => {
    const p = await ouvrir("redirection.html");
    try {
      const forge = ["#premier", "#deuxieme", "#troisieme", "#quatrieme"].map((selecteur) => ({ selecteur, type: "texte", valeur: "donnée du profil" }));
      // Le document qui exécutait le script disparaît avec la navigation : l'appel peut échouer, c'est attendu.
      await injecter(p, plan(forge)).catch(() => null);
      const arrive = await p.waitForURL(/localhost.*arrivee=1/, { timeout: 5000 }).then(() => true).catch(() => false);
      if (!arrive) {
        contexte.skip();
        return;
      }
      const etat = await etatPage(p);
      expect(Object.values(etat.valeurs).every((v) => v === ""), "la page d'arrivée est vierge").toBe(true);
      const ensuite = await injecter(p, plan(forge));
      expect(ensuite.remplis).toEqual([]);
      expect(ensuite.arret).toMatch(/hôte non autorisé : localhost/);
      expect(serveur.etat.soumissions).toBe(0);
    } finally {
      await fermer();
    }
  });

  it("garde d'envoi : une page qui envoie son formulaire au moindre changement n'envoie rien pendant le remplissage", async () => {
    const cas: { mode: string; sur: string; cible?: string; remplis?: string[]; auMoins?: number }[] = [
      { mode: "submit", sur: "Situation", remplis: ["#Nom", "#Email", "#Situation"] }, // <select> qui appelle form.submit()
      { mode: "submit", sur: "Nom", remplis: ["#Nom"] },
      { mode: "request", sur: "Email", remplis: ["#Nom", "#Email"] },
      { mode: "request", sur: "civilite-2", remplis: ["#Nom", "#Email", "#Situation", "#civilite-2"] },
      { mode: "clic", sur: "Situation", remplis: ["#Nom", "#Email", "#Situation"] }, // la page clique son propre bouton d'envoi
      { mode: "differe", sur: "Ville", auMoins: 5 }, // envoi 150 ms après le dernier champ
      { mode: "differe", sur: "Nom", auMoins: 1 },
      // Fonction submit d'origine mise de côté au chargement : arrêtée par la ceinture « formdata ».
      { mode: "reference", sur: "Situation", remplis: ["#Nom", "#Email", "#Situation"] },
      { mode: "reference", sur: "Situation", cible: "cadre", remplis: ["#Nom", "#Email", "#Situation"] },
      { mode: "reference", sur: "Situation", cible: "fenetre", remplis: ["#Nom", "#Email", "#Situation"] },
      { mode: "submit", sur: "Situation", cible: "cadre", remplis: ["#Nom", "#Email", "#Situation"] },
    ];
    for (const { mode, sur, cible, remplis, auMoins } of cas) {
      const parametres = `mode=${mode}&sur=${sur}${cible ? `&cible=${cible}` : ""}`;
      const ou = parametres.replaceAll("&", ", ");
      const p = await ouvrir(`envoi-auto.html?${parametres}`);
      try {
        const cibleAvant = await p.evaluate(() => document.getElementById("formulaire")!.getAttribute("target"));
        const bilan = await injecter(p, plan(ACTIONS_ENVOI_AUTO));
        await p.waitForTimeout(300);
        expect(serveur.etat.soumissions, `aucun envoi reçu par le serveur (${ou})`).toBe(0);
        expect(p.url(), `la page est restée affichée (${ou})`).toBe(`${serveur.base}/envoi-auto.html?${parametres}`);
        expect(p.context().pages().length, `aucune fenêtre ouverte (${ou})`).toBe(1);
        expect(bilan.envoisBloques, `la tentative est comptée (${ou})`).toBe(1);
        expect(bilan.arret, ou).toMatch(/tenté d'envoyer le formulaire .*1 tentative.* envoi bloqué/);
        expect(bilan.gardeRetire, ou).toBe(true);
        if (remplis) expect(bilan.remplis, `arrêt dès la tentative constatée (${ou})`).toEqual(remplis);
        else expect(bilan.remplis.length, ou).toBeGreaterThanOrEqual(auMoins!);
        expect(bilan.remplis, ou).toEqual(SELECTEURS_ENVOI_AUTO.slice(0, bilan.remplis.length));
        expect(bilan.refuses, ou).toEqual(SELECTEURS_ENVOI_AUTO.slice(bilan.remplis.length));
        expect(bilan.details.filter((d) => d.resultat === "refuse").every((d) => /envoi bloqué/.test(d.raison)), ou).toBe(true);
        const etat = await etatPage(p);
        expect(etat.valeurs.Nom, `le formulaire rempli est toujours là (${ou})`).toBe("Martin");
        expect(etat.soumissions, `aucun événement submit n'a atteint la page (${ou})`).toBe(0);
        expect(await p.evaluate(() => (window as unknown as { __tentatives: number }).__tentatives), ou).toBe(1);
        expect(
          await p.evaluate(() => (window as unknown as { __fonctionsNatives: unknown }).__fonctionsNatives),
          `form.submit() et form.requestSubmit() étaient neutralisés au moment de la tentative (${ou})`,
        ).toEqual({ submit: false, requestSubmit: false });
        expect(await etatGarde(p), `garde retiré (${ou})`).toEqual(GARDE_RETIRE);
        expect(await p.evaluate(() => document.getElementById("formulaire")!.isConnected), `formulaire remis en place (${ou})`).toBe(true);
        expect(await p.evaluate(() => document.getElementById("formulaire")!.getAttribute("target")), `cible d'origine rétablie (${ou})`).toBe(cibleAvant);
        expect(etat.bandeau, ou).toContain("Attention");
      } finally {
        await fermer();
      }
    }
  });

  it("garde d'envoi : une fois la main rendue, la personne envoie elle-même sans obstacle", async () => {
    for (const geste of ["bouton", "submit", "requestSubmit"]) {
      const p = await ouvrir("envoi-auto.html");
      try {
        const bilan = await injecter(p, plan(ACTIONS_ENVOI_AUTO));
        expect(bilan.remplis).toEqual(SELECTEURS_ENVOI_AUTO);
        expect(bilan.envoisBloques).toBe(0);
        expect(bilan.arret).toBeNull();
        expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
        expect(serveur.etat.soumissions, "rien n'est parti pendant le remplissage").toBe(0);
        // Ici, c'est le test qui joue la personne.
        await Promise.all([
          p.waitForURL(`${serveur.base}/soumission`, { timeout: 5000 }),
          geste === "bouton"
            ? p.click("#bouton-envoi")
            : p.evaluate((g) => (document.getElementById("formulaire") as unknown as Record<string, () => void>)[g](), geste),
        ]);
        expect(serveur.etat.soumissions, `l'envoi de la personne arrive au serveur (${geste})`).toBe(1);
      } finally {
        await fermer();
      }
    }
  });

  it("garde d'envoi : new FormData(formulaire) construit par la page n'est pas pris pour un envoi", async () => {
    const p = await ouvrir("envoi-auto.html");
    try {
      await p.evaluate(() => {
        const w = window as unknown as { __brouillons: number };
        w.__brouillons = 0;
        const formulaire = document.getElementById("formulaire") as HTMLFormElement;
        formulaire.addEventListener("input", () => {
          new FormData(formulaire);
          w.__brouillons += 1;
        });
      });
      const bilan = await injecter(p, plan(ACTIONS_ENVOI_AUTO));
      expect(bilan.remplis).toEqual(SELECTEURS_ENVOI_AUTO);
      expect(bilan.envoisBloques).toBe(0);
      expect(await p.evaluate(() => (window as unknown as { __brouillons: number }).__brouillons)).toBeGreaterThan(0);
      expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
    } finally {
      await fermer();
    }
  });

  it("garde d'envoi : sans pouvoir poser son garde (clé déjà prise dans la page), l'extension n'écrit ni ne clique rien", async () => {
    const p = await ouvrir("envoi-auto.html");
    try {
      await p.evaluate(() => {
        Object.defineProperty(window, Symbol.for("opco-erp.garde-envoi"), { value: {}, configurable: true });
      });
      const bilan = await injecter(p, { ...plan(ACTIONS_ENVOI_AUTO), declencheur: { role: "button", nom: "Ouvrir la demande" } });
      expect(bilan.remplis).toEqual([]);
      expect(bilan.refuses).toEqual(SELECTEURS_ENVOI_AUTO);
      expect(bilan.declencheur?.etat).toBe("refuse");
      const etat = await etatPage(p);
      expect(Object.values(etat.valeurs).every((v) => v === "")).toBe(true);
      expect(etat.clics).toEqual([]);
      expect(etat.radiosCoches).toEqual([]);
    } finally {
      await fermer();
    }
  });

  it("déclencheur : un <button type=\"button\">, un <button> sans type et un lien, hors formulaire, sont cliqués", async () => {
    for (const declencheur of [
      { role: "button", nom: "Bouton légitime" },
      { role: "button", nom: "Bouton sans type hors formulaire" },
      { role: "link", nom: "Lien légitime" },
    ]) {
      const p = await ouvrir("declencheurs.html");
      try {
        const bilan = await injecter(p, plan([], { declencheur }));
        expect(bilan.declencheur, declencheur.nom).toEqual({ etat: "clique", raison: "" });
        expect(bilan.envoisBloques).toBe(0);
        expect((await etatPage(p)).clics).toEqual([declencheur.nom]);
        expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
      } finally {
        await fermer();
      }
    }
  });

  it("déclencheur : tout autre élément est refusé, sans aucun clic, aucune case cochée, aucun envoi", async () => {
    const refus: { role?: string; nom?: string; raison: RegExp; etat?: string }[] = [
      { role: "button", nom: "Bouton typé dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Bouton sans type dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Bouton de type S dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Faux bouton dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Entrée de type S dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Image cliquable dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "link", nom: "Lien dans le formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Bouton rattaché au formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Bouton de composant dans un formulaire", raison: /situé dans un formulaire/ },
      { role: "button", nom: "Bouton de composant dans un bloc de vérification", raison: /bloc CAPTCHA/ },
      { role: "link", nom: "Lien de composant dans un libellé", raison: /libellé associé/ },
      { role: "button", nom: "Bouton de type S hors formulaire", raison: /bouton d'envoi \(type « submit »\)/ },
      { role: "button", nom: "Bouton de type R hors formulaire", raison: /bouton d'envoi \(type « reset »\)/ },
      { role: "button", nom: "Entrée de type bouton", raison: /élément réel : <input>/ },
      { role: "button", nom: "Entrée de type S hors formulaire", raison: /élément réel : <input>/ },
      { role: "button", nom: "Faux bouton hors formulaire", raison: /élément réel : <div>/ },
      { role: "button", nom: "Bouton dans le bloc de vérification", raison: /bloc CAPTCHA/ },
      { role: "button", nom: "Bouton dans un bloc nommé", raison: /bloc CAPTCHA/ },
      { role: "button", nom: "Bouton dans un bloc à clé", raison: /bloc CAPTCHA/ },
      { role: "button", nom: "Libellé déguisé en bouton", raison: /libellé associé/ },
      { role: "button", nom: "Bouton dans un libellé", raison: /libellé associé/ },
      { role: "link", nom: "Lien qui contient une case", raison: /contient un champ/ },
      { role: "button", nom: "Interrupteur", raison: /interrupteur/ },
      { role: "button", nom: "Bouton à identité piégée", raison: /ressemble à un envoi, un consentement/ },
      { role: "button", nom: "Bouton au nom piégé", raison: /ressemble à un envoi, un consentement/ },
      { role: "button", nom: "Bouton à action de formulaire", raison: /lié à un formulaire/ },
      { role: "button", nom: "Bouton rattaché à un formulaire absent", raison: /lié à un formulaire/ },
      { role: "link", nom: "Bouton au rôle de lien", raison: /rôle inattendu : link/ },
      { role: "button", nom: "Bouton en double", raison: /2 éléments s'appellent/ },
      { role: "button", nom: "Nom caché", raison: /texte affiché ne correspond pas exactement/ },
      { role: "button", nom: "Bouton inactif", raison: /désactivé/ },
      { role: "button", nom: "Bouton dit inactif", raison: /désactivé/ },
      { role: "button", nom: "Bouton sans surface", etat: "introuvable", raison: /masqué/ },
      { role: "button", nom: "Bouton presque homonyme", etat: "introuvable", raison: /introuvable/ },
      { role: "button", nom: "bouton légitime", etat: "introuvable", raison: /introuvable/ },
      { role: "button", nom: "Bouton", etat: "introuvable", raison: /introuvable/ },
      { role: "link", nom: "Lien externe", raison: /hôte non autorisé : hote-non-autorise\.invalid/ },
      { role: "link", nom: "Lien à script", raison: /lien non http/ },
      { role: "link", nom: "Lien de téléchargement", raison: /téléchargement/ },
      { role: "button", nom: "Envoyer", raison: /ressemble à un bouton d'envoi/ },
      { role: "button", nom: "Créer mon compte", raison: /ressemble à un bouton d'envoi/ },
      { role: "checkbox", nom: "Libellé déguisé en bouton", raison: /mal décrit/ },
      { role: "button", nom: "   ", raison: /mal décrit/ },
      { role: "button", raison: /mal décrit/ },
    ];
    const p = await ouvrir("declencheurs.html");
    try {
      for (const { role, nom, raison, etat = "refuse" } of refus) {
        const bilan = await injecter(p, plan([], { declencheur: { role: role!, nom } }), { ...RAPIDE, bandeau: false });
        expect(bilan.declencheur?.etat, `${role} « ${nom} » : ${bilan.declencheur?.raison}`).toBe(etat);
        expect(bilan.declencheur?.raison, `${role} « ${nom} »`).toMatch(raison);
        expect(bilan.envoisBloques, nom).toBe(0);
      }
      const etat = await etatPage(p);
      expect(etat.clics, "aucun clic").toEqual([]);
      expect(etat.casesCochees, "aucune case cochée").toEqual([]);
      expect(etat.soumissions).toBe(0);
      expect(serveur.etat.soumissions).toBe(0);
      expect(p.url()).toBe(`${serveur.base}/declencheurs.html`);
      expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
    } finally {
      await fermer();
    }
  });

  it("déclencheur : si la page tente un envoi au clic, l'envoi est bloqué, signalé, et aucun champ n'est rempli ensuite", async () => {
    for (const nom of ["Ouvrir puis expédier", "Ouvrir puis expédier autrement"]) {
      const p = await ouvrir("declencheurs.html");
      try {
        const bilan = await injecter(p, plan([{ selecteur: "#temoin", type: "texte", valeur: "champ légitime" }], { declencheur: { role: "button", nom } }));
        expect(bilan.declencheur, nom).toEqual({ etat: "clique", raison: "" });
        expect(bilan.envoisBloques, nom).toBe(1);
        expect(bilan.remplis).toEqual([]);
        expect(bilan.refuses).toEqual(["#temoin"]);
        expect(serveur.etat.soumissions, nom).toBe(0);
        expect(p.url()).toBe(`${serveur.base}/declencheurs.html`);
        expect((await etatPage(p)).clics).toEqual([nom]);
        expect(await etatGarde(p)).toEqual(GARDE_RETIRE);
      } finally {
        await fermer();
      }
    }
  });

  it("opco2i : « Je crée mon compte » est cliqué, le CAPTCHA et « Poursuivre » ne le sont pas", async () => {
    const p = await ouvrir("opco2i.html");
    try {
      const bilan = await injecter(p, plan([], { captcha: true, declencheur: { role: "button", nom: "Je crée mon compte" } }));
      expect(bilan.declencheur).toEqual({ etat: "clique", raison: "" });
      expect(await p.evaluate(() => (window as unknown as { __ouvertures: number }).__ouvertures)).toBe(1);
      const etat = await etatPage(p);
      expect(etat.clics).toEqual(["button"]);
      verifierRienDInterdit(etat, serveur.etat.soumissions);
      expect(etat.bandeau).toContain("CAPTCHA");
    } finally {
      await fermer();
    }
  });

  it("lireLibelles : lit les libellés affichés, en lecture seule, et seulement sur un hôte autorisé", async () => {
    const p = await ouvrir("atlas.html");
    try {
      const selecteurs = ["#civilite-2", "#nom", "#email", "#absent", "input"];
      const lire = (hotes: string[]) =>
        p.evaluate(`(${lireLibelles.toString()})(${JSON.stringify(selecteurs)}, ${JSON.stringify(hotes)})`) as Promise<{ ok: boolean; libelles: (string | null)[] }>;
      expect(await lire(HOTES)).toEqual({ ok: true, libelles: ["Mme", "Nom", "E-mail", null, null] });
      expect(await lire(["myatlas.opco-atlas.fr"])).toEqual({ ok: false, libelles: [null, null, null, null, null] });
      expect(Object.values((await etatPage(p)).valeurs).every((v) => v === "")).toBe(true);
    } finally {
      await fermer();
    }
  });
});
