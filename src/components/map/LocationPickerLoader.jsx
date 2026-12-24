"use client";

import dynamic from "next/dynamic";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center text-xs text-[var(--ink-muted)]">
      Loading Karachi map...
    </div>
  ),
});

export function LocationPickerLoader({ lat, lng, onSelect }) {
  return <LocationPicker lat={lat} lng={lng} onSelect={onSelect} />;
}
