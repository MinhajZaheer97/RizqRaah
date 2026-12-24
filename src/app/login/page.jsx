import Link from "next/link";
import { ArrowLeft, Building2, Truck, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const PORTAL_CARDS = [
  {
    href: "/donor/login",
    title: "Donor Portal",
    description:
      "Restaurants, bakeries, caterers, and wedding halls posting surplus food batches with AI weather-safety checks.",
    cta: "Donor Login / Sign Up",
    icon: UtensilsCrossed,
    toneClass: "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)]",
  },
  {
    href: "/ngo/login",
    title: "NGO / Dastarkhwan Hub",
    description:
      "Manage tonight's capacity, accept split-dispatches, trigger timeout rematches, and verify drop-offs.",
    cta: "NGO Login / Register",
    icon: Building2,
    toneClass: "bg-[var(--accent-brand-soft)] text-[var(--accent-brand)]",
  },
  {
    href: "/rider/login",
    title: "Volunteer Rider",
    description:
      "Claim open pickups, run mandatory 3-point food safety checks, and complete Dual QR / OTP handovers.",
    cta: "Rider Login / Join",
    icon: Truck,
    toneClass: "bg-[var(--signal-route-soft)] text-[var(--signal-route)]",
  },
];

export default function LoginHubPage() {
  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6 py-4">
      <div className="flex flex-col gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Public Dashboard</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
          Sign in to RizqRaah
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
          Choose your role portal below. New accounts are activated instantly without email verification.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PORTAL_CARDS.map(({ href, title, description, cta, icon: Icon, toneClass }) => (
          <Card key={href} className="flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              <span
                className={`inline-flex items-center justify-center w-10 h-10 rounded-[10px] ${toneClass}`}
              >
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  {title}
                </h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-1 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
            <Link href={href} className="w-full">
              <Button size="lg" className="w-full">
                {cta}
              </Button>
            </Link>
          </Card>
        ))}
      </div>

      <p className="text-xs text-[var(--ink-muted)] text-center pt-2">
        Dispatch administrator?{" "}
        <Link href="/admin/login" className="underline underline-offset-2 hover:text-[var(--ink-primary)]">
          Open Admin Console
        </Link>
      </p>
    </div>
  );
}
