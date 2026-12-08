"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, LayoutDashboard, Puzzle, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const ONGLETS = [
  { href: "/opco/profil", label: "Profil", icon: UserRound },
  { href: "/opco/extension", label: "Extension Chrome", icon: Puzzle },
  { href: "/opco/organismes", label: "Organismes clients", icon: Building2, adminInterne: true },
] as const;

// Onglets du module OPCO (sur le modèle de FinancementsNav) : défilent horizontalement sur téléphone.
// « Tableau de bord » reste actif sur la fiche d'un OPCO (/opco/<id>).
export function OpcoNav({ organismes }: { organismes: boolean }) {
  const pathname = usePathname();
  const onglets = ONGLETS.filter((o) => !("adminInterne" in o) || organismes);
  const actif = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const tableauActif = !onglets.some((o) => actif(o.href));
  const tous = [{ href: "/opco", label: "Tableau de bord", icon: LayoutDashboard, on: tableauActif }, ...onglets.map((o) => ({ ...o, on: actif(o.href) }))];

  return (
    <nav className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Rubriques OPCO">
      <div className="flex w-max gap-1 rounded-lg border bg-background p-1">
        {tous.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.on ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              t.on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
