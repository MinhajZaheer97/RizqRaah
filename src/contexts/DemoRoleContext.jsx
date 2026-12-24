"use client";

import { createContext, useContext, useState } from "react";
import { DEMO_PROFILES } from "@/lib/constants/karachi";

const DemoRoleContext = createContext(null);

export function DemoRoleProvider({ children }) {
  const [activeRole, setActiveRole] = useState("public");

  const profile = activeRole === "public" ? null : DEMO_PROFILES[activeRole];

  const value = {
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

export function useDemoRole() {
  const ctx = useContext(DemoRoleContext);
  if (!ctx) {
    throw new Error("useDemoRole must be used within DemoRoleProvider");
  }
  return ctx;
}
