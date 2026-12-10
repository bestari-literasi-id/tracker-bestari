import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Tracker Tim Bestari",
  description: "Pusat manajemen kerja tim Bestari Literasi Indonesia",
  icons: { icon: "/icon-bestari.png" },
};

export const viewport: Viewport = {
  themeColor: "#084c50",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={poppins.variable}>
      <body>{children}</body>
    </html>
  );
}
