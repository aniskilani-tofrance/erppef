import type { LearnerFormValues } from "@/components/apprenants/learner-form-dialog";

// Valeurs de départ de la fiche apprenant (fenêtre « Modifier l'apprenant ») à partir d'une
// ligne de la table learners. Partagé par la page Apprenants et la page Admission (liste
// d'attente → « Fiche »). Les champs non renseignés valent « nc » (ou « nd » pour l'oral).

export type LearnerFormRow = {
  id: string;
  photo_url?: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  first_language?: string | null;
  level_assessed: string | null;
  france_travail_id?: string | null;
  notes?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  nationality?: string | null;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  district?: string | null;
  qpv?: boolean | null;
  activity_status?: string | null;
  rqth?: boolean | null;
  education_level?: string | null;
  prescriber?: string | null;
  entry_goal?: string | null;
  entry_need?: string | null;
  entry_interview_on?: string | null;
  contact_source?: string | null;
  contact_source_detail?: string | null;
  admission_status?: string | null;
  whatsapp_group_consent?: boolean | null;
  oral_test_on?: string | null;
  oral_test_level?: string | null;
  oral_test_evaluator?: string | null;
  oral_test_comment?: string | null;
};

const yesNo = (v: boolean | null | undefined) => (v == null ? "nc" : v ? "oui" : "non");

export function learnerFormInitial(l: LearnerFormRow): LearnerFormValues {
  return {
    id: l.id,
    photoUrl: l.photo_url ?? null,
    firstName: l.first_name,
    lastName: l.last_name,
    phone: l.phone ?? "",
    email: l.email ?? "",
    firstLanguage: l.first_language ?? "",
    levelAssessed: l.level_assessed ?? "",
    franceTravailId: l.france_travail_id ?? "",
    notes: l.notes ?? "",
    birthDate: l.birth_date ?? "",
    gender: l.gender ?? "nc",
    nationality: l.nationality ?? "",
    address: l.address ?? "",
    city: l.city ?? "",
    postalCode: l.postal_code ?? "",
    district: l.district ?? "nc",
    qpv: yesNo(l.qpv),
    activityStatus: l.activity_status ?? "nc",
    rqth: yesNo(l.rqth),
    educationLevel: l.education_level ?? "nc",
    prescriber: l.prescriber ?? "",
    entryGoal: l.entry_goal ?? "nc",
    entryNeed: l.entry_need ?? "",
    entryInterviewOn: l.entry_interview_on ?? "",
    contactSource: l.contact_source ?? "nc",
    contactSourceDetail: l.contact_source_detail ?? "",
    admissionStatus: l.admission_status ?? "nouveau",
    whatsappGroupConsent: yesNo(l.whatsapp_group_consent),
    oralTestOn: l.oral_test_on ?? "",
    oralTestLevel: l.oral_test_level ?? "nd",
    oralTestEvaluator: l.oral_test_evaluator ?? "",
    oralTestComment: l.oral_test_comment ?? "",
  };
}
