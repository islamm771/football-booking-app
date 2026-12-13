import Providers from "@/components/Providers";
import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
});

export const metadata: Metadata = {
  title: "حجز الملاعب",
  description: "منصة إدارة وحجز ملاعب كرة القدم",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} h-full antialiased`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
