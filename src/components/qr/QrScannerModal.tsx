"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Camera, KeyRound, QrCode } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Field, inputClassName } from "@/components/ui/Field";
import { otpVerifySchema } from "@/lib/validation/schemas";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  expectedLabel: string;
  defaultMode?: "camera" | "otp";
  onVerify: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

export function QrScannerModal({
  open,
  onClose,
  title,
  expectedLabel,
  defaultMode = "camera",
  onVerify,
}: QrScannerModalProps) {
  const containerId = useId().replace(/:/g, "");
  const [mode, setMode] = useState<"camera" | "otp">(defaultMode);
  const [otpInput, setOtpInput] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    if (open) {
      setMode(defaultMode);
      setOtpInput("");
      setCameraError(null);
      setSubmitError(null);
    }
  }, [open, defaultMode]);

  useEffect(() => {
    if (!open || mode !== "camera") return;

    let cancelled = false;
    setCameraError(null);

    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        const scanner = new Html5Qrcode(containerId);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 210, height: 210 } },
          async (decodedText: string) => {
            if (cancelled) return;
            cancelled = true;
            try {
              await scanner.stop();
              scanner.clear();
            } catch {
              // ignore stop race
            }
            setVerifying(true);
            const result = await onVerify(decodedText.trim());
            setVerifying(false);
            if (result.ok) {
              onClose();
            } else {
              setSubmitError(result.error ?? "Scanned QR code does not match.");
              setMode("otp");
            }
          },
          () => {
            // Frame read miss; ignore silently.
          }
        );
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera unavailable on this device or browser (requires HTTPS or localhost). Use the 4-digit OTP fallback."
          );
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .then(() => instance.clear())
          .catch(() => {
            try {
              instance.clear();
            } catch {
              // ignore cleanup errors under Strict Mode
            }
          });
      }
    };
  }, [open, mode, containerId, onVerify, onClose]);

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsed = otpVerifySchema.safeParse({ code: otpInput });
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Enter a valid 4-digit OTP.");
      return;
    }

    setVerifying(true);
    const result = await onVerify(parsed.data.code);
    setVerifying(false);
    if (result.ok) {
      onClose();
    } else {
      setSubmitError(result.error ?? "Code does not match. Please double-check and retry.");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setMode("camera")}
            className={`inline-flex items-center justify-center gap-1.5 h-9 text-xs font-medium rounded-[6px] cursor-pointer ${
              mode === "camera"
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
                : "text-[var(--ink-secondary)]"
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("otp")}
            className={`inline-flex items-center justify-center gap-1.5 h-9 text-xs font-medium rounded-[6px] cursor-pointer ${
              mode === "otp"
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]"
                : "text-[var(--ink-secondary)]"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>4-digit OTP</span>
          </button>
        </div>

        {mode === "camera" ? (
          <div className="flex flex-col gap-3">
            <div
              id={containerId}
              className="w-full min-h-[240px] rounded-[10px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center"
            />
            {cameraError ? (
              <div className="flex items-start gap-2 p-3 rounded-[8px] bg-[var(--signal-warn-soft)] border border-[#F2D3A0] text-xs text-[var(--signal-warn)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-secondary)] flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>Point your camera at the {expectedLabel}.</span>
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleOtpSubmit} className="flex flex-col gap-3">
            <Field
              label={`Enter 4-digit ${expectedLabel}`}
              htmlFor="otp-fallback-input"
              hint="Works offline, in dim lighting, and on local HTTP testing."
              error={submitError ?? undefined}
            >
              <input
                id="otp-fallback-input"
                type="text"
                inputMode="numeric"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className={`${inputClassName} font-mono text-lg tracking-widest`}
                placeholder="4821"
                autoFocus
              />
            </Field>
            <Button type="submit" disabled={verifying}>
              {verifying ? "Verifying..." : "Verify handover"}
            </Button>
          </form>
        )}

        {submitError && mode === "camera" ? (
          <p className="text-xs font-medium text-[var(--signal-urgent)]">{submitError}</p>
        ) : null}
      </div>
    </Dialog>
  );
}
