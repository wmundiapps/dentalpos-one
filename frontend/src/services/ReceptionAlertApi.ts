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

export interface ReceptionAlert { id: string; kind: string; note: string | null; blockBooking: boolean; createdByName: string | null; createdAt: string }
export const loadReceptionAlerts = (patientId: string) => call<{ kinds: Record<string, string>; alerts: ReceptionAlert[] }>(`/patients/${encodeURIComponent(patientId)}/reception-alerts`);
export const createReceptionAlert = (patientId: string, body: { kind: string; note: string; blockBooking: boolean }) => call<{ alert: ReceptionAlert }>(`/patients/${encodeURIComponent(patientId)}/reception-alerts`, { method: "POST", body });
export const resolveReceptionAlert = (id: string, note?: string) => call<{ ok: boolean }>(`/reception-alerts/${encodeURIComponent(id)}/resolve`, { method: "PUT", body: { note } });
