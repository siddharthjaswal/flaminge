import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/app";
import { FIRST_LOOK, GROUND } from "@/lib/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: GROUND[FIRST_LOOK].light,
    theme_color: GROUND[FIRST_LOOK].light,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Offered when the icon is held down on Android, and by a right click on a computer.
    shortcuts: [
      { name: "What to wear", url: "/ideas" },
      { name: "Add clothes", url: "/add" },
      { name: "Diary", url: "/diary" },
    ],
    // Puts the app in Android's share sheet. iOS Safari doesn't support this.
    share_target: { action: "/add", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
