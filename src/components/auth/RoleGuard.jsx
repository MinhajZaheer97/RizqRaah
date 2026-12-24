"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2, Lock } from "lucide-react";
import { ROLE_LABELS, useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function RoleGuard({ requiredRole, children }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  const loginPath = `/${requiredRole}/login`;
  const isAuthorized = Boolean(user && profile && profile.role === requiredRole);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(loginPath);
      return;
    }
    if (profile && profile.role !== requiredRole) {
      if (requiredRole === "admin") {
        router.replace("/admin/login?unauthorized=1");
      } else {
        router.replace(`/${profile.role}`);
      }
    }
  }, [loading, user, profile, requiredRole, loginPath, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2.5 text-sm text-[var(--ink-muted)]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Verifying {ROLE_LABELS[requiredRole]} session...</span>
      </div>
    );
  }

  if (!isAuthorized) {
    const label = ROLE_LABELS[requiredRole] ?? requiredRole;
    return (
      <div className="max-w-md mx-auto py-16">
        <Card className="flex flex-col items-center text-center gap-4">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
            <Lock className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-[var(--ink-primary)]">
              {label} access required
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              {user && profile
                ? `Your account is registered as ${ROLE_LABELS[profile.role]}. Redirecting...`
                : `Please sign in through the ${label} Portal to continue.`}
            </p>
          </div>
          <Link href={loginPath}>
            <Button size="sm">Open {label} Login</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return children;
}
