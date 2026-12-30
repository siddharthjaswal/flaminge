import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Hanken_Grotesk, Josefin_Sans, Limelight, Mr_Dafoe, Outfit, Shrikhand } from "next/font/google";
import { Suspense } from "react";
import { ReleaseWatch } from "@/components/release-watch";
import { ThemeSync } from "@/components/theme";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/app";
import { FIRST_LOOK, GROUND, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// themes.css says which look uses which. Only the first look's fonts are fetched ahead of time.
const bodoni = Bodoni_Moda({ variable: "--font-bodoni", axes: ["opsz"], subsets: ["latin"] });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const bodoniItalic = Bodoni_Moda({ variable: "--font-bodoni-italic", style: "italic", axes: ["opsz"], subsets: ["latin"], preload: false });
const dafoe = Mr_Dafoe({ variable: "--font-dafoe", weight: "400", subsets: ["latin"], preload: false });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], preload: false });
const shrikhand = Shrikhand({ variable: "--font-shrikhand", weight: "400", subsets: ["latin"], preload: false });
const limelight = Limelight({ variable: "--font-limelight", weight: "400", subsets: ["latin"], preload: false });
const josefin = Josefin_Sans({ variable: "--font-josefin", subsets: ["latin"], preload: false });
const fonts = [bodoni, bodoniItalic, hanken, dafoe, outfit, shrikhand, limelight, josefin].map((font) => font.variable).join(" ");

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_DESCRIPTION,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: GROUND[FIRST_LOOK].light },
    { media: "(prefers-color-scheme: dark)", color: GROUND[FIRST_LOOK].dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-look={FIRST_LOOK} className={`${fonts} antialiased`} suppressHydrationWarning>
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
