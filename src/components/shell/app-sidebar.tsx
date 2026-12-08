"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeCheck,
  FileBarChart,
  BookOpen,
  BookUser,
  BriefcaseBusiness,
  CalendarDays,
  CalendarOff,
  CircleHelp,
  CircleUser,
  DoorOpen,
  GraduationCap,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  UsersRound,
  UtensilsCrossed,
  Wallet,
  Menu,
  PhoneOutgoing,
  Landmark,
  ArrowLeftRight,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { changerOrganisation } from "@/components/shell/organisation-actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { GlobalSearch } from "@/components/shell/global-search";
import type { AppRole } from "@/lib/auth";
import { moduleOfPath, type ModuleKey } from "@/lib/modules";
import type { OrgKind } from "@/lib/org-kind";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "coordinator", "trainer", "viewer", "setter", "stagiaire"] },
  { href: "/planning", label: "Planning", icon: CalendarDays, roles: ["admin", "coordinator", "trainer", "viewer", "stagiaire"] },
  { href: "/groupes", label: "Groupes", icon: UsersRound, roles: ["admin", "coordinator", "trainer", "viewer", "stagiaire"] },
  { href: "/apprenants", label: "Apprenants", icon: BookUser, roles: ["admin", "coordinator"] },
  { href: "/formateurs", label: "Formateurs", icon: Users, roles: ["admin", "coordinator"] },
  { href: "/conges", label: "Congés", icon: CalendarOff, roles: ["admin", "coordinator", "trainer"] },
  { href: "/salles", label: "Salles", icon: DoorOpen, roles: ["admin", "coordinator"] },
  { href: "/qualite", label: "Qualité", icon: BadgeCheck, roles: ["admin", "coordinator"] },
  { href: "/rapports", label: "Rapports", icon: FileBarChart, roles: ["admin", "coordinator"] },
  { href: "/financements", label: "Financements", icon: HandCoins, roles: ["admin", "coordinator"] },
  { href: "/opco", label: "OPCO", icon: Landmark, roles: ["admin", "coordinator"] },
  { href: "/leads", label: "Leads resto", icon: UtensilsCrossed, roles: ["admin", "coordinator", "setter"] },
  { href: "/prospection", label: "Prospection", icon: PhoneOutgoing, roles: ["admin", "coordinator", "setter"] },
  { href: "/candidats-poei", label: "Candidats POEI", icon: BriefcaseBusiness, roles: ["admin", "coordinator", "setter"] },
  { href: "/formation", label: "Formation", icon: BookOpen, roles: ["admin", "coordinator", "trainer", "viewer", "setter", "stagiaire"] },
  { href: "/evaluations", label: "Évaluations", icon: GraduationCap, roles: ["admin", "coordinator", "trainer"] },
  { href: "/finance", label: "Finance", icon: Wallet, roles: ["admin", "coordinator"], soon: true },
  { href: "/parametres", label: "Paramètres", icon: Settings, roles: ["admin"] },
] as const;

export function AppSidebar({
  role,
  orgName,
  logoPef = true,
  deniedModules = [],
  orgKind = "interne",
  autresOrganisations = [],
}: {
  role: AppRole;
  orgName: string;
  logoPef?: boolean;
  deniedModules?: ModuleKey[];
  orgKind?: OrgKind;
  autresOrganisations?: { id: string; nom: string }[];
}) {
  // Organisme client du module OPCO : le module seul, sans recherche, aide ni formation internes.
  const client = orgKind !== "interne";
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [changement, demarrerChangement] = useTransition();

  async function logout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // Passer dans une autre de ses organisations : nouveau jeton, puis rechargement complet
  // (aucune donnée de l'organisation précédente ne reste en cache dans la page).
  function changerVers(id: string, nom: string) {
    demarrerChangement(async () => {
      const r = await changerOrganisation(id);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`Vous travaillez maintenant dans « ${nom} ».`);
      window.location.assign("/");
    });
  }

  // Le rôle d'abord, puis les modules retirés à cette personne (Paramètres → Utilisateurs).
  const items = NAV.filter((item) => {
    if (client) return item.href === "/opco";
    if (!(item.roles as readonly string[]).includes(role)) return false;
    const moduleKey = moduleOfPath(item.href);
    return !moduleKey || !deniedModules.includes(moduleKey);
  });

  const footer = (
    <div className="space-y-1 border-t p-3">
      {autresOrganisations.length > 0 && (
        <div className="mb-2 space-y-1 border-b pb-2">
          <p className="px-3 text-xs text-muted-foreground">Changer d&apos;organisation</p>
          {autresOrganisations.map((o) => (
            <Button
              key={o.id}
              variant="ghost"
              size="sm"
              className="h-auto w-full justify-start gap-2 whitespace-normal py-1.5 text-left"
              disabled={changement}
              onClick={() => changerVers(o.id, o.nom)}
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" />
              {o.nom}
            </Button>
          ))}
        </div>
      )}
      {!client && (
        <Button asChild variant="ghost" size="sm" className="w-full justify-start gap-2">
          <Link href="/aide" onClick={() => setOpen(false)}>
            <CircleHelp className="h-4 w-4" />
            Aide
          </Link>
        </Button>
      )}
      <Button asChild variant="ghost" size="sm" className="w-full justify-start gap-2">
        <Link href="/compte" onClick={() => setOpen(false)}>
          <CircleUser className="h-4 w-4" />
          Mon compte
        </Link>
      </Button>
      <Button variant="ghost" size="sm" className="w-full justify-start gap-2" onClick={logout}>
        <LogOut className="h-4 w-4" />
        Déconnexion
      </Button>
    </div>
  );

  const nav = (
    // Défilante : sur un écran peu haut, le pied (organisations, compte, déconnexion) reste visible.
    <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
      {!client && (role === "admin" || role === "coordinator") && <GlobalSearch />}
      {items.map((item) => {
        // Préfixe + « / » : « /financements » ne doit pas allumer « /finance ».
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={"soon" in item && item.soon ? "#" : item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
              "soon" in item && item.soon && "cursor-not-allowed opacity-50",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
            {"soon" in item && item.soon && (
              <span className="ml-auto text-[10px] uppercase tracking-wide">V2</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile : barre supérieure + tiroir */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center gap-2 border-b bg-background p-2 md:hidden print:hidden">
        <Button variant="ghost" size="icon" onClick={() => setOpen(!open)}>
          <Menu className="h-5 w-5" />
        </Button>
        <span className="text-sm font-semibold">{orgName}</span>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 flex flex-col bg-background pt-12 md:hidden">
          {nav}
          {footer}
        </div>
      )}

      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-56 flex-col border-r bg-background md:flex print:!hidden">
        <div className="flex items-center gap-3 border-b p-4">
          {client || !logoPef ? (
            // Organisme client, ou autre structure que l'association (ex. la SASU) :
            // pas le logo de l'association ParlerEmploi Formation, l'initiale de l'organisation.
            <div
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-lg font-semibold text-primary-foreground"
            >
              {orgName.trim().charAt(0).toUpperCase() || "O"}
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- asset statique */}
              <img src="/logo-pef.png" alt="ParlerEmploi Formation" className="h-10 w-auto" />
            </>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{orgName}</p>
            <p className="text-xs capitalize text-muted-foreground">{roleLabel(role)}</p>
          </div>
        </div>
        {nav}
        {footer}
      </aside>
      {/* Décalage du contenu sous la barre mobile */}
      <div className="h-12 md:hidden" />
    </>
  );
}

function roleLabel(role: AppRole): string {
  return {
    admin: "Administrateur",
    coordinator: "Coordinateur pédagogique",
    trainer: "Formateur",
    viewer: "Lecture seule",
    setter: "Commercial (setter)",
    stagiaire: "Stagiaire",
  }[role];
}
