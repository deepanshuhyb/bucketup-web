import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BucketUp Grocery & Meal Planner",
    short_name: "BucketUp",
    description: "Budget & region-aware grocery checklist and meal planner",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#15803d",
  };
}
