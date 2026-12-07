// « Fiches à compléter » : ce qui manque (ou semble faux) sur la fiche d'un apprenant pour
// les bilans des financeurs (âge, genre, situation, commune, quartier de Saint-Ouen, QPV) et
// pour le joindre. Fonction pure, testée sans base.

import { isSaintOuen } from "@/lib/geo/saint-ouen";

export type FicheLearner = {
  gender: string | null;
  birthDate: string | null; // AAAA-MM-JJ
  phone: string | null;
  email: string | null;
  city: string | null;
  postalCode: string | null;
  district: string | null;
  qpv: boolean | null;
  activityStatus: string | null;
  levelAssessed: string | null;
};

// Ordre d'affichage : d'abord ce que demandent les bilans de la Ville, puis le contact.
export const FICHE_CHECKS = [
  "Quartier",
  "Commune",
  "QPV",
  "Date de naissance",
  "Date de naissance à vérifier",
  "Genre",
  "Situation",
  "Niveau",
  "Téléphone",
  "E-mail à vérifier",
] as const;
export type FicheCheck = (typeof FICHE_CHECKS)[number];

// Âge plausible d'un apprenant adulte : en dehors, l'année a sans doute été mal tapée
// (ex. « 0008 », « 2026 »).
export const AGE_MIN = 15;
export const AGE_MAX = 100;

export function ageOn(birthDate: string, today: string): number | null {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!b || !t) return null;
  let age = Number(t[1]) - Number(b[1]);
  if (t[2] < b[2] || (t[2] === b[2] && t[3] < b[3])) age -= 1;
  return age;
}

/** Date de naissance invraisemblable (année mal tapée) ? */
export function birthDateLooksWrong(birthDate: string | null | undefined, today: string): boolean {
  if (!birthDate) return false;
  const age = ageOn(birthDate, today);
  return age == null || age < AGE_MIN || age > AGE_MAX;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Liste de ce qui manque sur la fiche, dans l'ordre de FICHE_CHECKS. */
export function missingOnFiche(l: FicheLearner, today: string): FicheCheck[] {
  const out: FicheCheck[] = [];
  const city = l.city?.trim() || null;
  if (isSaintOuen(city, l.postalCode) && !l.district?.trim()) out.push("Quartier");
  if (!city && !l.postalCode?.trim()) out.push("Commune");
  if (l.qpv == null) out.push("QPV");
  if (!l.birthDate) out.push("Date de naissance");
  else if (birthDateLooksWrong(l.birthDate, today)) out.push("Date de naissance à vérifier");
  if (!l.gender) out.push("Genre");
  if (!l.activityStatus) out.push("Situation");
  if (!l.levelAssessed?.trim()) out.push("Niveau");
  if (!l.phone?.trim()) out.push("Téléphone");
  if (l.email?.trim() && !EMAIL.test(l.email.trim())) out.push("E-mail à vérifier");
  return out;
}
