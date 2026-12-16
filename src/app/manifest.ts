import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BucketUp Grocery & Meal Planner",
    short_name: "BucketUp",
    description: "Budget & region-aware grocery checklist and meal planner",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#15803d",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
