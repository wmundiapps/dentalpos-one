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

export interface Audience { scope: "ALL" | "RECENT" | "INACTIVE" | "BIRTHDAY_MONTH"; months?: number }
export interface Campaign { id: string; name: string; subject: string; body?: string; status: "DRAFT" | "SCHEDULED" | "SENDING" | "PAUSED" | "DONE" | "CANCELLED"; scheduledFor?: string | null; total: number; sent: number; failed: number; skipped: number; batchSize: number; audience: Audience; startedAt?: string | null; finishedAt?: string | null; createdAt: string; pending?: number; failures?: Array<{ name: string; error: string }> }
export interface CampaignInput { name: string; subject: string; body: string; audience: Audience; batchSize: number }
export interface AudiencePreview { count: number; invalid: number; optedOut: number; sample: Array<{ name: string; email: string }> }
export interface MarketingSettings { copyTo: string[]; links: { instagram?: string; facebook?: string; google?: string; tiktok?: string; whatsapp?: string; site?: string } }
export interface OptOut { id: string; email: string; source: string; createdAt: string }

export const EmailMarketingApi = {
  list: () => call<Campaign[]>("/email-marketing/campaigns"),
  get: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}`),
  create: (b: CampaignInput) => call<Campaign>("/email-marketing/campaigns", "POST", b),
  update: (id: string, b: CampaignInput) => call<Campaign>(`/email-marketing/campaigns/${id}`, "PUT", b),
  remove: (id: string) => call<{ ok: boolean }>(`/email-marketing/campaigns/${id}`, "DELETE"),
  audience: (a: Audience) => call<AudiencePreview>("/email-marketing/audience", "POST", a),
  test: (id: string, to: string) => call<{ ok: boolean }>(`/email-marketing/campaigns/${id}/test`, "POST", { to }),
  start: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}/start`, "POST", {}),
  pause: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}/pause`, "POST", {}),
  resume: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}/resume`, "POST", {}),
  cancel: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}/cancel`, "POST", {}),
  settings: () => call<MarketingSettings>("/email-marketing/settings"),
  saveSettings: (b: MarketingSettings) => call<MarketingSettings>("/email-marketing/settings", "PUT", b),
  schedule: (id: string, at: string) => call<Campaign>(`/email-marketing/campaigns/${id}/schedule`, "POST", { at }),
  unschedule: (id: string) => call<Campaign>(`/email-marketing/campaigns/${id}/unschedule`, "POST", {}),
  optouts: () => call<OptOut[]>("/email-marketing/optouts"),
  addOptout: (email: string) => call<{ ok: boolean }>("/email-marketing/optouts", "POST", { email }),
  removeOptout: (id: string) => call<{ ok: boolean }>(`/email-marketing/optouts/${id}`, "DELETE"),
};
