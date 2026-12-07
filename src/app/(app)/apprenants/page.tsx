import Link from "next/link";
import { CalendarDays, Download } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { LearnerFormDialog } from "@/components/apprenants/learner-form-dialog";
import { learnerRef } from "@/lib/refs";
import { LearnerImportDialog } from "@/components/apprenants/learner-import-dialog";
import { DriveSyncButton } from "@/components/apprenants/drive-sync-button";
import { PlacementTestCell, type PlacementInfo } from "@/components/apprenants/placement-test-cell";
import { PositionnementDetail } from "@/components/apprenants/positionnement-detail";
import { synthesePositionnement } from "@/lib/positionnement/synthese";
import { DeleteLearnerButton } from "@/components/apprenants/delete-learner-button";
import { LearnersTabs } from "@/components/apprenants/learners-tabs";
import { AdmissionBadge } from "@/components/admission/admission-badge";
import { AdmissionFilter } from "@/components/admission/admission-filter";
import { SourceDot } from "@/components/admission/source-dot";
import { DotsLegend, GroupDot } from "@/components/admission/group-dot";
import { LearnerDots } from "@/components/admission/learner-dots";
import { groupsByLearner } from "@/lib/admission/group-colors";
import { loadActiveGroupRefs } from "@/lib/admission/load-groups";
import { SourceFilter } from "@/components/admission/source-filter";
import { resolveProvenance } from "@/lib/admission/sources";
import { CourseFilter } from "@/components/apprenants/course-filter";
import { courseOptions, filterLearners } from "@/lib/apprenants/liste";
import { Button } from "@/components/ui/button";
import { BulkInviteButton } from "@/components/admission/bulk-invite-button";
import { ContactDialog, type ContactEntry } from "@/components/admission/contact-dialog";
import { AppointmentDialog, type AppointmentView } from "@/components/admission/appointment-dialog";
import { BriefButton } from "@/components/assistant/brief-button";
import { aiConfigured } from "@/lib/ai/client";
import { WhatsAppButton } from "@/components/admission/whatsapp-button";
import { headers } from "next/headers";
import { formatMeetingWhen } from "@/lib/admission/messages";
import { loadTemplates } from "@/lib/admission/load-templates";
import { messageForSituation, stageInfo } from "@/lib/admission/templates";
import {
  BulkDeleteLearnersButton,
  LearnerSelectAllCheckbox,
  LearnerSelectCheckbox,
  LearnerSelectionProvider,
} from "@/components/apprenants/learner-selection";
import {
  ABSENCE_ALERT_THRESHOLD,
  computeLearnerStats,
  type AttendanceRecord,
} from "@/lib/attendance-stats";
import { excusedShortLabel } from "@/lib/attendance-status";

export default async function ApprenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; statut?: string; source?: string; cours?: string; parcours?: string }>;
}) {
  const { userId } = await requireRole(["admin", "coordinator"]);
  const { q, statut, source, cours, parcours: parcoursParam } = await searchParams;
  const supabase = await createClient();
  const assistant = aiConfigured();

  const [{ data: learners }, { data: enrollments }, { data: groups }, { data: attendanceRows }, { data: placementRows }, { data: profile }, { data: contacts }, { data: upcomingMeetings }, { data: invitationRows }, templates, h, { data: funders }] = await Promise.all([
    supabase.from("learners").select("*").order("last_name").order("first_name"),
    supabase.from("enrollments").select("id, learner_id, group_id, status, groups(name, starts_on, funder_id, rooms:room_id(name, address, access_notes), trainers:trainer_id(color))"),
    supabase.from("groups").select("id, name, funder_id, status").in("status", ["en_attente", "ouvert"]).order("starts_on", { ascending: false }),
    supabase
      .from("attendances")
      .select("learner_id, status, sessions!inner(starts_at, attendance_closed_at)")
      .not("sessions.attendance_closed_at", "is", null),
    // Tolérant tant que la migration placement_tests n'est pas appliquée (data null)
    // rapport / abandon : détail du test version ToFrance (null pour les anciens tests)
    supabase
      .from("placement_tests")
      .select("learner_id, status, token, level, score, created_at, completed_at, rapport:answers->rapport, abandon:answers->interface_abandon")
      .order("created_at", { ascending: false }),
    // Prénom de la personne connectée : signe le message d'invitation au test
    supabase.from("profiles").select("full_name").eq("id", userId).single(),
    // Journal des contacts (parcours d'admission) : les 5 derniers par apprenant
    supabase
      .from("learner_contacts")
      .select("id, learner_id, contacted_at, channel, outcome, note, profiles:created_by(full_name)")
      .order("contacted_at", { ascending: false })
      .limit(500),
    // Réunions d'information à venir : cible du bouton « Convoquer (n) »
    supabase
      .from("info_meetings")
      .select("id, title, starts_at")
      .gte("starts_at", new Date(new Date().getTime() - 6 * 3600_000).toISOString())
      .order("starts_at"),
    // Convocations à venir : le message d'un « convoqué » reprend la date et le lieu
    supabase
      .from("info_meeting_invitations")
      .select("learner_id, status, info_meetings!inner(starts_at, ends_at, location, rooms:room_id(name, address, access_notes))")
      .gte("info_meetings.starts_at", new Date(new Date().getTime() - 6 * 3600_000).toISOString()),
    loadTemplates(supabase),
    headers(),
    // Financeurs : filtre « Cours » (ex. Ville de Saint-Ouen = tous les cours municipaux)
    supabase.from("funders").select("id, name").order("name"),
  ]);
  // Pastille « groupe » : couleur de la formatrice du groupe d'inscription (comme le planning)
  const groupDotsByLearner = groupsByLearner(
    (enrollments ?? []).map((e) => ({ learner_id: e.learner_id, group_id: e.group_id, status: e.status, groups: e.groups as unknown as { name: string; trainers?: { color: string | null } | null } | null })),
  );
  const groupRefs = await loadActiveGroupRefs(supabase);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "pef-erp.vercel.app"}`;
  type InvRow = { learner_id: string; status: string; info_meetings: { starts_at: string; ends_at: string | null; location: string | null; rooms: { name: string; address: string | null; access_notes: string | null } | null } };
  const upcomingByLearner = new Map<string, { date: string; place: string | null; access: string | null }>();
  for (const r of ((invitationRows ?? []) as unknown as InvRow[]).sort((a, b) => a.info_meetings.starts_at.localeCompare(b.info_meetings.starts_at))) {
    if (upcomingByLearner.has(r.learner_id)) continue;
    const m = r.info_meetings;
    const place = m.rooms?.name ? `${m.rooms.name}${m.location ? ` — ${m.location}` : m.rooms.address ? ` — ${m.rooms.address}` : ""}` : m.location;
    upcomingByLearner.set(r.learner_id, { date: formatMeetingWhen({ startsAt: m.starts_at, endsAt: m.ends_at }), place, access: m.rooms?.access_notes ?? null });
  }
  const fmtDay = (day: string | null) =>
    day ? new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : null;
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
        by: (c.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null,
      });
      historyByLearner.set(c.learner_id, list);
    }
  }
  // Rendez-vous prévus (admission ou diagnostic partagé ToFrance) : le bouton « RDV » de
  // chaque ligne ouvre le prochain pour le déplacer, sinon en pose un nouveau.
  const { data: appointmentRows } = await supabase
    .from("admission_appointments")
    .select("id, learner_id, starts_at, ends_at, kind, mode, location, notes")
    .eq("status", "prevu")
    .gte("starts_at", new Date(new Date().getTime() - 7 * 86_400_000).toISOString())
    .order("starts_at");
  const appointmentByLearner = new Map<string, AppointmentView>();
  for (const a of appointmentRows ?? []) {
    if (appointmentByLearner.has(a.learner_id)) continue;
    appointmentByLearner.set(a.learner_id, {
      id: a.id, startsAt: a.starts_at, endsAt: a.ends_at, kind: a.kind, mode: a.mode, location: a.location, notes: a.notes,
    });
  }
  const meetingOptions = (upcomingMeetings ?? []).map((m) => ({
    id: m.id,
    label: `${formatMeetingWhen({ startsAt: m.starts_at })}${m.title !== "Réunion d'information" ? ` — ${m.title}` : ""}`,
  }));
  const admissionCounts: Record<string, number> = {};
  for (const l of learners ?? []) {
    const code = l.admission_status ?? "nouveau";
    admissionCounts[code] = (admissionCounts[code] ?? 0) + 1;
  }
  const toContactCount = (admissionCounts.nouveau ?? 0) + (admissionCounts.injoignable ?? 0);
  // Provenance (famille + canal, déduite du canal « Nous a contactés par » ou du prescripteur)
  const provenanceByLearner = new Map((learners ?? []).map((l) => [l.id, resolveProvenance(l)]));
  const familyCounts: Record<string, number> = {};
  const channelCounts: Record<string, number> = {};
  for (const p of provenanceByLearner.values()) {
    familyCounts[p.family] = (familyCounts[p.family] ?? 0) + 1;
    if (p.channel) channelCounts[p.channel] = (channelCounts[p.channel] ?? 0) + 1;
  }
  // Précisions déjà saisies (quelle maison de quartier, quel partenaire…) : suggestions du dialog
  const sourceDetails = [...new Set((learners ?? []).map((l) => l.contact_source_detail?.trim()).filter((d): d is string => Boolean(d)))].sort((a, b) => a.localeCompare(b, "fr"));
  const senderFirstName = profile?.full_name?.trim().split(/\s+/)[0] ?? null;

  // Dernier test par apprenant (le plus récent prime)
  const testByLearner = new Map<string, PlacementInfo>();
  for (const t of placementRows ?? []) {
    if (!testByLearner.has(t.learner_id)) {
      testByLearner.set(t.learner_id, {
        status: t.status as "en_attente" | "fait",
        token: t.token,
        level: t.level,
        score: t.score === null ? null : Number(t.score),
        synthese: t.status === "fait" ? synthesePositionnement({ rapport: t.rapport, interface_abandon: t.abandon }) : null,
        completedAt: t.completed_at ?? null,
      });
    }
  }
  // Dernier test de positionnement version ToFrance terminé : détail affiché sur la fiche.
  const positionnementByLearner = new Map<string, NonNullable<PlacementInfo>>();
  for (const t of placementRows ?? []) {
    if (t.status !== "fait" || positionnementByLearner.has(t.learner_id)) continue;
    const synthese = synthesePositionnement({ rapport: t.rapport, interface_abandon: t.abandon });
    if (synthese) {
      positionnementByLearner.set(t.learner_id, {
        status: "fait", token: t.token, level: t.level, score: t.score === null ? null : Number(t.score), synthese, completedAt: t.completed_at ?? null,
      });
    }
  }

  const stats = computeLearnerStats(
    (attendanceRows ?? []).map((a) => ({
      learnerId: a.learner_id,
      status: a.status as AttendanceRecord["status"],
      startsAt: (a.sessions as unknown as { starts_at: string }).starts_at,
    })),
  );

  const groupOptions = (groups ?? []).map((g) => ({ id: g.id, name: g.name }));

  // Filtres : ?q= (recherche globale ⌘K : nom, téléphone, n°), statut d'admission, provenance,
  // cours suivi (financeur ou groupe) + parcours. Mêmes règles que l'export tableur.
  const listEnrollments = (enrollments ?? []).map((e) => ({
    learnerId: e.learner_id,
    groupId: e.group_id,
    funderId: (e.groups as unknown as { funder_id: string | null } | null)?.funder_id ?? null,
    status: e.status,
  }));
  const { visible, course, parcours } = filterLearners(learners ?? [], listEnrollments, { q, statut, source, cours, parcours: parcoursParam });
  const courseChoices = courseOptions(
    funders ?? [],
    (groups ?? []).map((g) => ({ id: g.id, name: g.name, funderId: g.funder_id, status: g.status })),
    listEnrollments,
  );
  const courseValue = course ? `${course.kind === "funder" ? "f" : "g"}:${course.id}` : "";
  const courseLabel = course
    ? [...courseChoices.funders, ...courseChoices.groups].find((o) => o.value === courseValue)?.label ?? null
    : null;
  const exportParams = new URLSearchParams(
    Object.entries({ q, statut, source, cours: courseValue || undefined, parcours: course ? parcours : undefined })
      .filter((kv): kv is [string, string] => Boolean(kv[1])),
  ).toString();
  const enrollmentCountByLearner = new Map<string, number>();
  for (const e of enrollments ?? []) {
    enrollmentCountByLearner.set(e.learner_id, (enrollmentCountByLearner.get(e.learner_id) ?? 0) + 1);
  }
  // Apprenants cochables pour la suppression en lot = affichés ET sans aucune inscription
  const selectableRows = visible
    .filter((l) => !enrollmentCountByLearner.has(l.id))
    .map((l) => ({ id: l.id, name: `${l.first_name} ${l.last_name}` }));

  return (
    <LearnerSelectionProvider>
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Apprenants</h1>
        <div className="flex flex-wrap gap-2">
          <CourseFilter value={courseValue} parcours={parcours} funders={courseChoices.funders} groups={courseChoices.groups} />
          <AdmissionFilter value={statut ?? ""} counts={admissionCounts} />
          <SourceFilter value={source ?? ""} familyCounts={familyCounts} channelCounts={channelCounts} />
          <BulkInviteButton meetings={meetingOptions} />
          <BulkDeleteLearnersButton />
          <DriveSyncButton />
          <LearnerImportDialog groups={groupOptions} />
          <LearnerFormDialog groups={groupOptions} sourceDetails={sourceDetails} />
        </div>
      </div>

      <LearnersTabs active="liste" toContact={toContactCount} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">
          {course && courseLabel ? (
            <>
              <span className="font-medium text-foreground">{courseLabel}</span> :{" "}
              {visible.length} apprenant{visible.length > 1 ? "s" : ""}{" "}
              {parcours === "en_cours" ? "en cours" : parcours === "sortis" ? "sortis" : "en cours ou sortis"}
              {course.kind === "funder" && (
                <>
                  {" · "}
                  <Link href={`/rapports?funder=${course.id}`} className="underline underline-offset-2 hover:text-foreground">
                    tableau de bord
                  </Link>
                </>
              )}
            </>
          ) : (
            <>{visible.length} apprenant{visible.length > 1 ? "s" : ""} affiché{visible.length > 1 ? "s" : ""}</>
          )}
        </p>
        <Button asChild variant="outline" size="sm" title="La liste affichée, avec les mêmes filtres, à ouvrir dans Excel ou Google Sheets">
          <a href={`/apprenants/export${exportParams ? `?${exportParams}` : ""}`}>
            <Download className="mr-2 h-4 w-4" />
            Exporter (tableur)
          </a>
        </Button>
      </div>

      <DotsLegend groups={groupRefs} />

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <LearnerSelectAllCheckbox rows={selectableRows} />
              </TableHead>
              <TableHead>Nom</TableHead>
              <TableHead>Admission</TableHead>
              <TableHead>Niveau</TableHead>
              <TableHead>Test de positionnement</TableHead>
              <TableHead>Groupes</TableHead>
              <TableHead>Assiduité</TableHead>
              <TableHead className="hidden lg:table-cell">Contact</TableHead>
              <TableHead className="hidden xl:table-cell">Langue</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(learners ?? []).length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                  Aucun apprenant. Créez le premier avec « Nouvel apprenant » — vous pourrez
                  l&apos;inscrire dans un groupe au passage.
                </TableCell>
              </TableRow>
            )}
            {visible.map((l) => {
              const mine = (enrollments ?? []).filter((e) => e.learner_id === l.id && e.status === "inscrit");
              const enrollmentCount = enrollmentCountByLearner.get(l.id) ?? 0;
              const st = stats.get(l.id);
              return (
                <TableRow key={l.id}>
                  <TableCell>
                    <LearnerSelectCheckbox id={l.id} name={`${l.first_name} ${l.last_name}`} enrollmentCount={enrollmentCount} />
                  </TableCell>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        {l.photo_url && <AvatarImage src={l.photo_url} alt="" className="object-cover" />}
                        <AvatarFallback className="text-xs">
                          {`${l.first_name[0] ?? ""}${l.last_name[0] ?? ""}`.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span>
                        <span className="inline-flex items-center gap-1.5">
                          <SourceDot learner={l} />
                          <GroupDot groups={groupDotsByLearner.get(l.id) ?? []} />
                          {l.first_name} {l.last_name}
                        </span>
                        <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                          {learnerRef(l.learner_no)}
                          <span className="font-sans"> · {(provenanceByLearner.get(l.id) ?? resolveProvenance(l)).text}</span>
                        </span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                      <AdmissionBadge status={l.admission_status} />
                      {(() => {
                        // Message adapté à l'étape : premier contact, relance, lien du test,
                        // convocation (date + lieu), place proposée, inscription (groupe + 1er cours)…
                        const test = testByLearner.get(l.id);
                        const first = mine[0];
                        const g = first ? (first.groups as unknown as { name: string; starts_on: string | null; rooms: { name: string; address: string | null; access_notes: string | null } | null } | null) : null;
                        const { stage, message } = messageForSituation(
                          {
                            admissionStatus: l.admission_status,
                            pendingTestUrl: test?.status === "en_attente" ? `${origin}/test/${test.token}` : null,
                            levelAssessed: l.level_assessed,
                            upcomingMeeting: upcomingByLearner.get(l.id) ?? null,
                            enrollment: g ? { group: g.name, startsOn: fmtDay(g.starts_on), place: g.rooms ? [g.rooms.name, g.rooms.address].filter(Boolean).join(" — ") : null, access: g.rooms?.access_notes ?? null } : null,
                          },
                          { learnerFirstName: l.first_name, senderFirstName },
                          templates,
                        );
                        return (
                          <WhatsAppButton
                            phone={l.phone}
                            message={message}
                            trace={{ kind: "contact", learnerId: l.id, note: `WhatsApp — ${stageInfo(stage).label}` }}
                            iconOnly
                            variant="ghost"
                            size="icon"
                            title={`WhatsApp — ${stageInfo(stage).label} (message pré-rempli)`}
                          />
                        );
                      })()}
                      <ContactDialog
                        learnerId={l.id}
                        learnerName={`${l.first_name} ${l.last_name}`}
                        currentStatus={l.admission_status}
                        history={historyByLearner.get(l.id) ?? []}
                      />
                      {assistant && <BriefButton learnerId={l.id} learnerName={`${l.first_name} ${l.last_name}`} />}
                    </span>
                  </TableCell>
                  <TableCell>{l.level_assessed ?? "—"}</TableCell>
                  <TableCell>
                    <PlacementTestCell learnerId={l.id} test={testByLearner.get(l.id) ?? null} senderFirstName={senderFirstName} learnerFirstName={l.first_name} phone={l.phone} template={templates.test_positionnement} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      {mine.length === 0 && <span className="text-sm text-muted-foreground">—</span>}
                      {mine.map((e) => (
                        <Badge key={e.id} variant="outline" asChild>
                          <Link href={`/groupes/${e.group_id}`}>
                            {(e.groups as unknown as { name: string } | null)?.name ?? "Groupe"}
                          </Link>
                        </Badge>
                      ))}
                      {mine.length > 0 && (
                        <a
                          href={`/apprenants/${l.id}/planning`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="Télécharger son planning de cours (PDF)"
                          aria-label="Télécharger son planning de cours (PDF)"
                        >
                          <CalendarDays className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {st ? (
                      <span className="text-sm">
                        {st.rate} %
                        <span className="ml-1 text-xs text-muted-foreground">({st.total})</span>
                        {st.excused > 0 && (
                          <span className="ml-1 text-xs text-sky-700" title="Absences prévenues : comptées comme absences, sans relance">
                            · {excusedShortLabel(st.excused)}
                          </span>
                        )}
                        {st.consecutiveAbsences >= ABSENCE_ALERT_THRESHOLD && (
                          <Badge variant="destructive" className="ml-2">
                            {st.consecutiveAbsences} abs. de suite
                          </Badge>
                        )}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                    {[l.phone, l.email].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">{l.first_language ?? "—"}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                    <LearnerFormDialog
                      sourceDetails={sourceDetails}
                      badges={<LearnerDots learner={l} groups={groupDotsByLearner.get(l.id) ?? []} withLabels />}
                      positionnement={(() => {
                        const p = positionnementByLearner.get(l.id);
                        return p?.synthese ? <PositionnementDetail synthese={p.synthese} level={p.level} completedAt={p.completedAt} /> : null;
                      })()}
                      initial={{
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
                        qpv: l.qpv == null ? "nc" : l.qpv ? "oui" : "non",
                        activityStatus: l.activity_status ?? "nc",
                        rqth: l.rqth == null ? "nc" : l.rqth ? "oui" : "non",
                        educationLevel: l.education_level ?? "nc",
                        prescriber: l.prescriber ?? "",
                        entryGoal: l.entry_goal ?? "nc",
                        entryNeed: l.entry_need ?? "",
                        entryInterviewOn: l.entry_interview_on ?? "",
                        contactSource: l.contact_source ?? "nc",
                        contactSourceDetail: l.contact_source_detail ?? "",
                        admissionStatus: l.admission_status ?? "nouveau",
                        whatsappGroupConsent: l.whatsapp_group_consent == null ? "nc" : l.whatsapp_group_consent ? "oui" : "non",
                        oralTestOn: l.oral_test_on ?? "",
                        oralTestLevel: l.oral_test_level ?? "nd",
                        oralTestEvaluator: l.oral_test_evaluator ?? "",
                        oralTestComment: l.oral_test_comment ?? "",
                      }}
                    />
                    <AppointmentDialog
                      learnerId={l.id}
                      learnerName={`${l.first_name} ${l.last_name}`}
                      appointment={appointmentByLearner.get(l.id) ?? null}
                      defaultKind={l.admission_status === "inscrit" ? "diagnostic_tofrance" : "entretien"}
                    />
                    <DeleteLearnerButton
                      learnerId={l.id}
                      name={`${l.first_name} ${l.last_name}`}
                      enrollmentCount={enrollmentCount}
                    />
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
    </LearnerSelectionProvider>
  );
}
