"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, Lock, Save, Search, UserRoundCheck } from "lucide-react";
import { chercherEntreprise, enregistrerProfil } from "@/app/(app)/opco/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  avecValeur, fusionnerSansEcraser, jaugeCompletude, libelleChamp, rattacherMessages, videsEnNull, type MessageChamp,
} from "@/lib/opco/affichage";
import { adaptateurs } from "@/lib/opco/adaptateurs";
import { CIVILITES, lire, ndaValide, siretValide, validerProfil } from "@/lib/opco/profil";
import type { Etat, Profil } from "@/lib/opco/types";

// Catégories d'actions de la certification Qualiopi (article L. 6313-1 du Code du travail).
const CATEGORIES_QUALIOPI = [
  "Actions de formation",
  "Bilans de compétences",
  "Actions permettant de faire valider les acquis de l’expérience",
  "Actions de formation par apprentissage",
];

// Libellés des chemins que LIBELLES_CHAMP ne nomme pas (bilan du préremplissage).
const AUTRES_LIBELLES: Record<string, string> = {
  "organisme.naf": "Code NAF",
  "organisme.formeJuridique": "Forme juridique",
  "organisme.dateCreation": "Date de création",
};
const nomDuChamp = (chemin: string) => AUTRES_LIBELLES[chemin] ?? libelleChamp(chemin);

const idDe = (chemin: string) => `profil-${chemin.replace(/\./g, "-")}`;
const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;
const SELECT = "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

export function ProfilForm({ initial, etat, premiereFois }: { initial: Profil; etat: Etat; premiereFois: boolean }) {
  const router = useRouter();
  const [profil, setProfil] = useState<Profil>(initial);
  const [reference, setReference] = useState(() => JSON.stringify(videsEnNull(initial)));
  const [touches, setTouches] = useState<ReadonlySet<string>>(new Set());
  const [tentative, setTentative] = useState(false);
  const [preremplis, setPreremplis] = useState<ReadonlySet<string>>(new Set());
  const [bilanSiret, setBilanSiret] = useState<string | null>(null);
  const [enregistrement, startEnregistrement] = useTransition();
  const [recherche, startRecherche] = useTransition();

  const validation = useMemo(() => validerProfil(profil), [profil]);
  const rattaches = useMemo(() => rattacherMessages(validation), [validation]);
  const jauge = useMemo(() => jaugeCompletude(etat, adaptateurs, profil), [etat, profil]);
  const modifie = JSON.stringify(videsEnNull(profil)) !== reference;

  // Prévenir avant de quitter la page avec des modifications non enregistrées.
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const texte = (chemin: string) => {
    const v = lire(profil, chemin);
    return typeof v === "string" ? v : "";
  };
  const changer = (chemin: string, valeur: unknown) => setProfil((p) => avecValeur(p, chemin, valeur));
  const toucher = (chemin: string) => setTouches((t) => (t.has(chemin) ? t : new Set(t).add(chemin)));
  const messagesDe = (chemin: string): MessageChamp[] => (tentative || touches.has(chemin) ? rattaches.parChamp[chemin] ?? [] : []);

  // Props communes d'un champ texte.
  const champ = (chemin: string) => ({
    chemin,
    valeur: texte(chemin),
    onChange: (v: string) => changer(chemin, v),
    onBlur: () => toucher(chemin),
    messages: messagesDe(chemin),
    prerempli: preremplis.has(chemin),
  });

  const siret = texte("organisme.siret");
  const nda = texte("organisme.nda");
  const certifie = lire(profil, "organisme.qualiopi.certifie");
  const categories = (lire(profil, "organisme.qualiopi.categories") as string[] | undefined) ?? [];
  const optionsCategories = [...CATEGORIES_QUALIOPI, ...categories.filter((c) => !CATEGORIES_QUALIOPI.includes(c))];

  function preremplir() {
    startRecherche(async () => {
      const r = await chercherEntreprise(siret);
      if (!r.ok) {
        setBilanSiret(null);
        toast.error(r.error);
        return;
      }
      const f = fusionnerSansEcraser(profil, r.donnees);
      setProfil(f.profil);
      setPreremplis(new Set(f.remplis));
      const phrases = [
        f.remplis.length
          ? `${pluriel(f.remplis.length, "champ rempli", "champs remplis")} depuis l’annuaire des entreprises : ${f.remplis.map(nomDuChamp).join(", ")}.`
          : "Rien de nouveau : ces champs étaient déjà remplis.",
      ];
      if (f.conserves.length) phrases.push(`Déjà saisis, laissés tels quels : ${f.conserves.map(nomDuChamp).join(", ")}.`);
      if (f.remplis.length) phrases.push("Vérifiez-les, puis enregistrez.");
      setBilanSiret(phrases.join(" "));
      toast.success(f.remplis.length ? `${pluriel(f.remplis.length, "champ prérempli", "champs préremplis")}.` : "Aucun champ vide à remplir.");
    });
  }

  function reprendreRepresentant() {
    let p = profil;
    for (const cle of ["civilite", "prenom", "nom", "fonction"]) {
      const v = lire(profil, `representantLegal.${cle}`);
      if (v && !texte(`contact.${cle}`)) p = avecValeur(p, `contact.${cle}`, v);
    }
    setProfil(p);
  }

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setTentative(true);
    if (validation.erreurs.length) {
      toast.error(`À corriger avant d’enregistrer : ${pluriel(validation.erreurs.length, "erreur", "erreurs")}.`);
      const premier = Object.entries(rattaches.parChamp).find(([, ms]) => ms.some((m) => m.niveau === "erreur"))?.[0];
      if (premier) document.getElementById(idDe(premier))?.focus();
      return;
    }
    const propre = videsEnNull(profil);
    startEnregistrement(async () => {
      const r = await enregistrerProfil(propre);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setReference(JSON.stringify(propre));
      setPreremplis(new Set());
      toast.success(r.message ?? "Profil enregistré.", {
        description: premiereFois ? "Votre plan OPCO par OPCO est prêt." : undefined,
        action: { label: "Voir le plan", onClick: () => router.push("/opco") },
      });
    });
  }

  const erreursAffichees = tentative ? validation.erreurs.length : 0;

  return (
    <form onSubmit={enregistrer} noValidate className="space-y-5">
      {/* Jauge de complétude */}
      <Card>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium" id="jauge-titre">Prêt pour vos démarches : {jauge.pourcentage} %</p>
            <p className="text-xs text-muted-foreground">
              {jauge.total === 0
                ? "Aucune information demandée par les étapes restantes."
                : `${jauge.presents} sur ${pluriel(jauge.total, "information demandée", "informations demandées")} par les étapes restantes`}
            </p>
          </div>
          <Progress value={jauge.pourcentage} aria-labelledby="jauge-titre" className="h-2" />
          {jauge.manquants.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                Il manque {pluriel(jauge.manquants.length, "information", "informations")}
              </summary>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {jauge.manquants.map((chemin) => (
                  <li key={chemin}>
                    <button
                      type="button"
                      onClick={() => document.getElementById(idDe(chemin))?.focus()}
                      className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {nomDuChamp(chemin)}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>

      {/* Identité */}
      <Section titre="Identité de l’organisme" description="Le SIRET d’abord : il préremplit la dénomination, l’adresse du siège et le représentant légal.">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={idDe("organisme.siret")}>SIRET</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={idDe("organisme.siret")}
              value={siret}
              onChange={(e) => changer("organisme.siret", e.target.value.replace(/\s+/g, ""))}
              onBlur={() => toucher("organisme.siret")}
              inputMode="numeric"
              autoComplete="off"
              placeholder="14 chiffres"
              className="h-9 font-mono tracking-wide sm:max-w-56"
              aria-invalid={messagesDe("organisme.siret").some((m) => m.niveau === "erreur") || undefined}
              aria-describedby={`${idDe("organisme.siret")}-aide ${idDe("organisme.siret")}-msg ${idDe("organisme.siret")}-bilan`}
            />
            <Button type="button" variant="secondary" className="h-9" onClick={preremplir} disabled={!siretValide(siret) || recherche}>
              {recherche ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />}
              {recherche ? "Recherche…" : "Préremplir depuis le SIRET"}
            </Button>
          </div>
          <p id={`${idDe("organisme.siret")}-aide`} className="text-xs text-muted-foreground">
            {siret && siretValide(siret) ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden />SIRET valide</span>
            ) : (
              "14 chiffres, sans espace. Le bouton s’active quand le SIRET est valide."
            )}
          </p>
          <MessagesChamp id={`${idDe("organisme.siret")}-msg`} messages={messagesDe("organisme.siret")} />
          <p id={`${idDe("organisme.siret")}-bilan`} role="status" className={cn("text-sm", bilanSiret && "rounded-md border border-sky-300 bg-sky-50 p-2 text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100")}>
            {bilanSiret}
          </p>
        </div>
        <ChampTexte {...champ("organisme.denomination")} label="Dénomination" className="sm:col-span-2" autoComplete="organization" />
        <ChampTexte {...champ("organisme.siren")} label="SIREN" inputMode="numeric" aide="9 chiffres : le début du SIRET." onChange={(v) => changer("organisme.siren", v.replace(/\s+/g, ""))} />
        <ChampTexte {...champ("organisme.formeJuridique")} label="Forme juridique" placeholder="SAS, association…" />
        <ChampTexte {...champ("organisme.naf")} label="Code NAF" placeholder="85.59A" />
        <ChampTexte {...champ("organisme.dateCreation")} label="Date de création" type="date" />
        <ChampTexte {...champ("organisme.adresse.ligne1")} label="Adresse du siège" className="sm:col-span-2" autoComplete="address-line1" />
        <ChampTexte {...champ("organisme.adresse.codePostal")} label="Code postal" inputMode="numeric" autoComplete="postal-code" />
        <ChampTexte {...champ("organisme.adresse.ville")} label="Ville" autoComplete="address-level2" />
        <ChampTexte {...champ("organisme.adresse.departement")} label="Département" placeholder="93" aide="Numéro du département." />
        <ChampTexte {...champ("organisme.adresse.region")} label="Région" placeholder="Île-de-France" autoComplete="address-level1" />
      </Section>

      {/* NDA et Qualiopi */}
      <Section titre="Déclaration d’activité et Qualiopi">
        <ChampTexte
          {...champ("organisme.nda")}
          label="Numéro de déclaration d’activité (NDA)"
          inputMode="numeric"
          className="sm:col-span-2"
          aide={nda && ndaValide(nda) ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden />Format valide</span> : "11 chiffres, délivré par la DREETS."}
        />
        <ChoixOuiNon
          chemin="organisme.qualiopi.certifie"
          legende="Certifié Qualiopi ?"
          valeur={certifie}
          onChange={(v) => {
            changer("organisme.qualiopi.certifie", v);
            toucher("organisme.qualiopi.certifie");
          }}
          messages={messagesDe("organisme.qualiopi.certifie")}
          className="sm:col-span-2"
        />
        {certifie === true && (
          <>
            <fieldset className="space-y-2 sm:col-span-2">
              <legend className="text-sm font-medium">Catégories d’actions certifiées</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {optionsCategories.map((c, i) => {
                  const id = i === 0 ? idDe("organisme.qualiopi.categories") : `${idDe("organisme.qualiopi.categories")}-${i}`;
                  return (
                    <label key={c} htmlFor={id} className="flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm hover:bg-muted/50">
                      <Checkbox
                        id={id}
                        className="mt-0.5"
                        checked={categories.includes(c)}
                        onCheckedChange={(v) => changer("organisme.qualiopi.categories", v === true ? [...categories, c] : categories.filter((x) => x !== c))}
                      />
                      {c}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <ChampTexte {...champ("organisme.qualiopi.valableJusquau")} label="Certificat valable jusqu’au" type="date" />
            <ChampTexte {...champ("organisme.qualiopi.numeroCertificat")} label="Numéro du certificat" />
            <ChampTexte {...champ("organisme.qualiopi.certificateur")} label="Organisme certificateur" className="sm:col-span-2" />
          </>
        )}
      </Section>

      {/* Activités */}
      <Section titre="Activités" description="Certains OPCO ne concernent que les organismes qui forment des apprentis.">
        <ChoixOuiNon chemin="organisme.activites.formationContinue" legende="Formation continue ?" valeur={lire(profil, "organisme.activites.formationContinue")} onChange={(v) => changer("organisme.activites.formationContinue", v)} />
        <ChoixOuiNon chemin="organisme.activites.apprentissage" legende="Apprentissage (CFA) ?" valeur={lire(profil, "organisme.activites.apprentissage")} onChange={(v) => changer("organisme.activites.apprentissage", v)} />
      </Section>

      {/* Représentant légal */}
      <Section titre="Représentant légal">
        <ChampCivilite chemin="representantLegal.civilite" valeur={texte("representantLegal.civilite")} onChange={(v) => {
          changer("representantLegal.civilite", v);
          toucher("representantLegal.civilite");
        }} messages={messagesDe("representantLegal.civilite")} />
        <ChampTexte {...champ("representantLegal.fonction")} label="Fonction" placeholder="Présidente, gérant…" />
        <ChampTexte {...champ("representantLegal.prenom")} label="Prénom" />
        <ChampTexte {...champ("representantLegal.nom")} label="Nom" />
      </Section>

      {/* Contact */}
      <Section
        titre="Contact pour les OPCO"
        description="La personne qui crée les comptes et reçoit les réponses. Préférez une adresse e-mail nominative (prénom.nom@…) : certains OPCO refusent les adresses génériques."
        action={
          <Button type="button" variant="outline" size="sm" onClick={reprendreRepresentant}>
            <UserRoundCheck aria-hidden />
            C’est le représentant légal
          </Button>
        }
      >
        <ChampCivilite chemin="contact.civilite" valeur={texte("contact.civilite")} onChange={(v) => {
          changer("contact.civilite", v);
          toucher("contact.civilite");
        }} messages={messagesDe("contact.civilite")} />
        <ChampTexte {...champ("contact.fonction")} label="Fonction" />
        <ChampTexte {...champ("contact.prenom")} label="Prénom" autoComplete="given-name" />
        <ChampTexte {...champ("contact.nom")} label="Nom" autoComplete="family-name" />
        <ChampTexte {...champ("contact.email")} label="E-mail" type="email" autoComplete="email" placeholder="prenom.nom@organisme.fr" />
        <ChampTexte {...champ("contact.telephone")} label="Téléphone" type="tel" autoComplete="tel" />
      </Section>

      {erreursAffichees > 0 && (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100">
          <p className="font-medium">À corriger avant d’enregistrer :</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {Object.entries(rattaches.parChamp).flatMap(([chemin, ms]) =>
              ms.filter((m) => m.niveau === "erreur").map((m) => (
                <li key={`${chemin}-${m.texte}`}>
                  <button type="button" className="text-left underline underline-offset-2" onClick={() => document.getElementById(idDe(chemin))?.focus()}>
                    {m.texte}
                  </button>
                </li>
              )),
            )}
            {rattaches.generaux.filter((m) => m.niveau === "erreur").map((m) => <li key={m.texte}>{m.texte}</li>)}
          </ul>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          Vos données restent dans l’ERP. Seul le SIRET est envoyé à l’API publique de l’État (recherche-entreprises.api.gouv.fr),
          et seulement quand vous cliquez sur « Préremplir depuis le SIRET ».
        </span>
      </p>

      {/* Barre d'enregistrement, collée en bas de l'écran */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="flex items-center gap-3">
          <p className="hidden text-sm text-muted-foreground sm:block" aria-live="polite">
            {enregistrement ? "Enregistrement…" : modifie ? "Modifications non enregistrées" : "Tout est enregistré"}
          </p>
          <Button type="submit" size="lg" className="h-10 w-full sm:ml-auto sm:w-auto" disabled={enregistrement}>
            {enregistrement ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
            {enregistrement ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ── Éléments du formulaire ───────────────────────────────────────────────────

function Section({ titre, description, action, children }: { titre: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="text-base">
              <h3>{titre}</h3>
            </CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

function MessagesChamp({ id, messages }: { id: string; messages: MessageChamp[] }) {
  if (!messages.length) return <span id={id} hidden />;
  return (
    <ul id={id} className="space-y-0.5">
      {messages.map((m) => (
        <li
          key={m.texte}
          className={cn(
            "flex items-start gap-1 text-xs",
            m.niveau === "erreur" ? "text-red-700 dark:text-red-400" : "text-amber-800 dark:text-amber-300",
          )}
        >
          {m.niveau === "erreur" ? <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />}
          <span><span className="sr-only">{m.niveau === "erreur" ? "Erreur : " : "Attention : "}</span>{m.texte}</span>
        </li>
      ))}
    </ul>
  );
}

function ChampTexte({
  chemin, label, valeur, onChange, onBlur, messages, prerempli, aide, className, type = "text", ...reste
}: {
  chemin: string;
  label: string;
  valeur: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  messages: MessageChamp[];
  prerempli: boolean;
  aide?: React.ReactNode;
  className?: string;
  type?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
}) {
  const id = idDe(chemin);
  const erreur = messages.some((m) => m.niveau === "erreur");
  const decrit = [aide ? `${id}-aide` : null, messages.length ? `${id}-msg` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={erreur || undefined}
        aria-describedby={decrit}
        className={cn("h-9", prerempli && "border-sky-400 dark:border-sky-700")}
        {...reste}
      />
      {aide && <p id={`${id}-aide`} className="text-xs text-muted-foreground">{aide}</p>}
      <MessagesChamp id={`${id}-msg`} messages={messages} />
      {prerempli && <p className="text-xs text-sky-700 dark:text-sky-400">Prérempli depuis le SIRET : vérifiez.</p>}
    </div>
  );
}

function ChampCivilite({ chemin, valeur, onChange, messages }: { chemin: string; valeur: string; onChange: (v: string) => void; messages: MessageChamp[] }) {
  const id = idDe(chemin);
  const connue = valeur === "" || (CIVILITES as readonly string[]).includes(valeur);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Civilité</Label>
      <select id={id} value={valeur} onChange={(e) => onChange(e.target.value)} className={SELECT} aria-describedby={messages.length ? `${id}-msg` : undefined}>
        <option value="">À préciser</option>
        {CIVILITES.map((c) => <option key={c} value={c}>{c === "M." ? "M. (Monsieur)" : "Mme (Madame)"}</option>)}
        {!connue && <option value={valeur}>{valeur}</option>}
      </select>
      <MessagesChamp id={`${id}-msg`} messages={messages} />
    </div>
  );
}

function ChoixOuiNon({
  chemin, legende, valeur, onChange, messages = [], className,
}: { chemin: string; legende: string; valeur: unknown; onChange: (v: boolean) => void; messages?: MessageChamp[]; className?: string }) {
  const id = idDe(chemin);
  return (
    <fieldset className={cn("space-y-1.5", className)} aria-describedby={messages.length ? `${id}-msg` : undefined}>
      <legend className="text-sm font-medium">{legende}</legend>
      <div className="inline-flex rounded-lg border bg-background p-0.5">
        {([[true, "Oui"], [false, "Non"]] as const).map(([v, libelle]) => (
          <label key={libelle} className="relative">
            <input
              id={v ? id : `${id}-non`}
              type="radio"
              name={id}
              className="peer sr-only"
              checked={valeur === v}
              onChange={() => onChange(v)}
            />
            <span className="block min-w-14 cursor-pointer rounded-md px-3 py-1.5 text-center text-sm text-muted-foreground transition-colors peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:text-foreground">
              {libelle}
            </span>
          </label>
        ))}
      </div>
      <MessagesChamp id={`${id}-msg`} messages={messages} />
    </fieldset>
  );
}
