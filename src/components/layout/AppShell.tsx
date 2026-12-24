"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Building2,
  MapPin,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { RoleSwitcher } from "@/components/layout/RoleSwitcher";
import { useDemoRole } from "@/contexts/DemoRoleContext";
import type { UserRole } from "@/lib/types/database";

const NAV_ITEMS: {
  href: string;
  label: string;
  role: UserRole;
  icon: typeof MapPin;
}[] = [
  { href: "/", label: "Live Map", role: "public", icon: MapPin },
  { href: "/donor", label: "Donor", role: "donor", icon: UtensilsCrossed },
  { href: "/ngo", label: "NGO", role: "ngo", icon: Building2 },
  { href: "/rider", label: "Rider", role: "rider", icon: Truck },
  { href: "/admin", label: "Admin", role: "admin", icon: ShieldCheck },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { setActiveRole } = useDemoRole();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="no-print sticky top-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/"
              onClick={() => setActiveRole("public")}
              className="flex items-center gap-2.5 shrink-0"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-[var(--accent-brand)] text-white">
                <MapPin className="w-4 h-4" strokeWidth={2.25} />
              </span>
              <span className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                RizqRaah
              </span>
            </Link>

            <nav
              className="hidden md:flex items-center gap-1"
              aria-label="Primary navigation"
            >
              {NAV_ITEMS.map(({ href, label, role }) => {
                const isActive =
                  href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setActiveRole(role)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-[8px] transition-colors ${
                      isActive
                        ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <span className="text-xs text-[var(--ink-muted)] mr-1">Demo view</span>
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
        {children}
      </main>

      <footer className="no-print hidden md:block border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>RizqRaah — Karachi surplus food rescue and dispatch</span>
          <span>CodeStorm Hack Day Karachi</span>
        </div>
      </footer>

      {/* Mobile bottom tab bar for one-handed Rider & Donor access */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] px-1 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map(({ href, label, role, icon: Icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setActiveRole(role)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? "text-[var(--accent-brand)]"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
