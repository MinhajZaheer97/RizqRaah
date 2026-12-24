"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, KeyRound } from "lucide-react";

interface QrDisplayProps {
  title: string;
  qrToken: string;
  otp: string;
  subtitle?: string;
}

export function QrDisplay({ title, qrToken, otp, subtitle }: QrDisplayProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(otp);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable on non-HTTPS origins.
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
      <div className="p-2.5 bg-white rounded-[8px] border border-[var(--border-hairline)] shrink-0">
        <QRCodeSVG
          value={qrToken}
          size={112}
          bgColor="#FFFFFF"
          fgColor="#132018"
          level="M"
        />
      </div>
      <div className="flex flex-col gap-1.5 text-center sm:text-left min-w-0">
        <p className="text-sm font-semibold text-[var(--ink-primary)]">{title}</p>
        {subtitle ? (
          <p className="text-xs text-[var(--ink-secondary)]">{subtitle}</p>
        ) : null}
        <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-strong)] font-mono text-base font-bold tracking-widest text-[var(--ink-primary)] tabular-nums">
            <KeyRound className="w-3.5 h-3.5 text-[var(--accent-brand)]" />
            {otp}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-brand)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
        <p className="font-mono text-[11px] text-[var(--ink-muted)] truncate max-w-[220px]">
          {qrToken}
        </p>
      </div>
    </div>
  );
}
