"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Building2, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import {
  ROLE_LABELS,
  fetchProfileWithRetry,
  mapAuthError,
  useAuth,
} from "@/components/auth/AuthProvider";
import { LocationPickerLoader } from "@/components/map/LocationPickerLoader";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { KARACHI_ZONES } from "@/lib/constants/karachi";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function NgoLoginPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const configured = isSupabaseConfigured();

  const [tab, setTab] = useState("login");
  const [orgName, setOrgName] = useState("");
  const [area, setArea] = useState(KARACHI_ZONES[0].name);
  const [lat, setLat] = useState(KARACHI_ZONES[0].lat);
  const [lng, setLng] = useState(KARACHI_ZONES[0].lng);
  const [dailyCapacity, setDailyCapacity] = useState("150");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const handleZoneChange = (nextArea) => {
    setArea(nextArea);
    const zone = KARACHI_ZONES.find((z) => z.name === nextArea);
    if (zone) {
      setLat(zone.lat);
      setLng(zone.lng);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (!configured) {
      setBanner({ tone: "urgent", text: "Supabase environment variables are not configured." });
      return;
    }

    if (tab === "signup" && orgName.trim().length < 2) {
      setBanner({ tone: "urgent", text: "Enter your NGO or dastarkhwan hub name." });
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

        if (profile && profile.role !== "ngo") {
          setBanner({
            tone: "brand",
            text: `Signed in as ${ROLE_LABELS[profile.role]}. Redirecting to your portal...`,
          });
          router.replace(`/${profile.role}`);
          return;
        }

        router.replace("/ngo");
        return;
      }

      const parsedCap = Math.max(10, Math.min(5000, parseInt(dailyCapacity, 10) || 100));

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            role: "ngo",
            org_name: orgName.trim(),
            full_name: orgName.trim(),
            area,
            phone: phone.trim(),
            lat,
            lng,
            daily_capacity: parsedCap,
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
      router.replace("/ngo");
    } catch (err) {
      setBanner({ tone: "urgent", text: mapAuthError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardLayout
      icon={Building2}
      title="NGO / Dastarkhwan Hub"
      subtitle="Manage capacity, accept split-dispatches, and verify food drop-offs across Karachi."
      footer="New NGO hubs start as Pending Admin Verification until approved in the Admin Console."
    >
      <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => {
            setTab("login");
            setBanner(null);
          }}
          className={`h-9 text-xs font-semibold rounded-[6px] cursor-pointer ${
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
          className={`h-9 text-xs font-semibold rounded-[6px] cursor-pointer ${
            tab === "signup"
              ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
              : "text-[var(--ink-secondary)]"
          }`}
        >
          Register NGO Hub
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
            <Field label="Hub / Dastarkhwan Name" htmlFor="ngo-org">
              <input
                id="ngo-org"
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className={inputClassName}
                placeholder="Saylani Dastarkhwan Clifton"
                required
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Karachi Area" htmlFor="ngo-area">
                <select
                  id="ngo-area"
                  value={area}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  className={inputClassName}
                >
                  {KARACHI_ZONES.map((z) => (
                    <option key={z.name} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Daily Capacity (servings)" htmlFor="ngo-cap">
                <input
                  id="ngo-cap"
                  type="number"
                  min={10}
                  max={5000}
                  value={dailyCapacity}
                  onChange={(e) => setDailyCapacity(e.target.value)}
                  className={inputClassName}
                />
              </Field>
            </div>
            <Field
              label="Pin hub location on Karachi map"
              hint={`Selected coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)} (click map to adjust)`}
            >
              <LocationPickerLoader
                lat={lat}
                lng={lng}
                onSelect={(nextLat, nextLng) => {
                  setLat(nextLat);
                  setLng(nextLng);
                }}
              />
            </Field>
            <Field label="Phone" htmlFor="ngo-phone">
              <input
                id="ngo-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClassName}
                placeholder="+92-321-1234567"
              />
            </Field>
          </>
        ) : null}

        <Field
          label="Email"
          htmlFor="ngo-email"
          hint={tab === "signup" ? "No verification needed" : undefined}
        >
          <input
            id="ngo-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClassName}
            placeholder="hub@example.org"
            required
          />
        </Field>

        <Field label="Password" htmlFor="ngo-password">
          <input
            id="ngo-password"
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
          <span>{tab === "login" ? "Log In to NGO Portal" : "Register Hub & Enter"}</span>
        </Button>
      </form>
    </AuthCardLayout>
  );
}
