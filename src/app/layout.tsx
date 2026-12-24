import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { DemoRoleProvider } from "@/contexts/DemoRoleContext";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RizqRaah — Karachi Food Rescue & Welfare Dispatch",
  description:
    "AI-assisted surplus food rescue, capacity-aware split dispatch, and transparent QR/OTP handover across Karachi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <DemoRoleProvider>
          <AppShell>{children}</AppShell>
        </DemoRoleProvider>
      </body>
    </html>
  );
}
