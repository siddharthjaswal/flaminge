import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Josefin_Sans, Limelight, Mr_Dafoe, Outfit, Shrikhand } from "next/font/google";
import { Suspense } from "react";
import { ReleaseWatch } from "@/components/release-watch";
import { ThemeSync } from "@/components/theme";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/app";
import { GROUND, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// themes.css says which look uses which. Only the first look's fonts are fetched ahead of time.
const dafoe = Mr_Dafoe({ variable: "--font-dafoe", weight: "400", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const shrikhand = Shrikhand({ variable: "--font-shrikhand", weight: "400", subsets: ["latin"], preload: false });
const limelight = Limelight({ variable: "--font-limelight", weight: "400", subsets: ["latin"], preload: false });
const josefin = Josefin_Sans({ variable: "--font-josefin", subsets: ["latin"], preload: false });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"], preload: false });
const fonts = [dafoe, outfit, shrikhand, limelight, josefin, hanken].map((font) => font.variable).join(" ");

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_DESCRIPTION,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: GROUND.vice.light },
    { media: "(prefers-color-scheme: dark)", color: GROUND.vice.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fonts} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans text-base">
        {children}
        <ThemeSync />
        <Suspense fallback={null}>
          <ReleaseWatch />
        </Suspense>
      </body>
    </html>
  );
}
