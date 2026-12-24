"use client";

import dynamic from "next/dynamic";
import type { PublicDispatchViewRow } from "@/lib/types/database";

const KarachiMap = dynamic(() => import("@/components/map/KarachiMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[380px] sm:h-[440px] bg-[var(--bg-subtle)] flex items-center justify-center text-xs text-[var(--ink-muted)]">
      Loading Karachi OpenStreetMap...
    </div>
  ),
});

export function KarachiMapLoader({
  dispatches,
}: {
  dispatches: PublicDispatchViewRow[];
}) {
  return <KarachiMap dispatches={dispatches} />;
}
