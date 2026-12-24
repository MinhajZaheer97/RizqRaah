"use client";

import { CheckCircle2, Printer, ShieldCheck } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import {
  formatCertificateDate,
  printCertificate,
  type CertificateData,
} from "@/lib/utils/certificate";

interface ImpactCertificateProps {
  open: boolean;
  onClose: () => void;
  data: CertificateData | null;
}

export function ImpactCertificate({ open, onClose, data }: ImpactCertificateProps) {
  if (!data) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Verified CSR Impact Certificate"
      maxWidthClass="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        <div className="p-6 rounded-[10px] border-2 border-[var(--accent-brand)] bg-[#FCFDFC] flex flex-col gap-5">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                RizqRaah
              </p>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                Karachi Surplus Food Rescue & Welfare Dispatch
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--accent-brand-soft)] text-[var(--accent-brand)] text-xs font-semibold border border-[#B8DEC9]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified</span>
            </span>
          </div>

          <div className="text-center py-2">
            <p className="text-xs text-[var(--ink-muted)]">
              This certifies that
            </p>
            <p className="text-xl font-bold text-[var(--ink-primary)] mt-1">
              {data.donorName}
            </p>
            <p className="text-sm text-[var(--ink-secondary)] mt-2 leading-relaxed">
              rescued <strong className="text-[var(--ink-primary)] tabular-nums">{data.mealsDelivered} meals</strong> and delivered them safely to{" "}
              <strong className="text-[var(--ink-primary)]">{data.ngoName}</strong> with QR/OTP chain-of-custody verification.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs">
            <div>
              <p className="text-[var(--ink-muted)]">Rescue buffer</p>
              <p className="font-semibold text-[var(--ink-primary)] mt-0.5 tabular-nums">
                {data.rescueMinutes} min before expiry
              </p>
            </div>
            <div>
              <p className="text-[var(--ink-muted)]">Delivered</p>
              <p className="font-semibold text-[var(--ink-primary)] mt-0.5">
                {formatCertificateDate(data.deliveredAt)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[var(--ink-muted)]">Certificate code</p>
              <p className="font-mono font-semibold text-[var(--accent-brand)] mt-0.5 tabular-nums">
                {data.certificateCode}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1 text-[var(--accent-brand)] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Dual QR/OTP Verified Handover</span>
            </span>
            <span>CodeStorm Hack Day Karachi</span>
          </div>
        </div>

        <div className="no-print flex items-center justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" onClick={printCertificate}>
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
