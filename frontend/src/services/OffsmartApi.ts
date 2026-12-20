const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}
async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const json = init.body !== undefined;
  const r = await fetch(`${API}${path}`, { method: init.method || "GET", headers: headers(json), body: json ? JSON.stringify(init.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}

export interface OffsmartOverview {
  settings: { enabled: boolean; amount: number; autoEmail: boolean }; maxAmount: number; validMonths: number;
  stats: { issued: number; active: number; used: number; expired: number; emailed: number; whatsappSent: number; usedTotal: number };
}
export interface OffsmartVoucherRow { id: string; patientId: string; patientName: string; phone: string; email: string; code: string; amount: number; reason: string; status: "ACTIVE" | "USED" | "EXPIRED"; issuedAt: string; expiresAt: string; emailedAt: string | null; whatsappSentAt: string | null; usedAt: string | null; usedAmount: number | null }
export interface OffsmartWhatsappItem { id: string; patientName: string; phone: string; code: string; amount: number; expiresAt: string; sent: boolean; link: string }
export interface PatientVoucher { enabled: boolean; voucher: { id: string; code: string; amount: number; expiresAt: string } | null }

export const loadOffsmart = () => call<OffsmartOverview>("/offsmart");
export const saveOffsmartSettings = (body: Partial<OffsmartOverview["settings"]>) => call<OffsmartOverview["settings"]>("/offsmart/settings", { method: "PUT", body });
export const sendOffsmartBlast = () => call<{ patients: number; created: number; emailed: number; failed: number }>("/offsmart/blast", { method: "POST", body: {} });
export const loadOffsmartVouchers = () => call<{ vouchers: OffsmartVoucherRow[] }>("/offsmart/vouchers");
export const loadOffsmartWhatsapp = () => call<{ items: OffsmartWhatsappItem[] }>("/offsmart/whatsapp");
export const markOffsmartWhatsappSent = (id: string) => call<{ ok: boolean }>(`/offsmart/vouchers/${encodeURIComponent(id)}/whatsapp-sent`, { method: "POST", body: {} });
export const redeemOffsmart = (id: string, amountUsed?: number) => call<{ ok: boolean; used: number }>(`/offsmart/vouchers/${encodeURIComponent(id)}/redeem`, { method: "POST", body: { amountUsed } });
export const loadPatientVoucher = (patientId: string) => call<PatientVoucher>(`/patients/${encodeURIComponent(patientId)}/offsmart`);
export async function downloadOffsmartXlsx() {
  const r = await fetch(`${API}/offsmart/whatsapp.xlsx`, { headers: headers() });
  if (!r.ok) throw new Error(`Erro ${r.status}`);
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a"); a.href = url; a.download = "offsmart-whatsapp.xlsx"; a.click(); URL.revokeObjectURL(url);
}
