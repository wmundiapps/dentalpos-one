const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export type AutoDay = { dateISO: string; times: string[] };
export type AutoInfo = { enabled: boolean; clinic: { name: string }; notice?: string; message?: string; days?: AutoDay[] };
export type RescheduleInfo = { eligible: boolean; message?: string; patientName?: string; procedure?: string; notice?: string; days?: AutoDay[] };
export type AutoSettings = { enabled: boolean; doctorId: string | null; times: string[]; daysAhead: number; durationMinutes: number; rescheduleDays: number; maxReschedules: number; returnIntervalDays: number };

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || data?.message || "Não foi possível concluir.");
  return data as T;
}
const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const loadAutoInfo = (clinicId: string) => call<AutoInfo>(`${API}/public/auto-booking/${encodeURIComponent(clinicId)}`);
export const bookFirst = (clinicId: string, body: { fullName: string; phone: string; dateISO: string; time: string }) =>
  call<{ message: string; at: string }>(`${API}/public/auto-booking/${encodeURIComponent(clinicId)}/first`, json(body));
export const loadReschedule = (token: string) => call<RescheduleInfo>(`${API}/public/auto-booking/reschedule/${encodeURIComponent(token)}`);
export const doReschedule = (token: string, body: { dateISO: string; time: string }) =>
  call<{ message: string; at: string }>(`${API}/public/auto-booking/reschedule/${encodeURIComponent(token)}`, json(body));

function authHeaders() {
  return { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("dentalpos.token") || ""}`, "X-Clinic-ID": localStorage.getItem("dentalpos.clinicId") || "" };
}
export const loadAutoSettings = () => call<AutoSettings>(`${API}/auto-booking-settings`, { headers: authHeaders() });
export const saveAutoSettings = (body: Partial<AutoSettings>) => call<AutoSettings>(`${API}/auto-booking-settings`, { method: "PUT", headers: authHeaders(), body: JSON.stringify(body) });

// Portal do paciente
export type PortalView = { firstName: string; appointment: { at: string; procedure: string } | null; canReschedule: boolean; rule?: string; message?: string; days?: AutoDay[] };
const pj = (token: string, body?: unknown): RequestInit => ({ method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
export const portalLogin = (clinicId: string, user: string, password: string) =>
  call<{ token: string; firstName: string }>(`${API}/public/patient-portal/${encodeURIComponent(clinicId)}/login`, json({ user, password }));
export const portalView = (token: string) => call<PortalView>(`${API}/public/patient-portal/me`, pj(token));
export const portalReschedule = (token: string, body: { dateISO: string; time: string }) =>
  call<{ message: string; at: string }>(`${API}/public/patient-portal/reschedule`, pj(token, body));
