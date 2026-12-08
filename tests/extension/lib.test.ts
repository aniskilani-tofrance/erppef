// Tests purs de la logique partagée de l'extension (extension/lib/*.js) : aucun navigateur, aucun réseau.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import * as champs from "../../extension/lib/champs.js";
import { estChampInterdit, nomRessembleAUnEnvoi, raisonDeclencheurRefuse, raisonInterdiction } from "../../extension/lib/champs.js";
import {
  ERP_PAR_DEFAUT,
  HOTES_FORMULAIRES,
  OPCO_PRIS_EN_CHARGE,
  adressePourApi,
  estNomHote,
  hoteAutorise,
  lienErp,
  normaliserBase,
  opcoPourUrl,
  raisonPageRefusee,
} from "../../extension/lib/hotes.js";
import { LIMITES, planPourInjection, validerPlan } from "../../extension/lib/plan.js";
import { appelerErp, lireMoi, lirePlan, normaliserJeton, noterEtapeFaite } from "../../extension/lib/api.js";
import {
  alertesBilan,
  libelleChemin,
  messageEnvoiBloque,
  messageErreurApi,
  noteEtape,
  pluriel,
  resumerAction,
  texteBilan,
} from "../../extension/lib/messages.js";
import { DUREE_SUIVI_MS, cleSuivi, entreeSuivi, entreeValide } from "../../extension/lib/suivi.js";
import { remplir } from "../../extension/remplir.js";

const ICI = dirname(fileURLToPath(import.meta.url));
type Fiche = { champs?: { selecteur: string; type: string; HUMAIN?: boolean }[]; soumission?: { selecteur: string; libelle?: string; HUMAIN?: boolean } };
const reconnaissance = JSON.parse(readFileSync(join(ICI, "fixtures", "reconnaissance.json"), "utf8")) as Record<string, Fiche | string>;

// Hôtes de formulaires fixés par le contrat (docs/opco/CONTRAT.md, lot B).
const HOTES_CONTRAT = [
  "myatlas.opco-atlas.fr",
  "sso.opcomobilites.fr",
  "auth.lopcommerce.com",
  "auth0.lopcommerce.com",
  "moncompte.ocapiat.fr",
  "portail.opco2i.fr",
  "id.opcoep.fr",
];

// Exemple de réponse donné par le contrat pour GET /api/opco/extension/plan.
function reponseContrat(): Record<string, unknown> {
  return {
    ok: true,
    opco: { id: "mobilites", nom: "OPCO Mobilités" },
    etape: { id: "creer-compte", titre: "Créer le compte personnel" },
    hotesAutorises: ["sso.opcomobilites.fr"],
    captcha: false,
    declencheur: null,
    actions: [{ selecteur: "#account_firstName", type: "texte", valeur: "Anis" }],
    aFaireParVous: ["Saisir votre mot de passe, puis sa confirmation", "Cliquer sur « Inscription »"],
    manquants: [],
  };
}
const URL_MOBILITES = "https://sso.opcomobilites.fr/sign-up";

// ------------------------------------------------------------------------------------------------

describe("hôtes", () => {
  it("la liste des formulaires pris en charge est exactement celle du contrat", () => {
    expect([...HOTES_FORMULAIRES].sort()).toEqual([...HOTES_CONTRAT].sort());
    expect(OPCO_PRIS_EN_CHARGE.map((o: { id: string }) => o.id)).toEqual(["atlas", "mobilites", "opcommerce", "ocapiat", "opco2i", "opcoep"]);
    expect(ERP_PAR_DEFAUT).toBe("https://pef-erp.vercel.app");
  });

  it("hoteAutorise accepte le nom d'hôte exact, quels que soient le chemin, le port et la casse", () => {
    const hotes = ["myatlas.opco-atlas.fr"];
    expect(hoteAutorise("https://myatlas.opco-atlas.fr/creer-mon-compte", hotes)).toBe(true);
    expect(hoteAutorise("https://MyAtlas.OPCO-Atlas.fr:443/x?y=1#z", hotes)).toBe(true);
    expect(hoteAutorise("http://127.0.0.1:54321/atlas.html", ["127.0.0.1"])).toBe(true);
    expect(hoteAutorise("https://auth0.lopcommerce.com/u/signup/identifier?state=abc", ["auth.lopcommerce.com", "auth0.lopcommerce.com"])).toBe(true);
  });

  it("hoteAutorise refuse tout ce qui n'est pas exactement un hôte de la liste", () => {
    const hotes = ["myatlas.opco-atlas.fr"];
    for (const url of [
      "https://www.myatlas.opco-atlas.fr/",
      "https://opco-atlas.fr/",
      "https://myatlas.opco-atlas.fr.exemple.test/",
      "https://exemple.test/myatlas.opco-atlas.fr",
      "https://myatlas.opco-atlas.fr@exemple.test/",
      "https://utilisateur:secret@myatlas.opco-atlas.fr/",
      "https://myatlas.opco-atlas.fr./",
      "pas une url",
      "",
      "about:blank",
      "javascript:alert(1)",
      "file:///etc/hosts",
      "chrome-error://chromewebdata/",
      "ftp://myatlas.opco-atlas.fr/",
      "ws://myatlas.opco-atlas.fr/",
    ]) {
      expect(hoteAutorise(url, hotes), url).toBe(false);
    }
    expect(hoteAutorise("http://localhost:8080/", ["127.0.0.1"])).toBe(false);
    for (const liste of [["*"], ["*.opco-atlas.fr"], [], undefined, "myatlas.opco-atlas.fr"]) {
      expect(hoteAutorise("https://myatlas.opco-atlas.fr/", liste)).toBe(false);
    }
  });

  it("raisonPageRefusee : http refusé hors boucle locale", () => {
    expect(raisonPageRefusee("https://sso.opcomobilites.fr/sign-up", ["sso.opcomobilites.fr"])).toBeNull();
    expect(raisonPageRefusee("http://sso.opcomobilites.fr/sign-up", ["sso.opcomobilites.fr"])).toMatch(/non chiffrée/);
    expect(raisonPageRefusee("http://127.0.0.1:4000/x.html", ["127.0.0.1"])).toBeNull();
    expect(raisonPageRefusee("https://exemple.test/", ["sso.opcomobilites.fr"])).toBe("hôte non autorisé : exemple.test");
  });

  it("opcoPourUrl reconnaît les formulaires pris en charge, en https seulement", () => {
    expect(opcoPourUrl("https://sso.opcomobilites.fr/sign-up")?.id).toBe("mobilites");
    expect(opcoPourUrl("https://auth0.lopcommerce.com/u/signup")?.id).toBe("opcommerce");
    expect(opcoPourUrl("https://id.opcoep.fr/auth/realms/x")?.nom).toBe("OPCO EP");
    expect(opcoPourUrl("http://sso.opcomobilites.fr/sign-up")).toBeNull();
    expect(opcoPourUrl("https://www.opcomobilites.fr/")).toBeNull();
    expect(opcoPourUrl("https://pef-erp.vercel.app/opco")).toBeNull();
    expect(opcoPourUrl("chrome://extensions")).toBeNull();
    expect(opcoPourUrl(undefined)).toBeNull();
  });

  it("adressePourApi ne garde que l'origine et le chemin : ni paramètres ni fragment", () => {
    expect(adressePourApi("https://id.opcoep.fr/auth/realms/audience-externe/protocol/openid-connect/registrations?client_id=msel-of&state=jeton#x")).toBe(
      "https://id.opcoep.fr/auth/realms/audience-externe/protocol/openid-connect/registrations",
    );
    expect(adressePourApi("https://sso.opcomobilites.fr/sign-up")).toBe("https://sso.opcomobilites.fr/sign-up");
    expect(adressePourApi("file:///etc/hosts")).toBe("");
    expect(adressePourApi("n'importe quoi")).toBe("");
  });

  it("estNomHote n'accepte qu'un nom d'hôte seul", () => {
    for (const ok of HOTES_CONTRAT.concat(["127.0.0.1", "localhost", "[::1]"])) expect(estNomHote(ok), ok).toBe(true);
    for (const ko of ["https://sso.opcomobilites.fr", "sso.opcomobilites.fr/sign-up", "*.opcoep.fr", "sso.opcomobilites.fr:443", "", "a..b", "-a.fr", "Sso.fr", 42]) {
      expect(estNomHote(ko), String(ko)).toBe(false);
    }
  });

  it("normaliserBase : https obligatoire (sauf boucle locale), origine seule", () => {
    expect(normaliserBase("https://pef-erp.vercel.app/")).toEqual({ ok: true, base: "https://pef-erp.vercel.app" });
    expect(normaliserBase("  https://PEF-ERP.vercel.app  ")).toEqual({ ok: true, base: "https://pef-erp.vercel.app" });
    expect(normaliserBase("http://localhost:3000")).toEqual({ ok: true, base: "http://localhost:3000" });
    for (const ko of ["", "pef-erp.vercel.app", "http://pef-erp.vercel.app", "https://pef-erp.vercel.app/opco", "https://a:b@pef-erp.vercel.app", "https://pef-erp.vercel.app/?x=1", "javascript:alert(1)", null]) {
      const r = normaliserBase(ko);
      expect(r.ok, String(ko)).toBe(false);
      expect(r.erreur).toMatch(/\S/);
    }
    expect(lienErp("https://pef-erp.vercel.app", "/opco/extension")).toBe("https://pef-erp.vercel.app/opco/extension");
    expect(lienErp("n'importe quoi", "opco")).toBe("https://pef-erp.vercel.app/opco");
  });
});

// ------------------------------------------------------------------------------------------------

describe("champs interdits (même logique que estChampInterdit de l'outil)", () => {
  const typeContrat: Record<string, string> = { text: "texte", email: "texte", tel: "texte", date: "texte", textarea: "texte", select: "select", radio: "radio" };

  it("tous les éléments marqués HUMAIN dans reconnaissance.json sont interdits, même déclarés « texte »", () => {
    let vus = 0;
    for (const [opco, fiche] of Object.entries(reconnaissance)) {
      if (!fiche || typeof fiche !== "object") continue;
      const humains = (fiche.champs ?? []).filter((c) => c.HUMAIN) as { selecteur: string }[];
      if (fiche.soumission) humains.push(fiche.soumission);
      for (const champ of humains) {
        vus += 1;
        expect(estChampInterdit({ selecteur: champ.selecteur, type: "texte", valeur: "x" }), `${opco} ${champ.selecteur}`).toBe(true);
        expect(estChampInterdit({ selecteur: champ.selecteur, type: "radio" }), `${opco} ${champ.selecteur}`).toBe(true);
      }
    }
    expect(vus).toBeGreaterThanOrEqual(9);
  });

  it("aucun champ ordinaire relevé dans reconnaissance.json n'est interdit", () => {
    let vus = 0;
    for (const [opco, fiche] of Object.entries(reconnaissance)) {
      if (!fiche || typeof fiche !== "object") continue;
      for (const champ of (fiche.champs ?? []).filter((c) => !c.HUMAIN)) {
        vus += 1;
        const type = typeContrat[champ.type];
        expect(type, `${opco} ${champ.selecteur}`).toBeTruthy();
        expect(estChampInterdit({ selecteur: champ.selecteur, type }), `${opco} ${champ.selecteur}`).toBe(false);
      }
    }
    expect(vus).toBeGreaterThanOrEqual(25);
  });

  it("refuse par le type déclaré : mot de passe, case, CAPTCHA, envoi et tout type inconnu", () => {
    for (const type of ["password", "mot-de-passe", "checkbox", "case", "captcha", "submit", "bouton", "date", "fichier", "", undefined, null, 42]) {
      expect(estChampInterdit({ selecteur: "#champ", type }), `type ${String(type)}`).toBe(true);
    }
    for (const type of ["texte", "select", "select-prefixe", "radio"]) {
      expect(estChampInterdit({ selecteur: "#champ", type }), type).toBe(false);
    }
  });

  it("refuse par le sélecteur : variantes d'écriture, cadres et sélecteurs absents", () => {
    for (const selecteur of [
      'input[type="password"]',
      "input[type='password']",
      "#mot_de_passe",
      "#mot-de-passe",
      "#MotDePasse",
      "#pwd",
      "#mdp",
      ".g-recaptcha textarea",
      "#g-recaptcha-response",
      "#h-captcha",
      ".cf-turnstile input",
      "input[type=checkbox]",
      "#cgu",
      "#accepteConditions",
      "#consentement",
      "#optin",
      "input[type=submit]",
      "button",
      "#btn-envoyer",
      "#valider",
      "input[type=hidden]",
      "input[type=file]",
      "iframe",
      "iframe >> #champ",
      "#bloc >> #champ",
    ]) {
      expect(estChampInterdit({ selecteur, type: "texte" }), selecteur).toBe(true);
    }
    expect(estChampInterdit({ type: "texte" })).toBe(true);
    expect(estChampInterdit({ selecteur: "", type: "texte" })).toBe(true);
    expect(estChampInterdit({ selecteur: 12, type: "texte" })).toBe(true);
    expect(estChampInterdit(null)).toBe(true);
    expect(estChampInterdit(undefined)).toBe(true);
    expect(raisonInterdiction({ selecteur: "#motDePasse", type: "texte" })).toMatch(/mot de passe/);
    expect(raisonInterdiction({ selecteur: "#cgu", type: "radio" })).toMatch(/consentement/);
  });

  it("nomRessembleAUnEnvoi : envois, validations, acceptations et connexions refusés ; le déclencheur OPCO 2i passe", () => {
    for (const nom of [
      "Envoyer", "Envoyer ma demande", "Soumettre", "Valider", "Je valide", "Inscription", "S'inscrire", "Je m’inscris", "Continuer",
      "Poursuivre", "Étape suivante", "Confirmer", "J'accepte", "J'ai lu et j'approuve", "Tout autoriser", "Enregistrer", "Terminer",
      "Finaliser", "Transmettre ma demande", "Déposer", "Payer", "Se connecter", "Connexion", "Créer mon compte", "Créer un compte",
      "OK", "Submit", "Mot de passe oublié", "Je ne suis pas un robot",
    ]) {
      expect(nomRessembleAUnEnvoi(nom), nom).toBe(true);
    }
    for (const [opco, fiche] of Object.entries(reconnaissance)) {
      if (typeof fiche === "object" && fiche?.soumission?.libelle) expect(nomRessembleAUnEnvoi(fiche.soumission.libelle), opco).toBe(true);
    }
    for (const nom of ["Je crée mon compte", "Ouvrir la demande", "Afficher la suite", "Nous contacter"]) {
      expect(nomRessembleAUnEnvoi(nom), nom).toBe(false);
    }
    expect(raisonDeclencheurRefuse({ role: "button", nom: "Je crée mon compte" })).toBeNull();
    expect(raisonDeclencheurRefuse({ role: "button", nom: "Valider" })).toMatch(/ressemble à un bouton d'envoi/);
    expect(raisonDeclencheurRefuse({ role: "checkbox", nom: "Ouvrir" })).toMatch(/mal décrit/);
    expect(raisonDeclencheurRefuse({ role: "button", nom: "  " })).toMatch(/mal décrit/);
    expect(raisonDeclencheurRefuse("Ouvrir")).toMatch(/mal décrit/);
  });

  it("le script injecté porte des copies identiques des motifs (il ne peut rien importer)", () => {
    const source = remplir.toString();
    const motifs = ["MOTIF_MOT_DE_PASSE", "MOTIF_CAPTCHA", "MOTIF_CONSENTEMENT", "MOTIF_ENVOI", "MOTIF_ENVOI_IDENTITE", "MOTIF_NON_MODIFIABLE", "MOTIF_NOM_ENVOI"] as const;
    for (const nom of motifs) {
      const trouve = new RegExp(`const ${nom} =([^;]+);`).exec(source);
      expect(trouve, nom).not.toBeNull();
      const valeur = new Function(`return (${trouve![1]});`)();
      expect(valeur, nom).toBe((champs as Record<string, unknown>)[nom]);
    }
    expect(source).toContain(`const TYPES_PERMIS = ${JSON.stringify([...champs.TYPES_PERMIS]).replaceAll('"', "'").replaceAll(",", ", ")};`);
  });
});

// ------------------------------------------------------------------------------------------------

describe("validerPlan : revalidation du plan reçu avant toute injection", () => {
  it("accepte l'exemple du contrat et ne garde que les clés connues", () => {
    const r = validerPlan({ ...reponseContrat(), jeton: "secret", inattendu: { x: 1 } }, `${URL_MOBILITES}?state=abc`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan).toEqual({
      opco: { id: "mobilites", nom: "OPCO Mobilités" },
      etape: { id: "creer-compte", titre: "Créer le compte personnel" },
      hotesAutorises: ["sso.opcomobilites.fr"],
      captcha: false,
      declencheur: null,
      actions: [{ selecteur: "#account_firstName", type: "texte", valeur: "Anis" }],
      aFaireParVous: ["Saisir votre mot de passe, puis sa confirmation", "Cliquer sur « Inscription »"],
      manquants: [],
    });
    expect(r.ecartes).toEqual([]);
    expect(r.declencheurRefuse).toBe("");
  });

  it("refuse une réponse qui n'est pas un plan", () => {
    for (const reponse of [null, undefined, "ok", [], { ok: false, erreur: "Aucun formulaire" }, { ...reponseContrat(), ok: "true" }]) {
      expect(validerPlan(reponse, URL_MOBILITES).ok).toBe(false);
    }
    expect(validerPlan({ ...reponseContrat(), opco: { id: "mobilites" } }, URL_MOBILITES).ok).toBe(false);
    expect(validerPlan({ ...reponseContrat(), etape: null }, URL_MOBILITES).ok).toBe(false);
    expect(validerPlan({ ...reponseContrat(), actions: "#a" }, URL_MOBILITES).ok).toBe(false);
  });

  it("l'hôte de l'onglet doit être dans hotesAutorises, en https", () => {
    const refus = (url: string) => validerPlan(reponseContrat(), url);
    expect(refus("https://myatlas.opco-atlas.fr/creer-mon-compte")).toEqual({ ok: false, erreur: expect.stringMatching(/hôte non autorisé : myatlas\.opco-atlas\.fr/) });
    expect(refus("http://sso.opcomobilites.fr/sign-up")).toEqual({ ok: false, erreur: expect.stringMatching(/non chiffrée/) });
    expect(refus("https://sso.opcomobilites.fr.exemple.test/sign-up").ok).toBe(false);
    expect(refus("https://utilisateur:secret@sso.opcomobilites.fr/").ok).toBe(false);
    expect(refus("").ok).toBe(false);
  });

  it("refuse un hôte mal écrit, un joker ou un hôte hors des formulaires pris en charge", () => {
    for (const hotesAutorises of [[], undefined, "sso.opcomobilites.fr", ["*"], ["*.opcomobilites.fr"], ["https://sso.opcomobilites.fr"], ["sso.opcomobilites.fr", "exemple.test"], ["sso.opcomobilites.fr", 42]]) {
      expect(validerPlan({ ...reponseContrat(), hotesAutorises }, URL_MOBILITES).ok, JSON.stringify(hotesAutorises)).toBe(false);
    }
    // Hôtes connus fournis explicitement (pages locales de test) : la même règle s'applique.
    expect(validerPlan({ ...reponseContrat(), hotesAutorises: ["127.0.0.1"] }, "http://127.0.0.1:3000/mobilites.html", { hotesConnus: ["127.0.0.1"] }).ok).toBe(true);
    expect(validerPlan({ ...reponseContrat(), hotesAutorises: ["127.0.0.1"] }, "http://127.0.0.1:3000/mobilites.html").ok).toBe(false);
    // Casse et doublons nettoyés.
    const r = validerPlan({ ...reponseContrat(), hotesAutorises: [" SSO.opcomobilites.fr", "sso.opcomobilites.fr"] }, URL_MOBILITES);
    expect(r.ok && r.plan.hotesAutorises).toEqual(["sso.opcomobilites.fr"]);
  });

  it("écarte, sans les envoyer à la page, les actions qui visent un mot de passe, une case, un CAPTCHA, un envoi ou un cadre", () => {
    const actions = [
      { selecteur: "#account_firstName", type: "texte", valeur: "Camille" },
      { selecteur: "#account_password_first", type: "texte", valeur: "Secret-123!" },
      { selecteur: "input[type=password]", type: "texte", valeur: "Secret-123!" },
      { selecteur: "#confirmeRgpd", type: "radio", valeur: true },
      { selecteur: "#confirmeRgpd", type: "checkbox", valeur: true },
      { selecteur: "#g-recaptcha-response", type: "texte", valeur: "x" },
      { selecteur: "button[type=submit]", type: "radio", valeur: true },
      { selecteur: "iframe >> #champ", type: "texte", valeur: "x" },
      { selecteur: "#date", type: "date", valeur: "2026-12-31" },
      { selecteur: "#vide", type: "texte", valeur: "   " },
      { selecteur: "#objet", type: "texte", valeur: { a: 1 } },
      { selecteur: "#long", type: "texte", valeur: "x".repeat(LIMITES.valeur + 1) },
      { selecteur: "#civilite-2", type: "radio", valeur: "Mme" },
      { selecteur: "#Departement", type: "select-prefixe", valeur: 75 },
      { selecteur: "#Telephone", type: "texte", valeur: "  01 23 45 67 89  ", libelle: "Téléphone" },
    ];
    const r = validerPlan({ ...reponseContrat(), actions }, URL_MOBILITES);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.actions).toEqual([
      { selecteur: "#account_firstName", type: "texte", valeur: "Camille" },
      { selecteur: "#civilite-2", type: "radio", valeur: true },
      { selecteur: "#Departement", type: "select-prefixe", valeur: "75" },
      { selecteur: "#Telephone", type: "texte", valeur: "01 23 45 67 89", libelle: "Téléphone" },
    ]);
    expect(r.ecartes.map((e: { selecteur: string }) => e.selecteur)).toEqual([
      "#account_password_first", "input[type=password]", "#confirmeRgpd", "#confirmeRgpd", "#g-recaptcha-response",
      "button[type=submit]", "iframe >> #champ", "#date", "#vide", "#objet", "#long",
    ]);
    expect(r.ecartes.every((e: { raison: string }) => e.raison.length > 0)).toBe(true);
    for (const action of r.plan.actions) expect(estChampInterdit(action)).toBe(false);
  });

  it("limite le nombre de champs", () => {
    const actions = Array.from({ length: LIMITES.actions + 5 }, (_, i) => ({ selecteur: `#c${i}`, type: "texte", valeur: "x" }));
    const r = validerPlan({ ...reponseContrat(), actions }, URL_MOBILITES);
    expect(r.ok && r.plan.actions.length).toBe(LIMITES.actions);
    expect(r.ok && r.ecartes.length).toBe(5);
  });

  it("déclencheur : celui d'OPCO 2i est gardé, un bouton d'envoi ou une description bancale est écarté", () => {
    const base = { ...reponseContrat(), hotesAutorises: ["portail.opco2i.fr"], captcha: true, actions: [] };
    const ok = validerPlan({ ...base, declencheur: { role: "button", nom: "Je crée mon compte" } }, "https://portail.opco2i.fr/");
    expect(ok.ok && ok.plan.declencheur).toEqual({ role: "button", nom: "Je crée mon compte" });
    expect(ok.ok && ok.plan.captcha).toBe(true);
    for (const declencheur of [{ role: "button", nom: "Valider" }, { role: "checkbox", nom: "Ouvrir" }, { role: "button" }, "Je crée mon compte"]) {
      const r = validerPlan({ ...base, declencheur }, "https://portail.opco2i.fr/");
      expect(r.ok, JSON.stringify(declencheur)).toBe(true);
      if (!r.ok) continue;
      expect(r.plan.declencheur).toBeNull();
      expect(r.declencheurRefuse).toMatch(/\S/);
    }
  });

  it("planPourInjection ne transmet que ce qui sert à remplir : jamais le jeton ni l'adresse de l'ERP", () => {
    const r = validerPlan({ ...reponseContrat(), manquants: ["contact.telephone", "organisme.siret"] }, URL_MOBILITES);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const injecte = planPourInjection({ ...r.plan, jeton: "secret", base: "https://pef-erp.vercel.app" } as typeof r.plan);
    expect(Object.keys(injecte).sort()).toEqual(["aFaireParVous", "actions", "captcha", "declencheur", "etape", "hotesAutorises", "manquants", "opco"]);
    expect(injecte.opco).toEqual({ nom: "OPCO Mobilités" });
    expect(injecte.etape).toEqual({ titre: "Créer le compte personnel" });
    expect(injecte.manquants).toEqual(["Téléphone du contact", "SIRET"]);
    const texte = JSON.stringify(injecte);
    expect(texte).not.toContain("secret");
    expect(texte).not.toContain("pef-erp");
  });
});

// ------------------------------------------------------------------------------------------------

type Appel = { url: string; init: RequestInit };
function fauxFetch(reponse: (appel: Appel) => Response | Promise<Response>) {
  const appels: Appel[] = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    const appel = { url, init };
    appels.push(appel);
    return reponse(appel);
  };
  return { appels, fetchImpl };
}
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json" } });
const BASE = "https://pef-erp.vercel.app";
const JETON = "jeton-de-test-0123456789abcdef";

describe("API de l'ERP", () => {
  it("GET /moi : jeton en Bearer, sans cookie, sans redirection suivie", async () => {
    const { appels, fetchImpl } = fauxFetch(() => json({ ok: true, organisme: { nom: "Exemple Formation" }, utilisateur: { email: "a@exemple.test" } }));
    const r = await lireMoi({ base: BASE, jeton: JETON, fetchImpl });
    expect(r).toEqual({ ok: true, donnees: { ok: true, organisme: { nom: "Exemple Formation" }, utilisateur: { email: "a@exemple.test" } } });
    expect(appels).toHaveLength(1);
    expect(appels[0].url).toBe(`${BASE}/api/opco/extension/moi`);
    expect(appels[0].init.method).toBe("GET");
    expect((appels[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${JETON}`);
    expect(appels[0].init.credentials).toBe("omit");
    expect(appels[0].init.redirect).toBe("manual");
    expect(appels[0].init.body).toBeUndefined();
  });

  it("GET /plan : l'adresse est encodée dans le paramètre url", async () => {
    const { appels, fetchImpl } = fauxFetch(() => json(reponseContrat()));
    const adresse = "https://id.opcoep.fr/auth/realms/audience-externe/protocol/openid-connect/registrations";
    const r = await lirePlan({ base: BASE, jeton: JETON, adresse, fetchImpl });
    expect(r.ok).toBe(true);
    const url = new URL(appels[0].url);
    expect(url.origin + url.pathname).toBe(`${BASE}/api/opco/extension/plan`);
    expect(url.searchParams.get("url")).toBe(adresse);
  });

  it("POST /etape : corps { opcoId, etapeId, note } en JSON", async () => {
    const { appels, fetchImpl } = fauxFetch(() => json({ ok: true }));
    const r = await noterEtapeFaite({ base: BASE, jeton: JETON, opcoId: "mobilites", etapeId: "creer-compte", note: "Faite", fetchImpl });
    expect(r.ok).toBe(true);
    expect(appels[0].url).toBe(`${BASE}/api/opco/extension/etape`);
    expect(appels[0].init.method).toBe("POST");
    expect((appels[0].init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(String(appels[0].init.body))).toEqual({ opcoId: "mobilites", etapeId: "creer-compte", note: "Faite" });
  });

  it("401 : jeton refusé, message clair et lien vers les options", async () => {
    const { fetchImpl } = fauxFetch(() => json({ ok: false, erreur: "Jeton inconnu" }, 401));
    const r = await lireMoi({ base: BASE, jeton: JETON, fetchImpl });
    expect(r).toMatchObject({ ok: false, type: "auth", statut: 401 });
    const m = messageErreurApi(r);
    expect(m.titre).toBe("Jeton refusé");
    expect(m.texte).toMatch(/absent, inconnu ou a été révoqué/);
    expect(m.versOptions).toBe(true);
  });

  it("erreurs réseau, délai dépassé, réponse illisible, redirection, erreur serveur, refus métier", async () => {
    const reseau = await lireMoi({ base: BASE, jeton: JETON, fetchImpl: async () => { throw new TypeError("Failed to fetch"); } });
    expect(reseau).toMatchObject({ ok: false, type: "reseau" });
    expect(messageErreurApi(reseau)).toMatchObject({ titre: "Impossible de joindre l'ERP", versOptions: true });

    const lent = await appelerErp({
      base: BASE,
      jeton: JETON,
      chemin: "/api/opco/extension/moi",
      delaiMs: 20,
      fetchImpl: (_url: string, init: RequestInit) =>
        new Promise((_ok, ko) => init.signal!.addEventListener("abort", () => ko(Object.assign(new Error("aborted"), { name: "AbortError" })))),
    });
    expect(lent).toMatchObject({ ok: false, type: "reseau", erreur: expect.stringMatching(/pas répondu à temps/) });

    const illisible = await lireMoi({ base: BASE, jeton: JETON, fetchImpl: async () => new Response("<html>connexion</html>", { status: 200 }) });
    expect(illisible).toMatchObject({ ok: false, type: "format" });

    const redirige = await lireMoi({ base: BASE, jeton: JETON, fetchImpl: async () => new Response(null, { status: 307, headers: { location: "/login" } }) });
    expect(redirige).toMatchObject({ ok: false, type: "format", erreur: expect.stringMatching(/renvoyé vers une autre page/) });

    const serveur = await lireMoi({ base: BASE, jeton: JETON, fetchImpl: async () => json({ ok: false, erreur: "Base indisponible." }, 500) });
    expect(serveur).toMatchObject({ ok: false, type: "http", statut: 500, erreur: "Base indisponible." });

    const metier = await lirePlan({ base: BASE, jeton: JETON, adresse: URL_MOBILITES, fetchImpl: async () => json({ ok: false, erreur: "Aucun formulaire connu pour cette adresse." }) });
    expect(metier).toEqual({ ok: false, type: "metier", statut: 200, erreur: "Aucun formulaire connu pour cette adresse." });
  });

  it("sans jeton ou avec une adresse non chiffrée : aucun appel", async () => {
    const { appels, fetchImpl } = fauxFetch(() => json({ ok: true }));
    expect(await lireMoi({ base: BASE, jeton: "", fetchImpl })).toMatchObject({ ok: false, type: "configuration" });
    expect(await lireMoi({ base: "http://pef-erp.vercel.app", jeton: JETON, fetchImpl })).toMatchObject({ ok: false, type: "configuration" });
    expect(appels).toHaveLength(0);
  });

  it("normaliserJeton", () => {
    expect(normaliserJeton(`  ${JETON}\n`)).toEqual({ ok: true, jeton: JETON });
    for (const ko of ["", "   ", "court", "deux morceaux-0123456789abcdef", "é".repeat(20), "x".repeat(600), null]) {
      expect(normaliserJeton(ko).ok, String(ko)).toBe(false);
    }
  });
});

// ------------------------------------------------------------------------------------------------

describe("messages", () => {
  it("bilan, pluriels et libellés du profil", () => {
    expect(pluriel(0, "champ rempli", "champs remplis")).toBe("aucun champ rempli");
    expect(pluriel(1, "champ rempli", "champs remplis")).toBe("1 champ rempli");
    expect(pluriel(3, "champ rempli", "champs remplis")).toBe("3 champs remplis");
    expect(texteBilan({ remplis: ["#a", "#b"], introuvables: ["#c"], refuses: [] })).toBe("2 champs remplis · 1 introuvable · aucun refusé");
    expect(libelleChemin("contact.email")).toBe("E-mail du contact");
    expect(libelleChemin("organisme.nda")).toBe("Numéro de déclaration d'activité");
    expect(libelleChemin("organisme.inconnu")).toBe("organisme.inconnu");
    expect(libelleChemin("__proto__")).toBe("__proto__");
  });

  it("alertes après remplissage", () => {
    expect(alertesBilan({ envoisBloques: 0, arret: null, gardeRetire: true })).toEqual([]);
    const envoi = alertesBilan({ envoisBloques: 2, arret: messageEnvoiBloque(2), gardeRetire: true });
    expect(envoi).toHaveLength(1);
    expect(envoi[0]).toMatch(/2 tentatives.*envoi bloqué/);
    expect(alertesBilan({ envoisBloques: 0, arret: "hôte non autorisé : x", gardeRetire: false }, { captcha: true })).toEqual([
      expect.stringMatching(/Remplissage arrêté : hôte non autorisé/),
      expect.stringMatching(/rechargez la page/),
      expect.stringMatching(/CAPTCHA/),
    ]);
    expect(alertesBilan({ declencheur: { etat: "introuvable", raison: "bouton masqué" } }, { declencheurNom: "Je crée mon compte" })[0]).toMatch(
      /« Je crée mon compte » n'a pas été cliqué.*cliquez-le vous-même/,
    );
  });

  it("résumé d'une action et note d'étape sans aucune donnée de l'organisme", () => {
    expect(resumerAction({ type: "radio", valeur: true })).toEqual({ type: "Choix", valeur: "sélectionné" });
    expect(resumerAction({ type: "select-prefixe", valeur: "75" }).valeur).toBe("option commençant par « 75 »");
    expect(resumerAction({ type: "texte", valeur: "a\n\nb" }).valeur).toBe("a b");
    expect(resumerAction({ type: "texte", valeur: "x".repeat(100) }).valeur).toHaveLength(70);
    const note = noteEtape({ remplis: ["#account_firstName", "#account_lastName"] });
    expect(note).toBe("Étape préremplie avec l'extension Chrome (2 champs remplis), puis terminée par la personne.");
  });

  it("chaque type d'erreur a un titre et un texte en français", () => {
    for (const type of ["configuration", "auth", "reseau", "format", "http", "metier", "autre"]) {
      const m = messageErreurApi({ type, erreur: "" });
      expect(m.titre, type).toMatch(/\S/);
      expect(m.texte, type).toMatch(/\S/);
    }
  });
});

describe("suivi du dernier remplissage (chrome.storage.session)", () => {
  it("garde des sélecteurs et des comptes, jamais les valeurs saisies", () => {
    const r = validerPlan({ ...reponseContrat(), actions: [{ selecteur: "#account_firstName", type: "texte", valeur: "Camille" }, { selecteur: "#pwd", type: "texte", valeur: "x" }] }, URL_MOBILITES);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const bilan = {
      remplis: ["#account_firstName"],
      introuvables: [],
      refuses: [],
      details: [{ selecteur: "#account_firstName", resultat: "rempli", raison: "" }],
      declencheur: null,
      arret: null,
      envoisBloques: 0,
      gardeRetire: true,
    };
    const entree = entreeSuivi({ plan: r.plan, bilan, ecartes: r.ecartes, maintenant: 1_000 });
    expect(JSON.stringify(entree)).not.toContain("Camille");
    expect(entree.bilan.remplis).toEqual(["#account_firstName"]);
    expect(entree.bilan.refuses.map((e: { selecteur: string }) => e.selecteur)).toEqual(["#pwd"]);
    expect(entreeValide(entree, 1_000 + 60_000)).toBe(true);
    expect(entreeValide(entree, 1_000 + DUREE_SUIVI_MS)).toBe(false);
    expect(entreeValide({ ...entree, version: 2 }, 2_000)).toBe(false);
    expect(entreeValide(null, 2_000)).toBe(false);
    expect(cleSuivi(42)).toBe("suivi:42");
  });
});
