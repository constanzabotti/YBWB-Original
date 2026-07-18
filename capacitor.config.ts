import type { CapacitorConfig } from "@capacitor/cli";

// Prepared for later: this file lets you generate real iOS/Android app projects
// (via `npx cap add ios` / `npx cap add android`) from the existing React app,
// without rewriting any code.
//
// This app has a live backend (Express API + sessions), so the recommended
// approach is the "remote URL" mode: the native shell simply loads your
// deployed site, instead of bundling a static offline build. That keeps auth,
// chat, and all API calls working exactly as they do in the browser.
//
// Steps to actually build the native apps later (outside Replit, requires
// Xcode for iOS / Android Studio for Android):
//   1. Deploy this Repl (Publish) and copy the production URL.
//   2. Set `server.url` below to that production URL (must be https).
//   3. Run `npx cap add ios` and/or `npx cap add android` to generate the
//      native projects.
//   4. Open them in Xcode / Android Studio to build, sign, and submit to the
//      App Store / Google Play.
const config: CapacitorConfig = {
  appId: "com.francescafonzo.app",
  appName: "Francesca Fonzo",
  webDir: "dist/public",
  server: {
    // url: "https://your-production-domain.replit.app",
    androidScheme: "https",
  },
};

export default config;
