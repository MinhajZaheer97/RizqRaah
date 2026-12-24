"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/Card";

export function AuthCardLayout({
  icon: Icon,
  iconTone = "brand",
  title,
  subtitle,
  children,
  footer,
}) {
  const toneClass =
    iconTone === "route"
      ? "bg-[var(--signal-route-soft)] text-[var(--signal-route)]"
      : iconTone === "neutral"
      ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)]"
      : "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)]";

  return (
    <div className="max-w-lg mx-auto py-4 sm:py-8 flex flex-col gap-5">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] w-fit"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Public Dashboard</span>
      </Link>

      <Card className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex items-center justify-center w-11 h-11 rounded-[10px] shrink-0 ${toneClass}`}
          >
            <Icon className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-0.5 leading-snug">
              {subtitle}
            </p>
          </div>
        </div>

        {children}

        {footer ? (
          <div className="pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--ink-muted)] leading-relaxed">
            {footer}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
