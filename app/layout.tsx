import "@/components/map/city-loader.css";
import "@/components/map/sky.css";
import { LanguageProvider } from "@/lib/i18n";
import type { Metadata, Viewport } from "next";
import { IM_Fell_English, Cinzel_Decorative } from "next/font/google";
import "@fontsource-variable/cinzel";
import "./globals.css";
import "../components/map/plots.css";
import "@/components/map/terrain-weather.css";

const imFell = IM_Fell_English({
  weight: ["400"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-im-fell",
});

const cinzelDecorative = Cinzel_Decorative({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-cinzel-decorative",
});

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  title: "City of Leilon",
  description: "Leilon city management — Storm Lord's Wrath",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body className={`${imFell.variable} ${cinzelDecorative.variable} antialiased`}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
