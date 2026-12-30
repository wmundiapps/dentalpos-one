const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

function authHeaders(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}

export class ApiActionError extends Error {
  action: { to: string; label: string } | null;
  constructor(message: string, action: { to: string; label: string } | null) { super(message); this.action = action; }
}

async function call<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const json = init.body !== undefined;
  const headers = init.auth ? authHeaders(json) : json ? { "Content-Type": "application/json" } : undefined;
  const r = await fetch(`${API}${path}`, { method: init.method || "GET", headers, body: json ? JSON.stringify(init.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiActionError(d?.error || `Erro ${r.status}`, d?.to && d?.label ? { to: String(d.to), label: String(d.label) } : null);
  return d as T;
}

export interface Offer {
  trialDays: number;
  promoActive: boolean;
  promoPercent: number;
  promoCycles: number;
  promoUntil: string;
  firstChargeDate: string;
  plans: { key: string; name: string; price: number; promoPrice: number }[];
}

export interface SignupPayload {
  plan: string; clinicName: string; firstName: string; lastName: string; phone: string; email: string; password: string;
  cro: string; specialty: string; cpfCnpj: string; postalCode: string; addressNumber: string; acceptTerms: boolean;
  birthDate: string; street: string; city: string; state: string; promoCode?: string;
  card?: { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string };
}

export interface SignupResult { cardRegistered?: boolean; clinicId: string; email: string; trialEndsAt: string; firstChargeAmount: number; fullPrice: number; promoCycles: number; trialDays?: number; promoCode?: string | null }
export interface CodeCheck { valid: boolean; code: string; trialDays: number; promoCycles?: number; promoPercent?: number }

export interface SubscriptionView {
  exists: boolean; status?: string; planName?: string; trialEndsAt?: string; trialDaysLeft?: number; nextChargeAmount?: number;
  fullPrice?: number; promoCyclesLeft?: number; cardBrand?: string | null; cardLast4?: string | null; canceled?: boolean;
  accessUntil?: string | null; pastDue?: boolean;
  overdue?: { total: number; invoiceUrl: string | null } | null; readOnly?: boolean; freeMode?: boolean; hasCard?: boolean; noCardTrial?: boolean; trialExpired?: boolean; hasSavedCard?: boolean; debtAtCancel?: number;
}

export interface ReactivatePayload {
  useNewCard: boolean; postalCode?: string; addressNumber?: string;
  card?: { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string };
}

export const lookupCep = (cep: string) => call<{ street: string; district: string; city: string; state: string }>(`/billing/cep/${cep.replace(/\D/g, "")}`);
export const getOffer = () => call<Offer>("/billing/offer");
export const signupTrial = (body: SignupPayload) => call<SignupResult>("/billing/signup", { method: "POST", body });
export const getMySubscription = () => call<SubscriptionView>("/billing/subscription", { auth: true });
export const cancelMySubscription = () => call<SubscriptionView>("/billing/subscription/cancel", { method: "POST", body: {}, auth: true });

export const reactivateMySubscription = (body: ReactivatePayload) => call<SubscriptionView>("/billing/subscription/reactivate", { method: "POST", body, auth: true });

export interface AddCardPayload { promoCode?: string; postalCode: string; addressNumber: string; cpfCnpj?: string; card: { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string } }
export const addMyCard = (body: AddCardPayload) => call<SubscriptionView>("/billing/subscription/card", { method: "POST", body, auth: true });

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const brDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—");

export const checkTrialCode = (code: string) => call<CodeCheck>(`/billing/code?code=${encodeURIComponent(code)}`);

export interface QuickSignupPayload { nome: string; email: string; zap: string; cro: string; uf: string; cidade?: string; clinica?: string; password: string; plano?: string; promoCode?: string; acceptTerms: boolean; captchaToken: string; captchaAnswer: string; site?: string }
export const getCaptcha = () => call<{ question: string; token: string }>("/billing/captcha");
export const quickSignup = (body: QuickSignupPayload) => call<SignupResult & { ticket: string | null }>("/billing/quick-signup", { method: "POST", body });
export const ticketLogin = (ticket: string) => call<{ token: string; user: unknown; demo: unknown }>("/auth/ticket-login", { method: "POST", body: { ticket } });

export interface InstantSignupPayload { nome: string; email: string; zap: string; cro: string; uf: string; cidade: string; captchaToken: string; captchaAnswer: string; cupom?: string; site?: string; utm_source?: string; utm_campaign?: string }
export const instantSignup = (body: InstantSignupPayload) => call<SignupResult & { ticket: string | null }>("/billing/instant-signup", { method: "POST", body });
export const getSetupStatus = () => call<{ pending: boolean }>("/account/setup", { auth: true });
export const completeSetup = (body: { password: string; cro?: string; uf?: string; clinica?: string }) => call<{ ok: boolean }>("/account/setup", { method: "POST", body, auth: true });
