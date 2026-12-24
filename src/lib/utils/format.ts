export type ExpiryTone = "safe" | "warn" | "urgent" | "expired";

export interface CountdownState {
  label: string;
  remainingMs: number;
  tone: ExpiryTone;
}

export function getCountdownState(expiresAt: string, nowMs: number = Date.now()): CountdownState {
  const targetMs = new Date(expiresAt).getTime();
  if (Number.isNaN(targetMs)) {
    return { label: "--:--:--", remainingMs: 0, tone: "expired" };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { label: "00:00:00", remainingMs: 0, tone: "expired" };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  const label = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  if (diffMs < 60 * 60 * 1000) {
    return { label, remainingMs: diffMs, tone: "urgent" };
  }
  if (diffMs <= 2 * 60 * 60 * 1000) {
    return { label, remainingMs: diffMs, tone: "warn" };
  }
  return { label, remainingMs: diffMs, tone: "safe" };
}

export function formatHourLabel(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  if (normalized === 0) return "12 AM";
  if (normalized === 12) return "12 PM";
  return normalized < 12 ? `${normalized} AM` : `${normalized - 12} PM`;
}

export function formatKarachiTime(iso: string | null): string {
  if (!iso) return "Pending";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-PK").format(value);
}
