// Logique d'affichage des écrans du module OPCO (src/lib/opco/affichage.ts).
import { describe, expect, it } from "vitest";
import {
  actionPrincipale, ajouterJours, avecValeur, champsPrevus, destinationSiRefuse, formulairesPrisEnCharge,
  fusionnerSansEcraser, jaugeCompletude, libelleEvenement, lienMailto, lienTel, nettoyerMessage, raisonSansObjet,
  rattacherMessages, segmentsACompleter, statutPropose, suiviAttente, synthese, texteAvis, videsEnNull,
} from "@/lib/opco/affichage";
import { adaptateurs, trouver } from "@/lib/opco/adaptateurs";
import { initialiserEtat, noterEtape, noterRelance, noterStatut } from "@/lib/opco/etat";
import { profilVide, validerProfil } from "@/lib/opco/profil";
import type { Adaptateur, Avis, Profil } from "@/lib/opco/types";
import { profilExemple } from "./aides";

const JOUR = "2026-12-02";
const ORG = "org-test";

function ad(id: string): Adaptateur {
  const a = trouver(id);
  if (!a) throw new Error(`adaptateur ${id} absent`);
  return a;
}

function etatExemple(profil: Profil = profilExemple()) {
  return initialiserEtat(profil, adaptateurs, JOUR, { profilId: ORG });
}

describe("destinationSiRefuse", () => {
  it("laisse passer l'administration et la coordination", () => {
    expect(destinationSiRefuse("admin", "interne")).toBeNull();
    expect(destinationSiRefuse("coordinator", "opco_client")).toBeNull();
  });
  it("renvoie au tableau de bord (interne) ou au compte (organisme client)", () => {
    expect(destinationSiRefuse("trainer", "interne")).toBe("/dashboard");
    expect(destinationSiRefuse("viewer", "opco_client")).toBe("/compte");
  });
});

describe("synthese", () => {
  it("compte les familles de statut sans les OPCO sans objet", () => {
    const etat = etatExemple();
    // Profil d'exemple : pas d'apprentissage, l'OPCO Santé est sans objet.
    expect(etat.opco.sante.statut).toBe("sans-objet");
    const s = synthese(etat, adaptateurs, JOUR);
    expect(s).toEqual({ actifs: 0, attente: 0, aFaire: 10, bloques: 0, relances: 0, suivis: 10 });
  });

  it("suit les statuts et les relances dues", () => {
    const etat = etatExemple();
    noterStatut(etat, "akto", "actif", { date: JOUR });
    noterStatut(etat, "atlas", "bloque", { date: JOUR });
    noterEtape(etat, ad("mobilites"), "creer-compte", { date: "2026-11-01" });
    noterEtape(etat, ad("mobilites"), "demander-inscription", { date: "2026-11-01" });
    const s = synthese(etat, adaptateurs, JOUR);
    expect(s.actifs).toBe(1);
    expect(s.bloques).toBe(1);
    expect(s.attente).toBe(1);
    expect(s.relances).toBe(1);
    expect(s.aFaire).toBe(7);
  });
});

describe("actionPrincipale", () => {
  it("formulaire : préremplir avec l'extension, vers l'adresse du formulaire", () => {
    const etape = ad("mobilites").etapes[0];
    expect(actionPrincipale(etape)).toEqual({
      genre: "extension", url: "https://sso.opcomobilites.fr/sign-up", libelle: "Préremplir avec l’extension",
    });
  });
  it("le formulaire l'emporte sur le message (OPCO EP, trame d'appel en secours)", () => {
    expect(actionPrincipale(ad("opcoep").etapes[0]).genre).toBe("extension");
  });
  it("message seul : voir la demande", () => {
    const etape = ad("constructys").etapes.find((e) => e.message)!;
    expect(actionPrincipale(etape)).toEqual({ genre: "message", libelle: "Voir la demande" });
  });
  it("sinon, ou sans étape : ouvrir la fiche", () => {
    expect(actionPrincipale(ad("afdas").etapes[0]).genre).toBe("fiche");
    expect(actionPrincipale(null).genre).toBe("fiche");
  });
});

describe("jaugeCompletude", () => {
  it("compte les champs requis par les étapes restantes, sans doublon", () => {
    const profil = profilVide();
    const j = jaugeCompletude(etatExemple(profil), adaptateurs, profil);
    expect(j.total).toBeGreaterThan(0);
    expect(j.presents).toBe(0);
    expect(j.pourcentage).toBe(0);
    expect(j.manquants).toContain("organisme.siret");
    expect(new Set(j.manquants).size).toBe(j.manquants.length);
  });

  it("le profil d'exemple est presque complet ; les détails Qualiopi ne comptent pas sans certification", () => {
    const profil = profilExemple();
    const j = jaugeCompletude(etatExemple(profil), adaptateurs, profil);
    expect(j.presents + j.manquants.length).toBe(j.total);
    expect(j.pourcentage).toBeGreaterThan(80);

    const nonCertifie = avecValeur(profil, "organisme.qualiopi", { certifie: false, categories: [], valableJusquau: null });
    const j2 = jaugeCompletude(etatExemple(nonCertifie), adaptateurs, nonCertifie);
    expect(j2.manquants).not.toContain("organisme.qualiopi.categories");
  });

  it("ignore les OPCO actifs et les étapes faites : plus rien à demander, 100 %", () => {
    const profil = profilVide();
    const etat = etatExemple(profil);
    for (const a of adaptateurs) noterStatut(etat, a.id, "actif", { date: JOUR });
    expect(jaugeCompletude(etat, adaptateurs, profil)).toEqual({ total: 0, presents: 0, pourcentage: 100, manquants: [] });
  });
});

describe("liens", () => {
  it("mailto : objet et corps encodés, retours à la ligne en CRLF", () => {
    const lien = lienMailto("idf@exemple.fr", "Demande & suite", "Bonjour,\nMerci ?");
    expect(lien).toBe("mailto:idf@exemple.fr?subject=Demande%20%26%20suite&body=Bonjour%2C%0D%0AMerci%20%3F");
    expect(lienMailto("a@b.fr", "", "")).toBe("mailto:a@b.fr");
  });
  it("tel : chiffres et + seulement", () => {
    expect(lienTel("09 70 838 837")).toBe("tel:0970838837");
    expect(lienTel("+33 1.23.45")).toBe("tel:+3312345");
  });
});

describe("segmentsACompleter", () => {
  it("isole les mentions à compléter", () => {
    expect(segmentsACompleter("NDA : [à compléter : organisme.nda], merci")).toEqual([
      { texte: "NDA : ", aCompleter: false },
      { texte: "[à compléter : organisme.nda]", aCompleter: true },
      { texte: ", merci", aCompleter: false },
    ]);
    expect(segmentsACompleter("")).toEqual([]);
  });
});

describe("champsPrevus", () => {
  it("un chemin n'apparaît qu'une fois, avec sa valeur ou null", () => {
    const profil = avecValeur(profilExemple(), "contact.prenom", null);
    const champs = champsPrevus(ad("mobilites").etapes[0].formulaire!, profil);
    expect(champs.map((c) => c.cle)).toEqual(["contact.prenom", "contact.nom", "contact.email"]);
    expect(champs[0]).toMatchObject({ libelle: "Prénom du contact", valeur: null, fois: 1 });
    expect(champs[2]).toMatchObject({ valeur: "camille.martin@exemple-formation.test", fois: 2 });
  });
  it("valeurs imposées et texte de la demande", () => {
    const etape = ad("ocapiat").etapes.find((e) => e.formulaire)!;
    const champs = champsPrevus(etape.formulaire!, profilExemple());
    expect(champs.find((c) => c.cle === "valeur:#Situation")?.valeur).toBe("Un organisme de formation (y compris CFA) ou de conseil");
    expect(champs.find((c) => c.cle.startsWith("message:"))?.libelle).toBe("Texte de la demande");
  });
});

describe("suiviAttente", () => {
  it("donne le délai, le point de départ et la date de relance avant l'échéance", () => {
    const etat = etatExemple();
    const mobilites = ad("mobilites");
    noterEtape(etat, mobilites, "creer-compte", { date: "2026-12-01" });
    noterEtape(etat, mobilites, "demander-inscription", { date: "2026-12-01" });
    const avant = suiviAttente(etat, mobilites, "2026-12-02")!;
    expect(avant).toMatchObject({
      demandeLe: "2026-12-01", depuis: "2026-12-01", delaiJours: 2, joursEcoules: 1, relanceLe: "2026-12-04", due: false,
      nombreRelances: 0, derniereRelance: null,
    });
    expect(avant.etape.id).toBe("attendre-reponse");
    expect(suiviAttente(etat, mobilites, "2026-12-04")!.due).toBe(true);
  });
  it("une relance notée fait repartir le délai", () => {
    const etat = etatExemple();
    const mobilites = ad("mobilites");
    noterEtape(etat, mobilites, "creer-compte", { date: "2026-12-01" });
    noterEtape(etat, mobilites, "demander-inscription", { date: "2026-12-01" });
    noterRelance(etat, mobilites, { date: "2026-12-05" });
    expect(suiviAttente(etat, mobilites, "2026-12-06")).toMatchObject({
      depuis: "2026-12-05", derniereRelance: "2026-12-05", nombreRelances: 1, due: false, relanceLe: "2026-12-08",
    });
  });
  it("null quand la prochaine étape n'est pas une attente", () => {
    expect(suiviAttente(etatExemple(), ad("mobilites"), JOUR)).toBeNull();
  });
  it("ajouterJours passe les fins de mois", () => {
    expect(ajouterJours("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("historique et avis", () => {
  it("libellés des événements et origine déduite du profil", () => {
    const mobilites = ad("mobilites");
    expect(libelleEvenement({ date: JOUR, type: "etape-faite", etape: "creer-compte", note: "" }, mobilites))
      .toEqual({ titre: "Étape faite : Créer le compte personnel", origine: null });
    expect(libelleEvenement({ date: JOUR, type: "statut", statut: "sans-objet", note: "", auto: "applicable" }, mobilites))
      .toEqual({ titre: "Statut : Sans objet", origine: "Déduit du profil" });
    expect(libelleEvenement({ date: JOUR, type: "relance", note: "", auto: "dejaFait" }, mobilites).origine)
      .toBe("Repris du profil (« déjà fait »)");
  });

  it("avis : phrase et statut à confirmer", () => {
    const aConfirmer: Avis = { opcoId: "akto", nom: "AKTO", genre: "dejafait-a-confirmer", modifie: false, statut: "en-cours", statutProfil: "actif" };
    expect(texteAvis(aConfirmer)).toBe("AKTO : votre profil indique « Actif », le suivi indique « En cours ». À confirmer.");
    expect(statutPropose(aConfirmer)).toBe("actif");
    expect(statutPropose({ ...aConfirmer, genre: "sans-objet-a-confirmer" })).toBe("sans-objet");
    expect(statutPropose({ ...aConfirmer, genre: "dejafait-repris", modifie: true })).toBeNull();
  });

  it("raison d'un OPCO sans objet : celle de l'adaptateur, sinon la note", () => {
    const etat = etatExemple();
    expect(raisonSansObjet(etat, ad("sante"), profilExemple())).toMatch(/formation continue/);
    noterStatut(etat, "afdas", "sans-objet", { date: JOUR, note: "Aucun client de la branche." });
    expect(raisonSansObjet(etat, ad("afdas"), profilExemple())).toBe("Aucun client de la branche.");
  });
});

describe("formulaire du profil", () => {
  it("avecValeur crée les rubriques sans toucher à l'original", () => {
    const vide: Profil = {};
    const p = avecValeur(vide, "organisme.adresse.ville", "Paris");
    expect(p.organisme?.adresse?.ville).toBe("Paris");
    expect(vide).toEqual({});
  });

  it("fusionnerSansEcraser remplit les vides et garde ce qui est saisi", () => {
    const profil = avecValeur(profilVide(), "organisme.denomination", "Mon nom à moi");
    const { profil: fusion, remplis, conserves } = fusionnerSansEcraser(profil, {
      organisme: { denomination: "NOM OFFICIEL", siren: "732829320", adresse: { ville: "Paris" } },
      representantLegal: { prenom: "Camille" },
    });
    expect(fusion.organisme?.denomination).toBe("Mon nom à moi");
    expect(fusion.organisme?.siren).toBe("732829320");
    expect(fusion.organisme?.adresse?.ville).toBe("Paris");
    expect(fusion.representantLegal?.prenom).toBe("Camille");
    expect(remplis).toEqual(["organisme.siren", "organisme.adresse.ville", "representantLegal.prenom"]);
    expect(conserves).toEqual(["organisme.denomination"]);
  });

  it("videsEnNull nettoie les textes et les listes", () => {
    const p = videsEnNull({ organisme: { denomination: "  X  ", nda: " ", qualiopi: { categories: ["", "Actions de formation"], certifie: false } } });
    expect(p).toEqual({ organisme: { denomination: "X", nda: null, qualiopi: { categories: ["Actions de formation"], certifie: false } } });
  });

  it("rattache les messages de validerProfil à leur champ", () => {
    const profil = avecValeur(avecValeur(profilExemple(), "organisme.siren", "123456782"), "contact.email", "contact@exemple.fr");
    const { parChamp, generaux } = rattacherMessages(validerProfil(profil));
    expect(parChamp["organisme.siren"]?.[0]?.niveau).toBe("erreur");
    expect(parChamp["contact.email"]?.[0]).toMatchObject({ niveau: "avertissement" });
    expect(parChamp["contact.email"]?.[0]?.texte).not.toContain("(contact.email)");
    expect(generaux).toEqual([]);
  });

  it("nettoyerMessage retire le chemin technique et la consigne JSON", () => {
    expect(nettoyerMessage("SIRET invalide (organisme.siret) : « 1 ». Attendu : 14 chiffres sans espace, entre guillemets, avec une clé."))
      .toBe("SIRET invalide : « 1 ». Attendu : 14 chiffres sans espace, avec une clé.");
  });
});

describe("formulairesPrisEnCharge", () => {
  it("liste les OPCO dont une étape a un formulaire, avec ses hôtes", () => {
    const liste = formulairesPrisEnCharge(adaptateurs);
    expect(liste.find((f) => f.opcoId === "mobilites")?.hotes).toEqual(["sso.opcomobilites.fr"]);
    expect(liste.some((f) => f.opcoId === "afdas")).toBe(false);
  });
});
