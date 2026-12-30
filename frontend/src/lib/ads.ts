// Item 9 do playbook do ClubeFaz, adaptado ao DentalPos.
// Medição do Google Ads: só carrega depois do "Aceitar" no aviso de cookies (LGPD, consentimento revogável).
// Configuração (valores públicos, aparecem na página de qualquer jeito):
//   VITE_GADS_ID = AW-XXXXXXXXX · VITE_GADS_LABEL_CADASTRO (rótulo da conversão "cadastro com teste grátis")
// Sem VITE_GADS_ID, nada aparece e nada é carregado.

export const GADS_ID = String(import.meta.env.VITE_GADS_ID || '').trim()
const LABELS = {
  cadastro: String(import.meta.env.VITE_GADS_LABEL_CADASTRO || '').trim(),
}
export type Conversion = keyof typeof LABELS
export type CookieChoice = 'aceito' | 'recusado'

const KEY = 'dentalpos_cookies'
const LANDING_KEY = 'dentalpos_landing_url'
export const COOKIE_EVENT = 'dentalpos-cookies-open'

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

export function adsEnabled() {
  return /^AW-\d+$/.test(GADS_ID)
}

export function getChoice(): CookieChoice | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'aceito' || v === 'recusado' ? v : null
  } catch {
    return null
  }
}

// Guarda o endereço de chegada (com o gclid do anúncio) para o Google saber de qual anúncio veio,
// mesmo que a pessoa aceite os cookies só depois de navegar
export function rememberLanding() {
  try {
    if (/[?&](gclid|gbraid|wbraid)=/.test(window.location.search) || !sessionStorage.getItem(LANDING_KEY)) {
      sessionStorage.setItem(LANDING_KEY, window.location.href)
    }
  } catch { /* sem armazenamento: segue sem */ }
}

let loaded = false
function load() {
  if (loaded || !adsEnabled()) return
  loaded = true
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() { window.dataLayer!.push(arguments) } as Gtag
  window.gtag('js', new Date())
  let landing: string | null = null
  try { landing = sessionStorage.getItem(LANDING_KEY) } catch { /* ignore */ }
  window.gtag('config', GADS_ID, landing ? { page_location: landing } : {})
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GADS_ID)}`
  document.head.appendChild(s)
}

export function setChoice(choice: CookieChoice) {
  try { localStorage.setItem(KEY, choice) } catch { /* ignore */ }
  if (choice === 'aceito') {
    load()
  } else if (loaded) {
    // Revogou: apaga os cookies do Google deste site e recarrega a página sem o script
    for (const c of document.cookie.split(';')) {
      const name = c.split('=')[0].trim()
      if (/^(_gcl|_ga|_gid|_gat)/.test(name)) document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, '')}`
    }
    window.location.reload()
  }
}

export function startAds() {
  rememberLanding()
  if (getChoice() === 'aceito') load()
}

export function trackConversion(kind: Conversion) {
  const label = LABELS[kind]
  if (!adsEnabled() || !label || getChoice() !== 'aceito' || !window.gtag) return
  window.gtag('event', 'conversion', { send_to: `${GADS_ID}/${label}` })
}

export function openCookieChoice() {
  window.dispatchEvent(new Event(COOKIE_EVENT))
}
