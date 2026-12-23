const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}
export type Overview = { access: { allowed: boolean; via: string | null; minUntil?: string | null }; feePct: number; price: number; minDays: number; termsText: string; termsVersion: string; termsApproved: boolean; paymentsReady: boolean; admin: boolean; roles: string[] };
export type Listing = { id: string; kind: string; title: string; description: string; city: string; state: string; priceCents: number; rentUnit?: string | null; condition?: string | null; quantity: number; category?: string | null; status: string; contactName: string; contactPhone?: string | null; createdAt: string; mine: boolean };
export type Order = { id: string; title: string; quantity: number; amountCents: number; feeCents: number; sellerNetCents: number; status: string; role?: "BUYER" | "SELLER" | null; buyerName: string; sellerName: string; buyerAcceptedAt?: string | null; sellerAcceptedAt?: string | null; paymentUrl?: string | null; trackingCode?: string | null; disputeNote?: string | null; buyerDoc?: string; sellerDoc?: string; createdAt: string };
export type Profile = { id: string; name?: string; firstName?: string; role: string; city: string; state: string; years: number; council?: string | null; availability?: string | null; experience?: string | null; email?: string; whatsapp?: string; visible?: boolean };
export type Opening = { id: string; role: string; title: string; description: string; city: string; state: string; contract?: string | null; contactName: string; mine: boolean };
const qs = (o: Record<string, string>) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); const s = p.toString(); return s ? `?${s}` : ""; };
export const MarketApi = {
  overview: () => call<Overview>("/market/overview"),
  listings: (f: Record<string, string>) => call<Listing[]>(`/market/listings${qs(f)}`),
  myListings: () => call<Listing[]>("/market/listings/mine"),
  createListing: (b: Record<string, unknown>) => call<Listing>("/market/listings", "POST", b),
  listingStatus: (id: string, status: string) => call<Listing>(`/market/listings/${id}/status`, "PUT", { status }),
  orders: () => call<Order[]>("/market/orders"),
  createOrder: (b: Record<string, unknown>) => call<Order>("/market/orders", "POST", b),
  orderAction: (id: string, action: "accept" | "ship" | "confirm" | "dispute" | "cancel", body?: Record<string, unknown>) => call<Order>(`/market/orders/${id}/${action}`, "POST", body || {}),
  adminOrders: () => call<Order[]>("/market/admin/orders"),
  release: (id: string) => call<Order>(`/market/admin/orders/${id}/release`, "POST"),
  refund: (id: string) => call<Order>(`/market/admin/orders/${id}/refund`, "POST"),
  myProfile: () => call<Profile | null>("/market/jobs/profile"),
  saveProfile: (b: Record<string, unknown>) => call<Profile>("/market/jobs/profile", "PUT", b),
  profiles: (f: Record<string, string>) => call<Profile[]>(`/market/jobs/profiles${qs(f)}`),
  profileContact: (id: string) => call<{ name: string; whatsapp: string; email: string }>(`/market/jobs/profiles/${id}/contact`, "POST"),
  openings: (f: Record<string, string>) => call<Opening[]>(`/market/jobs/openings${qs(f)}`),
  createOpening: (b: Record<string, unknown>) => call<Opening>("/market/jobs/openings", "POST", b),
  apply: (id: string) => call<{ ok: boolean }>(`/market/jobs/openings/${id}/apply`, "POST"),
};
