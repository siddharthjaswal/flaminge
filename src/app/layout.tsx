import type { Metadata, Viewport } from "next";
import { Mr_Dafoe, Outfit } from "next/font/google";
import { ThemeSync } from "@/components/theme";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/app";
import { GROUND, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const script = Mr_Dafoe({ variable: "--font-script", weight: "400", subsets: ["latin"] });
const body = Outfit({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_DESCRIPTION,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: GROUND.light },
    { media: "(prefers-color-scheme: dark)", color: GROUND.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${script.variable} ${body.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans text-base">
        {children}
        <ThemeSync />
      </body>
    </html>
  );
}
