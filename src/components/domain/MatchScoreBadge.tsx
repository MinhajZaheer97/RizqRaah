import { Gauge } from "lucide-react";

interface MatchScoreBadgeProps {
  score: number;
  reason?: string;
}

export function MatchScoreBadge({ score, reason }: MatchScoreBadgeProps) {
  const tone =
    score >= 85
      ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]"
      : score >= 65
      ? "bg-[var(--signal-route-soft)] text-[var(--signal-route)] border-[#BDD5E2]"
      : "bg-[var(--signal-warn-soft)] text-[var(--signal-warn)] border-[#F2D3A0]";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[6px] border tabular-nums ${tone}`}
      >
        <Gauge className="w-3.5 h-3.5 shrink-0" />
        <span>{score}/100</span>
      </span>
      {reason ? (
        <span className="text-xs text-[var(--ink-secondary)] leading-snug">
          {reason.replace(/^\d+\/100\s*•\s*/, "")}
        </span>
      ) : null}
    </div>
  );
}
