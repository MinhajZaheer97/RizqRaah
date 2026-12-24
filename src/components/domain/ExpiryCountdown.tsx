"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { getCountdownState } from "@/lib/utils/format";

interface ExpiryCountdownProps {
  expiresAt: string;
  compact?: boolean;
}

const toneClasses = {
  safe: "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]",
  warn: "bg-[var(--signal-warn-soft)] text-[var(--signal-warn)] border-[#F2D3A0]",
  urgent: "bg-[var(--signal-urgent-soft)] text-[var(--signal-urgent)] border-[#F2BDBD]",
  expired: "bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-hairline)]",
};

export function ExpiryCountdown({ expiresAt, compact = false }: ExpiryCountdownProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (nowMs === null) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] font-mono tabular-nums ${
          compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs font-medium"
        }`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>--:--:--</span>
      </span>
    );
  }

  const state = getCountdownState(expiresAt, nowMs);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] border font-mono tabular-nums whitespace-nowrap ${
        toneClasses[state.tone]
      } ${compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs font-semibold"}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{state.tone === "expired" ? "Expired" : state.label}</span>
    </span>
  );
}
