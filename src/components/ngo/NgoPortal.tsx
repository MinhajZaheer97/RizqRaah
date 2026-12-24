"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClassName } from "@/components/ui/Field";
import { ExpiryCountdown } from "@/components/domain/ExpiryCountdown";
import { MatchScoreBadge } from "@/components/domain/MatchScoreBadge";
import { QrDisplay } from "@/components/qr/QrDisplay";
import { QrScannerModal } from "@/components/qr/QrScannerModal";
import { DEMO_PROFILES } from "@/lib/constants/karachi";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  Dispatch,
  FoodCategory,
  NgoProfile,
  PickupMode,
  Profile,
} from "@/lib/types/database";
import { formatHourLabel } from "@/lib/utils/format";
import { ngoCapacitySchema } from "@/lib/validation/schemas";

interface NgoHubOption {
  profile: Profile;
  ngo: NgoProfile;
}

interface NgoDispatchItem extends Dispatch {
  donation_title: string;
  donation_category: FoodCategory;
  donation_area: string;
  donation_photo_url: string | null;
  donation_hygiene_notes: string | null;
  donor_name: string;
  rider_name: string | null;
  certificate_code?: string;
}

const ALL_CATEGORIES: FoodCategory[] = ["Cooked", "Bakery", "Dry", "Ration"];

export function NgoPortal() {
  const configured = isSupabaseConfigured();
  const [hubs, setHubs] = useState<NgoHubOption[]>([]);
  const [selectedNgoId, setSelectedNgoId] = useState<string>(DEMO_PROFILES.ngo.id);
  const [riders, setRiders] = useState<Profile[]>([]);
  const [dispatches, setDispatches] = useState<NgoDispatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ tone: "brand" | "warn" | "urgent"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Capacity editor state
  const [editingCap, setEditingCap] = useState(false);
  const [totalCap, setTotalCap] = useState("150");
  const [remainingCap, setRemainingCap] = useState("150");
  const [openUntil, setOpenUntil] = useState("2");
  const [nightPickupOk, setNightPickupOk] = useState(true);
  const [categories, setCategories] = useState<FoodCategory[]>(ALL_CATEGORIES);
  const [savingCap, setSavingCap] = useState(false);

  // Pickup mode selection per matched dispatch
  const [pickupModes, setPickupModes] = useState<Record<string, PickupMode>>({});

  // Self-pickup delivery verification modal
  const [verifyDispatch, setVerifyDispatch] = useState<NgoDispatchItem | null>(null);

  const activeHub = hubs.find((h) => h.profile.id === selectedNgoId) ?? hubs[0] ?? null;

  const fetchData = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const [profRes, ngoRes, dispRes, donRes, impactRes] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("ngo_profiles").select("*"),
        supabase
          .from("dispatches")
          .select("*")
          .eq("ngo_id", selectedNgoId)
          .order("matched_at", { ascending: false }),
        supabase.from("donations").select("*"),
        supabase.from("impact_logs").select("dispatch_id, certificate_code").eq("ngo_id", selectedNgoId),
      ]);

      const profiles = (profRes.data ?? []) as Profile[];
      const ngoProfiles = (ngoRes.data ?? []) as NgoProfile[];

      const profileMap = new Map<string, Profile>();
      profiles.forEach((p) => profileMap.set(p.id, p));

      const hubList: NgoHubOption[] = ngoProfiles
        .map((ngo) => {
          const profile = profileMap.get(ngo.profile_id);
          return profile ? { profile, ngo } : null;
        })
        .filter((x): x is NgoHubOption => x !== null)
        .sort((a, b) => (a.profile.org_name ?? a.profile.full_name).localeCompare(b.profile.org_name ?? b.profile.full_name));

      setHubs(hubList);
      setRiders(profiles.filter((p) => p.role === "rider"));

      const current = hubList.find((h) => h.profile.id === selectedNgoId);
      if (current && !editingCap) {
        setTotalCap(String(current.ngo.total_capacity));
        setRemainingCap(String(current.ngo.remaining_capacity));
        setOpenUntil(String(current.ngo.open_until_hour));
        setNightPickupOk(current.ngo.night_pickup_ok);
        setCategories(current.ngo.accepted_categories);
      }

      const donationMap = new Map<string, {
        title: string;
        category: FoodCategory;
        area: string;
        photo_url: string | null;
        hygiene_notes: string | null;
        donor_id: string;
      }>();
      (donRes.data ?? []).forEach((d) => donationMap.set(d.id, d));

      const certMap = new Map<string, string>();
      (impactRes.data ?? []).forEach((log) => certMap.set(log.dispatch_id, log.certificate_code));

      const enriched: NgoDispatchItem[] = (dispRes.data ?? []).map((disp) => {
        const don = donationMap.get(disp.donation_id);
        const donor = don ? profileMap.get(don.donor_id) : undefined;
        const rider = disp.rider_id ? profileMap.get(disp.rider_id) : undefined;
        return {
          ...disp,
          donation_title: don?.title ?? "Surplus food batch",
          donation_category: don?.category ?? "Cooked",
          donation_area: don?.area ?? "Karachi",
          donation_photo_url: don?.photo_url ?? null,
          donation_hygiene_notes: don?.hygiene_notes ?? null,
          donor_name: donor?.org_name ?? donor?.full_name ?? "Karachi Donor",
          rider_name: rider?.full_name ?? null,
          certificate_code: certMap.get(disp.id),
        };
      });

      setDispatches(enriched);
    } finally {
      setLoading(false);
    }
  }, [configured, selectedNgoId, editingCap]);

  useEffect(() => {
    fetchData();
    if (!configured) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`ngo-portal-${selectedNgoId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dispatches" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "donations" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "ngo_profiles" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, selectedNgoId, fetchData]);

  const toggleCategory = (cat: FoodCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSaveCapacity = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const parsed = ngoCapacitySchema.safeParse({
      total_capacity: totalCap,
      remaining_capacity: remainingCap,
      accepted_categories: categories,
      open_until_hour: openUntil,
      night_pickup_ok: nightPickupOk,
    });

    if (!parsed.success) {
      setBanner({
        tone: "urgent",
        text: parsed.error.issues[0]?.message ?? "Check your capacity values.",
      });
      return;
    }

    if (parsed.data.remaining_capacity > parsed.data.total_capacity) {
      setBanner({
        tone: "urgent",
        text: "Remaining capacity cannot exceed total capacity.",
      });
      return;
    }

    setSavingCap(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("ngo_profiles")
        .update({
          total_capacity: parsed.data.total_capacity,
          remaining_capacity: parsed.data.remaining_capacity,
          accepted_categories: parsed.data.accepted_categories,
          open_until_hour: parsed.data.open_until_hour,
          night_pickup_ok: parsed.data.night_pickup_ok,
        })
        .eq("profile_id", selectedNgoId);

      if (error) throw error;
      setEditingCap(false);
      setBanner({ tone: "brand", text: "NGO capacity and pickup hours updated." });
      await fetchData();
    } catch (err) {
      setBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Could not update NGO profile.",
      });
    } finally {
      setSavingCap(false);
    }
  };

  const handleAccept = async (item: NgoDispatchItem) => {
    const mode = pickupModes[item.id] ?? "rider";
    const assignedRiderId = mode === "rider" ? riders[0]?.id ?? null : null;
    setBusyId(item.id);
    setBanner(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("dispatches")
        .update({
          status: "accepted",
          pickup_mode: mode,
          rider_id: assignedRiderId,
          accepted_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      if (error) throw error;
      setBanner({
        tone: "brand",
        text:
          mode === "self"
            ? `Accepted ${item.assigned_servings} servings for NGO self-pickup.`
            : `Accepted ${item.assigned_servings} servings and assigned a volunteer rider.`,
      });
      await fetchData();
    } catch (err) {
      setBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Could not accept dispatch.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleEscalate = async (item: NgoDispatchItem, reason: "rejected" | "timed_out") => {
    setBusyId(item.id);
    setBanner(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("escalate_and_rematch_dispatch", {
        p_dispatch_id: item.id,
        p_reason: reason,
      });

      if (error) throw error;

      const res = data as {
        escalated: boolean;
        reason?: string;
        rematch?: { allocated_servings: number; dispatches_created: number; servings_remaining: number };
      };

      if (!res.escalated) {
        setBanner({ tone: "warn", text: res.reason ?? "Dispatch could not be escalated." });
      } else if (res.rematch && res.rematch.dispatches_created > 0) {
        setBanner({
          tone: "brand",
          text: `${reason === "timed_out" ? "Timeout simulated" : "Dispatch rejected"}. ${item.assigned_servings} servings restored and rematched to ${res.rematch.dispatches_created} next-best NGO(s).`,
        });
      } else {
        setBanner({
          tone: "warn",
          text: `Capacity restored to ${activeHub?.profile.org_name ?? "hub"}. No alternate NGO has free capacity right now.`,
        });
      }
      await fetchData();
    } catch (err) {
      setBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Escalation failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyDropoff = async (code: string) => {
    if (!verifyDispatch) return { ok: false, error: "No dispatch selected." };
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("complete_dispatch_delivery", {
        p_dispatch_id: verifyDispatch.id,
        p_code: code,
      });

      if (error) return { ok: false, error: error.message };
      const res = data as { ok: boolean; error?: string; certificate_code?: string };
      if (!res.ok) return { ok: false, error: res.error ?? "Invalid OTP or QR token." };

      setBanner({
        tone: "brand",
        text: `Delivery verified! CSR Certificate generated: ${res.certificate_code}`,
      });
      await fetchData();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Verification error.",
      };
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            NGO & dastarkhwan hub
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Manage night capacity, accept or escalate matches, and verify drop-offs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hubs.length > 0 ? (
            <select
              aria-label="Select demo NGO hub"
              value={selectedNgoId}
              onChange={(e) => {
                setEditingCap(false);
                setSelectedNgoId(e.target.value);
              }}
              className="h-9 px-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)]"
            >
              {hubs.map((h) => (
                <option key={h.profile.id} value={h.profile.id}>
                  {h.profile.org_name ?? h.profile.full_name} ({h.ngo.remaining_capacity}/{h.ngo.total_capacity})
                </option>
              ))}
            </select>
          ) : null}
          <Button variant="secondary" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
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

      {/* NGO Capacity Panel */}
      {activeHub ? (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                {activeHub.profile.org_name ?? activeHub.profile.full_name}
              </h2>
              <Badge tone={activeHub.profile.verified ? "brand" : "warn"}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{activeHub.profile.verified ? "Verified hub" : "Pending verification"}</span>
              </Badge>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditingCap((v) => !v)}
            >
              {editingCap ? "Cancel edit" : "Edit capacity"}
            </Button>
          </div>

          {!editingCap ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-hairline)]">
              <div>
                <p className="text-xs text-[var(--ink-muted)]">Total capacity</p>
                <p className="text-2xl font-bold text-[var(--ink-primary)] tabular-nums mt-0.5">
                  {activeHub.ngo.total_capacity}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--ink-muted)]">Remaining tonight</p>
                <p className="text-2xl font-bold text-[var(--accent-brand)] tabular-nums mt-0.5">
                  {activeHub.ngo.remaining_capacity}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--ink-muted)]">Pickup hours</p>
                <p className="text-sm font-semibold text-[var(--ink-primary)] mt-1 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--ink-muted)]" />
                  <span>Open until {formatHourLabel(activeHub.ngo.open_until_hour)}</span>
                </p>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {activeHub.ngo.accepted_categories.join(", ")}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveCapacity} className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-hairline)]">
              <Field label="Total capacity" htmlFor="ngo-total-cap">
                <input
                  id="ngo-total-cap"
                  type="number"
                  min={0}
                  value={totalCap}
                  onChange={(e) => setTotalCap(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Remaining capacity" htmlFor="ngo-rem-cap">
                <input
                  id="ngo-rem-cap"
                  type="number"
                  min={0}
                  value={remainingCap}
                  onChange={(e) => setRemainingCap(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Open until hour (0–23)" htmlFor="ngo-open-hour">
                <input
                  id="ngo-open-hour"
                  type="number"
                  min={0}
                  max={23}
                  value={openUntil}
                  onChange={(e) => setOpenUntil(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-[6px] text-xs font-medium border cursor-pointer ${
                      categories.includes(cat)
                        ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] ml-2">
                  <input
                    type="checkbox"
                    checked={nightPickupOk}
                    onChange={(e) => setNightPickupOk(e.target.checked)}
                    className="w-4 h-4 accent-[#0E6B47]"
                  />
                  <span>Night pickups OK</span>
                </label>
              </div>
              <div className="flex sm:justify-end items-end">
                <Button type="submit" size="sm" disabled={savingCap}>
                  {savingCap ? "Saving..." : "Save capacity"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      ) : null}

      {/* Match Queue */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Match queue ({dispatches.length})
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">Realtime synced</span>
        </div>

        {loading ? (
          <Card className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--ink-muted)]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading NGO dispatches...</span>
          </Card>
        ) : dispatches.length === 0 ? (
          <Card className="py-10 text-center text-sm text-[var(--ink-secondary)]">
            No dispatches assigned to this NGO hub yet. Post a donation from /donor to see live split-dispatch matches.
          </Card>
        ) : (
          dispatches.map((item) => {
            const isMatched = item.status === "matched";
            const isActiveHandover = item.status === "accepted" || item.status === "picked_up";
            const selectedMode = pickupModes[item.id] ?? "rider";
            const busy = busyId === item.id;

            return (
              <Card key={item.id} className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                        {item.donation_title}
                      </h3>
                      <Badge
                        tone={
                          item.status === "delivered"
                            ? "brand"
                            : item.status === "rejected" || item.status === "timed_out"
                            ? "urgent"
                            : item.status === "picked_up"
                            ? "route"
                            : "warn"
                        }
                      >
                        {item.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {item.assigned_servings} servings · {item.donation_category} · From {item.donor_name} ({item.donation_area})
                    </p>
                    <MatchScoreBadge score={item.match_score} reason={item.match_reason} />
                  </div>

                  {item.status === "delivered" ? (
                    <Badge tone="brand">
                      <span className="font-mono tabular-nums">{item.certificate_code ?? "Verified"}</span>
                    </Badge>
                  ) : (
                    <ExpiryCountdown expiresAt={item.expires_at} compact />
                  )}
                </div>

                {item.donation_photo_url ? (
                  <img
                    src={item.donation_photo_url}
                    alt={item.donation_title}
                    className="w-full sm:w-56 h-36 object-cover rounded-[8px] border border-[var(--border-hairline)]"
                  />
                ) : null}

                {item.donation_hygiene_notes ? (
                  <p className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-[8px] px-3 py-2">
                    Notes: {item.donation_hygiene_notes}
                  </p>
                ) : null}

                {isMatched ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-hairline)]">
                    <div className="inline-flex p-1 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => setPickupModes((prev) => ({ ...prev, [item.id]: "rider" }))}
                        className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-xs font-medium cursor-pointer ${
                          selectedMode === "rider"
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
                            : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Volunteer rider</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickupModes((prev) => ({ ...prev, [item.id]: "self" }))}
                        className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-xs font-medium cursor-pointer ${
                          selectedMode === "self"
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
                            : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Self-pickup</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => handleAccept(item)} disabled={busy}>
                        {busy ? "Working..." : "Accept match"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEscalate(item, "rejected")}
                        disabled={busy}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleEscalate(item, "timed_out")}
                        disabled={busy}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Simulate Timeout & Rematch</span>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {isActiveHandover ? (
                  <div className="flex flex-col gap-3 pt-3 border-t border-[var(--border-hairline)]">
                    <QrDisplay
                      title="Drop-off handover QR & 4-digit OTP"
                      subtitle={
                        item.pickup_mode === "self"
                          ? "Use this OTP to mark NGO self-pickup delivered."
                          : `Show this QR or OTP to ${item.rider_name ?? "the assigned rider"} at drop-off.`
                      }
                      qrToken={item.dropoff_qr_token}
                      otp={item.dropoff_otp}
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      {item.status === "accepted" ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleEscalate(item, "timed_out")}
                          disabled={busy}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Simulate Timeout & Rematch</span>
                        </Button>
                      ) : null}
                      <Button size="sm" onClick={() => setVerifyDispatch(item)}>
                        Confirm drop-off
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })
        )}
      </div>

      <QrScannerModal
        open={Boolean(verifyDispatch)}
        onClose={() => setVerifyDispatch(null)}
        title="Verify drop-off handover"
        expectedLabel="NGO drop-off QR or 4-digit OTP"
        defaultMode="otp"
        onVerify={handleVerifyDropoff}
      />
    </div>
  );
}
