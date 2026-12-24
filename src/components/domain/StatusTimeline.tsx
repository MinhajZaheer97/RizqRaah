import { Check } from "lucide-react";
import { formatKarachiTime } from "@/lib/utils/format";

export interface TimelineTimestamps {
  listedAt: string;
  matchedAt?: string | null;
  acceptedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
}

interface StatusTimelineProps {
  timestamps: TimelineTimestamps;
  currentStepIndex: number; // 0=Listed, 1=Matched, 2=Accepted, 3=Picked Up, 4=Delivered
}

const STEPS = [
  { key: "listed", label: "Listed" },
  { key: "matched", label: "Matched" },
  { key: "accepted", label: "Accepted" },
  { key: "picked_up", label: "Picked up" },
  { key: "delivered", label: "Delivered" },
] as const;

export function StatusTimeline({ timestamps, currentStepIndex }: StatusTimelineProps) {
  const stepTimes = [
    timestamps.listedAt,
    timestamps.matchedAt ?? null,
    timestamps.acceptedAt ?? null,
    timestamps.pickedUpAt ?? null,
    timestamps.deliveredAt ?? null,
  ];

  return (
    <ol className="grid grid-cols-5 gap-1.5 w-full" aria-label="Rescue status timeline">
      {STEPS.map((step, index) => {
        const done = index <= currentStepIndex;
        const isCurrent = index === currentStepIndex;
        const time = stepTimes[index];

        return (
          <li key={step.key} className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-1">
              <span
                className={`inline-flex items-center justify-center w-5 h-5 rounded-full border text-[10px] shrink-0 ${
                  done
                    ? "bg-[var(--accent-brand)] border-[var(--accent-brand)] text-white"
                    : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--ink-muted)]"
                }`}
              >
                {done ? <Check className="w-3 h-3" strokeWidth={2.5} /> : index + 1}
              </span>
              {index < STEPS.length - 1 ? (
                <span
                  className={`h-[2px] flex-1 rounded-full ${
                    index < currentStepIndex
                      ? "bg-[var(--accent-brand)]"
                      : "bg-[var(--border-hairline)]"
                  }`}
                />
              ) : null}
            </div>
            <span
              className={`text-[11px] leading-tight truncate ${
                isCurrent
                  ? "font-semibold text-[var(--ink-primary)]"
                  : done
                  ? "font-medium text-[var(--ink-secondary)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {step.label}
            </span>
            <span className="text-[10px] text-[var(--ink-muted)] tabular-nums truncate">
              {time ? formatKarachiTime(time) : "—"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
