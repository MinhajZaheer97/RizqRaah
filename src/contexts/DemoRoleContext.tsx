"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { DEMO_PROFILES } from "@/lib/constants/karachi";
import type { UserRole } from "@/lib/types/database";

interface DemoRoleContextValue {
  activeRole: UserRole;
  activeProfileId: string | null;
  activeProfileLabel: string;
  activeArea: string;
  setActiveRole: (role: UserRole) => void;
}

const DemoRoleContext = createContext<DemoRoleContextValue | null>(null);

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  const [activeRole, setActiveRole] = useState<UserRole>("public");

  const profile = activeRole === "public" ? null : DEMO_PROFILES[activeRole];

  const value: DemoRoleContextValue = {
    activeRole,
    activeProfileId: profile?.id ?? null,
    activeProfileLabel: profile?.label ?? "Public Transparency View",
    activeArea: profile?.area ?? "Karachi",
    setActiveRole,
  };

  return (
    <DemoRoleContext.Provider value={value}>
      {children}
    </DemoRoleContext.Provider>
  );
}

export function useDemoRole(): DemoRoleContextValue {
  const ctx = useContext(DemoRoleContext);
  if (!ctx) {
    throw new Error("useDemoRole must be used within DemoRoleProvider");
  }
  return ctx;
}
