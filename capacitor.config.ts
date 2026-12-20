import type { CapacitorConfig } from "@capacitor/cli";

const isOffline = process.env.CAPACITOR_OFFLINE === "true";
const serverUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() || "http://10.27.250.54:3000";

const isHttps = isOffline || serverUrl.startsWith("https://");
const isRelease = process.env.CAPACITOR_RELEASE === "true" || isHttps;

const config: CapacitorConfig = {
  appId: "com.slotcraft.booking",
  appName: "SlotCraft AI",
  webDir: isOffline ? "capacitor-web-offline" : "capacitor-web",
  server: isOffline
    ? {
        androidScheme: "https",
      }
    : {
        url: serverUrl,
        errorPath: "offline.html",
        cleartext: !isHttps,
        androidScheme: isHttps ? "https" : "http",
        allowNavigation: ["*"],
      },
  android: {
    allowMixedContent: !isRelease,
    captureInput: true,
    webContentsDebuggingEnabled: !isRelease,
  },
};

export default config;
