import Link from "next/link";
import { AlertTriangle } from "lucide-react";

interface UrgentAlertBarProps {
  urgentCount: number;
  areas: string[];
}

export function UrgentAlertBar({ urgentCount, areas }: UrgentAlertBarProps) {
  if (urgentCount <= 0) return null;

  const uniqueAreas = Array.from(new Set(areas)).slice(0, 3);
  const areaText =
    uniqueAreas.length > 0 ? ` in ${uniqueAreas.join(", ")}` : "";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-[10px] bg-[var(--signal-urgent-soft)] border border-[#F2BDBD]">
      <div className="flex items-center gap-2.5 text-sm text-[var(--signal-urgent)] font-medium">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>
          {urgentCount} active {urgentCount === 1 ? "batch expires" : "batches expire"} in less than 60 minutes{areaText}.
        </span>
      </div>
      <Link
        href="/ngo"
        className="text-xs font-semibold text-[var(--signal-urgent)] underline underline-offset-4 whitespace-nowrap"
      >
        Open NGO queue
      </Link>
    </div>
  );
}
