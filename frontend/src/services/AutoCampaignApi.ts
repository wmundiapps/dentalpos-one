const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export type AutoCampaign = { id: string; name: string; enabled: boolean; audience: "BASE" | "LEADS"; procedure: string; subject: string; message: string; channels: Array<"EMAIL" | "WHATSAPP">; cooldownDays: number; minDaysSinceVisit: number; dailyLimit: number };
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("dentalpos.token") || ""}`, "X-Clinic-ID": localStorage.getItem("dentalpos.clinicId") || "" });
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, { ...init, headers: headers() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}
export type CampaignLog = { at: string; campaignId: string; eligible: number; sent: number; failed: number; failures: string[] };
export type CampaignConfig = { masterEnabled: boolean; campaigns: AutoCampaign[]; log?: CampaignLog[] };
export const loadCampaigns = () => call<CampaignConfig>("/auto-campaigns");
export const saveCampaigns = (campaigns: AutoCampaign[], masterEnabled: boolean) => call<CampaignConfig>("/auto-campaigns", { method: "PUT", body: JSON.stringify({ campaigns, masterEnabled }) });
export const previewCampaign = (id: string) => call<{ eligible: number }>(`/auto-campaigns/${encodeURIComponent(id)}/preview`, { method: "POST" });
