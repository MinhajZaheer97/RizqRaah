"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  Globe,
  LogIn,
  LogOut,
  MapPin,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { ROLE_LABELS, useAuth } from "@/components/auth/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function AppShell({ children }) {
  const pathname = usePathname();
  const { user, profile, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/donor/login" ||
    pathname === "/ngo/login" ||
    pathname === "/rider/login" ||
    pathname === "/admin/login";

  const isPublicRoute =
    pathname === "/" || pathname.startsWith("/verify") || isAuthPage;
  const isPortalRoute = !isPublicRoute;

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const roleLabel = profile ? ROLE_LABELS[profile.role] ?? profile.role : null;
  const displayName = profile?.org_name || profile?.full_name || null;
  const portalBadgeText =
    profile && roleLabel
      ? displayName && (profile.role === "donor" || profile.role === "ngo")
        ? `${roleLabel} • ${displayName}`
        : `${roleLabel} • ${displayName ?? "Portal"}`
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="no-print print:hidden sticky top-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-[var(--accent-brand)] text-white">
                <MapPin className="w-4 h-4" strokeWidth={2.25} />
              </span>
              <span className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                RizqRaah
              </span>
            </Link>

            {isPublicRoute && !isAuthPage ? (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                Live Map &amp; Impact
              </span>
            ) : null}

            {isPortalRoute && !loading && portalBadgeText ? (
              <Badge tone="brand" className="hidden sm:inline-flex max-w-[300px] truncate">
                <span className="truncate">{portalBadgeText}</span>
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPublicRoute && !isAuthPage ? (
              !loading && user && profile ? (
                <Link href={`/${profile.role}`}>
                  <Button size="sm">
                    <span>Open {roleLabel} Portal</span>
                  </Button>
                </Link>
              ) : (
                <div className="relative" ref={menuRef}>
                  <Button
                    size="sm"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Join / Login</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </Button>

                  {menuOpen ? (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_12px_32px_-8px_rgba(19,32,24,0.18)] p-1.5 z-50"
                    >
                      <Link
                        href="/donor/login"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[7px] text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <UtensilsCrossed className="w-4 h-4 text-[var(--accent-brand)]" />
                        <span>Donor Portal</span>
                      </Link>
                      <Link
                        href="/ngo/login"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[7px] text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Building2 className="w-4 h-4 text-[var(--accent-brand)]" />
                        <span>NGO / Dastarkhwan Hub</span>
                      </Link>
                      <Link
                        href="/rider/login"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[7px] text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Truck className="w-4 h-4 text-[var(--signal-route)]" />
                        <span>Volunteer Rider</span>
                      </Link>
                    </div>
                  ) : null}
                </div>
              )
            ) : null}

            {isPortalRoute ? (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/">
                  <Button variant="ghost" size="sm">
                    <Globe className="w-4 h-4" />
                    <span>Public Board</span>
                  </Button>
                </Link>
                <Button variant="secondary" size="sm" onClick={signOut}>
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 ${
          isPortalRoute ? "pb-20 md:pb-10" : "pb-10"
        }`}
      >
        {children}
      </main>

      <footer className="no-print print:hidden hidden md:block border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>RizqRaah — Karachi surplus food rescue and dispatch</span>
          <div className="flex items-center gap-4">
            <span>CodeStorm Hack Day Karachi</span>
            <Link
              href="/admin/login"
              className="hover:text-[var(--ink-primary)] transition-colors"
            >
              Admin Console
            </Link>
          </div>
        </div>
      </footer>

      {/* Focused mobile bottom bar inside portals */}
      {isPortalRoute ? (
        <nav
          className="no-print print:hidden md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] px-2 pb-[env(safe-area-inset-bottom)]"
          aria-label="Portal actions"
        >
          <div className="grid grid-cols-2 h-16">
            <Link
              href="/"
              className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)]"
            >
              <Globe className="w-5 h-5" />
              <span>Public Board</span>
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--signal-urgent)] cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign Out</span>
            </button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
