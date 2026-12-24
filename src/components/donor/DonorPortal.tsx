"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClassName, textareaClassName } from "@/components/ui/Field";
import { ExpiryCountdown } from "@/components/domain/ExpiryCountdown";
import { ImpactCertificate } from "@/components/domain/ImpactCertificate";
import { StatusTimeline } from "@/components/domain/StatusTimeline";
import type { CertificateData } from "@/lib/utils/certificate";
import { DEMO_PROFILES, KARACHI_ZONES } from "@/lib/constants/karachi";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Donation, FoodCategory, StorageType } from "@/lib/types/database";
import {
  donationFormSchema,
  type AiAnalyzeResult,
} from "@/lib/validation/schemas";

interface DonorDispatchRow {
  id: string;
  donation_id: string;
  ngo_id: string;
  assigned_servings: number;
  match_score: number;
  match_reason: string;
  pickup_otp: string;
  status: string;
  matched_at: string;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  ngo_name?: string;
  certificate_code?: string;
  rescue_minutes?: number;
}

interface DonorDonationItem extends Donation {
  dispatches: DonorDispatchRow[];
}

function toDatetimeLocalValue(hoursFromNow: number): string {
  const target = new Date(Date.now() + hoursFromNow * 3600 * 1000);
  const offsetMs = target.getTimezoneOffset() * 60 * 1000;
  return new Date(target.getTime() - offsetMs).toISOString().slice(0, 16);
}

function getStepIndex(donation: DonorDonationItem): number {
  if (donation.status === "delivered") return 4;
  const statuses = donation.dispatches.map((d) => d.status);
  if (statuses.includes("delivered")) return 4;
  if (statuses.includes("picked_up")) return 3;
  if (statuses.includes("accepted")) return 2;
  if (statuses.includes("matched") || donation.status === "matched" || donation.status === "partially_matched") {
    return 1;
  }
  return 0;
}

function getStatusBadge(status: Donation["status"]): {
  label: string;
  tone: "neutral" | "brand" | "route" | "warn" | "urgent";
} {
  switch (status) {
    case "delivered":
      return { label: "Delivered", tone: "brand" };
    case "in_progress":
      return { label: "In progress", tone: "route" };
    case "matched":
      return { label: "Matched", tone: "brand" };
    case "partially_matched":
      return { label: "Partially matched", tone: "warn" };
    case "expired":
      return { label: "Expired", tone: "urgent" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return { label: "Listed", tone: "neutral" };
  }
}

export function DonorPortal() {
  const donorId = DEMO_PROFILES.donor.id;
  const configured = isSupabaseConfigured();

  // AI intake state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState<{ tone: "brand" | "warn"; text: string } | null>(null);

  // Photo state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Donation form state (no React Hook Form)
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<FoodCategory>("Cooked");
  const [storageType, setStorageType] = useState<StorageType>("Hot");
  const [packagingCount, setPackagingCount] = useState("2");
  const [servingsTotal, setServingsTotal] = useState("150");
  const [area, setArea] = useState(KARACHI_ZONES[0].name);
  const [expiresAt, setExpiresAt] = useState(() => toDatetimeLocalValue(3));
  const [hygieneNotes, setHygieneNotes] = useState("");
  const [aiAssisted, setAiAssisted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Submit & list state
  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{
    tone: "brand" | "warn" | "urgent";
    text: string;
  } | null>(null);
  const [donations, setDonations] = useState<DonorDonationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeCertificate, setActiveCertificate] = useState<CertificateData | null>(null);

  const selectedZone =
    KARACHI_ZONES.find((z) => z.name === area) ?? KARACHI_ZONES[0];

  const fetchDonations = useCallback(async () => {
    if (!configured) {
      setLoadingList(false);
      return;
    }

    try {
      const supabase = createClient();
      const [donRes, dispRes, profRes, impactRes] = await Promise.all([
        supabase
          .from("donations")
          .select("*")
          .eq("donor_id", donorId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("dispatches")
          .select("*")
          .order("matched_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("id, org_name, full_name")
          .eq("role", "ngo"),
        supabase
          .from("impact_logs")
          .select("dispatch_id, certificate_code, rescue_minutes")
          .eq("donor_id", donorId),
      ]);

      if (donRes.error) {
        console.error("Failed to fetch donations:", donRes.error);
        return;
      }

      const ngoNameMap = new Map<string, string>();
      (profRes.data ?? []).forEach((p) => {
        ngoNameMap.set(p.id, p.org_name ?? p.full_name);
      });

      const certMap = new Map<string, { code: string; rescue_minutes: number }>();
      (impactRes.data ?? []).forEach((log) => {
        certMap.set(log.dispatch_id, {
          code: log.certificate_code,
          rescue_minutes: log.rescue_minutes ?? 0,
        });
      });

      const dispatchesByDonation = new Map<string, DonorDispatchRow[]>();
      (dispRes.data ?? []).forEach((row) => {
        const cert = certMap.get(row.id);
        const list = dispatchesByDonation.get(row.donation_id) ?? [];
        list.push({
          ...row,
          ngo_name: ngoNameMap.get(row.ngo_id) ?? "Verified NGO",
          certificate_code: cert?.code,
          rescue_minutes: cert?.rescue_minutes,
        });
        dispatchesByDonation.set(row.donation_id, list);
      });

      const items: DonorDonationItem[] = (donRes.data ?? []).map((don) => ({
        ...don,
        dispatches: dispatchesByDonation.get(don.id) ?? [],
      }));

      setDonations(items);
    } finally {
      setLoadingList(false);
    }
  }, [configured, donorId]);

  useEffect(() => {
    fetchDonations();
    if (!configured) return;

    const supabase = createClient();
    const channel = supabase
      .channel("donor-portal-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "donations" }, fetchDonations)
      .on("postgres_changes", { event: "*", schema: "public", table: "dispatches" }, fetchDonations)
      .on("postgres_changes", { event: "*", schema: "public", table: "impact_logs" }, fetchDonations)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, fetchDonations]);

  const handlePhotoSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setSubmitBanner({
        tone: "urgent",
        text: "Only JPG, PNG, or WebP food photos are supported.",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitBanner({
        tone: "urgent",
        text: "Photo must be smaller than 5 MB.",
      });
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAiAnalyze = async () => {
    if (!aiPrompt.trim() && !photoPreview) {
      setAiMessage({
        tone: "warn",
        text: "Type a short line (Roman Urdu or English) or attach a food photo first.",
      });
      return;
    }

    setAiLoading(true);
    setAiMessage(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: aiPrompt.trim() || undefined,
          imageBase64: photoPreview || undefined,
          mimeType: photoFile?.type ?? "image/jpeg",
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: AiAnalyzeResult;
        error?: string;
      };

      if (!json.ok || !json.data) {
        setAiMessage({
          tone: "warn",
          text: json.error ?? "AI intake unavailable. Fill the form manually below.",
        });
        return;
      }

      const d = json.data;
      setTitle(d.title);
      setDescription(d.description);
      setCategory(d.category);
      setStorageType(d.storage_type);
      setServingsTotal(String(d.estimated_servings));
      setPackagingCount(String(d.packaging_count));
      setExpiresAt(toDatetimeLocalValue(d.expiry_hours_from_now));
      setHygieneNotes(d.hygiene_notes);
      setAiAssisted(true);
      setFieldErrors({});
      setAiMessage({
        tone: "brand",
        text: `Form pre-filled (${d.expiry_risk} expiry risk). Review and edit any field before posting.`,
      });
    } catch {
      setAiMessage({
        tone: "warn",
        text: "Could not reach /api/analyze. Please continue with manual entry.",
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitBanner(null);

    if (!configured) {
      setSubmitBanner({
        tone: "urgent",
        text: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local first.",
      });
      return;
    }

    const parsed = donationFormSchema.safeParse({
      title,
      description,
      category,
      storage_type: storageType,
      packaging_count: packagingCount,
      servings_total: servingsTotal,
      area,
      lat: selectedZone.lat,
      lng: selectedZone.lng,
      expires_at: new Date(expiresAt).toISOString(),
      hygiene_notes: hygieneNotes,
      ai_assisted: aiAssisted,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      });
      setFieldErrors(nextErrors);
      setSubmitBanner({
        tone: "urgent",
        text: "Fix the highlighted fields before posting.",
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const supabase = createClient();
      let photoUrl: string | null = null;

      if (photoFile) {
        const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `${donorId}/${Date.now()}.${ext}`;
        const uploadRes = await supabase.storage
          .from("food-photos")
          .upload(filePath, photoFile, { upsert: true, contentType: photoFile.type });

        if (!uploadRes.error) {
          const { data } = supabase.storage.from("food-photos").getPublicUrl(filePath);
          photoUrl = data.publicUrl;
        }
      }

      const valid = parsed.data;
      const insertRes = await supabase
        .from("donations")
        .insert({
          donor_id: donorId,
          title: valid.title,
          description: valid.description || null,
          category: valid.category,
          storage_type: valid.storage_type,
          packaging_count: valid.packaging_count,
          servings_total: valid.servings_total,
          // Explicit equality required by donations_demo_insert RLS WITH CHECK
          servings_remaining: valid.servings_total,
          area: valid.area,
          lat: valid.lat,
          lng: valid.lng,
          photo_url: photoUrl,
          expires_at: valid.expires_at,
          hygiene_notes: valid.hygiene_notes || null,
          ai_assisted: valid.ai_assisted,
          status: "listed",
        })
        .select("id")
        .single();

      if (insertRes.error || !insertRes.data) {
        throw new Error(insertRes.error?.message ?? "Failed to create donation.");
      }

      // Immediately run atomic split-dispatch matching
      const rpcRes = await supabase.rpc("match_and_split_donation", {
        p_donation_id: insertRes.data.id,
      });

      if (rpcRes.error) {
        setSubmitBanner({
          tone: "warn",
          text: `Donation listed, but auto-matching failed: ${rpcRes.error.message}`,
        });
      } else {
        const summary = rpcRes.data as {
          allocated_servings: number;
          servings_remaining: number;
          dispatches_created: number;
        };

        if (summary.dispatches_created === 0) {
          setSubmitBanner({
            tone: "warn",
            text: "Donation listed, but no NGO has free capacity for this category right now.",
          });
        } else if (summary.servings_remaining > 0) {
          setSubmitBanner({
            tone: "warn",
            text: `Partially matched ${summary.allocated_servings} servings across ${summary.dispatches_created} NGO(s). ${summary.servings_remaining} servings remain waiting for capacity.`,
          });
        } else {
          setSubmitBanner({
            tone: "brand",
            text: `Matched all ${summary.allocated_servings} servings across ${summary.dispatches_created} NGO dispatch(es).`,
          });
        }
      }

      // Reset form cleanly
      setTitle("");
      setDescription("");
      setAiPrompt("");
      setHygieneNotes("");
      setAiAssisted(false);
      clearPhoto();
      setExpiresAt(toDatetimeLocalValue(3));
      await fetchDonations();
    } catch (err) {
      setSubmitBanner({
        tone: "urgent",
        text: err instanceof Error ? err.message : "Could not post donation.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            Donor portal
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {DEMO_PROFILES.donor.label} ({DEMO_PROFILES.donor.area})
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={fetchDonations} disabled={loadingList}>
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {!configured ? (
        <div className="flex items-start gap-2.5 p-4 rounded-[10px] bg-[var(--signal-warn-soft)] border border-[#F2D3A0] text-sm text-[var(--signal-warn)]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Supabase is not configured in <code className="font-mono">.env.local</code> yet. Add{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live posting.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form + AI Intake */}
        <Card className="lg:col-span-7 flex flex-col gap-5">
          {/* AI Quick Intake */}
          <div className="p-4 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Sparkles className="w-4 h-4 text-[var(--accent-brand)]" />
              <span>AI quick intake (Roman Urdu or English)</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Type one line or attach a photo to pre-fill batch fields via Gemini. Every field stays editable before posting.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className={inputClassName}
                placeholder='e.g. "3 deg biryani 150 log, raat 11 baje tak"'
              />
              <Button
                variant="secondary"
                onClick={handleAiAnalyze}
                disabled={aiLoading}
                className="shrink-0 h-11"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{aiLoading ? "Analyzing..." : "Analyze"}</span>
              </Button>
            </div>
            {aiMessage ? (
              <p
                className={`text-xs font-medium ${
                  aiMessage.tone === "brand"
                    ? "text-[var(--accent-brand)]"
                    : "text-[var(--signal-warn)]"
                }`}
              >
                {aiMessage.text}
              </p>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Batch title" htmlFor="donor-title" error={fieldErrors.title}>
                <input
                  id="donor-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputClassName}
                  placeholder="Chicken biryani from wedding hall"
                />
              </Field>
              <Field label="Category" htmlFor="donor-category" error={fieldErrors.category}>
                <select
                  id="donor-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FoodCategory)}
                  className={inputClassName}
                >
                  <option value="Cooked">Cooked</option>
                  <option value="Bakery">Bakery</option>
                  <option value="Dry">Dry</option>
                  <option value="Ration">Ration</option>
                </select>
              </Field>
              <Field
                label="Total servings"
                htmlFor="donor-servings"
                hint="Minimum 10 servings"
                error={fieldErrors.servings_total}
              >
                <input
                  id="donor-servings"
                  type="number"
                  min={10}
                  value={servingsTotal}
                  onChange={(e) => setServingsTotal(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Storage type" htmlFor="donor-storage" error={fieldErrors.storage_type}>
                <select
                  id="donor-storage"
                  value={storageType}
                  onChange={(e) => setStorageType(e.target.value as StorageType)}
                  className={inputClassName}
                >
                  <option value="Hot">Hot</option>
                  <option value="Packed">Packed</option>
                  <option value="Dry">Dry</option>
                </select>
              </Field>
              <Field
                label="Containers / boxes"
                htmlFor="donor-packaging"
                error={fieldErrors.packaging_count}
              >
                <input
                  id="donor-packaging"
                  type="number"
                  min={1}
                  value={packagingCount}
                  onChange={(e) => setPackagingCount(e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Karachi zone" htmlFor="donor-area" error={fieldErrors.area}>
                <select
                  id="donor-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className={inputClassName}
                >
                  {KARACHI_ZONES.map((zone) => (
                    <option key={zone.name} value={zone.name}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field
              label="Best before"
              htmlFor="donor-expiry"
              hint="Drivers and NGOs prioritize batches expiring within 60 minutes."
              error={fieldErrors.expires_at}
            >
              <input
                id="donor-expiry"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className={inputClassName}
              />
            </Field>

            <Field
              label="Packaging and hygiene notes"
              htmlFor="donor-notes"
              error={fieldErrors.hygiene_notes}
            >
              <textarea
                id="donor-notes"
                value={hygieneNotes}
                onChange={(e) => setHygieneNotes(e.target.value)}
                className={textareaClassName}
                placeholder="Sealed steel degs, prepared at 7:30 PM..."
              />
            </Field>

            {/* Food Photo Upload */}
            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              {photoPreview ? (
                <div className="flex items-center gap-3 p-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <img
                    src={photoPreview}
                    alt="Selected food batch"
                    className="w-16 h-16 object-cover rounded-[6px] border border-[var(--border-hairline)]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                      {photoFile?.name ?? "Food photo"}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Uploads to food-photos bucket on submit
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPhoto}
                    aria-label="Remove photo"
                    className="p-1.5 rounded-[6px] hover:bg-[var(--bg-surface)] text-[var(--ink-secondary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : null}
            </div>

            {submitBanner ? (
              <div
                className={`flex items-start gap-2 p-3 rounded-[8px] border text-xs font-medium ${
                  submitBanner.tone === "brand"
                    ? "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] border-[#B8DEC9]"
                    : submitBanner.tone === "warn"
                    ? "bg-[var(--signal-warn-soft)] text-[var(--signal-warn)] border-[#F2D3A0]"
                    : "bg-[var(--signal-urgent-soft)] text-[var(--signal-urgent)] border-[#F2BDBD]"
                }`}
              >
                {submitBanner.tone === "brand" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{submitBanner.text}</span>
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="w-4 h-4" />
                <span>{photoFile ? "Change photo" : "Attach food photo"}</span>
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{submitting ? "Posting & matching..." : "Post and match NGOs"}</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Live Donations & Dispatches */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Live donations ({donations.length})
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">Realtime synced</span>
          </div>

          {loadingList ? (
            <Card className="flex items-center justify-center py-10 text-sm text-[var(--ink-muted)] gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading donations...</span>
            </Card>
          ) : donations.length === 0 ? (
            <Card className="py-10 text-center text-sm text-[var(--ink-secondary)]">
              No donations posted for this demo donor yet. Create a batch on the left to trigger atomic split-dispatch.
            </Card>
          ) : (
            donations.map((don) => {
              const badge = getStatusBadge(don.status);
              const primaryDispatch = don.dispatches[0];
              return (
                <Card key={don.id} className="flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                          {don.title}
                        </h3>
                        {don.ai_assisted ? <Badge tone="route">AI</Badge> : null}
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5 tabular-nums">
                        {don.servings_total} servings · {don.category} · {don.area}
                      </p>
                    </div>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </div>

                  {don.photo_url ? (
                    <img
                      src={don.photo_url}
                      alt={don.title}
                      className="w-full h-36 object-cover rounded-[8px] border border-[var(--border-hairline)]"
                    />
                  ) : null}

                  <div className="flex items-center justify-between gap-2">
                    <ExpiryCountdown expiresAt={don.expires_at} compact />
                    {don.servings_remaining > 0 ? (
                      <span className="text-xs font-medium text-[var(--signal-warn)] tabular-nums">
                        {don.servings_remaining} unmatched
                      </span>
                    ) : null}
                  </div>

                  <StatusTimeline
                    currentStepIndex={getStepIndex(don)}
                    timestamps={{
                      listedAt: don.created_at,
                      matchedAt: primaryDispatch?.matched_at,
                      acceptedAt: primaryDispatch?.accepted_at,
                      pickedUpAt: primaryDispatch?.picked_up_at,
                      deliveredAt: primaryDispatch?.delivered_at,
                    }}
                  />

                  {don.dispatches.length > 0 ? (
                    <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2">
                      {don.dispatches.map((disp) => (
                        <div key={disp.id} className="py-2 first:pt-1 last:pb-0 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[var(--ink-primary)] truncate">
                              {disp.ngo_name}
                            </span>
                            <span className="tabular-nums font-semibold text-[var(--accent-brand)]">
                              {disp.assigned_servings} servings
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            {disp.match_reason}
                          </p>
                          <div className="flex items-center justify-between text-[11px] pt-0.5">
                            <span className="capitalize text-[var(--ink-secondary)]">
                              Status: {disp.status.replace("_", " ")}
                            </span>
                            {disp.status === "delivered" && disp.certificate_code ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveCertificate({
                                    certificateCode: disp.certificate_code!,
                                    donorName: DEMO_PROFILES.donor.label,
                                    ngoName: disp.ngo_name ?? "Verified NGO",
                                    mealsDelivered: disp.assigned_servings,
                                    rescueMinutes: disp.rescue_minutes ?? 0,
                                    deliveredAt: disp.delivered_at,
                                  })
                                }
                                className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--accent-brand)] hover:underline underline-offset-2 tabular-nums cursor-pointer"
                              >
                                <FileCheck2 className="w-3.5 h-3.5" />
                                <span>{disp.certificate_code}</span>
                              </button>
                            ) : ["matched", "accepted"].includes(disp.status) ? (
                              <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                                Pickup OTP: {disp.pickup_otp}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Card>
              );
            })
          )}
        </div>
      </div>

      <ImpactCertificate
        open={Boolean(activeCertificate)}
        onClose={() => setActiveCertificate(null)}
        data={activeCertificate}
      />
    </div>
  );
}
