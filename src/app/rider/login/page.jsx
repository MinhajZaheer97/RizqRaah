"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Truck } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import {
  ROLE_LABELS,
  fetchProfileWithRetry,
  mapAuthError,
  useAuth,
} from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { KARACHI_ZONES } from "@/lib/constants/karachi";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function RiderLoginPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const configured = isSupabaseConfigured();

  const [tab, setTab] = useState("login");
  const [fullName, setFullName] = useState("");
  const [area, setArea] = useState(KARACHI_ZONES[0].name);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const selectedZone =
    KARACHI_ZONES.find((z) => z.name === area) ?? KARACHI_ZONES[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (!configured) {
      setBanner({ tone: "urgent", text: "Supabase environment variables are not configured." });
      return;
    }

    if (tab === "signup" && fullName.trim().length < 2) {
      setBanner({ tone: "urgent", text: "Enter your full name." });
      return;
    }

    if (!email.trim() || password.length < 6) {
      setBanner({ tone: "urgent", text: "Enter a valid email and a password of at least 6 characters." });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();

      if (tab === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        const profile = await fetchProfileWithRetry(supabase, data.user.id, 3);
        await refreshProfile();

        if (profile && profile.role !== "rider") {
          setBanner({
            tone: "brand",
            text: `Signed in as ${ROLE_LABELS[profile.role]}. Redirecting to your portal...`,
          });
          router.replace(`/${profile.role}`);
          return;
        }

        router.replace("/rider");
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            role: "rider",
            full_name: fullName.trim(),
            org_name: "RizqRaah Fleet",
            area,
            phone: phone.trim(),
            lat: selectedZone.lat,
            lng: selectedZone.lng,
          },
        },
      });
      if (error) throw error;

      if (!data.session) {
        setBanner({
          tone: "warn",
          text: "Account created, but email confirmation appears ON in Supabase. Disable 'Confirm email' in Dashboard to enable instant login.",
        });
        return;
      }

      await fetchProfileWithRetry(supabase, data.user.id, 3);
      await refreshProfile();
      router.replace("/rider");
    } catch (err) {
      setBanner({ tone: "urgent", text: mapAuthError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardLayout
      icon={Truck}
      iconTone="route"
      title="Volunteer Rider"
      subtitle="Claim open pickups, run 3-point food safety checks, and complete QR/OTP handovers."
      footer="Instant rider onboarding. No email verification required during hackathon testing."
    >
      <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => {
            setTab("login");
            setBanner(null);
          }}
          className={`h-11 text-xs font-semibold rounded-[6px] cursor-pointer ${
            tab === "login"
              ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
              : "text-[var(--ink-secondary)]"
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("signup");
            setBanner(null);
          }}
          className={`h-11 text-xs font-semibold rounded-[6px] cursor-pointer ${
            tab === "signup"
              ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
              : "text-[var(--ink-secondary)]"
          }`}
        >
          Join as Rider
        </button>
      </div>

      {banner ? (
        <div
          className={`flex items-start gap-2 p-3 rounded-[8px] border text-xs font-medium ${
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

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {tab === "signup" ? (
          <>
            <Field label="Full Name" htmlFor="rider-name">
              <input
                id="rider-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClassName}
                placeholder="Bilal Ahmed"
                required
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Karachi Area" htmlFor="rider-area">
                <select
                  id="rider-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className={inputClassName}
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.name} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Phone" htmlFor="rider-phone">
                <input
                  id="rider-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputClassName}
                  placeholder="+92-333-1234567"
                />
              </Field>
            </div>
          </>
        ) : null}

        <Field
          label="Email"
          htmlFor="rider-email"
          hint={tab === "signup" ? "No verification needed" : undefined}
        >
          <input
            id="rider-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClassName}
            placeholder="rider@example.com"
            required
          />
        </Field>

        <Field label="Password" htmlFor="rider-password">
          <input
            id="rider-password"
            type="password"
            autoComplete={tab === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClassName}
            placeholder="Minimum 6 characters"
            required
          />
        </Field>

        <Button type="submit" size="lg" className="w-full mt-1" disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>{tab === "login" ? "Log In to Rider Queue" : "Join & Open Rider Queue"}</span>
        </Button>
      </form>
    </AuthCardLayout>
  );
}
