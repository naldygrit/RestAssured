import type { Metadata } from "next";
import { Geist, Geist_Mono, Cormorant_Garamond, Playfair_Display } from "next/font/google";
import { getLocale } from "next-intl/server";
import { Footer }          from "@/components/layout/Footer";
import { MotionProvider }  from "@/components/motion/MotionProvider";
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

export const metadata: Metadata = {
  title: {
    default: "RestAssured | Coffre-fort testamentaire intelligent",
    template: "%s · RestAssured",
  },
  description:
    "Protégez vos proches et organisez la transmission de votre patrimoine. Ancré dans le notariat français, cryptographiquement sécurisé.",
  metadataBase: new URL("https://restassured.fr"),
  openGraph: {
    siteName: "RestAssured",
    locale: "fr_FR",
    type: "website",
  },
  // Opt out of browser auto-translation (Google Translate / Chrome). We own the
  // FR/EN i18n via our own switcher; letting the extension rewrite the DOM
  // injects <font> tags before React hydrates and breaks hydration.
  other: { google: "notranslate" },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${playfair.variable} antialiased`}
    >
      <body className="flex min-h-screen flex-col bg-ra-parchment text-ra-forest">
        <MotionProvider>
          {children}
          <Footer />
        </MotionProvider>
      </body>
    </html>
  );
}
