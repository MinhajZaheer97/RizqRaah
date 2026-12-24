import { formatKarachiTime } from "@/lib/utils/format";

export interface CertificateData {
  certificateCode: string;
  donorName: string;
  ngoName: string;
  mealsDelivered: number;
  rescueMinutes: number;
  deliveredAt: string | null;
}

export function formatCertificateDate(iso: string | null): string {
  if (!iso) return "Verified delivery";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Verified delivery";
  const day = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  return `${day} at ${formatKarachiTime(iso)}`;
}

export function printCertificate(): void {
  if (typeof window !== "undefined") {
    window.print();
  }
}
