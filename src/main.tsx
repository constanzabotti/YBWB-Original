import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/i18n";
import { applyWhiteLabelTheme } from "./config/theme";

// Inyecta la identidad white-label (colores/branding) antes de renderizar.
applyWhiteLabelTheme();

createRoot(document.getElementById("root")!).render(<App />);

// Register the service worker safely (needed for iOS "Add to Home Screen" / PWA installability).
// Wrapped in try/catch and a feature check so unsupported browsers or registration failures
// never crash the app or block rendering.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    try {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("Service worker registration failed:", error);
      });
    } catch (error) {
      console.warn("Service worker registration threw synchronously:", error);
    }
  });
}
