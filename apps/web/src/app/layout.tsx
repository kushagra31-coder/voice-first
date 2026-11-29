import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Mukta } from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const mukta = Mukta({
  weight: ["400", "600", "700"],
  subsets: ["latin", "devanagari"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Haan",
  description: "Voice-first emergency blood dispatch",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F2F1EF",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrumentSerif.variable} ${mukta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
