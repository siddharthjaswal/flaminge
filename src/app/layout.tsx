import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Familjen_Grotesk } from "next/font/google";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/app";
import "./globals.css";

const wordmark = Bagel_Fat_One({ variable: "--font-wordmark", weight: "400", subsets: ["latin"] });
const body = Familjen_Grotesk({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_DESCRIPTION,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#c9ddf0", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${wordmark.variable} ${body.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans text-base">
        <header className="px-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <Link href="/" className="font-display text-3xl">
            {APP_NAME}
          </Link>
        </header>
        <main className="flex flex-1 flex-col pb-28">{children}</main>
        <Nav />
      </body>
    </html>
  );
}
