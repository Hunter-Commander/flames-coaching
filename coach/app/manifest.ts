import type { MetadataRoute } from "next";
import { COACH_NAME } from "@/lib/brand";

/** Lets people add the app to their home screen, where it opens full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: COACH_NAME, short_name: COACH_NAME, description: "Follow your clients' training", start_url: "/clients", display: "standalone",
    background_color: "#000000", theme_color: "#000000",
    icons: (["any", "maskable"] as const).flatMap((purpose) => [192, 512].map((n) => ({ src: `/coach-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose }))),
  };
}
