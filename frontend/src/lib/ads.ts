// Google Ads com consentimento (item 9 do playbook). Fica DESLIGADO enquanto VITE_GADS_ID não existir.
// Nada do Google é carregado antes do aceite; recusar ou nunca responder mantém tudo desligado.
const KEY = "dentalpos.cookies";
export const GADS_ID = String(import.meta.env.VITE_GADS_ID || "").trim();

export type CookieChoice = "granted" | "denied" | null;

export function readChoice(): CookieChoice {
  try { const v = localStorage.getItem(KEY); return v === "granted" || v === "denied" ? v : null; } catch { return null; }
}

let loaded = false;

export function enableAds() {
  if (!GADS_ID || loaded || readChoice() !== "granted") return;
  loaded = true;
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () { w.dataLayer!.push(arguments); };
  w.gtag("js", new Date());
  w.gtag("config", GADS_ID);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GADS_ID)}`;
  document.head.appendChild(s);
  // O gclid do anúncio só é guardado depois do aceite (primeira parte, 90 dias), para ligar o clique ao cadastro.
  try {
    const gclid = new URLSearchParams(window.location.search).get("gclid");
    if (gclid) localStorage.setItem("dentalpos.gclid", JSON.stringify({ v: gclid.slice(0, 200), t: Date.now() }));
  } catch { /* sem armazenamento */ }
}

export function saveChoice(choice: "granted" | "denied") {
  try { localStorage.setItem(KEY, choice); } catch { /* sem armazenamento */ }
  if (choice === "granted") enableAds();
  else try { localStorage.removeItem("dentalpos.gclid"); } catch { /* sem armazenamento */ }
}
