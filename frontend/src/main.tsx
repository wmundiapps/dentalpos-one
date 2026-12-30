import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import AccessibilityTools from "./components/AccessibilityTools";
import CookieBanner from "./components/CookieBanner";
import { AppThemeProvider } from "./contexts/AppThemeContext";
import { startAds } from "./lib/ads";
import { repairLocalStorageText } from "./utils/textEncoding";

import "./index.css";
import "./print.css";

repairLocalStorageText();
startAds();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Elemento root nÃ£o encontrado.");
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <AppThemeProvider>
        <App />
        <AccessibilityTools />
        <CookieBanner />
      </AppThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);