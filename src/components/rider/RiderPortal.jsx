"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Hand,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
  Truck,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ExpiryCountdown } from "@/components/domain/ExpiryCountdown";
import { QrScannerModal } from "@/components/qr/QrScannerModal";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { safetyCheckSchema } from "@/lib/validation/schemas";

export function RiderPortal() {
  const { profile } = useAuth();
  const riderId = profile?.id ?? null;
  const configured = isSupabaseConfigured();

  const [availableJobs, setAvailableJobs] = useState([]);
  const [myDispatches, setMyDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [banner, setBanner] = useState(null);
  const [safetyDrafts, setSafetyDrafts] = useState({});

  // Scanner modal state
  const [scanTarget, setScanTarget] = useState(null);

  const fetchDispatches = useCallback(async () => {
    if (!configured || !riderId) {
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const [availRes, dispRes, donRes, profRes, impactRes] = await Promise.all([
        // Safe SECURITY DEFINER RPC returns unclaimed jobs with NO phones or OTPs
        supabase.rpc("get_available_rider_jobs"),
        supabase
          .from("dispatches")
          .select("*")
          .eq("rider_id", riderId)
          .eq("pickup_mode", "rider")
          .in("status", ["accepted", "picked_up", "delivered"])
          .order("matched_at", { ascending: false })
          .limit(20),
        supabase.from("donations").select("id, title, donor_id, area"),
        supabase.from("profiles").select("id, org_name, full_name, area"),
        supabase.from("impact_logs").select("dispatch_id, certificate_code"),
      ]);

      setAvailableJobs(Array.isArray(availRes.data) ? availRes.data : []);

      const profMap = new Map();
      (profRes.data ?? []).forEach((p) => profMap.set(p.id, p));

      const donMap = new Map();
      (donRes.data ?? []).forEach((d) => donMap.set(d.id, d));

      const certMap = new Map();
      (impactRes.data ?? []).forEach((l) => certMap.set(l.dispatch_id, l.certificate_code));

      const items = (dispRes.data ?? []).map((disp) => {
        const don = donMap.get(disp.donation_id);
        const donor = don ? profMap.get(don.donor_id) : undefined;
        const ngo = profMap.get(disp.ngo_id);
        return {
          ...disp,
          donation_title: don?.title ?? "Surplus food batch",
          donor_name: donor?.org_name ?? donor?.full_name ?? "Karachi Donor",
          donor_area: don?.area ?? donor?.area ?? "Karachi",
          ngo_name: ngo?.org_name ?? ngo?.full_name ?? "Verified NGO",
          ngo_area: ngo?.area ?? "Karachi",
          certificate_code: certMap.get(disp.id),
        };
      });

      setMyDispatches(items);
    } finally {
      setLoading(false);
    }
  }, [configured, riderId]);

  useEffect(() => {
    fetchDispatches();
    if (!configured || !riderId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`rider-portal-${riderId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dispatches" }, fetchDispatches)
      .on("postgres_changes", { event: "*", schema: "public", table: "donations" }, fetchDispatches)
      .on("postgres_changes", { event: "*", schema: "public", table: "impact_logs" }, fetchDispatches)
      .subscribe();

    const intervalId = window.setInterval(fetchDispatches, 15_000);

    return () => {
      window.clearInterval(intervalId);
      supabase.removeChannel(channel);
    };
  }, [configured, riderId, fetchDispatches]);

  const handleClaimJob = async (jobId) => {
    setClaimingId(jobId);
    setBanner(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("claim_rider_dispatch", {
        p_dispatch_id: jobId,
      });

      if (error) throw error;
      if (!data?.ok) {
        setBanner({
          tone: "warn",
          text: data?.error ?? "This job is no longer available. Refreshing queue.",
        });
      } else {
        setBanner({
          tone: "brand",
          text: "Pickup claimed! Complete the 3-point safety check and verify handover with the donor.",
        });
      }
      await fetchDispatches();
    } catch (err) {
      setBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Could not claim pickup job.",
      });
    } finally {
      setClaimingId(null);
    }
  };

  const getDraft = (id) =>
    safetyDrafts[id] ?? {
      containers_covered: false,
      fresh_smell: false,
      safe_temperature: false,
    };

  const toggleSafety = (id, key) => {
    setSafetyDrafts((prev) => {
      const current = prev[id] ?? {
        containers_covered: false,
        fresh_smell: false,
        safe_temperature: false,
      };
      return {
        ...prev,
        [id]: { ...current, [key]: !current[key] },
      };
    });
  };

  const openPickupScan = (dispatch, defaultMode) => {
    setBanner(null);
    const parsed = safetyCheckSchema.safeParse(getDraft(dispatch.id));
    if (!parsed.success) {
      setBanner({
        tone: "warn",
        text: parsed.error.issues[0]?.message ?? "Complete all 3 food safety checks before pickup.",
      });
      return;
    }
    setScanTarget({ dispatch, stage: "pickup", defaultMode });
  };

  const handleVerifyScan = async (code) => {
    if (!scanTarget) return { ok: false, error: "No active task selected." };
    const { dispatch, stage } = scanTarget;
    const supabase = createClient();

    if (stage === "pickup") {
      if (code !== dispatch.pickup_otp && code !== dispatch.pickup_qr_token) {
        return { ok: false, error: "Invalid Donor pickup QR or 4-digit OTP." };
      }

      const draft = getDraft(dispatch.id);
      const safetyNotes = {
        containers_covered: draft.containers_covered,
        fresh_smell: draft.fresh_smell,
        safe_temperature: draft.safe_temperature,
        checked_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("dispatches")
        .update({
          status: "picked_up",
          safety_checked: true,
          safety_notes: safetyNotes,
          picked_up_at: new Date().toISOString(),
        })
        .eq("id", dispatch.id)
        .eq("rider_id", riderId);

      if (error) return { ok: false, error: error.message };

      setBanner({
        tone: "brand",
        text: `Pickup verified for ${dispatch.assigned_servings} servings. Deliver to ${dispatch.ngo_name}.`,
      });
      await fetchDispatches();
      return { ok: true };
    }

    const { data, error } = await supabase.rpc("complete_dispatch_delivery", {
      p_dispatch_id: dispatch.id,
      p_code: code,
    });

    if (error) return { ok: false, error: error.message };
    if (!data.ok) return { ok: false, error: data.error ?? "Invalid NGO drop-off QR or OTP." };

    setBanner({
      tone: "brand",
      text: `Delivery confirmed! CSR certificate ${data.certificate_code} issued.`,
    });
    await fetchDispatches();
    return { ok: true };
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            Rider pickup queue
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {profile?.full_name ?? "Volunteer Rider"} — {profile?.area ?? "Karachi"}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={fetchDispatches} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {banner ? (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-[10px] border text-sm font-medium ${
            banner.tone === "brand"
              ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]"
              : banner.tone === "warn"
              ? "bg-[var(--signal-warn-soft)] text-[var(--signal-warn)] border-[#F2D3A0]"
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

      {/* Available Unclaimed Jobs */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Available open pickups ({availableJobs.length})
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">OTPs revealed after claiming</span>
        </div>

        {loading ? (
          <Card className="flex items-center justify-center py-8 gap-2 text-sm text-[var(--ink-muted)]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Checking open pickups...</span>
          </Card>
        ) : availableJobs.length === 0 ? (
          <Card className="py-6 text-center text-xs text-[var(--ink-secondary)]">
            No open rider jobs right now. Accepted dispatches requesting a volunteer rider will appear here.
          </Card>
        ) : (
          availableJobs.map((job) => (
            <Card key={job.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                    {job.donor_area} to {job.ngo_area}
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {job.assigned_servings} servings · {job.category} · {job.donation_title}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                    Pickup: {job.donor_name} · Drop-off: {job.ngo_name}
                  </p>
                </div>
                <ExpiryCountdown expiresAt={job.expires_at} compact />
              </div>
              <Button
                size="lg"
                className="w-full"
                disabled={claimingId === job.id}
                onClick={() => handleClaimJob(job.id)}
              >
                {claimingId === job.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Hand className="w-4 h-4" />
                )}
                <span>{claimingId === job.id ? "Claiming..." : "Claim Pickup"}</span>
              </Button>
            </Card>
          ))
        )}
      </div>

      {/* My Claimed Jobs */}
      <div className="flex flex-col gap-3 pt-2">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          My claimed pickups ({myDispatches.length})
        </h2>

        {loading ? null : myDispatches.length === 0 ? (
          <Card className="py-8 text-center text-sm text-[var(--ink-secondary)]">
            You haven&apos;t claimed any pickups yet. Claim an open job above to start handover.
          </Card>
        ) : (
          myDispatches.map((item) => {
            const draft = getDraft(item.id);
            const safetyReady =
              draft.containers_covered && draft.fresh_smell && draft.safe_temperature;

            return (
              <Card key={item.id} className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-[var(--signal-route-soft)] text-[var(--signal-route)] shrink-0">
                      <Truck className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                        {item.donor_area} to {item.ngo_area}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                        {item.assigned_servings} servings · {item.donation_title}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                        Pickup: {item.donor_name} · Drop-off: {item.ngo_name}
                      </p>
                    </div>
                  </div>
                  {item.status === "delivered" ? (
                    <Badge tone="brand">Delivered</Badge>
                  ) : (
                    <ExpiryCountdown expiresAt={item.expires_at} compact />
                  )}
                </div>

                {item.status === "accepted" ? (
                  <>
                    <div className="p-4 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-col gap-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] mb-1">
                        <CheckSquare className="w-4 h-4 text-[var(--accent-brand)]" />
                        <span>Mandatory 3-point food safety check</span>
                      </div>
                      <label className="flex items-center gap-3 text-sm text-[var(--ink-secondary)] min-h-[44px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.containers_covered}
                          onChange={() => toggleSafety(item.id, "containers_covered")}
                          className="w-5 h-5 accent-[#0E6B47]"
                        />
                        <span>Containers sealed and properly covered</span>
                      </label>
                      <label className="flex items-center gap-3 text-sm text-[var(--ink-secondary)] min-h-[44px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.fresh_smell}
                          onChange={() => toggleSafety(item.id, "fresh_smell")}
                          className="w-5 h-5 accent-[#0E6B47]"
                        />
                        <span>Fresh smell verified at pickup</span>
                      </label>
                      <label className="flex items-center gap-3 text-sm text-[var(--ink-secondary)] min-h-[44px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.safe_temperature}
                          onChange={() => toggleSafety(item.id, "safe_temperature")}
                          className="w-5 h-5 accent-[#0E6B47]"
                        />
                        <span>Safe holding temperature maintained</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Button
                        size="lg"
                        onClick={() => openPickupScan(item, "camera")}
                        disabled={!safetyReady}
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Scan pickup QR</span>
                      </Button>
                      <Button
                        size="lg"
                        variant="secondary"
                        onClick={() => openPickupScan(item, "otp")}
                        disabled={!safetyReady}
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Enter pickup OTP</span>
                      </Button>
                    </div>
                  </>
                ) : null}

                {item.status === "picked_up" ? (
                  <div className="flex flex-col gap-3 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-brand)]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>3-point safety check logged &amp; pickup verified</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Button
                        size="lg"
                        onClick={() =>
                          setScanTarget({ dispatch: item, stage: "dropoff", defaultMode: "camera" })
                        }
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Scan drop-off QR</span>
                      </Button>
                      <Button
                        size="lg"
                        variant="secondary"
                        onClick={() =>
                          setScanTarget({ dispatch: item, stage: "dropoff", defaultMode: "otp" })
                        }
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Enter drop-off OTP</span>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {item.status === "delivered" && item.certificate_code ? (
                  <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                    <span className="text-[var(--ink-secondary)]">CSR certificate issued</span>
                    <span className="font-mono font-semibold text-[var(--accent-brand)] tabular-nums">
                      {item.certificate_code}
                    </span>
                  </div>
                ) : null}
              </Card>
            );
          })
        )}
      </div>

      <QrScannerModal
        open={Boolean(scanTarget)}
        onClose={() => setScanTarget(null)}
        title={
          scanTarget?.stage === "pickup"
            ? "Verify donor pickup"
            : "Verify NGO drop-off"
        }
        expectedLabel={
          scanTarget?.stage === "pickup"
            ? "Donor pickup QR or 4-digit OTP"
            : "NGO drop-off QR or 4-digit OTP"
        }
        defaultMode={scanTarget?.defaultMode ?? "otp"}
        onVerify={handleVerifyScan}
      />
    </div>
  );
}
