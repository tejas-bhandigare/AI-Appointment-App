import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL || "http://10.0.2.2:3000";

const config: CapacitorConfig = {
  appId: "com.slotcraft.booking",
  appName: "SlotCraft AI",
  webDir: "capacitor-web",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
  },
  android: {
    allowMixedContent: serverUrl.startsWith("http://"),
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;
