import { Fragment } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { loadDeniedModules } from "@/lib/module-access";
import { createClient } from "@/lib/supabase/server";
import { Download, Mail, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AdmissionBadge } from "@/components/admission/admission-badge";
import { FamilyDot, SourceDot } from "@/components/admission/source-dot";
import { DotsLegend, GroupDot } from "@/components/admission/group-dot";
import { groupsByLearner, type GroupRef } from "@/lib/admission/group-colors";
import { loadActiveGroupRefs } from "@/lib/admission/load-groups";
import { FAMILIES, FAMILY_ORDER, resolveProvenance } from "@/lib/admission/sources";
import { ContactDialog, type ContactEntry } from "@/components/admission/contact-dialog";
import { MeetingFormDialog } from "@/components/admission/meeting-form-dialog";
import { LearnersTabs } from "@/components/apprenants/learners-tabs";
import { WhatsAppButton } from "@/components/admission/whatsapp-button";
import { headers } from "next/headers";
import { formatMeetingWhen } from "@/lib/admission/messages";
import { loadTemplates } from "@/lib/admission/load-templates";
import { messageForSituation, stageInfo, type Templates } from "@/lib/admission/templates";
import { MessageTemplatesDialog } from "@/components/admission/message-templates-dialog";
import { SignupLinkButton } from "@/components/admission/signup-link-button";
import { BulkTestButton } from "@/components/admission/bulk-test-button";
import { formatPhone } from "@/lib/admission/phone";
import { telLink } from "@/lib/leads/templates";
import { excerpt, profilOf } from "@/lib/admission/profil";
import { LearnerFormDialog } from "@/components/apprenants/learner-form-dialog";
import { learnerFormInitial, type LearnerFormRow } from "@/lib/apprenants/form-initial";
import { readWaitlistSheetState, spreadsheetUrl } from "@/lib/admission/waitlist-sheet";
import { WaitlistSheetControls } from "@/components/admission/waitlist-sheet-controls";
import { ADMISSION_STATUSES, admissionBadgeClass, reasonFits, reasonLabel } from "@/lib/admission/status";
import { learnerRef } from "@/lib/refs";
import { ProposePoeiButton } from "@/components/poei-candidates/candidate-controls";
import { BriefButton } from "@/components/assistant/brief-button";
import { aiConfigured } from "@/lib/ai/client";
import { AppointmentDialog, type AppointmentView } from "@/components/admission/appointment-dialog";
import { AppointmentActions } from "@/components/admission/appointment-actions";
import {
  appointmentKindLabel,
  appointmentModeLabel,
  buildAppointmentConfirmation,
  BOOKED_ONLINE_LABEL,
  dayLabel,
  timeOf,
} from "@/lib/admission/appointments";
import { nextDay, utcToLocalDate } from "@/lib/dates";

// Parcours d'admission : qui contacter aujourd'hui (WhatsApp en un clic), les réunions
// d'information à venir et où en est chacun (entonnoir).

type MeetingRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  capacity: number | null;
  signup_open: boolean;
  rooms: { name: string } | null;
  info_meeting_invitations: { status: string }[];
};

type AppointmentRow = {
  id: string;
  learner_id: string;
  starts_at: string;
  ends_at: string;
  kind: string;
  mode: string;
  location: string | null;
  notes: string | null;
  booked_online?: boolean | null; // 0053 : réservé par la personne à la fin du formulaire
  gcal_event_id: string | null;
  gcal_error: string | null;
};

// Ligne complète de la table learners : la liste d'attente montre les notes et ouvre la fiche.
type LearnerRow = LearnerFormRow & {
  learner_no: number | null;
  admission_status: string | null;
  level_assessed: string | null;
  created_at: string;
  availability?: unknown;
};

// Une ligne de notes : courte, affichée en entier ; longue, le début puis « lire tout ».
function NoteLine({ label, text }: { label: string; text: string }) {
  const { short, truncated } = excerpt(text);
  if (!truncated) {
    return (
      <p className="whitespace-pre-line">
        <span className="text-muted-foreground">{label} : </span>
        {text}
      </p>
    );
  }
  return (
    <details className="group">
      <summary className="cursor-pointer list-none">
        <span className="text-muted-foreground">{label} : </span>
        <span className="group-open:hidden">{short}</span>
        <span className="ml-1 text-primary underline-offset-2 hover:underline group-open:hidden">lire tout</span>
      </summary>
      <p className="whitespace-pre-line">{text}</p>
    </details>
  );
}

function fmtDay(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" }) : "—";
}

// Tableau « à contacter » / « à convoquer » : WhatsApp en un clic + carnet de contact.
function LearnerRows({
  rows,
  empty,
  senderFirstName,
  history,
  templates,
  pendingTestUrl,
  poeiByLearner,
  groupsOf,
  assistant,
  appointments,
  showReason = false,
  showArrival = false,
  showProfile = false,
  sourceDetails = [],
}: {
  rows: LearnerRow[];
  empty: string;
  senderFirstName: string | null;
  history: Map<string, ContactEntry[]>;
  templates: Templates;
  pendingTestUrl: Map<string, string>;
  poeiByLearner: Map<string, string> | null; // null = module Candidats POEI retiré à cette personne
  groupsOf: Map<string, GroupRef[]>;
  assistant: boolean;
  appointments: Map<string, AppointmentView>;
  showReason?: boolean;
  showArrival?: boolean; // « arrivé le … » sous le nom (liste classée par ordre d'inscription)
  showProfile?: boolean; // notes de la fiche (disponibilités), besoin, dernier échange, e-mail
  sourceDetails?: string[]; // suggestions de provenance de la fiche
}) {
  if (rows.length === 0) return <p className="py-4 text-sm text-muted-foreground">{empty}</p>;
  const lastContactAt = (id: string) => history.get(id)?.[0]?.contactedAt ?? null;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nom</TableHead>
          <TableHead>Téléphone</TableHead>
          <TableHead>Statut</TableHead>
          <TableHead className="hidden sm:table-cell">Dernier contact</TableHead>
          <TableHead className="w-64">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.slice(0, 80).map((l) => (
          <TableRow key={l.id}>
            <TableCell className="font-medium">
              <span className="inline-flex items-center gap-1.5">
                <SourceDot learner={l} />
                <GroupDot groups={groupsOf.get(l.id) ?? []} />
                {l.first_name} {l.last_name}
              </span>
              <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                {learnerRef(l.learner_no)}{l.level_assessed ? ` · ${l.level_assessed}` : ""}{showArrival ? ` · arrivé le ${fmtDay(l.created_at)}` : ""}
              </span>
              {showReason && (() => {
                // Motif du dernier contact qui en porte un pour ce statut (liste d'attente / sans suite)
                const entry = (history.get(l.id) ?? []).find((h) => reasonFits(h.reason, l.admission_status));
                return (
                  <span className="block text-xs font-normal text-muted-foreground">
                    Motif : {entry ? reasonLabel(entry.reason) : <span className="italic">non renseigné</span>}
                    {l.admission_status === "liste_attente" && ` · arrivé le ${fmtDay(l.created_at)}`}
                  </span>
                );
              })()}
              {showProfile && (() => {
                // Notes de la fiche (c'est là qu'on écrit les disponibilités), besoin, dernier échange
                const p = profilOf(l, (history.get(l.id) ?? []).find((h) => h.note?.trim()) ?? null);
                if (!p.notes && !p.need && !p.availability && !p.lastExchange) {
                  return <span className="mt-1 block text-xs font-normal italic text-muted-foreground">Aucune note : le crayon ouvre la fiche pour noter ses disponibilités.</span>;
                }
                return (
                  <div className="mt-1 max-w-md space-y-0.5 text-xs font-normal">
                    {p.notes && <NoteLine label="Notes" text={p.notes} />}
                    {p.availability && (
                      <p>
                        <span className="text-muted-foreground">Disponibilités : </span>
                        {p.availability}
                      </p>
                    )}
                    {p.need && <NoteLine label="Besoin" text={p.need} />}
                    {p.lastExchange && <NoteLine label={`Dernier échange (${p.lastExchange.day})`} text={p.lastExchange.text} />}
                  </div>
                );
              })()}
            </TableCell>
            <TableCell className="text-sm">
              {(() => {
                // Toucher le numéro lance l'appel (téléphone, ou application d'appel sur ordinateur)
                const href = telLink(l.phone);
                return href ? (
                  <a href={href} className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-primary hover:underline" title="Appeler">
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    {formatPhone(l.phone)}
                  </a>
                ) : (
                  <span className="text-muted-foreground">{formatPhone(l.phone)}</span>
                );
              })()}
              {showProfile && l.email?.includes("@") && (
                <a href={`mailto:${l.email.trim()}`} className="mt-0.5 flex items-center gap-1 break-all text-xs text-muted-foreground hover:underline">
                  <Mail className="h-3 w-3 shrink-0" />
                  {l.email.trim()}
                </a>
              )}
            </TableCell>
            <TableCell><AdmissionBadge status={l.admission_status} /></TableCell>
            <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
              {lastContactAt(l.id) ? fmtDay(lastContactAt(l.id)) : `arrivé le ${fmtDay(l.created_at)}`}
            </TableCell>
            <TableCell>
              <span className="inline-flex items-center gap-1">
                {(() => {
                  const { stage, message } = messageForSituation(
                    { admissionStatus: l.admission_status, pendingTestUrl: pendingTestUrl.get(l.id) ?? null, levelAssessed: l.level_assessed },
                    { learnerFirstName: l.first_name, senderFirstName },
                    templates,
                  );
                  return (
                    <WhatsAppButton
                      phone={l.phone}
                      message={message}
                      trace={{ kind: "contact", learnerId: l.id, note: `WhatsApp — ${stageInfo(stage).label}` }}
                      label={stageInfo(stage).label}
                      title={`WhatsApp — ${stageInfo(stage).when}`}
                    />
                  );
                })()}
                <AppointmentDialog
                  learnerId={l.id}
                  learnerName={`${l.first_name} ${l.last_name}`}
                  appointment={appointments.get(l.id) ?? null}
                />
                <ContactDialog
                  learnerId={l.id}
                  learnerName={`${l.first_name} ${l.last_name}`}
                  currentStatus={l.admission_status}
                  history={history.get(l.id) ?? []}
                  nextAppointment={appointments.get(l.id) ?? null}
                />
                <LearnerFormDialog initial={learnerFormInitial(l)} sourceDetails={sourceDetails} />
                {assistant && <BriefButton learnerId={l.id} learnerName={`${l.first_name} ${l.last_name}`} />}
                {poeiByLearner && <ProposePoeiButton learnerId={l.id} candidateId={poeiByLearner.get(l.id) ?? null} />}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// Carte « Rendez-vous d'admission à venir » : aujourd'hui en premier, puis jour par jour,
// et en bas ceux déjà passés dont le résultat n'est pas noté. Chaque ligne : heure, nom,
// mode, état Google Agenda, confirmation WhatsApp, honoré / absent / déplacer / annuler.
function AppointmentsCard({
  appointments,
  learnerById,
}: {
  appointments: AppointmentRow[];
  learnerById: Map<string, LearnerRow>;
}) {
  const today = utcToLocalDate(new Date().toISOString());
  const tomorrow = nextDay(today);
  const days = new Map<string, AppointmentRow[]>();
  const overdue: AppointmentRow[] = [];
  for (const a of appointments) {
    const d = utcToLocalDate(a.starts_at);
    if (d < today) {
      overdue.push(a);
      continue;
    }
    days.set(d, [...(days.get(d) ?? []), a]);
  }
  const dayTitle = (d: string, sample: string) =>
    d === today ? "Aujourd'hui" : d === tomorrow ? `Demain — ${dayLabel(sample)}` : dayLabel(sample);
  const sections = [...days.entries()].map(([d, list]) => ({ key: d, title: dayTitle(d, list[0].starts_at), list }));
  if (overdue.length) sections.push({ key: "overdue", title: "Passés — résultat à noter", list: overdue });
  const upcomingCount = appointments.length - overdue.length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Rendez-vous à venir — admission et diagnostic ToFrance ({upcomingCount})</CardTitle>
        <p className="text-xs text-muted-foreground">
          Bouton « RDV » sur chaque ligne plus bas pour en poser un. Chaque rendez-vous arrive dans votre Google Agenda (agenda « Admissions PEF — Rendez-vous ») et laisse une trace dans le journal des contacts.
        </p>
      </CardHeader>
      <CardContent>
        {sections.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">Aucun rendez-vous prévu.</p>
        ) : (
          <div className="space-y-4">
            {sections.map((s) => (
              <div key={s.key}>
                <p className={`mb-1 text-xs font-semibold uppercase tracking-wide ${s.key === "overdue" ? "text-amber-700" : s.key === today ? "text-violet-800" : "text-muted-foreground"}`}>
                  {s.title}
                </p>
                <ul className="divide-y rounded-md border">
                  {s.list.map((a) => {
                    const l = learnerById.get(a.learner_id);
                    if (!l) return null;
                    const name = `${l.first_name} ${l.last_name}`;
                    const synced = Boolean(a.gcal_event_id) && !a.gcal_error;
                    const view: AppointmentView = {
                      id: a.id, startsAt: a.starts_at, endsAt: a.ends_at, kind: a.kind, mode: a.mode, location: a.location, notes: a.notes,
                    };
                    return (
                      <li key={a.id} className="space-y-2 px-3 py-2">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span className="font-semibold tabular-nums">
                            {s.key === "overdue" ? `${utcToLocalDate(a.starts_at).split("-").reverse().slice(0, 2).join("/")} ` : ""}
                            {timeOf(a.starts_at)}
                          </span>
                          <span className="font-medium">{name}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">{learnerRef(l.learner_no)}</span>
                          <Badge variant="outline" className="text-xs">
                            {appointmentModeLabel(a.mode)}
                            {a.kind !== "entretien" ? ` · ${appointmentKindLabel(a.kind)}` : ""}
                          </Badge>
                          {a.booked_online && (
                            <Badge
                              variant="outline"
                              className="border-sky-300 bg-sky-50 text-xs text-sky-800"
                              title="La personne a choisi ce créneau elle-même, à la fin du formulaire d'inscription"
                            >
                              {BOOKED_ONLINE_LABEL}
                            </Badge>
                          )}
                          {synced ? (
                            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-xs text-emerald-800" title="Événement présent dans l'agenda « Admissions PEF — Rendez-vous »">
                              dans Google Agenda
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-amber-300 bg-amber-50 text-xs text-amber-800"
                              title={a.gcal_error ?? "En attente : l'envoi vers Google prend quelques secondes (rechargez la page). La passe de nuit réessaie."}
                            >
                              non synchronisé
                            </Badge>
                          )}
                        </div>
                        {a.notes && <p className="text-xs text-muted-foreground">{a.notes}</p>}
                        <div className="flex flex-wrap items-center gap-1">
                          <WhatsAppButton
                            phone={l.phone}
                            message={buildAppointmentConfirmation({ firstName: l.first_name, startsAt: a.starts_at, mode: a.mode, location: a.location })}
                            trace={{ kind: "contact", learnerId: l.id, note: "WhatsApp — confirmation du RDV d'admission" }}
                            label="Confirmer"
                            title="WhatsApp — confirmation du rendez-vous (message simple, « Répondez OK »)"
                            className="h-8"
                          />
                          <AppointmentActions appointment={view} learnerId={l.id} learnerName={name} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default async function AdmissionPage() {
  const { userId, orgId } = await requireRole(["admin", "coordinator"]);
  const supabase = await createClient();
  const assistant = aiConfigured();

  const [{ data: learners }, { data: contacts }, { data: meetingRows }, { data: rooms }, { data: profile }, { data: pendingTests }, templates, h] = await Promise.all([
    supabase
      .from("learners")
      // Ligne complète : la liste d'attente montre les notes et le crayon ouvre la fiche
      .select("*")
      .order("created_at", { ascending: true }),
    supabase
      .from("learner_contacts")
      .select("id, learner_id, contacted_at, channel, outcome, note, reason, profiles:created_by(full_name)")
      .order("contacted_at", { ascending: false })
      .limit(500),
    supabase
      .from("info_meetings")
      .select("id, title, starts_at, ends_at, location, capacity, signup_open, rooms:room_id(name), info_meeting_invitations(status)")
      .order("starts_at", { ascending: false }),
    supabase.from("rooms").select("id, name").eq("is_active", true).order("name"),
    supabase.from("profiles").select("full_name").eq("id", userId).single(),
    // Tests en ligne encore à faire : le message d'un « contacté » porte alors son lien
    supabase.from("placement_tests").select("learner_id, token, created_at").eq("status", "en_attente").order("created_at", { ascending: false }),
    loadTemplates(supabase),
    headers(),
  ]);
  // Pastille « groupe » : inscriptions actives + légende des groupes en cours
  const [{ data: enrollmentRows }, groupRefs] = await Promise.all([
    supabase.from("enrollments").select("learner_id, group_id, status, groups(name, trainers:trainer_id(color))").eq("status", "inscrit"),
    loadActiveGroupRefs(supabase),
  ]);
  const groupsByLearnerMap = groupsByLearner(
    (enrollmentRows ?? []).map((e) => ({ learner_id: e.learner_id, group_id: e.group_id, status: e.status, groups: e.groups as unknown as { name: string; trainers?: { color: string | null } | null } | null })),
  );
  // Apprenants déjà proposés en POEI restauration (bouton « POEI » → leur fiche candidat)
  const { data: poeiRows } = await supabase.from("poei_candidates").select("id, learner_id").not("learner_id", "is", null);
  const poeiDenied = (await loadDeniedModules(userId, orgId)).includes("candidats_poei");
  const poeiByLearner = poeiDenied ? null : new Map((poeiRows ?? []).map((r) => [r.learner_id as string, r.id as string]));
  const senderFirstName = profile?.full_name?.trim().split(/\s+/)[0] ?? null;
  // Précisions de provenance déjà saisies : suggestions de la fiche (crayon)
  const sourceDetails = [...new Set((learners ?? []).map((l) => l.contact_source_detail?.trim()).filter((d): d is string => Boolean(d)))].sort((a, b) => a.localeCompare(b, "fr"));
  // Google Sheet relié à la liste d'attente (onglet réécrit chaque lundi)
  const { data: orgRow } = await supabase.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  const sheetState = readWaitlistSheetState(orgRow?.settings ?? null);
  const waitlistSheet = sheetState ? { url: spreadsheetUrl(sheetState.id), syncedAt: sheetState.syncedAt, rows: sheetState.rows, error: sheetState.error } : null;
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "pef-erp.vercel.app"}`;
  const pendingTestUrl = new Map<string, string>();
  for (const t of pendingTests ?? []) if (!pendingTestUrl.has(t.learner_id)) pendingTestUrl.set(t.learner_id, `${origin}/test/${t.token}`);

  // Journal : 5 derniers contacts par apprenant + date du dernier
  const historyByLearner = new Map<string, ContactEntry[]>();
  for (const c of contacts ?? []) {
    const list = historyByLearner.get(c.learner_id) ?? [];
    if (list.length < 5) {
      list.push({
        id: c.id,
        contactedAt: c.contacted_at,
        channel: c.channel,
        outcome: c.outcome,
        note: c.note,
        reason: c.reason,
        by: (c.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null,
      });
      historyByLearner.set(c.learner_id, list);
    }
  }
  const lastContactAt = (id: string) => historyByLearner.get(id)?.[0]?.contactedAt ?? null;

  // Rendez-vous d'admission prévus : ceux des 7 derniers jours sans résultat noté, puis à venir.
  const { data: appointmentRows } = await supabase
    .from("admission_appointments")
    // « * » : booked_online (0053) est lu s'il existe, la page marche sans la migration.
    .select("*")
    .eq("status", "prevu")
    .gte("starts_at", new Date(new Date().getTime() - 7 * 86_400_000).toISOString())
    .order("starts_at");
  const appointmentList = (appointmentRows ?? []) as AppointmentRow[];
  const appointmentByLearner = new Map<string, AppointmentView>();
  for (const a of appointmentList) {
    if (appointmentByLearner.has(a.learner_id)) continue;
    appointmentByLearner.set(a.learner_id, {
      id: a.id, startsAt: a.starts_at, endsAt: a.ends_at, kind: a.kind, mode: a.mode, location: a.location, notes: a.notes,
    });
  }
  const learnerById = new Map((learners ?? []).map((l) => [l.id, l]));

  // Entonnoir
  const counts: Record<string, number> = {};
  for (const l of learners ?? []) counts[l.admission_status ?? "nouveau"] = (counts[l.admission_status ?? "nouveau"] ?? 0) + 1;

  // À contacter : nouveaux et injoignables, par ordre d'inscription (demande la plus ancienne
  // en haut) — demande d'Anis (22/10). Une relance ne fait pas reculer la personne.
  const toContact = (learners ?? [])
    .filter((l) => l.admission_status === "nouveau" || l.admission_status === "injoignable")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  // Contactés mais pas encore convoqués : le vivier de la prochaine réunion
  const toInvite = (learners ?? [])
    .filter((l) => l.admission_status === "contacte")
    .sort((a, b) => (lastContactAt(a.id) ?? "").localeCompare(lastContactAt(b.id) ?? ""));
  // Évalués (entretien oral fait) mais pas encore inscrits dans un groupe
  const toEnroll = (learners ?? []).filter((l) => l.admission_status === "evalue");
  // Liste d'attente : place refusée ou incompatible — par ordre d'arrivée (premier arrivé, premier
  // reproposé). Un nouvel appel ne fait pas reculer la personne dans la file.
  const waiting = (learners ?? [])
    .filter((l) => l.admission_status === "liste_attente")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  // Sans suite : dossiers clos — on ne relance plus. Les plus récents d'abord (une erreur se rattrape vite).
  const closed = (learners ?? [])
    .filter((l) => l.admission_status === "sans_suite")
    .sort((a, b) => (lastContactAt(b.id) ?? b.created_at).localeCompare(lastContactAt(a.id) ?? a.created_at));

  // D'où viennent les demandes : par famille de provenance (maison de quartier, contact
  // direct, prescripteur), puis le détail (quelle maison de quartier, quel canal) — total
  // et 30 derniers jours.
  const since30 = new Date(new Date().getTime() - 30 * 86_400_000).toISOString();
  const provenances = (learners ?? []).map((l) => ({ createdAt: l.created_at, p: resolveProvenance(l) }));
  const sourceGroups = FAMILY_ORDER.map((family) => {
    const mine = provenances.filter((x) => x.p.family === family);
    const children = new Map<string, { label: string; total: number; recent: number }>();
    for (const x of mine) {
      const label = family === "quartier"
        ? (x.p.detail ? `Maison de quartier — ${x.p.detail}` : "Maison de quartier (laquelle ? à préciser)")
        : x.p.text;
      const row = children.get(label) ?? { label, total: 0, recent: 0 };
      row.total += 1;
      if (x.createdAt >= since30) row.recent += 1;
      children.set(label, row);
    }
    return {
      family,
      label: FAMILIES[family].label,
      total: mine.length,
      recent: mine.filter((x) => x.createdAt >= since30).length,
      children: [...children.values()].sort((a, b) => b.total - a.total),
    };
  }).filter((g) => g.total > 0);
  const sourceTotal = sourceGroups.reduce((acc, g) => acc + g.total, 0);

  const now = new Date().getTime();
  const meetings = ((meetingRows ?? []) as unknown as MeetingRow[]).map((m) => {
    const st = m.info_meeting_invitations ?? [];
    const count = (codes: string[]) => st.filter((i) => codes.includes(i.status)).length;
    return {
      ...m,
      place: m.rooms?.name ? `${m.rooms.name}${m.location ? ` — ${m.location}` : ""}` : m.location,
      invited: st.length,
      toSend: count(["a_envoyer"]),
      confirmed: count(["confirmee", "presente"]),
      present: count(["presente"]),
      upcoming: new Date(m.starts_at).getTime() >= now - 6 * 3600_000,
    };
  });
  const upcoming = meetings.filter((m) => m.upcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = meetings.filter((m) => !m.upcoming).slice(0, 8);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Apprenants</h1>
        <div className="flex flex-wrap gap-2">
          <SignupLinkButton template={templates.lien_inscription} />
          <BulkTestButton template={templates.test_positionnement} senderFirstName={senderFirstName} />
          <MessageTemplatesDialog templates={templates} />
          <MeetingFormDialog rooms={rooms ?? []} />
        </div>
      </div>

      <LearnersTabs active="admission" toContact={toContact.length} />

      <p className="text-sm text-muted-foreground">
        Prise de contact sur WhatsApp, réunions d&apos;information, entretien oral — jusqu&apos;à l&apos;inscription.
      </p>

      <AppointmentsCard appointments={appointmentList} learnerById={learnerById} />

      <DotsLegend groups={groupRefs} />

      {/* Entonnoir */}
      <div className="flex flex-wrap gap-2">
        {ADMISSION_STATUSES.map((s) => (
          <Link key={s.code} href={`/apprenants?statut=${s.code}`} title={`${s.hint} — voir la liste`}>
            <Badge variant="outline" className={admissionBadgeClass(s.code)}>
              {s.label} · {counts[s.code] ?? 0}
            </Badge>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Réunions d&apos;information à venir</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              Aucune réunion planifiée. « Nouvelle réunion » puis ajoutez les convoqués : chaque message WhatsApp part en un clic.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quand</TableHead>
                  <TableHead className="hidden sm:table-cell">Lieu</TableHead>
                  <TableHead>Convoqués</TableHead>
                  <TableHead className="hidden sm:table-cell">À envoyer</TableHead>
                  <TableHead>Confirmés</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcoming.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">
                      <Link href={`/apprenants/reunions/${m.id}`} className="hover:underline">
                        {formatMeetingWhen({ startsAt: m.starts_at, endsAt: m.ends_at })}
                      </Link>
                      {m.title !== "Réunion d'information" && (
                        <span className="block text-xs font-normal text-muted-foreground">{m.title}</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">{m.place ?? "—"}</TableCell>
                    <TableCell>
                      {m.invited}
                      {/* Places : seules les personnes confirmées en prennent (premier inscrit, premier servi). */}
                      {m.capacity ? <span className="text-xs text-muted-foreground"> · {m.confirmed}/{m.capacity} places</span> : null}
                      {m.capacity && m.confirmed > m.capacity && <Badge variant="destructive" className="ml-2">dépassement</Badge>}
                      {m.capacity && m.confirmed === m.capacity && <Badge variant="outline" className="ml-2 border-orange-300 bg-orange-50 text-orange-800">complet</Badge>}
                      {m.signup_open && (
                        <Badge variant="outline" className="ml-2 border-emerald-300 bg-emerald-50 text-emerald-800">lien ouvert</Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {m.toSend > 0 ? <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">{m.toSend}</Badge> : "—"}
                    </TableCell>
                    <TableCell>{m.confirmed}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {past.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-muted-foreground">Réunions passées ({past.length})</summary>
              <ul className="mt-2 space-y-1 text-sm">
                {past.map((m) => (
                  <li key={m.id}>
                    <Link href={`/apprenants/reunions/${m.id}`} className="hover:underline">
                      {formatMeetingWhen({ startsAt: m.starts_at })}
                    </Link>
                    <span className="text-muted-foreground"> — {m.invited} convoqués, {m.present} présents</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">D&apos;où viennent les demandes</CardTitle>
          <p className="text-xs text-muted-foreground">
            Par famille (pastille de la liste), puis le détail : quelle maison de quartier, quel canal. Déduit de « Nous a contactés par » et, à défaut, du champ « Prescripteur » (MDQ, France Travail, asso…).
          </p>
        </CardHeader>
        <CardContent>
          {sourceGroups.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">Aucun apprenant pour l&apos;instant.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provenance</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Part</TableHead>
                  <TableHead className="text-right">30 derniers jours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sourceGroups.map((g) => (
                  <Fragment key={g.family}>
                    <TableRow className="bg-muted/40">
                      <TableCell className={g.family === "nc" ? "text-muted-foreground" : "font-semibold"}>
                        <span className="inline-flex items-center gap-2">
                          <FamilyDot family={g.family} />
                          {g.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-semibold">{g.total}</TableCell>
                      <TableCell className="hidden text-right text-muted-foreground sm:table-cell">
                        {sourceTotal ? Math.round((g.total / sourceTotal) * 100) : 0} %
                      </TableCell>
                      <TableCell className="text-right font-semibold">{g.recent || "—"}</TableCell>
                    </TableRow>
                    {g.children.map((c) => (
                      <TableRow key={`${g.family}:${c.label}`}>
                        <TableCell className="pl-9 text-sm text-muted-foreground">{c.label}</TableCell>
                        <TableCell className="text-right text-sm">{c.total}</TableCell>
                        <TableCell className="hidden text-right text-sm text-muted-foreground sm:table-cell">
                          {sourceTotal ? Math.round((c.total / sourceTotal) * 100) : 0} %
                        </TableCell>
                        <TableCell className="text-right text-sm">{c.recent || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">À contacter ({toContact.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Par <b>ordre d&apos;inscription</b> : la demande la plus ancienne en haut (nouveaux et injoignables à relancer). Le bouton ouvre WhatsApp avec le message de l&apos;étape : « Premier contact » ou « Relance ». Le statut passe à « Contacté » tout seul.
          </p>
        </CardHeader>
        <CardContent>
          <LearnerRows sourceDetails={sourceDetails} rows={toContact} showArrival senderFirstName={senderFirstName} history={historyByLearner} groupsOf={groupsByLearnerMap} templates={templates} pendingTestUrl={pendingTestUrl} poeiByLearner={poeiByLearner} assistant={assistant} appointments={appointmentByLearner} empty="Personne à contacter : tous les nouveaux ont été joints. Les fiches déposées dans le Drive arrivent ici chaque nuit." />
          {toContact.length > 80 && (
            <p className="mt-2 text-xs text-muted-foreground">
              80 premiers affichés — <Link href="/apprenants?statut=nouveau" className="underline">voir tous les nouveaux</Link>.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Contactés, à convoquer ({toInvite.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Le vivier de la prochaine réunion. Le bouton envoie le lien du test s&apos;il reste à faire, sinon le message « Prochaine étape ». Pour convoquer : ouvrez la réunion → « Ajouter des convoqués », ou cochez-les dans Apprenants → « Convoquer (n) ».
          </p>
        </CardHeader>
        <CardContent>
          <LearnerRows sourceDetails={sourceDetails} rows={toInvite} senderFirstName={senderFirstName} history={historyByLearner} groupsOf={groupsByLearnerMap} templates={templates} pendingTestUrl={pendingTestUrl} poeiByLearner={poeiByLearner} assistant={assistant} appointments={appointmentByLearner} empty="Aucun contacté en attente de convocation." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Évalués, à inscrire ({toEnroll.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Entretien oral fait, pas encore de groupe. Le bouton envoie « place proposée » ; l&apos;inscription se fait depuis la fiche du groupe → « Inscrire des apprenants… ».
          </p>
        </CardHeader>
        <CardContent>
          <LearnerRows sourceDetails={sourceDetails} rows={toEnroll} senderFirstName={senderFirstName} history={historyByLearner} groupsOf={groupsByLearnerMap} templates={templates} pendingTestUrl={pendingTestUrl} poeiByLearner={poeiByLearner} assistant={assistant} appointments={appointmentByLearner} empty="Personne en attente d'inscription." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Liste d&apos;attente — à reproposer ({waiting.length})</CardTitle>
            {waiting.length > 0 && (
              <Button variant="outline" size="sm" className="h-8" asChild>
                {/* Route de téléchargement (CSV) : lien simple, pas de navigation client */}
                <a href="/apprenants/admission/liste-attente" download title="Télécharger la liste d'attente, à ouvrir dans Google Sheets ou Excel">
                  <Download className="mr-1 h-3.5 w-3.5" />
                  Exporter (tableur)
                </a>
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Classée par <b>ordre d&apos;arrivée</b>. La personne <b>veut venir</b>, mais la place proposée ne convenait pas (horaire, garde d&apos;enfant…) ou aucun groupe compatible n&apos;existe. Dès qu&apos;une place se libère, inscrivez-la depuis la fiche du groupe : elle passe « Inscrit » toute seule. À ne pas confondre avec « Sans suite » plus bas. Sous chaque nom : ses notes (disponibilités), son besoin et le dernier échange ; touchez le numéro pour appeler, le crayon ouvre sa fiche complète.
          </p>
          <WaitlistSheetControls sheet={waitlistSheet} serviceEmail={process.env.GDRIVE_SERVICE_ACCOUNT_EMAIL ?? null} />
        </CardHeader>
        <CardContent>
          <LearnerRows sourceDetails={sourceDetails} showProfile rows={waiting} senderFirstName={senderFirstName} history={historyByLearner} groupsOf={groupsByLearnerMap} templates={templates} pendingTestUrl={pendingTestUrl} poeiByLearner={poeiByLearner} assistant={assistant} appointments={appointmentByLearner} showReason empty="Personne en liste d'attente." />
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-muted-foreground">Sans suite — dossiers clos ({closed.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            La personne <b>ne viendra pas</b> : plus intéressée, déménagée, injoignable après plusieurs relances, autre formation… On ne la relance plus et elle n&apos;apparaît plus dans les convocations. Si elle revient d&apos;elle-même, notez le contact : elle reprend le parcours.
          </p>
        </CardHeader>
        <CardContent>
          {closed.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Aucun dossier clos.</p>
          ) : (
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">Afficher les {closed.length} dossiers clos</summary>
              <div className="mt-2">
                <LearnerRows sourceDetails={sourceDetails} rows={closed} senderFirstName={senderFirstName} history={historyByLearner} groupsOf={groupsByLearnerMap} templates={templates} pendingTestUrl={pendingTestUrl} poeiByLearner={poeiByLearner} assistant={assistant} appointments={appointmentByLearner} showReason empty="Aucun dossier clos." />
                {closed.length > 80 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    80 plus récents affichés — <Link href="/apprenants?statut=sans_suite" className="underline">voir tous les dossiers clos</Link>.
                  </p>
                )}
              </div>
            </details>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
