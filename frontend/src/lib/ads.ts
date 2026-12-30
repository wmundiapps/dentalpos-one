// Medição do Google Ads (playbook item 9): só nas telas de venda e só depois do "Aceitar" (LGPD, revogável).
// Valores públicos: VITE_GADS_ID (AW-...) e VITE_GADS_LABEL_CADASTRO. Sem o VITE_GADS_ID nada aparece nem é carregado.
// Nunca roda em telas de paciente nem dentro do sistema.
const GADS_ID = String(import.meta.env.VITE_GADS_ID || "").trim();
const LABEL = String(import.meta.env.VITE_GADS_LABEL_CADASTRO || "").trim();
const KEY = "dentalpos.cookies";
const PAGES = ["/cadastro", "/demo", "/experience", "/falar", "/cursos"];
const KEEP = /^(gclid|gbraid|wbraid|utm_[a-z]+)$/;

export type CookieChoice = "aceito" | "recusado";
type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

export const adsPage = () => /^AW-\d+$/.test(GADS_ID) && PAGES.some((p) => window.location.pathname.endsWith(p));

export function getChoice(): CookieChoice | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "aceito" || v === "recusado" ? v : null;
  } catch { return null; }
}

// Só os parâmetros de anúncio vão para o Google: o endereço pode carregar bilhete de entrada ou códigos.
function cleanUrl() {
  const url = new URL(window.location.href);
  const query = new URLSearchParams([...url.searchParams].filter(([k]) => KEEP.test(k))).toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
}

let loaded = false;
export function startAds() {
  if (loaded || !adsPage() || getChoice() !== "aceito") return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  // O gtag exige o objeto "arguments", não um array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  } as Gtag;
  window.gtag("js", new Date());
  window.gtag("config", GADS_ID, { page_location: cleanUrl() });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GADS_ID)}`;
  document.head.appendChild(script);
}

export function setChoice(choice: CookieChoice) {
  try { localStorage.setItem(KEY, choice); } catch { /* sem armazenamento */ }
  if (choice === "aceito") startAds();
}

// Espera o envio (ou 800 ms) antes de a tela trocar de página.
export function trackSignup() {
  if (!loaded || !LABEL || !window.gtag) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 800);
    window.gtag!("event", "conversion", { send_to: `${GADS_ID}/${LABEL}`, event_callback: () => { window.clearTimeout(timer); resolve(); } });
  });
}
