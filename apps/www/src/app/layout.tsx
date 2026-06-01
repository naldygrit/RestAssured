import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Nav }    from "@/components/layout/Nav";
import { Footer } from "@/components/layout/Footer";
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
    "Protégez vos proches et organisez la transmission de votre patrimoine. Ancré dans le notariat français, cryptographiquement sécurisé.",
  metadataBase: new URL("https://restassured.fr"),
  openGraph: {
    siteName: "RestAssured",
    locale: "fr_FR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body className="flex min-h-screen flex-col bg-white text-ra-navy">
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
