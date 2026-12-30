// Medição do Google Ads com consentimento (playbook WMundi, item 9). Fica DESLIGADA sem VITE_GADS_ID.
// Antes de ligar: a Política de Privacidade precisa citar os cookies do Google Ads (texto aprovado).
// Só carrega nas páginas públicas de cadastro, nunca nas telas com dados de pacientes.
export const GADS_ID = String(import.meta.env.VITE_GADS_ID || "").trim();
const LABEL = String(import.meta.env.VITE_GADS_LABEL_CADASTRO || "").trim();
const KEY = "dentalpos.cookies";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

export const adsEnabled = () => /^AW-\d+$/.test(GADS_ID);

export function getChoice(): "aceito" | "recusado" | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "aceito" || v === "recusado" ? v : null;
  } catch { return null; }
}

let loaded = false;
export function loadAds() {
  if (loaded || !adsEnabled() || getChoice() !== "aceito") return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer!.push(arguments); } as Gtag;
  window.gtag("js", new Date());
  window.gtag("config", GADS_ID);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GADS_ID)}`;
  document.head.appendChild(s);
}

export function setChoice(choice: "aceito" | "recusado") {
  try { localStorage.setItem(KEY, choice); } catch { /* sem armazenamento */ }
  loadAds();
}

export function trackSignup() {
  if (!loaded || !LABEL) return;
  window.gtag?.("event", "conversion", { send_to: `${GADS_ID}/${LABEL}` });
}
