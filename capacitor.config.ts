import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() || "http://10.27.250.54:3000";

const isHttps = serverUrl.startsWith("https://");

const config: CapacitorConfig = {
  appId: "com.slotcraft.booking",
  appName: "SlotCraft AI",
  webDir: "capacitor-web",
  server: {
    url: serverUrl,
    errorPath: "offline.html",
    cleartext: !isHttps,
    androidScheme: isHttps ? "https" : "http",
    allowNavigation: ["*"],
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;
