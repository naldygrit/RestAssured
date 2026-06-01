import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <FeatureFlagsProvider>{children}</FeatureFlagsProvider>
        <PwaRegistrar />
        <IosInstallBanner />
      </body>
    </html>
  );
}
