const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export type AutoCampaign = { id: string; name: string; enabled: boolean; audience: "BASE" | "LEADS"; procedure: string; subject: string; message: string; channels: Array<"EMAIL" | "WHATSAPP">; cooldownDays: number; minDaysSinceVisit: number; dailyLimit: number };
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("dentalpos.token") || ""}`, "X-Clinic-ID": localStorage.getItem("dentalpos.clinicId") || "" });
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, { ...init, headers: headers() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}
export const loadCampaigns = () => call<{ campaigns: AutoCampaign[] }>("/auto-campaigns");
export const saveCampaigns = (campaigns: AutoCampaign[]) => call<{ campaigns: AutoCampaign[] }>("/auto-campaigns", { method: "PUT", body: JSON.stringify({ campaigns }) });
export const previewCampaign = (id: string) => call<{ eligible: number }>(`/auto-campaigns/${encodeURIComponent(id)}/preview`, { method: "POST" });
