const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}
export type Overview = {
  plan: { active: boolean; until: string | null; plan: string | null };
  prices: { subscriberDiscount: boolean; SEMESTRAL: number; ANUAL: number };
  usage: { ads: number; jobs: number; adsLimit: number; jobsLimit: number };
  roles: string[];
};
export type Listing = { id: string; kind: string; title: string; description: string; city: string; state: string; priceCents: number; rentUnit?: string | null; status: string; contactName: string; contactPhone?: string | null; createdAt: string; mine: boolean };
export type Profile = { id: string; name?: string; firstName?: string; role: string; city: string; state: string; years: number; kind?: string; areas?: string | null; dailyRateCents?: number | null; council?: string | null; availability?: string | null; experience?: string | null; email?: string; whatsapp?: string; visible?: boolean };
export type Available = { id: string; role: string; areas: string | null; kind: string };
export type Opening = { id: string; role: string; title: string; description: string; city: string; state: string; contract?: string | null; contactName: string; mine: boolean };
const qs = (o: Record<string, string>) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); const s = p.toString(); return s ? `?${s}` : ""; };
export const MarketApi = {
  overview: () => call<Overview>("/market/overview"),
  checkout: (plan: "SEMESTRAL" | "ANUAL", cpfCnpj?: string) => call<{ url: string; value: number }>("/market/checkout", "POST", { plan, cpfCnpj }),
  listings: (f: Record<string, string>) => call<Listing[]>(`/market/listings${qs(f)}`),
  myListings: () => call<Listing[]>("/market/listings/mine"),
  createListing: (b: Record<string, unknown>) => call<Listing>("/market/listings", "POST", { ...b, ack: true }),
  listingStatus: (id: string, status: string) => call<Listing>(`/market/listings/${id}/status`, "PUT", { status }),
  listingContact: (id: string) => call<{ contactName: string; contactPhone: string | null }>(`/market/listings/${id}/contact`, "POST", { ack: true }),
  myProfile: () => call<Profile | null>("/market/jobs/profile"),
  saveProfile: (b: Record<string, unknown>) => call<Profile>("/market/jobs/profile", "PUT", b),
  available: (f: Record<string, string>) => call<Available[]>(`/market/jobs/available${qs(f)}`),
  report: (type: "listing" | "opening", id: string, reason: string) => call<{ ok: boolean }>("/market/report", "POST", { type, id, reason }),
  openings: (f: Record<string, string>) => call<Opening[]>(`/market/jobs/openings${qs(f)}`),
  createOpening: (b: Record<string, unknown>) => call<Opening>("/market/jobs/openings", "POST", { ...b, ack: true }),
  apply: (id: string) => call<{ ok: boolean }>(`/market/jobs/openings/${id}/apply`, "POST", { ack: true }),
};
