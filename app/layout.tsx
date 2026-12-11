import type { Metadata } from "next";
import "./globals.css";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: "LogBook — Daily & Overtime Time Tracker",
  description: "Clock in, log what you worked on, and export clean timesheets in seconds.",
  icons: {
    icon: "/logo.svg",
    shortcut: "/logo-192.png",
    apple: "/logo-180.png",
  },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0a0c" },
    { media: "(prefers-color-scheme: light)", color: "#e9e8ed" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        display.variable,
        jetbrains.variable,
        "antialiased",
        "scroll-smooth"
      )}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        <TooltipProvider>
          <Providers>
            {children}
            <Toaster position="top-right" />
          </Providers>
        </TooltipProvider>
      </body>
    </html>
  );
}
