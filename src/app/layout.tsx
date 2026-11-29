import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { MotionConfig } from "framer-motion";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { PwaRegister } from "@/components/pwa-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Game Zone | Turbo Rush Racing & Quiz",
  description:
    "Offline-ready game hub PWA — Turbo Rush pseudo-3D racing, Brain Quiz and more. Install on Android and play anytime, even without internet!",
  keywords: ["games", "PWA", "racing game", "quiz", "offline games", "car game"],
  applicationName: "Game Zone",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/favicon-64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Game Zone",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0c0a09",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground [font-family:var(--font-geist-sans),system-ui,sans-serif]`}
      >
        {/* Phase 5: every framer-motion animation calms down automatically when
            the OS asks for reduced motion (reducedMotion="user"). */}
        <MotionConfig reducedMotion="user">
          {children}
          <Toaster />
          <PwaRegister />
          {/* Privacy-friendly page-view analytics — no cookies, Vercel free tier */}
          <Analytics />
        </MotionConfig>
      </body>
    </html>
  );
}
