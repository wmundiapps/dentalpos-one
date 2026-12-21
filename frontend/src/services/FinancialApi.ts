const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export type FinancialEntryType = "INCOME" | "EXPENSE";
export type FinancialEntryStatus = "PENDING" | "PAID" | "CANCELLED";
export type PaymentMethod =
  | "PIX"
  | "Cartão"
  | "Boleto"
  | "Transferência"
  | "Dinheiro"
  | "Promissória"
  | "Permuta"
  | "Cheque";
export type PaymentProvider = "Asaas" | "Stripe" | "Banco / Open Finance" | "Manual";
export type IssuerEntity = "INSTITUTO_RAVEL" | "TECNOIMPLANTE" | "ROBSON" | "CASSIA" | "ALUGUEIS" | "WMUNDI" | "UNINGA" | "CLINICA_UNINGA" | "ODONTOCOB";

export const issuerEntityLabels: Record<IssuerEntity, string> = {
  INSTITUTO_RAVEL: "Instituto Ravel de Ensino Superior LTDA",
  TECNOIMPLANTE: "Tecnoimplante",
  ROBSON: "Robson Ravel de Oliveira",
  CASSIA: "Cássia Ravel de Oliveira",
  ALUGUEIS: "Aluguéis",
  WMUNDI: "WMundi",
  UNINGA: "Uningá",
  CLINICA_UNINGA: "Clínica Uningá",
  ODONTOCOB: "Odontocob",
};

// Empresas/pessoas liberadas para esta clínica (a separação completa só existe na clínica do Robson).
export type EntityOption = { code: IssuerEntity; label: string };
export async function loadEntities(): Promise<{ enabled: boolean; entities: EntityOption[] }> {
  const r = await fetch(`${API}/financial-entities`, { headers: headers() });
  if (!r.ok) throw new Error("falha");
  return r.json();
}
export type EntityForecastLine = { code: string; label: string; received: number; toReceive: number; spent: number; toPay: number; transfersIn: number; transfersOut: number; balance: number; projected: number };
export type EntityForecast = { month: string; entities: EntityForecastLine[]; global: { received: number; toReceive: number; spent: number; toPay: number; balance: number; projected: number }; robsonFrom: { code: string; label: string; amount: number }[] };
export async function loadEntityForecast(month: string): Promise<EntityForecast> {
  const r = await fetch(`${API}/financial-entity-forecast?month=${month}`, { headers: headers() });
  if (!r.ok) throw new Error("falha");
  return r.json();
}
export async function createEntityTransfer(body: { from: string; to: string; amount: number; kind: "PRO_LABORE" | "DISTRIBUICAO_LUCRO"; date?: string; note?: string }) {
  const r = await fetch(`${API}/financial-entity-transfer`, { method: "POST", headers: headers(true), body: JSON.stringify(body) });
  if (!r.ok) { const e = await r.json().catch(() => null); throw new Error(e?.error || "Não foi possível lançar a retirada."); }
  return r.json();
}

export interface FinancialEntry {
  id: string;
  patientId?: string | null;
  type: FinancialEntryType;
  description: string;
  category: string;
  personName: string;
  amount: number;
  dueDate: string;
  competenceDate?: string | null;
  status: FinancialEntryStatus;
  paymentMethod?: string | null;
  provider?: string | null;
  origin: string;
  originId?: string | null;
  installment?: number | null;
  installments?: number | null;
  paidAt?: string | null;
  settledById?: string | null;
  settledByName?: string | null;
  paymentReceipt?: string | null;
  notes?: string | null;
  issuerEntity?: IssuerEntity | null;
  costCenter?: string | null;
}

export interface FinancialEntryInput {
  patientId?: string;
  type: FinancialEntryType;
  description: string;
  category?: string;
  personName: string;
  amount: number;
  dueDate: string;
  competenceDate?: string;
  status?: FinancialEntryStatus;
  paymentMethod?: string;
  provider?: string;
  notes?: string;
  issuerEntity?: IssuerEntity;
  origin?: string;
  barcode?: string;
  digitableLine?: string;
  supplier?: string;
  accountingMode?: string;
  costCenter?: string;
}

export interface FinancialDashboard {
  receivable: number;
  overdue: number;
  received: number;
  payable: number;
  paidExpenses: number;
  cashResult: number;
  dueNext7Days: Array<{
    id: string;
    type: FinancialEntryType;
    description: string;
    personName: string;
    amount: number;
    dueDate: string;
    status: FinancialEntryStatus;
  }>;
}

function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return {
    Authorization: `Bearer ${token}`,
    ...(clinicId ? { "X-Clinic-ID": clinicId } : {}),
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
  return response.json();
}

export async function loadFinancialEntries(): Promise<FinancialEntry[]> {
  const response = await fetch(`${API}/financial-entries`, { headers: headers() });
  return parse<FinancialEntry[]>(response);
}

export async function createFinancialEntry(input: FinancialEntryInput): Promise<FinancialEntry> {
  const response = await fetch(`${API}/financial-entries`, {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify(input),
  });
  return parse<FinancialEntry>(response);
}

export async function updateFinancialEntry(
  id: string,
  input: Partial<FinancialEntryInput>,
): Promise<FinancialEntry> {
  const response = await fetch(`${API}/financial-entries/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: headers(true),
    body: JSON.stringify(input),
  });
  return parse<FinancialEntry>(response);
}

export interface SettleFinancialEntryInput {
  paymentMethod?: string;
  paidAt?: string;
  paymentReceipt?: string;
  settlementNote?: string;
  cashDestination?: string;
  destinationAccount?: string;
}

export async function settleFinancialEntry(id: string, input: SettleFinancialEntryInput = {}): Promise<FinancialEntry> {
  const response = await fetch(`${API}/financial-entries/${encodeURIComponent(id)}/settle`, {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify(input),
  });
  return parse<FinancialEntry>(response);
}

export async function cancelFinancialEntry(id: string, reason?: string): Promise<FinancialEntry> {
  const response = await fetch(`${API}/financial-entries/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: headers(true),
    body: JSON.stringify({ reason }),
  });
  return parse<FinancialEntry>(response);
}

export async function loadFinancialDashboard(): Promise<FinancialDashboard> {
  const response = await fetch(`${API}/financial-dashboard`, { headers: headers() });
  return parse<FinancialDashboard>(response);
}


export async function purgeCancelledEntries(ids?: string[]): Promise<{ deleted: number; keptFiscal: number }> {
  const response = await fetch(`${API}/financial-entries/purge-cancelled`, {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify(ids ? { ids } : {}),
  });
  return parse<{ deleted: number; keptFiscal: number }>(response);
}

// Depois de recebido: registra que o valor foi enviado a uma conta (ou ficou no caixa).
export async function setEntryDestination(id: string, input: { cashDestination: "CAIXA" | "CONTA"; destinationAccount?: string }): Promise<{ ok: boolean }> {
  const response = await fetch(`${API}/financial-entries/${encodeURIComponent(id)}/destination`, { method: "PUT", headers: headers(true), body: JSON.stringify(input) });
  return parse<{ ok: boolean }>(response);
}
