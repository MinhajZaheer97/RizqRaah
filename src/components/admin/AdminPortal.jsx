"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusTimeline } from "@/components/domain/StatusTimeline";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { formatHourLabel } from "@/lib/utils/format";

function getDispatchStep(status) {
  switch (status) {
    case "delivered":
      return 4;
    case "picked_up":
      return 3;
    case "accepted":
      return 2;
    case "matched":
      return 1;
    default:
      return 0;
  }
}

export function AdminPortal() {
  const configured = isSupabaseConfigured();
  const [ngos, setNgos] = useState([]);
  const [counts, setCounts] = useState({ donors: 0, ngos: 0, riders: 0 });
  const [dispatches, setDispatches] = useState([]);
  const [certMap, setCertMap] = useState(() => new Map());
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [banner, setBanner] = useState(null);

  const fetchAdminData = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const [profRes, ngoRes, dispRes, impactRes] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("ngo_profiles").select("*"),
        supabase
          .from("public_dispatches_view")
          .select("*")
          .order("matched_at", { ascending: false })
          .limit(40),
        supabase.from("impact_logs").select("dispatch_id, certificate_code"),
      ]);

      const allProfiles = profRes.data ?? [];
      setCounts({
        donors: allProfiles.filter((p) => p.role === "donor").length,
        ngos: allProfiles.filter((p) => p.role === "ngo").length,
        riders: allProfiles.filter((p) => p.role === "rider").length,
      });

      const ngoMeta = new Map();
      (ngoRes.data ?? []).forEach((n) => ngoMeta.set(n.profile_id, n));

      const rows = allProfiles
        .filter((p) => p.role === "ngo")
        .map((profile) => {
          const ngo = ngoMeta.get(profile.id);
          return ngo ? { profile, ngo } : null;
        })
        .filter(Boolean)
        .sort((a, b) =>
          (a.profile.org_name ?? a.profile.full_name).localeCompare(
            b.profile.org_name ?? b.profile.full_name
          )
        );

      setNgos(rows);
      setDispatches(dispRes.data ?? []);

      const nextCerts = new Map();
      (impactRes.data ?? []).forEach((l) => nextCerts.set(l.dispatch_id, l.certificate_code));
      setCertMap(nextCerts);
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    fetchAdminData();
    if (!configured) return;

    const supabase = createClient();
    const channel = supabase
      .channel("admin-portal-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, fetchAdminData)
      .on("postgres_changes", { event: "*", schema: "public", table: "ngo_profiles" }, fetchAdminData)
      .on("postgres_changes", { event: "*", schema: "public", table: "dispatches" }, fetchAdminData)
      .on("postgres_changes", { event: "*", schema: "public", table: "impact_logs" }, fetchAdminData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, fetchAdminData]);

  const toggleVerify = async (row) => {
    setTogglingId(row.profile.id);
    setBanner(null);
    const nextVal = !row.profile.verified;

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ verified: nextVal })
        .eq("id", row.profile.id);

      if (error) throw error;

      setBanner({
        tone: "brand",
        text: `${row.profile.org_name ?? row.profile.full_name} marked as ${nextVal ? "Verified" : "Pending"}. Public dashboard updated live.`,
      });
      await fetchAdminData();
    } catch (err) {
      setBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Could not update NGO verification status.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            Admin verification & dispatch log
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Approve pending NGO hubs and drill into every rescue dispatch timeline.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={fetchAdminData} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {banner ? (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-[10px] border text-sm font-medium ${
            banner.tone === "brand"
              ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]"
              : "bg-[var(--signal-urgent-soft)] text-[var(--signal-urgent)] border-[#F2BDBD]"
          }`}
        >
          {banner.tone === "brand" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* Role Directory Summary Counts */}
      <div className="grid grid-cols-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] overflow-hidden divide-x divide-[var(--border-hairline)]">
        <div className="p-4">
          <p className="text-xs text-[var(--ink-muted)]">Donors</p>
          <p className="text-2xl font-bold text-[var(--ink-primary)] tabular-nums mt-0.5">
            {counts.donors}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[var(--ink-muted)]">NGO Hubs</p>
          <p className="text-2xl font-bold text-[var(--accent-brand)] tabular-nums mt-0.5">
            {counts.ngos}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[var(--ink-muted)]">Riders</p>
          <p className="text-2xl font-bold text-[var(--signal-route)] tabular-nums mt-0.5">
            {counts.riders}
          </p>
        </div>
      </div>

      {/* NGO Verification Directory */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            NGO verification directory
          </h2>
          <ShieldCheck className="w-4 h-4 text-[var(--accent-brand)]" />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--ink-muted)]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading NGO hubs...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                <tr>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Karachi area</th>
                  <th className="px-5 py-3">Capacity</th>
                  <th className="px-5 py-3">Open until</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {ngos.map((row) => (
                  <tr key={row.profile.id}>
                    <td className="px-5 py-3.5 font-medium text-[var(--ink-primary)]">
                      {row.profile.org_name ?? row.profile.full_name}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--ink-secondary)]">
                      {row.profile.area}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-[var(--ink-secondary)]">
                      {row.ngo.remaining_capacity} / {row.ngo.total_capacity}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--ink-secondary)]">
                      {formatHourLabel(row.ngo.open_until_hour)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={row.profile.verified ? "brand" : "warn"}>
                        {row.profile.verified ? "Verified" : "Pending"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant={row.profile.verified ? "secondary" : "primary"}
                        size="sm"
                        disabled={togglingId === row.profile.id}
                        onClick={() => toggleVerify(row)}
                      >
                        {togglingId === row.profile.id
                          ? "Updating..."
                          : row.profile.verified
                          ? "Revoke"
                          : "Verify hub"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Dispatches Drill-Down Log */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Complete dispatch audit log ({dispatches.length})
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">Click a row for timeline</span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {dispatches.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-secondary)]">
              No dispatches recorded yet.
            </div>
          ) : (
            dispatches.map((disp) => {
              const isOpen = expandedId === disp.dispatch_id;
              const certCode = certMap.get(disp.dispatch_id);
              return (
                <div key={disp.dispatch_id} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : disp.dispatch_id)}
                    className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[var(--bg-subtle)]/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                        {disp.donation_title} · {disp.assigned_servings} servings
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                        {disp.donor_org_name} → {disp.ngo_org_name} ({disp.match_score}/100)
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {certCode ? (
                        <span className="font-mono text-xs text-[var(--accent-brand)] font-semibold tabular-nums">
                          {certCode}
                        </span>
                      ) : null}
                      <Badge
                        tone={
                          disp.status === "delivered"
                            ? "brand"
                            : disp.status === "picked_up"
                            ? "route"
                            : disp.status === "rejected" || disp.status === "timed_out"
                            ? "urgent"
                            : "warn"
                        }
                      >
                        {disp.status.replace("_", " ")}
                      </Badge>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[var(--ink-muted)]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[var(--ink-muted)]" />
                      )}
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="px-5 pb-4 pt-2 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-hairline)] flex flex-col gap-3">
                      <StatusTimeline
                        currentStepIndex={getDispatchStep(disp.status)}
                        timestamps={{
                          listedAt: disp.matched_at,
                          matchedAt: disp.matched_at,
                          acceptedAt: disp.accepted_at,
                          pickedUpAt: disp.picked_up_at,
                          deliveredAt: disp.delivered_at,
                        }}
                      />
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Match rationale: {disp.match_reason}
                      </p>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
