"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Truck, UtensilsCrossed } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ExpiryCountdown } from "@/components/domain/ExpiryCountdown";
import { KpiStrip } from "@/components/domain/KpiStrip";
import { UrgentAlertBar } from "@/components/domain/UrgentAlertBar";
import { KarachiMapLoader } from "@/components/map/KarachiMapLoader";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { PublicDispatchViewRow } from "@/lib/types/database";

function statusTone(status: PublicDispatchViewRow["status"]) {
  switch (status) {
    case "delivered":
      return "brand" as const;
    case "picked_up":
      return "route" as const;
    case "rejected":
    case "timed_out":
      return "urgent" as const;
    default:
      return "warn" as const;
  }
}

export function PublicDashboard() {
  const configured = isSupabaseConfigured();
  const [rows, setRows] = useState<PublicDispatchViewRow[]>([]);
  const [mealsRescued, setMealsRescued] = useState(0);
  const [avgRescueMinutes, setAvgRescueMinutes] = useState(0);
  const [verifiedNgos, setVerifiedNgos] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchPublicData = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const [viewRes, impactRes, ngoRes] = await Promise.all([
        // Strictly query public_dispatches_view (no phone, OTPs, or QR tokens)
        supabase
          .from("public_dispatches_view")
          .select("*")
          .order("matched_at", { ascending: false })
          .limit(30),
        supabase.from("impact_logs").select("meals_delivered, rescue_minutes"),
        supabase
          .from("profiles")
          .select("id")
          .eq("role", "ngo")
          .eq("verified", true),
      ]);

      if (!viewRes.error && viewRes.data) {
        setRows(viewRes.data as PublicDispatchViewRow[]);
      }

      const logs = impactRes.data ?? [];
      const totalMeals = logs.reduce((acc, l) => acc + (l.meals_delivered ?? 0), 0);
      const avgMins =
        logs.length > 0
          ? Math.round(logs.reduce((acc, l) => acc + (l.rescue_minutes ?? 0), 0) / logs.length)
          : 0;
      setMealsRescued(totalMeals);
      setAvgRescueMinutes(avgMins);
      setVerifiedNgos((ngoRes.data ?? []).length);
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    fetchPublicData();
    if (!configured) return;

    const supabase = createClient();
    // Subscribe to base tables because views do not emit Realtime events directly
    const channel = supabase
      .channel("public-transparency-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, fetchPublicData)
      .on("postgres_changes", { event: "*", schema: "public", table: "donations" }, fetchPublicData)
      .on("postgres_changes", { event: "*", schema: "public", table: "dispatches" }, fetchPublicData)
      .on("postgres_changes", { event: "*", schema: "public", table: "impact_logs" }, fetchPublicData)
      .on("postgres_changes", { event: "*", schema: "public", table: "ngo_profiles" }, fetchPublicData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, fetchPublicData]);

  const activeStatuses = new Set(["matched", "accepted", "picked_up"]);
  const activeRows = rows.filter((r) => activeStatuses.has(r.status));
  const nowMs = Date.now();
  const urgentRows = activeRows.filter((r) => {
    const ms = new Date(r.expires_at).getTime() - nowMs;
    return ms > 0 && ms < 60 * 60 * 1000;
  });

  return (
    <div className="flex flex-col gap-6">
      <UrgentAlertBar
        urgentCount={urgentRows.length}
        areas={urgentRows.map((r) => r.donor_area)}
      />

      {/* Page heading + quick actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Karachi live food rescue dispatch
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)] leading-relaxed">
            Real-time public record of surplus food donations matched to verified dastarkhwans with QR and OTP handover verification.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/donor">
            <Button size="sm">
              <UtensilsCrossed className="w-4 h-4" />
              <span>Post surplus food</span>
            </Button>
          </Link>
          <Link href="/rider">
            <Button variant="secondary" size="sm">
              <Truck className="w-4 h-4" />
              <span>Rider queue</span>
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={fetchPublicData} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <KpiStrip
        mealsRescued={mealsRescued}
        activeDispatches={activeRows.length}
        avgRescueMinutes={avgRescueMinutes}
        verifiedNgos={verifiedNgos}
      />

      {/* Map + Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card padding="none" className="lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Karachi dispatch map
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" />
                Donor
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0E6B47]" />
                NGO
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-[2px] bg-[#1D5B79]" />
                Active route
              </span>
            </div>
          </div>
          <KarachiMapLoader dispatches={rows} />
        </Card>

        <Card padding="none" className="lg:col-span-5 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Live dispatch feed
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">Realtime synced</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-14 gap-2 text-sm text-[var(--ink-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading live dispatches...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-secondary)]">
              No dispatches yet. Post a surplus food batch from <Link href="/donor" className="underline text-[var(--accent-brand)]">/donor</Link> to see it appear live here.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] max-h-[440px] overflow-y-auto">
              {rows.map((item) => (
                <li key={item.dispatch_id} className="p-4 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                        {item.donation_title}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5 tabular-nums">
                        {item.assigned_servings} servings · {item.category}
                      </p>
                    </div>
                    <Badge tone={statusTone(item.status)}>
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] space-y-0.5">
                    <p>From: {item.donor_org_name} ({item.donor_area})</p>
                    <p>
                      To: {item.ngo_org_name} ({item.ngo_area})
                      {item.ngo_verified ? " · Verified" : " · Pending"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs gap-2">
                    <span className="font-medium text-[var(--ink-secondary)] tabular-nums">
                      Score {item.match_score}/100
                    </span>
                    {item.status === "delivered" ? (
                      <span className="font-medium text-[var(--accent-brand)]">
                        Delivered
                      </span>
                    ) : activeStatuses.has(item.status) ? (
                      <ExpiryCountdown expiresAt={item.expires_at} compact />
                    ) : (
                      <span className="text-[var(--ink-muted)] capitalize">
                        {item.status.replace("_", " ")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
