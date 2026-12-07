// Ce qu'on sait d'une personne en admission, lisible d'un coup d'œil sur la liste d'attente :
// les notes de sa fiche (c'est là qu'on écrit ses disponibilités : « dispo mardi après-midi »),
// son besoin, ses disponibilités cochées sur l'ancien formulaire, et le dernier échange noté
// au carnet de contacts. Fonctions pures, testées sans base.

import { AVAILABILITIES } from "@/lib/inscription/i18n";

export type ProfilInput = {
  notes?: string | null;
  entry_need?: string | null;
  availability?: unknown; // tableau de codes (matin, apres_midi, soir) ou null
};

export type ProfilLastNote = { contactedAt: string; note: string | null } | null | undefined;

export type Profil = {
  notes: string | null;
  need: string | null;
  availability: string | null; // « Le matin, Le soir »
  lastExchange: { day: string; text: string } | null; // JJ/MM/AAAA, heure de Paris
};

const clean = (s: string | null | undefined) => {
  const v = (s ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return v || null;
};

export function availabilityLabel(raw: unknown): string | null {
  if (!Array.isArray(raw)) return null;
  const labels = AVAILABILITIES.filter((a) => raw.includes(a.code)).map((a) => a.fr);
  return labels.length ? labels.join(", ") : null;
}

export function profilOf(l: ProfilInput, lastNote: ProfilLastNote = null): Profil {
  const text = clean(lastNote?.note);
  return {
    notes: clean(l.notes),
    need: clean(l.entry_need),
    availability: availabilityLabel(l.availability),
    lastExchange:
      lastNote && text
        ? {
            day: new Date(lastNote.contactedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" }),
            text,
          }
        : null,
  };
}

/** Début d'un texte long (coupé sur un mot) : le reste se déplie à la demande. */
export function excerpt(text: string, max = 160): { short: string; truncated: boolean } {
  if (text.length <= max) return { short: text, truncated: false };
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return { short: `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`, truncated: true };
}
