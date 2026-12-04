import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.estepalabs.trailscanner",
  appName: "Trail Scanner",
  webDir: "dist",
  android: { allowMixedContent: false },
  plugins: {
    // El inicio con Google es nativo y la sesión la maneja el SDK web de Firebase.
    FirebaseAuthentication: { skipNativeAuth: true, providers: ["google.com"] },
  },
};

export default config;
