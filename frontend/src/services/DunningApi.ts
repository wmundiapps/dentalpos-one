const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export interface DunningPreviewRow { patientName: string; stage: string; daysOverdue: number; amount: number; channels: string[]; missingContact: string[] }
export interface DunningNoticeRow { id: string; stage: string; channel: string; status: string; sentAt: string | null; errorMessage: string | null; createdAt: string }
export interface DunningState {
  enabled: boolean; since: string | null; includeOlder: boolean; onlyWithCharge: boolean; financeEmails: string; patientsActive: number; patientsPaused: number; channels: string[]; activeChannels: string[]; channelOptions: string[]; ready: boolean; multiReady: boolean;
  preview: DunningPreviewRow[]; recent: DunningNoticeRow[]; example: string; exampleLegal: string;
}

function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export const DunningApi = {
  load: async () => parse<DunningState>(await fetch(`${API}/dunning`, { headers: headers() })),
  save: async (input: { enabled?: boolean; includeOlder?: boolean; onlyWithCharge?: boolean; financeEmails?: string; channels?: string[] }) =>
    parse<unknown>(await fetch(`${API}/dunning/settings`, { method: "PUT", headers: headers(true), body: JSON.stringify(input) })),
};

export interface PatientDunningState { status: "ACTIVE" | "PAUSED" | "OFF"; pausedUntil: string | null; note: string | null; clinicEnabled: boolean; channels: string[]; notices: Array<{ id: string; stage: string; channel: string; status: string; sentAt: string | null; errorMessage: string | null; createdAt: string }> }
export interface DunningReportResult { sentTo: string[]; failed: string[]; patients: number; protestCandidates: number; totalAmount: number }
export const PatientDunningApi = {
  load: async (patientId: string) => parse<PatientDunningState>(await fetch(`${API}/dunning/patients/${encodeURIComponent(patientId)}`, { headers: headers() })),
  set: async (patientId: string, input: { status: "ACTIVE" | "PAUSED" | "OFF"; pausedUntil?: string; note?: string }) => parse<{ ok: boolean }>(await fetch(`${API}/dunning/patients/${encodeURIComponent(patientId)}`, { method: "PUT", headers: headers(true), body: JSON.stringify(input) })),
  report: async () => parse<DunningReportResult>(await fetch(`${API}/dunning/report`, { method: "POST", headers: headers(true), body: "{}" })),
};

export const STAGE_LABEL = (stage: string) => (stage === "LEGAL" ? "Aviso jurídico" : `${stage.slice(1)}º dia de atraso`);

export const CHANNEL_LABEL: Record<string, string> = { WHATSAPP: "WhatsApp", SMS: "SMS", EMAIL: "E-mail" };

export interface ContactChannelInfo { channel: "WHATSAPP" | "SMS" | "TELEGRAM" | "EMAIL"; available: boolean; reason: string }
export interface ContactPreview { patientName: string; amount: number; dueISO: string; daysOverdue: number; imported: boolean; message: string; channels: ContactChannelInfo[]; lastContactAt: string | null }
export interface ContactResult { sent: number; results: Array<{ channel: string; ok: boolean; reason?: string }> }
export const ContactNowApi = {
  preview: async (entryId: string) => parse<ContactPreview>(await fetch(`${API}/financial-entries/${encodeURIComponent(entryId)}/contact-now`, { headers: headers() })),
  send: async (entryId: string, channels: string[], force = false) => parse<ContactResult>(await fetch(`${API}/financial-entries/${encodeURIComponent(entryId)}/contact-now`, { method: "POST", headers: headers(true), body: JSON.stringify({ channels, force }) })),
};
