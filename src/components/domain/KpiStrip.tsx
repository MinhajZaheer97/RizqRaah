import { Building2, Clock, PackageCheck, Route } from "lucide-react";
import { formatNumber } from "@/lib/utils/format";

interface KpiStripProps {
  mealsRescued: number;
  activeDispatches: number;
  avgRescueMinutes: number;
  verifiedNgos: number;
}

export function KpiStrip({
  mealsRescued,
  activeDispatches,
  avgRescueMinutes,
  verifiedNgos,
}: KpiStripProps) {
  const items = [
    { label: "Meals rescued", value: formatNumber(mealsRescued), icon: PackageCheck },
    { label: "Active dispatches", value: formatNumber(activeDispatches), icon: Route },
    { label: "Avg. rescue time", value: `${avgRescueMinutes} min`, icon: Clock },
    { label: "Verified NGOs", value: formatNumber(verifiedNgos), icon: Building2 },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] overflow-hidden divide-y lg:divide-y-0 divide-x divide-[var(--border-hairline)]">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="p-4 sm:p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[var(--ink-muted)]">
            <span className="text-xs font-medium">{label}</span>
            <Icon className="w-4 h-4 shrink-0" />
          </div>
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums">
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}
