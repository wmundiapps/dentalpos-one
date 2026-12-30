import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import AccessibilityTools from "./components/AccessibilityTools";
import ActionAlert from "./components/ActionAlert";
import { AppThemeProvider } from "./contexts/AppThemeContext";
import { repairLocalStorageText } from "./utils/textEncoding";
import { reloadOnceForNewVersion } from "./components/AppErrorBoundary";
import { appRootUrl, clearClientSession } from "./services/DemoAccess";

import "./index.css";
import "./print.css";

repairLocalStorageText();

// Sessão vencida (o acesso vale por algumas horas): em vez de telas vazias com "Token inválido ou expirado",
// sai da conta e volta para a entrada com um aviso. Só vale para a API e nunca para a própria tela de entrada.
const nativeFetch = window.fetch.bind(window);
let leaving = false;
window.fetch = async (...args: Parameters<typeof fetch>) => {
  const response = await nativeFetch(...args);
  // Erro da API com "action" ({ to, label }): mostra o aviso com o botão "ir resolver" (ActionAlert).
  if (response.status === 403 && response.headers.get("content-type")?.includes("json")) {
    const first = args[0];
    const url = typeof first === "string" ? first : first instanceof URL ? first.href : (first as Request).url;
    if (url.includes("/api/")) {
      const body = await response.clone().json().catch(() => null) as { error?: string; action?: { to?: string; label?: string } } | null;
      if (body?.action?.to && body.action.label) window.dispatchEvent(new CustomEvent("dentalpos:action-alert", { detail: { message: body.error || "", to: body.action.to, label: body.action.label } }));
    }
  }
  if (response.status === 401 && !leaving && localStorage.getItem("dentalpos.token")) {
    const first = args[0];
    const url = typeof first === "string" ? first : first instanceof URL ? first.href : (first as Request).url;
    if (url.includes("/api/") && !url.includes("/auth/")) {
      const body = await response.clone().json().catch(() => null) as { error?: string } | null;
      if (/token inv[aá]lido|sess[aã]o encerrada/i.test(String(body?.error || ""))) {
        leaving = true;
        clearClientSession();
        try { sessionStorage.setItem("dentalpos.sessionExpired", "1"); } catch { /* sem armazenamento */ }
        window.location.href = appRootUrl();
      }
    }
  }
  return response;
};

// Arquivo de uma tela nova que não existe mais na versão carregada: busca a versão atual do sistema.
window.addEventListener("vite:preloadError", (event) => { event.preventDefault(); reloadOnceForNewVersion(); });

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
        <ActionAlert />
      </AppThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);