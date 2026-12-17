const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export type FinanceCheck = { kind: "FALTAM_PARCELAS" | "SEM_FINANCEIRO" | "PRIMEIRA_CONSULTA"; text: string; missing?: number };

export async function loadFinanceChecks(): Promise<Record<string, FinanceCheck>> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}/agenda/finance-checks`, { headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}) } });
  if (!r.ok) return {};
  const d = await r.json().catch(() => ({}));
  return d?.checks || {};
}
