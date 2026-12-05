const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export type SettlementMethod = "DINHEIRO" | "PIX" | "TRANSFERENCIA" | "BOLETO" | "CARTAO_CREDITO" | "CARTAO_DEBITO" | "CHEQUE" | "OUTRO";
export const SETTLEMENT_METHODS: { value: SettlementMethod; label: string }[] = [
  { value: "PIX", label: "Pix" },
  { value: "TRANSFERENCIA", label: "Transferência / depósito no banco" },
  { value: "BOLETO", label: "Boleto" },
  { value: "CARTAO_CREDITO", label: "Cartão de crédito" },
  { value: "CARTAO_DEBITO", label: "Cartão de débito" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "DINHEIRO", label: "Dinheiro" },
  { value: "OUTRO", label: "Outro" },
];

export interface SettlementProof { name: string; data: string }
export interface SettlementRequestInput { method: SettlementMethod; paidAt: string; details: Record<string, string>; proofs: SettlementProof[]; note?: string }
export interface SettlementRequestRow {
  id: string; financialEntryId: string; status: "PENDENTE" | "APROVADA" | "RECUSADA"; method: string; methodLabel: string; paidAt: string; amount: number;
  details?: Record<string, string> | null; note?: string | null; requestedByName: string; decidedByName?: string | null; decidedAt?: string | null; decisionNote?: string | null; createdAt: string;
  proofs?: SettlementProof[] | null;
  entry?: { id: string; personName: string; description: string; dueDate: string; installment?: number | null; installments?: number | null; type: string } | null;
}

function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}
async function parse<T>(r: Response): Promise<T> {
  if (!r.ok) { const b = await r.json().catch(() => null); throw new Error(b?.error || `Erro HTTP ${r.status}`); }
  return r.json();
}

export const SettlementApi = {
  request: (entryId: string, input: SettlementRequestInput) =>
    fetch(`${API}/financial-entries/${encodeURIComponent(entryId)}/settlement-requests`, { method: "POST", headers: headers(true), body: JSON.stringify(input) }).then((r) => parse<{ id: string; status: string }>(r)),
  list: (status?: string) => fetch(`${API}/settlement-requests${status ? `?status=${status}` : ""}`, { headers: headers() }).then((r) => parse<SettlementRequestRow[]>(r)),
  get: (id: string) => fetch(`${API}/settlement-requests/${encodeURIComponent(id)}`, { headers: headers() }).then((r) => parse<SettlementRequestRow>(r)),
  approve: (id: string, password: string, note?: string) =>
    fetch(`${API}/settlement-requests/${encodeURIComponent(id)}/approve`, { method: "POST", headers: headers(true), body: JSON.stringify({ password, note }) }).then((r) => parse<{ ok: boolean }>(r)),
  reject: (id: string, password: string, note: string) =>
    fetch(`${API}/settlement-requests/${encodeURIComponent(id)}/reject`, { method: "POST", headers: headers(true), body: JSON.stringify({ password, note }) }).then((r) => parse<{ ok: boolean }>(r)),
};

// Reduz fotos para caber no limite do servidor (≈450 KB); PDF só passa se já for pequeno.
export async function fileToProof(file: File): Promise<SettlementProof> {
  const read = (f: Blob) => new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error("Não foi possível ler o arquivo.")); fr.readAsDataURL(f); });
  if (file.type === "application/pdf") {
    if (file.size > 330_000) throw new Error("PDF grande demais (máx. ~330 KB). Tire uma foto do comprovante.");
    return { name: file.name, data: await read(file) };
  }
  if (!/^image\//.test(file.type)) throw new Error("Anexe foto (JPG/PNG) ou PDF.");
  const url = await read(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Imagem inválida.")); i.src = url; });
  let scale = Math.min(1, 1400 / Math.max(img.width, img.height));
  for (let q = 0.8; ; q -= 0.1) {
    const c = document.createElement("canvas"); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL("image/jpeg", Math.max(q, 0.3));
    if (data.length * 0.75 < 420_000) return { name: file.name.replace(/\.\w+$/, "") + ".jpg", data };
    if (q <= 0.4) scale *= 0.8;
    if (scale < 0.2) throw new Error("Imagem grande demais.");
  }
}
