/* eslint-disable @typescript-eslint/no-explicit-any */
// Outils communs aux tests du module OPCO : lecture des copies figées de l'outil (tests/opco/fixtures).
import { readFileSync } from "node:fs";
import type { Adaptateur } from "@/lib/opco/types";

/** Objet de test modifiable à volonté (profils et adaptateurs forgés, champs hors contrat). */
export type Libre = any;

export function lireFixture(nom: string): string {
  return readFileSync(new URL(`./fixtures/${nom}`, import.meta.url), "utf8");
}

/** Profil d'exemple de l'outil (copie à l'identique de profils/exemple.json). */
export function profilExemple(): Libre {
  return JSON.parse(lireFixture("exemple.json"));
}

/** Profil d'exemple dont le NDA, le prénom, le nom et le téléphone du contact sont à compléter. */
export function profilIncomplet(): Libre {
  return JSON.parse(lireFixture("profil-incomplet.json"));
}

export const texteReconnaissance = lireFixture("reconnaissance.json");
export const reconnaissance: Libre = JSON.parse(texteReconnaissance);
export const texteProcedures = lireFixture("procedures-opco.md");

/** Les fonctions de l'état acceptent des adaptateurs de test réduits à l'essentiel, comme dans l'outil. */
export function ad(a: unknown): Adaptateur {
  return a as Adaptateur;
}

export function ads(liste: unknown[]): Adaptateur[] {
  return liste as Adaptateur[];
}
