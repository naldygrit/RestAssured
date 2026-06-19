import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  Cormorant_Garamond,
  Playfair_Display,
  JetBrains_Mono,
} from "next/font/google";
import { getLocale } from "next-intl/server";
import { FeatureFlagsProvider } from "@/providers/FeatureFlags";
import { PwaRegistrar }         from "@/components/PwaRegistrar";
import { IosInstallBanner }     from "@/components/IosInstallBanner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  weight: ["500", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "RestAssured — Coffre-fort testamentaire intelligent",
    template: "%s · RestAssured",
  },
  description:
    "Organisez votre succession, protégez vos proches, et garantissez la transmission de votre patrimoine.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RestAssured",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f1a0a",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${playfair.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ra-parchment text-ra-forest">
        <FeatureFlagsProvider>{children}</FeatureFlagsProvider>
        <PwaRegistrar />
        <IosInstallBanner />
      </body>
    </html>
  );
}
