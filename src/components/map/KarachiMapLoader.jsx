"use client";

import dynamic from "next/dynamic";

const KarachiMap = dynamic(() => import("@/components/map/KarachiMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[380px] sm:h-[440px] bg-[var(--bg-subtle)] flex items-center justify-center text-xs text-[var(--ink-muted)]">
      Loading Karachi OpenStreetMap...
    </div>
  ),
});

export function KarachiMapLoader({ dispatches }) {
  return <KarachiMap dispatches={dispatches} />;
}
