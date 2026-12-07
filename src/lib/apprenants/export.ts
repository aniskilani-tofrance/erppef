// Export tableur de la liste des apprenants (page Apprenants → « Exporter (tableur) ») avec les
// filtres de l'écran. Quand un cours est choisi (financeur ou groupe) : une ligne par inscription
// retenue (groupe, statut, entrée, sortie, motif) ; sinon une ligne par apprenant avec ses
// groupes en cours. Excel FR : séparateur « ; », BOM UTF-8, fins de ligne CRLF. Fonction pure.

import { formatPhone } from "@/lib/admission/phone";
import { ADMISSION_STATUSES } from "@/lib/admission/status";
import { csvCell } from "@/lib/admission/waitlist-export";
import { describeLeaveReason } from "@/lib/parcours/sortie";
import { learnerRef } from "@/lib/refs";

export type ExportLearner = {
  id: string;
  learner_no: number | null;
  first_name: string;
  last_name: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  district: string | null;
  qpv: boolean | null;
  activity_status: string | null;
  level_assessed: string | null;
  france_travail_id: string | null;
  admission_status: string | null;
};

export type ExportEnrollment = {
  groupName: string;
  status: string; // inscrit | abandon | termine
  enrolledOn: string | null; // AAAA-MM-JJ
  leftOn: string | null;
  leaveReason: string | null;
};

export const LEARNER_EXPORT_COLUMNS = [
  "Groupe",
  "Statut",
  "Entrée",
  "Sortie",
  "Motif de sortie",
  "N°",
  "Nom",
  "Prénom",
  "Genre",
  "Naissance",
  "Téléphone",
  "E-mail",
  "Commune",
  "Quartier",
  "QPV",
  "Situation",
  "Niveau",
  "Inscrit France Travail",
  "Admission",
];

const STATUS_LABELS: Record<string, string> = { inscrit: "En cours", abandon: "Abandon", termine: "Terminé" };
const GENDER_LABELS: Record<string, string> = { femme: "Femme", homme: "Homme", autre: "Autre" };
const ACTIVITY_LABELS: Record<string, string> = {
  demandeur_emploi: "Demandeur d'emploi",
  rsa: "Bénéficiaire du RSA",
  salarie: "Salarié",
  scolaire_etudiant: "Scolaire / étudiant",
  inactif_autre: "Inactif / autre",
};

/** AAAA-MM-JJ → JJ/MM/AAAA (sans passer par Date : pas de décalage de fuseau). */
export function dayFr(day: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

const yesNo = (v: boolean | null) => (v == null ? "" : v ? "Oui" : "Non");

function learnerCells(l: ExportLearner): string[] {
  const phone = formatPhone(l.phone);
  return [
    learnerRef(l.learner_no),
    l.last_name,
    l.first_name,
    l.gender ? (GENDER_LABELS[l.gender] ?? l.gender) : "",
    dayFr(l.birth_date),
    phone === "—" ? "" : phone,
    l.email ?? "",
    l.city ?? "",
    l.district ?? "",
    yesNo(l.qpv),
    l.activity_status ? (ACTIVITY_LABELS[l.activity_status] ?? l.activity_status) : "",
    l.level_assessed ?? "",
    l.france_travail_id?.trim() ? "Oui" : "Non",
    ADMISSION_STATUSES.find((s) => s.code === (l.admission_status ?? "nouveau"))?.label ?? "",
  ];
}

/**
 * Lignes du tableur (colonnes LEARNER_EXPORT_COLUMNS).
 * byLearner : inscriptions à détailler (une ligne chacune) ; current : groupes en cours, utilisés
 * quand byLearner n'a rien pour l'apprenant (export sans filtre de cours).
 */
export function learnersExportTable(
  learners: readonly ExportLearner[],
  byLearner: ReadonlyMap<string, readonly ExportEnrollment[]>,
  current: ReadonlyMap<string, readonly string[]> = new Map(),
): string[][] {
  const rows: string[][] = [];
  for (const l of learners) {
    const enrollments = [...(byLearner.get(l.id) ?? [])].sort(
      (a, b) => Number(a.status !== "inscrit") - Number(b.status !== "inscrit") || a.groupName.localeCompare(b.groupName, "fr"),
    );
    if (enrollments.length === 0) {
      const groups = (current.get(l.id) ?? []).join(", ");
      rows.push([groups, groups ? STATUS_LABELS.inscrit : "", "", "", "", ...learnerCells(l)]);
      continue;
    }
    for (const e of enrollments) {
      rows.push([
        e.groupName,
        STATUS_LABELS[e.status] ?? e.status,
        dayFr(e.enrolledOn),
        dayFr(e.leftOn),
        e.status === "abandon" ? describeLeaveReason(e.leaveReason) : "",
        ...learnerCells(l),
      ]);
    }
  }
  return rows;
}

export function buildLearnersCsv(rows: readonly string[][]): string {
  const lines = [LEARNER_EXPORT_COLUMNS, ...rows].map((r) => r.map(csvCell).join(";"));
  return "﻿" + lines.join("\r\n");
}

/** Nom du fichier : apprenants_<cours>_<AAAA-MM-JJ>.csv (cours en lettres simples). */
export function learnersExportFileName(label: string | null, today: Date = new Date()): string {
  const day = today.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const slug = (label ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return `apprenants${slug ? `_${slug}` : ""}_${day}.csv`;
}
