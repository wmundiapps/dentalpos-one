const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}
export type SProfile = { userId: string; handle: string; displayName: string; headline: string | null; bio: string | null; state?: "NONE" | "SENT" | "RECEIVED" | "FRIEND" };
export type SPost = { id: string; body: string; createdAt: string; mine: boolean; author: SProfile; likes: number; liked: boolean; comments: number };
export type SComment = { id: string; body: string; createdAt: string; author: SProfile };
export type SInvite = { id: string; from: SProfile; createdAt: string };
export type SChat = { userId: string; last: string; at: string; unread: number; user: SProfile };
export type SMsg = { id: string; body: string; createdAt: string; mine: boolean };
export const SocialApi = {
  me: () => call<{ userId: string; handle: string; displayName: string; headline: string | null; bio: string | null }>("/social/me"),
  saveMe: (b: { displayName: string; headline: string; bio: string }) => call("/social/me", "PUT", b),
  search: (q: string) => call<SProfile[]>(`/social/search?q=${encodeURIComponent(q)}`),
  counters: () => call<{ unread: number; invites: number }>("/social/counters"),
  invites: () => call<SInvite[]>("/social/invites"),
  invite: (id: string) => call(`/social/invite/${id}`, "POST"),
  accept: (id: string) => call(`/social/invites/${id}/accept`, "POST"),
  decline: (id: string) => call(`/social/invites/${id}/decline`, "POST"),
  friends: () => call<SProfile[]>("/social/friends"),
  removeFriend: (id: string) => call(`/social/friends/${id}`, "DELETE"),
  blocked: () => call<SProfile[]>("/social/blocked"),
  block: (id: string) => call(`/social/block/${id}`, "POST"),
  unblock: (id: string) => call(`/social/block/${id}`, "DELETE"),
  feed: (before?: string) => call<SPost[]>(`/social/feed${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  post: (body: string) => call("/social/posts", "POST", { body }),
  delPost: (id: string) => call(`/social/posts/${id}`, "DELETE"),
  like: (id: string) => call<{ liked: boolean }>(`/social/posts/${id}/like`, "POST"),
  comments: (id: string) => call<SComment[]>(`/social/posts/${id}/comments`),
  comment: (id: string, body: string) => call(`/social/posts/${id}/comments`, "POST", { body }),
  chats: () => call<SChat[]>("/social/chats"),
  thread: (id: string) => call<SMsg[]>(`/social/chats/${id}`),
  send: (id: string, body: string) => call<SMsg>(`/social/chats/${id}`, "POST", { body }),
};
