import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/brand";

/** Lets people add the app to their home screen, where it opens full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME, short_name: APP_NAME, description: "Workout log", start_url: "/today", display: "standalone",
    background_color: "#180d10", theme_color: "#180d10",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
