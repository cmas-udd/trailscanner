import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.estepalabs.trailscanner",
  appName: "Trail Scanner",
  webDir: "dist",
  android: { allowMixedContent: false },
  plugins: {},
};

export default config;
