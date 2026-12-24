import type { ReactNode } from "react";

type BadgeTone = "neutral" | "brand" | "route" | "warn" | "urgent";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]",
  brand:
    "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]",
  route:
    "bg-[var(--signal-route-soft)] text-[var(--signal-route)] border-[#BDD5E2]",
  warn:
    "bg-[var(--signal-warn-soft)] text-[var(--signal-warn)] border-[#F2D3A0]",
  urgent:
    "bg-[var(--signal-urgent-soft)] text-[var(--signal-urgent)] border-[#F2BDBD]",
};

export function Badge({ tone = "neutral", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[6px] border whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
