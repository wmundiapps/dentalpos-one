import type { Plan, Terms } from "../utils/renegotiationContract";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method, headers: headers(body !== undefined), body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || `Erro HTTP ${r.status}`);
  return data as T;
}

export interface RenegotiationSummary { id: string; contractDate: string; status: string; principal: number; total: number; paymentMethod: string; signed: boolean; signedName?: string | null; createdAt: string }
export interface RenegotiationFrozen { id: string; patientId: string; contractDate: string; principal: number; charges: number; discount: number; total: number; paymentMethod: string; debts: Array<{ id: string; description: string; installment?: number | null; installments?: number | null; amount: number; dueDate: string }>; terms: Partial<Terms>; lines: Plan["lines"]; signed: boolean; signedName?: string | null }
export interface RenegotiationCreated { id: string; pdfBase64: string | null; boletoErrors: string[]; notCancelled: Array<{ id: string; description: string; reason: string }>; createdCount: number; total: number }

export const RenegotiationApi = {
  create: (patientId: string, body: { debtIds: string[]; principal: number; charges: number; discount: number; total: number; paymentMethod: string; contractDate: string; cancelOld: boolean; terms: Terms; lines: Plan["lines"] }) => call<RenegotiationCreated>(`/patients/${encodeURIComponent(patientId)}/renegotiations`, "POST", body),
  list: (patientId: string) => call<RenegotiationSummary[]>(`/patients/${encodeURIComponent(patientId)}/renegotiations`),
  show: (id: string) => call<RenegotiationFrozen>(`/renegotiations/${encodeURIComponent(id)}`),
  attachSigned: (id: string, name: string, dataUrl: string) => call<{ ok: boolean }>(`/renegotiations/${encodeURIComponent(id)}/signed`, "POST", { name, dataUrl }),
  getSigned: (id: string) => call<{ name: string; mime: string; dataUrl: string }>(`/renegotiations/${encodeURIComponent(id)}/signed`),
  removeSigned: (id: string) => call<{ ok: boolean }>(`/renegotiations/${encodeURIComponent(id)}/signed`, "DELETE"),
  retryBoletos: (id: string) => call<{ pdfBase64: string | null; errors: string[]; issued: number; recovered: number }>(`/renegotiations/${encodeURIComponent(id)}/boletos/retry`, "POST", {}),
  boletos: (id: string) => call<{ pdfBase64: string }>(`/renegotiations/${encodeURIComponent(id)}/boletos`),
};

// Abre um PDF em base64 numa aba (janela já aberta no clique, para o navegador não bloquear).
export function openPdfBase64(b64: string, win?: Window | null) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  if (win && !win.closed) win.location.href = url; else window.open(url, "_blank");
}
