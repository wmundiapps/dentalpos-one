const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export type PriceSettings = {
  pixDiscount: number; cashDiscount: number; schoolDiscount: number; cardFreeMax: number; cardMax: number; boletoFreeMax: number; boletoMax: number;
  cardMonthlyRate: number; boletoMonthlyRate: number; cardRates: Record<string, number>; boletoRates: Record<string, number>;
  extraDiscountMaxPct: number; validityDays: number; notes: string;
};
export type PriceProcedure = { id: string; specialty: string; name: string; unit: string; basePrice: number; active: boolean; sortOrder: number; operationalCost?: number; labCost?: number; minPrice?: number | null };
export type PriceAccess = { admin: boolean; canEdit: boolean; canDiscount: boolean };
export type QuoteLine = { procedureId: string; specialty: string; name: string; unit: string; qty: number; basePrice: number; extraDiscountPct: number; unitPrice: number; total: number; belowMin: boolean; cost?: number; margin?: number };
export type QuoteResult = { clinicType: string; method: string; installments: number; installment: number; totalPaid: number; interest: boolean; ratePct: number; total: number; items: QuoteLine[]; warnings: string[]; cost?: number; marginPct?: number };
export type PriceLog = { id: string; procedure: string | null; kind: string; field: string | null; oldValue: string | null; newValue: string | null; note: string | null; actorName: string | null; createdAt: string };
export type SavedQuote = { id: string; patientName: string; clinicType: string; payment: any; items: QuoteLine[]; totals: any; createdByName: string | null; createdAt: string };

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || "Não foi possível concluir.");
  return d as T;
}

export type PlanOption = { installments: number; installment: number; totalPaid: number; interest: boolean; ratePct: number };
export type PlanMethod = { method: string; label: string; total: number; blocked: boolean; belowMin: boolean; cashOption: PlanOption; freeMax: number; freeOption: PlanOption; maxInstallments: number; maxOption: PlanOption; options: PlanOption[] };
export type PlanMatrix = Array<{ profile: string; label: string; methods: PlanMethod[] }>;
export type PlanResult = {
  generatedAt: string; settings: Record<string, any>; notIncluded: string[]; warnings: { changeModality: string; schedule: string };
  lines: Array<{ procedureId: string; name: string; teeth: number[]; qty: number; priority: string; phase: number; base: number; implantMode: string | null; material: string | null; reason?: string | null }>;
  scenarios: Array<{ key: string; label: string; lineCount: number; baseTotal: number; matrix: PlanMatrix }>;
  phases: Array<{ phase: number; procedures: string[]; baseTotal: number; matrix: PlanMatrix }>;
  procedures: Array<{ index: number; name: string; teeth: number[]; qty: number; priority: string; baseTotal: number; matrix: PlanMatrix }>;
  implants: Array<{ name: string; teeth: number[]; mode: string; material: string | null; title: string; notIncluded: string[]; warning: string }>;
};
export type PlanLineIn = { reason?: string | null; procedureId: string; teeth: number[]; priority: string; phase: number | null; extraDiscountPct: number; implantMode: string | null; material: string | null };

export const PricingApi = {
  plan: (items: PlanLineIn[]) => call<PlanResult>("/pricing/plan", "POST", { items }),
  savePlan: (b: { patientId: string; items: PlanLineIn[]; notes?: string; implantConfirmed?: boolean }) => call<{ id: string; plan: PlanResult }>("/pricing/plan/save", "POST", b),
  choosePlan: (id: string, b: { source: { type: string; key?: string; phase?: number; indexes?: number[] }; atendimento: string; method: string; installments: number; entry: number }) => call<{ chosen: unknown }>(`/pricing/plan/${id}/choose`, "POST", b),
  overview: () => call<{ access: PriceAccess; settings: PriceSettings; procedures: PriceProcedure[] }>("/pricing"),
  seed: () => call<{ imported: number }>("/pricing/seed", "POST"),
  createProcedure: (b: Partial<PriceProcedure>) => call<PriceProcedure>("/pricing/procedures", "POST", b),
  updateProcedure: (id: string, b: Partial<PriceProcedure>) => call<PriceProcedure>(`/pricing/procedures/${id}`, "PUT", b),
  adjust: (percent: number, specialty?: string) => call<{ updated: number }>("/pricing/adjust", "POST", { percent, specialty }),
  saveSettings: (b: Partial<PriceSettings>) => call<PriceSettings>("/pricing/settings", "PUT", b),
  history: () => call<{ rows: PriceLog[] }>("/pricing/history"),
  simulate: (b: unknown) => call<QuoteResult>("/pricing/simulate", "POST", b),
  createBudget: (b: unknown) => call<{ id: string; quote: QuoteResult }>("/pricing/budgets", "POST", b),
  saveQuote: (b: unknown) => call<{ id: string; createdAt: string; quote: QuoteResult }>("/pricing/quotes", "POST", b),
  quotes: () => call<{ rows: SavedQuote[] }>("/pricing/quotes"),
};

export type Suggestion = { title: string; text: string; link?: string };
export type GrowthSnapshot = { goal: number; received: number; expectedMonth: number; gap: number; pct: number; daysLeft: number; perDayNeeded: number; overdueTotal: number; overdueCount: number; openBudgets: number; openBudgetsValue: number; unscheduled: number; upsellCandidates: number; avgTicket: number; offsmartOn: boolean; suggestions: Suggestion[]; tip: string; plan: { on: boolean; base: number; start: string; rows: Array<{ month: string; rate: number; goal: number }> } | null };
export type FollowSettings = { enabled: boolean; email: boolean; sms: boolean; maxMessages: number; windowDays: number };
export type WhatsRow = { budgetId: string; name: string; step: number; total: number; link: string };
export type RoutineSection = { code: string; title: string; items: string[] };

export const SalesApi = {
  growth: () => call<{ settings: { monthlyGoal: number; digest: boolean; planOn: boolean; planBase: number; planStart: string }; snapshot: GrowthSnapshot; followUp: FollowSettings }>("/growth"),
  saveGrowth: (b: unknown) => call<{ ok: boolean }>("/growth/settings", "PUT", b),
  sendGrowth: () => call<{ sent: boolean }>("/growth/send", "POST"),
  whatsapp: () => call<{ rows: WhatsRow[] }>("/budget-followup/whatsapp"),
  whatsappDone: (budgetId: string) => call<{ ok: boolean }>("/budget-followup/whatsapp-sent", "POST", { budgetId }),
  followRun: () => call<{ sent: number }>("/budget-followup/run", "POST"),
  followStop: (budgetId: string, stop: boolean) => call<{ ok: boolean }>("/budget-followup/stop", "POST", { budgetId, stop }),
  routine: () => call<{ date: string; sections: RoutineSection[]; recipients: string }>("/daily-routine"),
  routineSend: () => call<{ sent: boolean }>("/daily-routine/send", "POST"),
};

export type InboundExtracted = { isBill: boolean; payee: string; description: string; amount: number | null; dueDate: string | null; digitableLine: string | null; documentNumber: string | null; category: string };
export type InboundBill = { id: string; fromEmail: string | null; subject: string | null; attachmentName: string | null; status: string; extracted: InboundExtracted; note: string | null; createdAt: string };
export const InboundApi = {
  settings: () => call<{ enabled: boolean; address: string; webhookUrl: string }>("/inbound-bills/settings"),
  saveSettings: (b: unknown) => call<{ enabled: boolean; address: string; webhookUrl: string }>("/inbound-bills/settings", "PUT", b),
  list: (status = "PENDING") => call<{ rows: InboundBill[] }>(`/inbound-bills?status=${status}`),
  approve: (id: string, b: unknown) => call<{ entryId: string }>(`/inbound-bills/${id}/approve`, "POST", b),
  discard: (id: string) => call<{ ok: boolean }>(`/inbound-bills/${id}/discard`, "POST"),
};
