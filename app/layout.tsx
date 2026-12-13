import type { Metadata, Viewport } from "next";
import { IM_Fell_English, Cinzel, Cinzel_Decorative } from "next/font/google";
import "./globals.css";

const imFell = IM_Fell_English({
  weight: ["400"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-im-fell",
});

const cinzel = Cinzel({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-cinzel",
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
    <html lang="en">
      <body className={`${imFell.variable} ${cinzel.variable} ${cinzelDecorative.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
