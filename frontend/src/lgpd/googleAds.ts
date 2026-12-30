// Google Ads com consentimento (item 9 do playbook de reaproveitar, wmundiapps/ifaco).
// O Google só é carregado depois que o visitante aceita a categoria "Campanhas" (COOKIES_MARKETING)
// no aviso de cookies (ver ./cookies.ts e ./CookieBanner.tsx). Guarda o gclid da chegada (clique no
// anúncio) e permite marcar conversão (ex.: cadastro concluído) depois.
import { cookieOpcionalPermitido } from "./cookies";

const GCLID_KEY = "dentalpos.ads.gclid";
const GCLID_DIAS = 90; // janela usual de atribuição de conversão do Google Ads
let carregado = false;

function idAnuncio(): string {
  return String(import.meta.env.VITE_GADS_ID || "").trim();
}

interface GclidGuardado {
  valor: string;
  expiraEm: number;
}

/** Chamar uma vez, cedo, na inicialização do app (independe de consentimento: só guarda o parâmetro). */
export function capturarGclid(): void {
  try {
    const gclid = new URLSearchParams(window.location.search).get("gclid");
    if (!gclid) return;
    const guardado: GclidGuardado = { valor: gclid, expiraEm: Date.now() + GCLID_DIAS * 86_400_000 };
    sessionStorage.setItem(GCLID_KEY, JSON.stringify(guardado));
  } catch { /* sem armazenamento (navegação privada etc.) */ }
}

function gclidValido(): string | null {
  // Só usa o gclid guardado se o visitante permitiu cookies de campanha — sem consentimento, nada é lido.
  if (!cookieOpcionalPermitido("COOKIES_MARKETING")) return null;
  try {
    const bruto = sessionStorage.getItem(GCLID_KEY);
    if (!bruto) return null;
    const g: GclidGuardado = JSON.parse(bruto);
    if (!g?.valor || g.expiraEm < Date.now()) return null;
    return g.valor;
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function gtag(...args: unknown[]) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(args);
}

/** Carrega o gtag.js do Google só se houver VITE_GADS_ID configurado e o visitante tiver consentido. */
export function carregarGoogleAds(): void {
  const id = idAnuncio();
  if (!id || carregado || !cookieOpcionalPermitido("COOKIES_MARKETING")) return;
  carregado = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", id);
  const gclid = gclidValido();
  if (gclid) gtag("set", "user_data", { gclid });
}

/** Marca uma conversão (ex.: cadastro concluído). `label` é o VITE_GADS_LABEL_<nome> configurado no anúncio. */
export function trackConversion(label: string): void {
  const id = idAnuncio();
  if (!id || !label || !window.gtag) return;
  window.gtag("event", "conversion", { send_to: `${id}/${label}` });
}

/** Reage a mudanças de consentimento (evento disparado por ./cookies.ts) para carregar o Google assim que permitido. */
export function observarConsentimentoAds(): () => void {
  carregarGoogleAds(); // caso já tenha consentido numa visita anterior
  const ouvir = () => carregarGoogleAds();
  window.addEventListener("dentalpos:cookies", ouvir);
  return () => window.removeEventListener("dentalpos:cookies", ouvir);
}
