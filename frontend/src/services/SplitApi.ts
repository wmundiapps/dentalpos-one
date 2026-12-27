const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export type SplitState = { enabled: boolean; modules: string[]; priceCents: number; maxModules: number; catalog: Array<{ module: string; label: string; hint: string }> };
function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}
async function parse<T>(r: Response): Promise<T> {
  if (!r.ok) { const b = await r.json().catch(() => null); throw new Error(b?.error || `Erro HTTP ${r.status}`); }
  return r.json() as Promise<T>;
}
export const getSplit = async () => parse<SplitState>(await fetch(`${API}/split`, { headers: headers() }));
export const saveSplit = async (body: { enabled: boolean; modules: string[] }) => parse<SplitState>(await fetch(`${API}/split`, { method: "PUT", headers: headers(true), body: JSON.stringify(body) }));
