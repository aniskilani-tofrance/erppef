import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, BellRing, Check, Clock, Mail, Phone } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parisDay } from "@/lib/financements/echeances";
import {
  champsPrevus, destinationSiRefuse, libelleChamp, libelleEvenement, lienMailto, lienTel, raisonSansObjet, suiviAttente,
  type SuiviAttente,
} from "@/lib/opco/affichage";
import { applicabilite, LIBELLES_ACTEUR, LIBELLES_PREUVE, trouver } from "@/lib/opco/adaptateurs";
import { chargerDossier, type Dossier } from "@/lib/opco/donnees";
import { prochaineEtape } from "@/lib/opco/etat";
import { formaterDate, messageDeRelance, messagesDuProfil, type MessageRendu } from "@/lib/opco/messages";
import type { Adaptateur, Etape, Profil } from "@/lib/opco/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Encadre, Engagements, ErreurChargement, LienExterne, StatutBadge, TexteMessage } from "@/components/opco/affichage";
import { BoutonCopier, BoutonExtension, ChangerStatut, JaiRelance, MarquerFait } from "@/components/opco/boutons";
import { cn } from "@/lib/utils";

type Params = { params: Promise<{ opco: string }> };

export async function generateMetadata({ params }: Params) {
  const { opco } = await params;
  const a = trouver(opco);
  return { title: a ? `${a.nom} — OPCO` : "OPCO" };
}

// Fiche d'un OPCO : où en est-on, ce qu'il faut faire maintenant (formulaire, message, attente),
// la frise de toutes les étapes, l'historique et les contacts.
export default async function FicheOpco({ params }: Params) {
  const { orgId, role, orgKind } = await requireSession();
  const refus = destinationSiRefuse(role, orgKind);
  if (refus) redirect(refus);
  const { opco } = await params;
  const adaptateur = trouver(opco);
  if (!adaptateur) notFound();

  const aujourdHui = parisDay(new Date());
  const supabase = await createClient();
  let dossier: Dossier;
  try {
    dossier = await chargerDossier(supabase, orgId, aujourdHui);
  } catch (e) {
    return <ErreurChargement detail={e instanceof Error ? e.message : String(e)} />;
  }
  const { profil, etat } = dossier;
  const entree = etat.opco[adaptateur.id] ?? { statut: "a-faire" as const, depuis: aujourdHui, etapesFaites: [], evenements: [] };
  const prochaine = prochaineEtape(etat, adaptateur);
  const { oui: concerne, raison } = applicabilite(adaptateur, profil);
  const messages = concerne ? messagesDuProfil(profil, [adaptateur]) : [];
  const attente = suiviAttente(etat, adaptateur, aujourdHui);
  const evenements = [...entree.evenements].reverse();

  return (
    <div className="space-y-5">
      <Link href="/opco" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Tableau de bord
      </Link>

      {/* En-tête */}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h2 className="text-xl font-semibold tracking-tight">{adaptateur.nom}</h2>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <StatutBadge statut={entree.statut} />
                <span>depuis le {formaterDate(entree.depuis)}</span>
              </div>
            </div>
            <ChangerStatut opcoId={adaptateur.id} statut={entree.statut} />
          </div>
          <p className="text-sm">
            <span className="text-muted-foreground">Portail : </span>
            {adaptateur.portail.url ? (
              <LienExterne href={adaptateur.portail.url}>{adaptateur.portail.nom}</LienExterne>
            ) : (
              <span>{adaptateur.portail.nom} <span className="text-muted-foreground">(adresse non relevée)</span></span>
            )}
          </p>
          <p className="text-sm leading-relaxed">{adaptateur.resume}</p>
          <div className="space-y-1.5 rounded-md bg-muted/50 p-3 text-xs">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Badge variant="outline">{LIBELLES_PREUVE[adaptateur.preuve.niveau]}</Badge>
              <span className="text-muted-foreground">relevé le {formaterDate(adaptateur.preuve.date)}</span>
              <LienExterne href={adaptateur.preuve.source}>Source</LienExterne>
            </p>
            {adaptateur.preuve.limites && (
              <p className="leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">Limites : </span>{adaptateur.preuve.limites}</p>
            )}
          </div>
          {concerne && raison && <Encadre titre="À vérifier avant d’agir">{raison}</Encadre>}
          {entree.statut === "sans-objet" && (
            <Encadre ton="info" titre="Sans objet pour votre organisme">{raisonSansObjet(etat, adaptateur, profil)}</Encadre>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        {/* Frise des étapes */}
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-base">Les étapes</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-0">
              {adaptateur.etapes.map((etape, i) => {
                const faite = entree.etapesFaites.includes(etape.id);
                const estProchaine = prochaine?.id === etape.id;
                const derniere = i === adaptateur.etapes.length - 1;
                return (
                  <li key={etape.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {!derniere && <span className="absolute top-8 bottom-0 left-[0.9375rem] w-px bg-border" aria-hidden />}
                    <span
                      className={cn(
                        "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                        faite && "border-emerald-500 bg-emerald-500 text-white dark:border-emerald-400 dark:bg-emerald-600",
                        estProchaine && "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20",
                        !faite && !estProchaine && "bg-background text-muted-foreground",
                      )}
                      aria-hidden
                    >
                      {faite ? <Check className="h-4 w-4" /> : i + 1}
                    </span>
                    <div
                      id={estProchaine ? "prochaine-etape" : undefined}
                      className={cn("min-w-0 flex-1 scroll-mt-6 space-y-2", estProchaine && "rounded-lg border border-primary/40 bg-primary/5 p-3")}
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                          {faite ? "Faite" : estProchaine ? "Prochaine étape" : "À venir"}
                          <span className="sr-only"> : étape {i + 1} sur {adaptateur.etapes.length}</span>
                        </p>
                        <h3 className={cn("font-medium leading-snug", faite && "text-muted-foreground")}>{etape.titre}</h3>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="secondary">{LIBELLES_ACTEUR[etape.acteur]}</Badge>
                          {!etape.confirme && <Badge variant="outline" className="text-muted-foreground">non confirmée</Badge>}
                        </div>
                      </div>
                      <p className={cn("text-sm leading-relaxed", faite ? "text-muted-foreground" : "")}>{etape.description}</p>

                      {estProchaine && (
                        <DetailProchaineEtape
                          adaptateur={adaptateur}
                          etape={etape}
                          profil={profil}
                          message={messages.find((m) => m.etapeId === etape.id)}
                          attente={attente}
                        />
                      )}

                      {!faite && (
                        <div className="pt-1">
                          <MarquerFait opcoId={adaptateur.id} etapeId={etape.id} titre={etape.titre} enAvant={estProchaine && etape.acteur !== "opco"} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {!prochaine && entree.statut !== "actif" && entree.statut !== "sans-objet" && (
              <p className="mt-4 text-sm text-muted-foreground">
                Toutes les étapes sont notées. Quand votre accès fonctionne, passez le statut à « Actif » avec « Changer le statut ».
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Contacts contacts={adaptateur.contacts} />
          {/* Historique */}
          <Card>
            <CardHeader className="pb-0">
              <CardTitle className="text-base">Historique</CardTitle>
            </CardHeader>
            <CardContent>
              {evenements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Rien de noté pour l’instant. Chaque étape faite, chaque statut et chaque relance s’inscrira ici.
                </p>
              ) : (
                <ol className="space-y-3">
                  {evenements.map((ev, i) => {
                    const { titre, origine } = libelleEvenement(ev, adaptateur);
                    return (
                      <li key={`${ev.date}-${i}`} className="text-sm">
                        <p className="text-xs text-muted-foreground"><time dateTime={ev.date}>{formaterDate(ev.date)}</time></p>
                        <p className="font-medium leading-snug">{titre}</p>
                        {ev.note && <p className="text-muted-foreground">{ev.note}</p>}
                        {origine && <p className="text-xs text-muted-foreground italic">{origine}</p>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Engagements />
    </div>
  );
}

// ── Ce qu'il faut faire maintenant ───────────────────────────────────────────

function DetailProchaineEtape({
  adaptateur, etape, profil, message, attente,
}: { adaptateur: Adaptateur; etape: Etape; profil: Profil; message?: MessageRendu; attente: SuiviAttente | null }) {
  return (
    <div className="space-y-4 border-t border-primary/20 pt-3">
      {etape.formulaire && <PanneauFormulaire etape={etape} profil={profil} nom={adaptateur.nom} />}
      {message && <PanneauMessage message={message} secours={Boolean(etape.formulaire)} />}
      {attente && <PanneauAttente adaptateur={adaptateur} profil={profil} attente={attente} />}
    </div>
  );
}

function PanneauFormulaire({ etape, profil, nom }: { etape: Etape; profil: Profil; nom: string }) {
  const formulaire = etape.formulaire!;
  const champs = champsPrevus(formulaire, profil);
  const manquants = champs.filter((c) => c.valeur === null);
  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="mb-1.5 text-sm font-semibold">L’extension remplira</h4>
          <dl className="space-y-1.5 text-sm">
            {champs.map((c) => (
              <div key={c.cle} className="flex flex-wrap items-baseline justify-between gap-x-2">
                <dt className="text-muted-foreground">{c.libelle}{c.fois > 1 && <span className="text-xs"> (saisi {c.fois} fois)</span>}</dt>
                <dd className="min-w-0 font-medium break-words">
                  {c.valeur ?? <Badge variant="outline" className="border-amber-400 text-amber-800 dark:border-amber-700 dark:text-amber-300">manquant</Badge>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h4 className="mb-1.5 text-sm font-semibold">À faire par vous</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {formulaire.aFaireParVous.map((t) => <li key={t}>{t}</li>)}
          </ol>
        </div>
      </div>
      {manquants.length > 0 && (
        <Encadre titre="Complétez d’abord votre profil">
          <p>{manquants.map((c) => c.libelle).join(", ")} : ces champs resteront vides dans le formulaire.</p>
          <Link href="/opco/profil" className="inline-flex items-center gap-1 font-medium underline underline-offset-2">
            Compléter le profil <ArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        </Encadre>
      )}
      <BoutonExtension url={formulaire.url} libelle="Ouvrir le formulaire" precision={nom} className="w-full sm:w-auto" />
    </div>
  );
}

const TITRES_MESSAGE = { email: "Demande à envoyer par e-mail", telephone: "Trame d’appel", formulaire: "Texte à coller dans le formulaire" } as const;

function PanneauMessage({ message, secours }: { message: MessageRendu; secours: boolean }) {
  const canal = message.canal ?? "email";
  const titre = secours && canal === "telephone" ? "En cas de blocage : trame d’appel" : TITRES_MESSAGE[canal];
  const dest = message.destinataire;
  const contenu = canal === "telephone" ? message.corps : message.objet ? `Objet : ${message.objet}\n\n${message.corps}` : message.corps;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold">{titre}</h4>
        {message.nonConfirme && <Badge variant="outline" className="text-muted-foreground">procédure non confirmée</Badge>}
      </div>
      {dest && (
        <p className="text-sm">
          <span className="text-muted-foreground">{canal === "telephone" ? "Numéro : " : canal === "email" ? "Destinataire : " : "Formulaire : "}</span>
          {canal === "telephone" ? (
            <a href={lienTel(dest)} className="font-medium text-primary underline-offset-2 hover:underline">{dest}</a>
          ) : canal === "email" ? (
            <span className="font-medium break-all">{dest}</span>
          ) : (
            <LienExterne href={dest} className="break-all">{dest}</LienExterne>
          )}
        </p>
      )}
      {message.miseEnGarde && <Encadre titre="Vérifiez le destinataire">{message.miseEnGarde}</Encadre>}
      {message.manquants.length > 0 && (
        <Encadre titre="À compléter avant d’envoyer">
          <p>{message.manquants.map(libelleChamp).join(", ")}. Ces passages sont surlignés ci-dessous.</p>
          <Link href="/opco/profil" className="inline-flex items-center gap-1 font-medium underline underline-offset-2">
            Compléter le profil <ArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        </Encadre>
      )}
      {message.objet && canal !== "telephone" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Objet :</span>
          <span className="min-w-0 flex-1 font-medium">{message.objet}</span>
          <BoutonCopier valeur={message.objet} libelle="Copier l’objet" variant="ghost" />
        </div>
      )}
      <TexteMessage texte={message.corps} />
      <div className="flex flex-wrap gap-2">
        <BoutonCopier valeur={canal === "email" ? message.corps : contenu} libelle={canal === "telephone" ? "Copier la trame" : "Copier le message"} variant={secours ? "outline" : "default"} size="default" />
        {canal === "email" && dest && (
          <Button asChild variant="outline">
            <a href={lienMailto(dest, message.objet, message.corps)}>
              <Mail aria-hidden />
              Ouvrir dans ma messagerie
            </a>
          </Button>
        )}
        {canal === "telephone" && dest && (
          <Button asChild variant="outline">
            <a href={lienTel(dest)}>
              <Phone aria-hidden />
              Appeler le {dest}
            </a>
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Relisez, puis envoyez vous-même : rien ne part sans vous.</p>
    </div>
  );
}

function PanneauAttente({ adaptateur, profil, attente }: { adaptateur: Adaptateur; profil: Profil; attente: SuiviAttente }) {
  const relance = attente.due
    ? messageDeRelance(profil, adaptateur, attente.etape, { dateDemande: attente.demandeLe, derniereRelance: attente.derniereRelance, consigne: attente.consigne })
    : null;
  const email = adaptateur.contacts.email;
  return (
    <div className="space-y-3">
      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-md bg-background p-2 ring-1 ring-foreground/10">
          <dt className="text-xs text-muted-foreground">Demande du</dt>
          <dd className="font-medium">{formaterDate(attente.demandeLe)}</dd>
        </div>
        <div className="rounded-md bg-background p-2 ring-1 ring-foreground/10">
          <dt className="text-xs text-muted-foreground">Délai indicatif</dt>
          <dd className="font-medium">{attente.delaiJours} jours</dd>
        </div>
        <div className="rounded-md bg-background p-2 ring-1 ring-foreground/10">
          <dt className="text-xs text-muted-foreground">{attente.derniereRelance ? "Depuis la dernière relance" : "Écoulés"}</dt>
          <dd className="font-medium">{attente.joursEcoules} jour{attente.joursEcoules > 1 ? "s" : ""}</dd>
        </div>
      </dl>
      {attente.nombreRelances > 0 && (
        <p className="text-xs text-muted-foreground">
          {attente.nombreRelances} relance{attente.nombreRelances > 1 ? "s" : ""} notée{attente.nombreRelances > 1 ? "s" : ""}, la dernière le {formaterDate(attente.derniereRelance!)}.
        </p>
      )}

      {!relance ? (
        <div className="flex gap-2 text-sm">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
          <div className="space-y-1">
            <p><span className="font-medium">Pas de relance à faire pour l’instant.</span> Sans nouvelles, relancez à partir du {formaterDate(attente.relanceLe)}.</p>
            {attente.consigne && <p className="text-muted-foreground">{attente.consigne}</p>}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Encadre ton="alerte" titre={<span className="inline-flex items-center gap-1.5"><BellRing className="h-4 w-4" aria-hidden />Relance due depuis le {formaterDate(attente.relanceLe)}</span>}>
            {relance.aSavoir && <p>{relance.aSavoir}</p>}
          </Encadre>
          <ul className="text-xs text-muted-foreground">
            {relance.precisions.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <p className="text-sm"><span className="text-muted-foreground">Contact : </span><span className="font-medium break-words">{relance.destinataire}</span></p>
          {relance.miseEnGarde && <Encadre titre="Vérifiez le destinataire">{relance.miseEnGarde}</Encadre>}
          {relance.manquants.length > 0 && (
            <Encadre titre="À compléter avant d’envoyer">
              <p>{relance.manquants.map(libelleChamp).join(", ")}.</p>
            </Encadre>
          )}
          {relance.objet && (
            <p className="text-sm"><span className="text-muted-foreground">Objet : </span><span className="font-medium">{relance.objet}</span></p>
          )}
          <TexteMessage texte={relance.corps} />
          <div className="flex flex-wrap gap-2">
            <BoutonCopier valeur={relance.corps} libelle="Copier la relance" size="default" />
            {email && (
              <Button asChild variant="outline">
                <a href={lienMailto(email, relance.objet, relance.corps)}>
                  <Mail aria-hidden />
                  Ouvrir dans ma messagerie
                </a>
              </Button>
            )}
            <JaiRelance opcoId={adaptateur.id} nom={adaptateur.nom} />
          </div>
        </div>
      )}
    </div>
  );
}

function Contacts({ contacts }: { contacts: Adaptateur["contacts"] }) {
  const vide = !contacts.telephone && !contacts.email && !contacts.formulaire;
  return (
    <Card>
      <CardHeader className="pb-0">
        <CardTitle className="text-base">Contacts</CardTitle>
      </CardHeader>
      <CardContent>
        {vide ? (
          <p className="text-sm text-muted-foreground">Aucun contact relevé pour cet OPCO.</p>
        ) : (
          <dl className="space-y-2 text-sm">
            {contacts.telephone && (
              <div>
                <dt className="text-xs text-muted-foreground">Téléphone</dt>
                <dd>
                  <a href={lienTel(contacts.telephone)} className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-2 hover:underline">
                    <Phone className="h-3.5 w-3.5" aria-hidden />{contacts.telephone}
                  </a>
                  {contacts.horaires && <span className="block text-xs text-muted-foreground">{contacts.horaires}</span>}
                </dd>
              </div>
            )}
            {contacts.email && (
              <div>
                <dt className="text-xs text-muted-foreground">E-mail</dt>
                <dd>
                  <a href={`mailto:${contacts.email}`} className="inline-flex items-center gap-1.5 font-medium break-all text-primary underline-offset-2 hover:underline">
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />{contacts.email}
                  </a>
                </dd>
              </div>
            )}
            {contacts.formulaire && (
              <div>
                <dt className="text-xs text-muted-foreground">Formulaire</dt>
                <dd><LienExterne href={contacts.formulaire} className="break-all">Formulaire de contact</LienExterne></dd>
              </div>
            )}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
