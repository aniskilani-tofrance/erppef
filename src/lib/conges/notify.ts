import { createAdminClient } from "@/lib/supabase/admin";
import { mailerConfigured, sendMail } from "@/lib/mailer";
import { KIND_LABELS, type AbsenceKind } from "@/lib/conges/rules";

// E-mail « À valider » à la direction (comptes admin + ALERTS_EMAIL) pour une absence saisie
// par la coordination ou la formatrice depuis la fiche formateur. Serveur uniquement.

const BASE_URL = "https://pef-erp.vercel.app";
const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Paris" });

export async function directionEmails(orgId: string): Promise<string[]> {
  const admin = createAdminClient();
  const [{ data: members }, { data: users }] = await Promise.all([
    admin.from("memberships").select("user_id").eq("org_id", orgId).eq("role", "admin"),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  const byId = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? null]));
  const emails = (members ?? []).map((m) => byId.get(m.user_id)).filter((e): e is string => Boolean(e) && !e!.endsWith(".invalid"));
  if (process.env.ALERTS_EMAIL) emails.push(process.env.ALERTS_EMAIL);
  return [...new Set(emails)];
}

export async function notifyAbsenceToValidate(
  orgId: string,
  a: { trainerId: string; trainerName: string; startsOn: string; endsOn: string; kind: AbsenceKind; enteredBy: string | null },
): Promise<void> {
  if (!mailerConfigured()) return;
  const period = a.startsOn === a.endsOn ? `le ${fmt(a.startsOn)}` : `du ${fmt(a.startsOn)} au ${fmt(a.endsOn)}`;
  const kind = KIND_LABELS[a.kind].toLowerCase();
  const by = a.enteredBy ? ` (saisie par ${a.enteredBy.replace(/</g, "&lt;")})` : "";
  for (const to of await directionEmails(orgId)) {
    await sendMail({
      to,
      subject: `À valider : ${kind} — ${a.trainerName} (${period})`,
      html: `<p>Une absence (${kind}) de <strong>${a.trainerName.replace(/</g, "&lt;")}</strong> ${period} a été ajoutée depuis la fiche formateur${by}. Elle attend votre validation.</p>
<p>Valider ou refuser : <a href="${BASE_URL}/formateurs/${a.trainerId}">${BASE_URL}/formateurs/${a.trainerId}</a> ou le menu « Congés ».</p>
<p>ERP PEF</p>`,
    });
  }
}
