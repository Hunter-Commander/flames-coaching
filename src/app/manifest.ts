import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/brand";

/** Lets people add the app to their home screen, where it opens full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME, short_name: "Flames", description: "Workouts, food and progress with your coach", start_url: "/today", display: "standalone",
    background_color: "#000000", theme_color: "#000000",
    // Maskable, so Android fills its own shape with it. Without that it puts the icon inside a white circle.
    icons: (["any", "maskable"] as const).flatMap((purpose) => [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose }))),
  };
}
