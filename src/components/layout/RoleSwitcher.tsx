"use client";

import { useRouter } from "next/navigation";
import { Building2, Eye, ShieldCheck, Truck, UtensilsCrossed } from "lucide-react";
import { useDemoRole } from "@/contexts/DemoRoleContext";
import type { UserRole } from "@/lib/types/database";

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  href: string;
  icon: typeof Eye;
}[] = [
  { role: "public", label: "Public", href: "/", icon: Eye },
  { role: "donor", label: "Donor", href: "/donor", icon: UtensilsCrossed },
  { role: "ngo", label: "NGO", href: "/ngo", icon: Building2 },
  { role: "rider", label: "Rider", href: "/rider", icon: Truck },
  { role: "admin", label: "Admin", href: "/admin", icon: ShieldCheck },
];

export function RoleSwitcher() {
  const { activeRole, setActiveRole } = useDemoRole();
  const router = useRouter();

  const handleSelect = (role: UserRole, href: string) => {
    setActiveRole(role);
    router.push(href);
  };

  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] overflow-x-auto max-w-full"
      role="group"
      aria-label="Demo role switcher"
    >
      {ROLE_OPTIONS.map(({ role, label, href, icon: Icon }) => {
        const active = activeRole === role;
        return (
          <button
            key={role}
            type="button"
            onClick={() => handleSelect(role, href)}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-[7px] whitespace-nowrap transition-colors cursor-pointer ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] shadow-[0_1px_2px_rgba(19,32,24,0.06)]"
                : "text-[var(--ink-secondary)] border border-transparent hover:text-[var(--ink-primary)]"
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
