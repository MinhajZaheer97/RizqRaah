"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import {
  fetchProfileWithRetry,
  mapAuthError,
  useAuth,
} from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshProfile } = useAuth();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (searchParams.get("unauthorized") === "1") {
      setErrorMsg("Your account does not have Administrator privileges.");
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!configured) {
      setErrorMsg("Supabase environment variables are not configured.");
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg("Enter your admin email and password.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      const profile = await fetchProfileWithRetry(supabase, data.user.id, 3);
      if (!profile || profile.role !== "admin") {
        await supabase.auth.signOut();
        setErrorMsg("Unauthorized: this console is restricted to RizqRaah Administrators.");
        return;
      }

      await refreshProfile();
      router.replace("/admin");
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardLayout
      icon={ShieldCheck}
      iconTone="neutral"
      title="Admin Console"
      subtitle="Authorized dispatch administrators only. Self-registration is disabled."
      footer="Promote an existing Supabase user to admin manually via the SQL snippet in supabase/auth_migration.sql."
    >
      {errorMsg ? (
        <div className="flex items-start gap-2 p-3 rounded-[8px] border text-xs font-medium bg-[var(--signal-urgent-soft)] text-[var(--signal-urgent)] border-[#F2BDBD]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <Field label="Admin Email" htmlFor="admin-email">
          <input
            id="admin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClassName}
            placeholder="admin@rizqraah.org"
            required
          />
        </Field>

        <Field label="Password" htmlFor="admin-password">
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClassName}
            placeholder="Enter password"
            required
          />
        </Field>

        <Button type="submit" size="lg" className="w-full mt-1" disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>Sign In to Admin Console</span>
        </Button>
      </form>
    </AuthCardLayout>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 gap-2 text-sm text-[var(--ink-muted)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading admin login...</span>
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
