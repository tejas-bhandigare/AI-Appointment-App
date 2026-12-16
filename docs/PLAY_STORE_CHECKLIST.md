# SlotCraft AI — Google Play Store Launch Guide

## 1. Can You Change the App UI Design After Uploading to Play Store?
- **YES — without uploading a new `.aab` for UI/feature updates:** All SlotCraft AI screens (`/dashboard`, `/forms`, `/appointments`, `/book/...`, colors, layouts, forms, AI features) are served from your live `https://` backend. Redeploying your backend updates every installed Play Store user immediately.
- **When you DO need to upload a new `.aab` (`versionCode` + 1):** Only when changing native Android assets or config (app icon, splash screen, app name, Android permissions, `applicationId`, or the backend domain URL).

---

## 2. Step-by-Step Play Store Submission Checklist

### Step A — Deploy Your Live HTTPS Backend
1. Open Render Blueprint: `https://render.com/deploy?repo=https://github.com/tejas-bhandigare/AI-Appointment-App`
2. Wait for Render to finish building and copy your live HTTPS URL (for example, `https://slotcraft-ai.onrender.com`).
3. Verify `/api/health`, `/privacy`, `/terms`, and `/delete-account` load cleanly over HTTPS.
4. Set GitHub Repo Variable: **Settings → Secrets and variables → Actions → Variables → `APP_SERVER_URL`** = your `https://...` URL.

### Step B — Generate Your Private Android Upload Keystore (Run Once)
Run this locally on your PC (requires Java JDK `keytool`), and **never lose or commit this `.jks` file**:

```powershell
keytool -genkeypair -v -keystore slotcraft-release.jks -alias slotcraft -keyalg RSA -keysize 2048 -validity 10000
```

Convert it to Base64 for GitHub Actions:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("slotcraft-release.jks")) | Set-Clipboard
```

Add these 4 **GitHub Repository Secrets** (**Settings → Secrets and variables → Actions → Secrets**):
- `ANDROID_KEYSTORE_BASE64` — pasted Base64 string
- `ANDROID_KEYSTORE_PASSWORD` — keystore password you chose
- `ANDROID_KEY_ALIAS` — `slotcraft`
- `ANDROID_KEY_PASSWORD` — key password you chose

### Step C — Build Signed Play Store `.aab`
1. Go to GitHub **Actions → Build Play Store Release (.aab) → Run workflow**.
2. Keep `server_url` blank (if `APP_SERVER_URL` is set) or paste your `https://...` URL.
3. Increment `version_code` (`2`, `3`, ...) for each Play Console upload.
4. Download **`slotcraft-ai-playstore-aab`** (`app-release.aab`).

### Step D — Play Console Store Listing & Data Safety Answers
- **App Name:** `SlotCraft AI`
- **Package ID:** `com.slotcraft.booking`
- **Privacy Policy URL:** `https://<your-domain>/privacy`
- **Account Deletion URL:** `https://<your-domain>/delete-account` (in-app button also built into Customer Profile, Staff Profile, and Owner Settings → Backup & Account)
- **App Icon (512×512):** `docs/play-store/icon-512x512.png`
- **Feature Graphic (1024×500):** `docs/play-store/feature-graphic-1024x500.png`
- **Data Safety:** Collects Name, Email, Phone (optional), and User-Submitted Form Files (`Photos/Docs`, encrypted in transit via HTTPS, deletable in-app and via `/delete-account`).
- **Payments Policy Note:** Digital SaaS subscription upgrades inside `/settings` are disabled on native Android WebView builds; physical service appointment bookings use standard web checkout.
- **Persistent Uploads Note:** For large-scale production, attach a persistent volume or S3/R2 storage for `/api/uploads` (by default `public/uploads/forms` writes to local container disk).
