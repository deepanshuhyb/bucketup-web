import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.bucketup.planner",
  appName: "BucketUp",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
};

export default config;
