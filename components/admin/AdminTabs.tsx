"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, FileText, ShieldCheck } from "lucide-react";
import { podeAcessar, type Papel } from "@/lib/acesso";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/admin", label: "Posts", icon: FileText },
  { href: "/admin/seguro", label: "Seguro", icon: ShieldCheck },
] as const;

function pertenceA(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface AdminTabsProps {
  papel: Papel;
}

/** Abas da área privada: só as que o papel pode abrir; ativa pela URL. */
export function AdminTabs({ papel }: AdminTabsProps) {
  const pathname = usePathname();
  const visiveis = TABS.filter((tab) => podeAcessar(papel, tab.href));

  // "/admin/seguro" também começa com "/admin": vale a aba de caminho mais longo
  const ativa = visiveis
    .filter((tab) => pertenceA(pathname, tab.href))
    .reduce<string | null>((maior, tab) => (maior && maior.length > tab.href.length ? maior : tab.href), null);

  return (
    <nav aria-label="Área administrativa" className="flex items-center gap-1">
      {visiveis.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.href === ativa;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors",
              isActive ? "bg-white text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"
            )}
          >
            <Icon aria-hidden className="size-4" />
            <span className="hidden sm:inline">{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
