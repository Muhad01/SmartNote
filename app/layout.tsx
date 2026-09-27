import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./ds.css";
import "./app.css";
import { ThemeSync } from "@/components/ThemeSync";
import { ReadAloudBar } from "@/components/Voice";
import { CaptureHost } from "@/components/CaptureDialog";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: "SmartNote",
  description: "Notes where you write a question and the answer appears under it.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#f6a04d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400&display=swap" />
      </head>
      <body>
        <ThemeSync />
        {children}
        <ReadAloudBar />
        <CaptureHost />
        <ServiceWorker />
      </body>
    </html>
  );
}
