import { TREATMENT_PHASES, phaseOf } from "../utils/treatmentPhases";
import ProcedurePicker from "../components/ProcedurePicker";
import { useEffect, useMemo, useState } from "react";
import { loadEntities } from "../services/FinancialApi";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, InputAdornment, LinearProgress, MenuItem, Paper, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PageHeader from "../components/PageHeader";
import PatientAlertBanner from "../components/patient/PatientAlertBanner";
import { loadBackendPatients, type BackendPatient } from "../services/PatientApi";
import { createTreatmentItem, getTreatmentPlan, importOdontogram, updateTreatmentItem, listClinicProcedures, saveClinicProcedureValue, registerClinicProcedureUse, type ClinicProcedure, type TreatmentPlanItem } from "../services/TreatmentPlanApi";
import { printPromissories } from "../utils/promissory";
import { buildContractText } from "../utils/contractText";
import { emitBudgetBoletos } from "../utils/boletoPdf";
import { approveBudget, cancelBudget, deleteBudget, updateBudgetDueDates, createBudget, listBudgets, type BudgetRow } from "../services/BudgetApi";
import { createClinicalDocument } from "../services/ClinicalDocumentService";
import { readSessionUser } from "../services/DemoAccess";
import { formatBRL, money, parseBRL } from "../utils/money";
import ExportMenu from "../components/ExportMenu";
import ProofChoice, { type ProofValue } from "../components/fiscal/ProofChoice";
import { DentalChartService } from "../services/DentalChartService";
import { buildBudgetPdf, downloadBlob, printPdf, sharePdf } from "../utils/budgetPdf";
import { BUDGET_SCOPES, RECOMMENDATION_NOTICE, scopeTitle, type BudgetAlternative, type BudgetScope } from "../utils/budgetScope";

export const PATIENT_STAGE_EVENT = "dentalpos:patient-stage";
const urgent = (i: TreatmentPlanItem) => ["URGENT", "HIGH"].includes(String(((i.planningData || {}) as Record<string, unknown>).priority || ""));

type BudgetExtra = BudgetRow & { entryAmount?: number; paymentMethod?: string; discountPercent?: number; validUntil?: string; optionsJson?: { treatmentItemIds?: unknown; scope?: string } | null };
type Planning = Record<string, unknown>;

const ITEM_STATUS: Record<string, string> = { PLANNED: "Planejado", APPROVED: "Aprovado", IN_PROGRESS: "Em andamento", COMPLETED: "Concluído", CANCELLED: "Cancelado" };
const PRIORITY: Record<string, string> = { URGENT: "Urgente", HIGH: "Alta", NORMAL: "Normal", LOW: "Baixa" };
const BUDGET_STATUS: Record<string, string> = { PENDING: "Pendente", APPROVED: "Aprovado", CANCELLED: "Cancelado", REJECTED: "Recusado", EXPIRED: "Vencido" };
const PAYMENT_METHODS = ["PIX", "Cartão", "Boleto", "Transferência", "Dinheiro", "Promissória", "Cheque"];
const EMPTY_ITEM = { procedure: "", tooth: "", region: "", phase: "URGENCIA", priority: "NORMAL", specialty: "", professionalName: "", estimatedMinutes: 60, unitValue: "", laboratoryRequired: false, status: "PLANNED" };
const EMPTY_TERMS = { discountPercent: "0", discountValue: "", entryAmount: "", installments: "1", paymentMethod: "PIX", validDays: "30" };
const txt = (v: unknown) => (v === undefined || v === null ? "" : String(v));

export default function TreatmentPlanning({ initialPatientId }: { initialPatientId?: string } = {}) {
  const [searchParams] = useSearchParams();
  const user = readSessionUser();
  const sessionName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "";
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [patientId, setPatientId] = useState(initialPatientId || searchParams.get("patientId") || "");
  const [items, setItems] = useState<TreatmentPlanItem[]>([]);
  const [progress, setProgress] = useState(0);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [dueFor, setDueFor] = useState<BudgetRow | null>(null);
  const [editDue, setEditDue] = useState<{ id: string; rows: Array<{ installment: number; dueDate: string; paid: boolean; amount: number }> } | null>(null);
  const [firstDue, setFirstDue] = useState("");
  const [issuer, setIssuer] = useState("INSTITUTO_RAVEL");
  const [issuerOpts, setIssuerOpts] = useState<{ code: string; label: string }[]>([]);
  useEffect(() => { loadEntities().then((r) => setIssuerOpts(r.enabled ? r.entities : [])).catch(() => setIssuerOpts([])); }, []);
  const [entryDue, setEntryDue] = useState("");
  const [terms, setTerms] = useState(EMPTY_TERMS);
  const [scope, setScope] = useState<BudgetScope>("FULL");
  const [picked, setPicked] = useState<string[]>([]);
  const [ack, setAck] = useState(false);
  const [clinicProcs, setClinicProcs] = useState<ClinicProcedure[]>([]);
  const [saveValue, setSaveValue] = useState(true);
  const loadClinicProcs = () => { listClinicProcedures().then(setClinicProcs).catch(() => undefined); };
  useEffect(loadClinicProcs, []);
  const procNorm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const pickProcedure = (name: string) => setForm((f) => {
    const known = clinicProcs.find((p) => procNorm(p.name) === procNorm(name));
    return { ...f, procedure: name, unitValue: known?.defaultValue != null ? formatBRL(String(known.defaultValue).replace(".", ",")) : f.unitValue };
  });
  const topProcs = clinicProcs.filter((p) => p.usageCount > 0).slice(0, 8);
  const [proof, setProof] = useState<ProofValue | "">("");
  const [phaseNotes, setPhaseNotes] = useState<Record<string, string>>({});

  const patient = patients.find((p) => p.id === patientId);
  const activeItems = useMemo(() => items.filter((i) => i.status !== "CANCELLED"), [items]);
  const total = useMemo(() => activeItems.reduce((s, i) => s + Number(((i.planningData || {}) as Planning).unitValue || 0), 0), [activeItems]);
  const sumOf = (list: TreatmentPlanItem[]) => list.reduce((s, i) => s + Number(((i.planningData || {}) as Planning).unitValue || 0), 0);
  const chosenItems = useMemo(() => (scope === "FULL" ? activeItems : activeItems.filter((i) => picked.includes(i.id))), [scope, activeItems, picked]);
  const budgetTotal = sumOf(chosenItems);
  const phasesInBudget = useMemo(() => {
    const seen = new Map<string, ReturnType<typeof phaseOf>>();
    chosenItems.forEach((i) => { const ph = phaseOf(((i.planningData || {}) as Planning).phase); if (!seen.has(ph.id)) seen.set(ph.id, ph); });
    return [...seen.values()];
  }, [chosenItems]);
  const alternatives: BudgetAlternative[] = useMemo(() => {
    const urgentItems = activeItems.filter(urgent);
    return [
      { scope: "FULL", title: scopeTitle("FULL"), count: activeItems.length, total: sumOf(activeItems) },
      { scope: "PARTIAL", title: scopeTitle("PARTIAL"), count: urgentItems.length, total: sumOf(urgentItems) },
      ...(scope === "COMPLAINT" || scope === "SINGLE" ? [{ scope, title: scopeTitle(scope), count: chosenItems.length, total: budgetTotal } as BudgetAlternative] : []),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItems, scope, chosenItems, budgetTotal]);
  // Desconto em % ou em R$ (o que for digitado por último vale; o outro é calculado).
  const [discMode, setDiscMode] = useState<"pct" | "val">("pct");
  const discValueNum = Math.min(budgetTotal, Math.max(0, parseBRL(terms.discountValue) || 0));
  const discount = discMode === "val"
    ? (budgetTotal > 0 ? Math.round((discValueNum / budgetTotal) * 1000000) / 10000 : 0)
    : Math.min(100, Math.max(0, Number(terms.discountPercent.replace(",", ".")) || 0));
  const discountInMoney = discMode === "val" ? discValueNum : Math.round(budgetTotal * (discount / 100) * 100) / 100;
  const finalTotal = Math.round((budgetTotal - discountInMoney) * 100) / 100;
  const entry = Math.min(finalTotal, parseBRL(terms.entryAmount) || 0);
  const installments = Math.max(1, Number(terms.installments) || 1);
  const installmentValue = Math.round(((finalTotal - entry) / installments) * 100) / 100;

  async function refresh(id = patientId) {
    if (!id) { setItems([]); setProgress(0); setBudgets([]); return; }
    try {
      const r = await getTreatmentPlan(id);
      setItems(r.items);
      setProgress(r.progressPercent);
      setBudgets((await listBudgets()).filter((b) => b.patientId === id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar o plano.");
    }
  }

  useEffect(() => {
    loadBackendPatients().then(setPatients).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar pacientes."));
  }, []);
  useEffect(() => { void refresh(patientId); }, [patientId]);

  async function run(action: () => Promise<unknown>, okMessage?: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await action();
      const text = typeof result === "string" ? result : okMessage;
      if (text) setNotice(text);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível concluir a operação.");
    } finally {
      setBusy(false);
    }
  }

  const openItem = () => { setForm((f) => ({ ...f, professionalName: f.professionalName || sessionName })); setOpen(true); };

  const saveItem = () => run(async () => {
    await createTreatmentItem(patientId, { ...form, unitValue: parseBRL(form.unitValue) || 0 });
    const v = parseBRL(form.unitValue) || 0;
    if (saveValue && v > 0) await saveClinicProcedureValue(form.procedure.trim(), v).catch(() => undefined);
    await registerClinicProcedureUse(form.procedure.trim());
    loadClinicProcs();
    setOpen(false);
    setForm({ ...EMPTY_ITEM, professionalName: form.professionalName, specialty: form.specialty, phase: form.phase });
  }, "Procedimento adicionado ao plano.");

  const importFromOdontogram = () => run(async () => {
    const r = await importOdontogram(patientId);
    return r.imported ? `${r.imported} procedimento(s) importado(s) do odontograma.` : "Nenhum achado novo para importar do odontograma.";
  });

  const chooseScope = (next: BudgetScope) => {
    setScope(next);
    setAck(false);
    setPicked(next === "PARTIAL" ? activeItems.filter(urgent).map((i) => i.id) : []);
  };
  const togglePick = (id: string) => setPicked((cur) => scope === "SINGLE" ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  const openBudget = () => { setScope("FULL"); setPicked([]); setAck(false); setBudgetOpen(true); };
  const limited = scope !== "FULL";
  const canCreate = finalTotal > 0 && chosenItems.length > 0 && (!limited || ack);

  const createProposal = () => run(async () => {
    const valid = new Date();
    valid.setDate(valid.getDate() + (Number(terms.validDays) || 30));
    await createBudget({
      patientId,
      description: `Plano de tratamento${scope === "FULL" ? "" : ` (${scopeTitle(scope).toLowerCase()})`} • ${patient?.fullName || "Paciente"}`,
      totalAmount: finalTotal,
      installments,
      installmentValue,
      discountPercent: discount,
      entryAmount: entry,
      monthlyRatePercent: 0,
      paymentMethod: terms.paymentMethod,
      paymentProvider: "MANUAL",
      validUntil: valid.toISOString(),
      optionsJson: { treatmentItemIds: chosenItems.map((i) => i.id), grossTotal: budgetTotal, versioned: true, scope, alternatives, limitedPlanAcknowledged: limited ? ack : undefined, fiscal: proof ? { proof, payee: proof === "NOTA" ? "PJ" : "PF" } : undefined, phaseNotes: Object.fromEntries(Object.entries(phaseNotes).filter(([, v]) => v.trim())) },
    });
    setBudgetOpen(false);
    setTerms(EMPTY_TERMS); setDiscMode("pct");
    setScope("FULL"); setPicked([]); setAck(false); setPhaseNotes({}); setProof("");
  }, "Orçamento gerado.");

  // Parcelas do orçamento aprovado (sem a entrada) para as promissórias.
  const installmentLines = (b: BudgetExtra & { payments?: Array<{ installment: number; amount: number; dueDate: string }> }) =>
    (b.payments || []).filter((p) => p.installment >= 1).sort((a, c) => a.installment - c.installment).map((p) => ({ installment: p.installment, amount: Number(p.amount), dueDate: p.dueDate }));
  const printNotes = async (b: BudgetExtra, preOpened: Window | null = null) => {
    let full = b as BudgetExtra & { payments?: Array<{ installment: number; amount: number; dueDate: string }> };
    if (!full.payments) { const all = (await listBudgets()) as typeof full[]; full = all.find((x) => x.id === b.id) || full; }
    const lines = installmentLines(full);
    if (!lines.length || !patient) { preOpened?.close(); setError("Este orçamento não tem parcelas para gerar promissórias."); return; }
    const ok = await printPromissories(preOpened, patient, lines);
    if (!ok) setError("O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.");
  };
  // Aprovação com boleto/promissória: gera o contrato (rascunho) e abre as promissórias de cada parcela para imprimir e assinar.
  const askDue = (b: BudgetRow) => {
    const d = new Date(); const hasEntry = Number((b as BudgetExtra).entryAmount || 0) > 0;
    if (!hasEntry) d.setMonth(d.getMonth() + 1);
    const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    const t = new Date(); d.setDate(Math.min(d.getDate(), 28));
    setFirstDue(hasEntry ? iso(new Date(t.getFullYear(), t.getMonth() + 1, t.getDate())) : iso(d)); setEntryDue(iso(t)); setDueFor(b);
  };
  const emitBoletos = async (id: string) => {
    const pdf = window.open("", "_blank");
    pdf?.document.write('<p style="font-family:Arial;padding:40px">Emitindo boletos…</p>');
    setBusy(true); setError("");
    try {
      const warn = await emitBudgetBoletos(id, pdf);
      if (warn) setError(warn); else setNotice("Boletos emitidos em PDF.");
    } catch (e) { pdf?.close(); setError(e instanceof Error ? e.message : "Erro ao emitir boletos."); }
    finally { setBusy(false); }
  };
  const approveAndPrepare = async (b: BudgetExtra, dues?: { firstDueDate?: string; entryDueDate?: string; issuerEntity?: string }) => {
    const wantsNotes = ["Boleto", "Promissória"].includes(String(b.paymentMethod || "")) && b.installments > 0;
    const pre = wantsNotes ? window.open("", "_blank", "width=900,height=1000") : null;
    pre?.document.write('<p style="font-family:Arial;padding:40px">Preparando promissórias…</p>');
    let approved: (BudgetExtra & { payments?: Array<{ installment: number; amount: number; dueDate: string }> }) | null = null;
    await run(async () => { approved = (await approveBudget(b.id, dues)) as typeof approved; if (wantsNotes) await generateContractQuiet((approved || b) as BudgetExtra); window.dispatchEvent(new Event(PATIENT_STAGE_EVENT)); }, wantsNotes ? "Orçamento aprovado. Contrato gerado como rascunho em Documentos e Contratos e promissórias abertas para impressão." : "Orçamento aprovado.");
    if (wantsNotes && approved) await printNotes(approved, pre); else pre?.close();
    if (String(b.paymentMethod || "") === "Boleto" && approved) await emitBoletos(b.id);
  };
  const generateContractQuiet = async (b: BudgetExtra) => {
    const ids = Array.isArray(b.optionsJson?.treatmentItemIds) ? (b.optionsJson?.treatmentItemIds as string[]) : [];
    const list = ids.length ? items.filter((i) => ids.includes(i.id)) : activeItems;
    const professional = sessionName || "Profissional responsável";
    await createClinicalDocument({ patientId: b.patientId, professionalName: professional, documentType: "CLINICAL_CONTRACT", title: `Contrato • ${patient?.fullName || "Paciente"}`, content: await buildContractText({ patient, budget: b as never, items: list as never, professional }), templateId: undefined, status: "DRAFT" });
  };

  const generateContract = (row: BudgetRow) => run(async () => {
    const b = row as BudgetExtra;
    const ids = Array.isArray(b.optionsJson?.treatmentItemIds) ? (b.optionsJson?.treatmentItemIds as string[]) : [];
    const list = ids.length ? items.filter((i) => ids.includes(i.id)) : activeItems;
    const professional = sessionName || "Profissional responsável";
    await createClinicalDocument({
      patientId: b.patientId,
      professionalName: professional,
      documentType: "CLINICAL_CONTRACT",
      title: `Contrato • ${patient?.fullName || "Paciente"}`,
      content: await buildContractText({ patient, budget: b as never, items: list as never, professional }),
      templateId: undefined,
      status: "DRAFT",
    });
    window.dispatchEvent(new Event(PATIENT_STAGE_EVENT));
    return "Contrato gerado como rascunho na aba Documentos e Contratos. Revise o texto com a assessoria jurídica da clínica antes de emitir.";
  });

  const budgetItems = (b: BudgetExtra) => {
    const ids = Array.isArray(b.optionsJson?.treatmentItemIds) ? (b.optionsJson?.treatmentItemIds as string[]) : [];
    return ids.length ? items.filter((i) => ids.includes(i.id)) : activeItems;
  };

  // PDF do orçamento: "download" baixa o arquivo, "share" abre o compartilhamento (WhatsApp) no celular, "print" abre para imprimir.
  async function budgetPdf(b: BudgetExtra, mode: "download" | "share" | "print") {
    const preOpened = mode === "print" ? window.open("", "_blank") : null;
    setBusy(true); setError(""); setNotice("");
    try {
      const identity = (() => { try { return JSON.parse(localStorage.getItem("dentalpos.clinic.identity.v1") || "null") as { name?: string } | null; } catch { return null; } })();
      const clinicName = user?.clinic?.displayName || user?.clinic?.name || identity?.name || "Clínica odontológica";
      const [chart, findings] = await Promise.all([DentalChartService.chart(b.patientId).catch(() => null), DentalChartService.findings().catch(() => [])]);
      const colors = Object.fromEntries(findings.filter((f) => f.color).map((f) => [f.code, f.color as string]));
      const { blob, fileName } = await buildBudgetPdf({ budget: b, patient, items: budgetItems(b), clinicName, professionalName: sessionName, odontogram: chart ? { entries: chart.entries, colors } : undefined });
      if (mode === "print") printPdf(blob, preOpened);
      else if (mode === "download") { downloadBlob(blob, fileName); setNotice("PDF do orçamento baixado. Você pode anexá-lo no WhatsApp ou e-mail do paciente."); }
      else {
        const result = await sharePdf(blob, fileName, `Orçamento • ${patient?.fullName || "Paciente"}`);
        setNotice(result === "shared" ? "Orçamento compartilhado." : "PDF baixado. Anexe o arquivo na conversa do paciente (WhatsApp ou e-mail).");
      }
    } catch (e) {
      preOpened?.close();
      setError(e instanceof Error ? e.message : "Não foi possível gerar o PDF do orçamento.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box>
      {!initialPatientId && <PatientAlertBanner patientId={patientId} />}
      <PageHeader title={"Plano de Tratamento e Orçamento"} description={"Procedimentos por dente e região, orçamento com condições de pagamento e contrato do paciente."} actionLabel="Novo procedimento" actionIcon={<AddIcon />} onAction={() => { if (patientId) openItem(); }} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>{notice}</Alert>}
      {!initialPatientId && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <TextField select fullWidth label="Paciente" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            {patients.map((p) => <MenuItem key={p.id} value={p.id}>{p.fullName}</MenuItem>)}
          </TextField>
        </Paper>
      )}
      {!patientId ? (
        <Alert severity="info">Selecione um paciente para montar o plano.</Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
              <Box>
                <Typography sx={{ fontWeight: 800 }}>{`Execução do tratamento: ${progress}%`}</Typography>
                <Typography variant="body2" color="text.secondary">{`${activeItems.length} procedimento(s) • Total ${money(total)}`}</Typography>
              </Box>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button variant="outlined" startIcon={<AddIcon />} disabled={busy} onClick={openItem}>Novo procedimento</Button>
                <Button disabled={busy} onClick={() => void importFromOdontogram()}>Importar odontograma</Button>
                <Button variant="contained" disabled={busy || !activeItems.length} onClick={openBudget}>{"Gerar orçamento"}</Button>
                <ExportMenu
                  label="Baixar plano"
                  disabled={!items.length}
                  build={() => ({
                    title: `Plano de tratamento - ${patient?.fullName || "Paciente"}`,
                    fileBase: `plano-${(patient?.fullName || "paciente").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").toLowerCase()}`,
                    headers: ["Procedimento", "Dente", "Região", "Fase", "Prioridade", "Profissional", "Situação", "Valor (R$)"],
                    rows: items.map((i) => {
                      const pd = (i.planningData || {}) as Planning;
                      return [i.procedure, i.tooth || "", txt(pd.region), phaseOf(pd.phase).title, PRIORITY[txt(pd.priority) || "NORMAL"] || txt(pd.priority), txt(pd.professionalName), ITEM_STATUS[i.status] || i.status, money(Number(pd.unitValue || 0))];
                    }),
                  })}
                />
              </Box>
            </Box>
            <LinearProgress variant="determinate" value={progress} sx={{ mt: 1 }} />
          </Paper>

          {items.length === 0 && <Alert severity="info" sx={{ mb: 2 }}>{"Nenhum procedimento ainda. Use “Novo procedimento” ou “Importar odontograma”."}</Alert>}
          {items.map((i) => {
            const pd = (i.planningData || {}) as Planning;
            const info = [i.tooth ? `Dente ${i.tooth}` : "", txt(pd.region), phaseOf(pd.phase).title, PRIORITY[txt(pd.priority) || "NORMAL"] || txt(pd.priority), txt(pd.specialty), txt(pd.professionalName), money(Number(pd.unitValue || 0))].filter(Boolean).join(" • ");
            return (
              <Paper key={i.id} variant="outlined" sx={{ p: 2, mb: 1, opacity: i.status === "CANCELLED" ? 0.6 : 1 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>{i.procedure}</Typography>
                    <Typography variant="body2" color="text.secondary">{info}</Typography>
                  </Box>
                  <TextField select size="small" label="Status" value={i.status} disabled={busy} onChange={(e) => void run(async () => { await updateTreatmentItem(i.id, { status: e.target.value, planningData: i.planningData }); window.dispatchEvent(new Event(PATIENT_STAGE_EVENT)); }, "Status atualizado.")} sx={{ minWidth: 170 }}>
                    {Object.entries(ITEM_STATUS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
                  </TextField>
                </Box>
              </Paper>
            );
          })}

          <Typography variant="h6" sx={{ mt: 3, mb: 1, fontWeight: 800 }}>{"Orçamentos"}</Typography>
          {budgets.length === 0 ? (
            <Typography color="text.secondary">{"Nenhum orçamento para este paciente."}</Typography>
          ) : budgets.map((row) => {
            const b = row as BudgetExtra;
            const details = [money(b.totalAmount), b.entryAmount ? `entrada ${money(b.entryAmount)}` : "", `${b.installments}x de ${money(b.installmentValue)}`, b.paymentMethod || "", b.validUntil ? `válido até ${new Date(b.validUntil).toLocaleDateString("pt-BR")}` : ""].filter(Boolean).join(" • ");
            return (
              <Paper key={b.id} variant="outlined" sx={{ p: 2, mb: 1 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>{b.description}</Typography>
                    <Typography variant="body2" color="text.secondary">{details}</Typography>
                  </Box>
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <Chip size="small" label={BUDGET_STATUS[b.status] || b.status} color={b.status === "APPROVED" ? "success" : b.status === "CANCELLED" ? "default" : "warning"} />
                    {b.status !== "APPROVED" && b.status !== "CANCELLED" && <Button size="small" variant="contained" color="success" disabled={busy} onClick={() => askDue(b)}>Aprovar</Button>}
                    {b.status === "APPROVED" && <Button size="small" disabled={busy} onClick={() => void printNotes(b)}>Imprimir promissórias</Button>}
                    {b.status === "APPROVED" && <Button size="small" disabled={busy} onClick={() => void emitBoletos(b.id)}>Boletos (PDF)</Button>}
                    {b.status === "APPROVED" && <Button size="small" disabled={busy} onClick={() => { const pays = ((b as BudgetExtra & { payments?: Array<{ installment: number; amount: number; dueDate: string; status: string; paidDate?: string | null }> }).payments || []).slice().sort((x, y) => x.installment - y.installment); setEditDue({ id: b.id, rows: pays.map((p) => ({ installment: p.installment, amount: Number(p.amount), dueDate: String(p.dueDate).slice(0, 10), paid: p.status === "PAID" || p.status === "RECEIVED" || Boolean(p.paidDate) })) }); }}>Editar vencimentos</Button>}
                    {b.status !== "CANCELLED" && <Button size="small" variant="outlined" disabled={busy} onClick={() => void budgetPdf(b, "share")}>Enviar PDF</Button>}
                    {b.status !== "CANCELLED" && <Button size="small" variant="outlined" disabled={busy} onClick={() => void budgetPdf(b, "download")}>Baixar PDF</Button>}
                    {b.status !== "CANCELLED" && <Button size="small" variant="outlined" disabled={busy} onClick={() => void budgetPdf(b, "print")}>Imprimir</Button>}
                    {b.status !== "CANCELLED" && <Button size="small" disabled={busy} onClick={() => void generateContract(b)}>Gerar contrato</Button>}
                    {b.status !== "CANCELLED" && <Button size="small" color="error" disabled={busy} onClick={() => { if (window.confirm("Cancelar este orçamento?")) void run(() => cancelBudget(b.id), "Orçamento cancelado."); }}>Cancelar</Button>}
                    <Button size="small" color="error" variant="outlined" disabled={busy} onClick={() => { if (window.confirm("Excluir este orçamento definitivamente? As parcelas em aberto geradas por ele também serão removidas.")) void run(() => deleteBudget(b.id), "Orçamento excluído."); }}>Excluir</Button>
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </>
      )}

      <Dialog open={open} onClose={() => { if (!busy) setOpen(false); }} maxWidth="md" fullWidth>
        <DialogTitle>Novo procedimento</DialogTitle>
        <DialogContent dividers>
          {topProcs.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 800, mb: 0.5 }}>Mais usados</Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.7 }}>
                {topProcs.map((p) => <Chip key={p.id} size="small" clickable label={`${p.name}${p.defaultValue ? ` • ${money(p.defaultValue)}` : ""}`} onClick={() => pickProcedure(p.name)} />)}
              </Box>
            </Box>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" }, gap: 2 }}>
            <ProcedurePicker required label="Procedimento" placeholder="Digite ou escolha da lista" value={form.procedure} onChange={(name) => pickProcedure(name)} />
            <TextField label="Dente (FDI)" value={form.tooth} onChange={(e) => setForm({ ...form, tooth: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
            <TextField label={"Região"} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
            <TextField select label="Fase do tratamento" value={phaseOf(form.phase).id} onChange={(e) => setForm({ ...form, phase: e.target.value })}>{TREATMENT_PHASES.map((p) => <MenuItem key={p.id} value={p.id}><Box component="span" sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: p.color, display: "inline-block", mr: 1 }} />{p.title}</MenuItem>)}</TextField>
            <TextField select label="Prioridade" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {Object.entries(PRIORITY).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
            </TextField>
            <TextField label="Especialidade" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
            <TextField label="Profissional" value={form.professionalName} onChange={(e) => setForm({ ...form, professionalName: e.target.value })} />
            <TextField type="number" label={"Duração (min)"} value={form.estimatedMinutes} onChange={(e) => setForm({ ...form, estimatedMinutes: Number(e.target.value) })} />
            <TextField label="Valor (R$)" placeholder="Ex.: 1.250,90" value={form.unitValue} onChange={(e) => setForm({ ...form, unitValue: e.target.value.replace(/[^\d.,]/g, "") })} onBlur={() => setForm((f) => ({ ...f, unitValue: formatBRL(f.unitValue) }))} slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">R$</InputAdornment> } }} />
          </Box>
          <FormControlLabel sx={{ mt: 1 }} control={<Checkbox size="small" checked={saveValue} onChange={(e) => setSaveValue(e.target.checked)} />} label="Guardar este valor como o valor padrão deste procedimento" />
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" disabled={busy || !patientId || !form.procedure.trim()} onClick={() => void saveItem()}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={budgetOpen} onClose={() => { if (!busy) setBudgetOpen(false); }} maxWidth="md" fullWidth>
        <DialogTitle>{"Gerar orçamento"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          <Typography sx={{ fontWeight: 800 }}>O que será orçado?</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
            {BUDGET_SCOPES.map((o) => {
              const alt = alternatives.find((a) => a.scope === o.id);
              const active = scope === o.id;
              return (
                <Paper key={o.id} variant="outlined" role="button" tabIndex={0} onClick={() => chooseScope(o.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chooseScope(o.id); } }}
                  sx={{ p: 1.5, cursor: "pointer", borderWidth: 2, borderColor: active ? "primary.main" : "divider", bgcolor: active ? "action.selected" : "background.paper" }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "center" }}>
                    <Typography sx={{ fontWeight: 800 }}>{o.title}</Typography>
                    {o.id === "FULL" && <Chip size="small" color="success" label="Recomendado" />}
                  </Box>
                  <Typography variant="body2" color="text.secondary">{o.hint}</Typography>
                  <Typography sx={{ fontWeight: 900, mt: 0.5 }}>{alt ? `${money(alt.total)} • ${alt.count} procedimento(s)` : "Escolha os procedimentos"}</Typography>
                </Paper>
              );
            })}
          </Box>
          {limited && (
            <>
              {scope === "COMPLAINT" && patient?.mainComplaint && <Alert severity="info">{`Queixa principal: ${patient.mainComplaint}`}</Alert>}
              <Typography variant="body2" color="text.secondary">{scope === "SINGLE" ? "Marque o serviço escolhido pelo paciente." : "Marque os procedimentos que entram neste orçamento."}</Typography>
              <Box sx={{ display: "grid", gap: 0.5, maxHeight: 220, overflow: "auto" }}>
                {activeItems.map((i) => (
                  <Box key={i.id} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Checkbox size="small" checked={picked.includes(i.id)} onChange={() => togglePick(i.id)} />
                    <Typography variant="body2" sx={{ flex: 1 }}>{`${i.procedure}${i.tooth ? ` (dente ${i.tooth})` : ""}`}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{money(Number(((i.planningData || {}) as Planning).unitValue || 0))}</Typography>
                  </Box>
                ))}
              </Box>
              <Alert severity="warning">
                {RECOMMENDATION_NOTICE}
                <Box sx={{ display: "flex", alignItems: "center", mt: 0.5 }}>
                  <Checkbox size="small" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  <Typography variant="body2">O paciente foi informado e está ciente.</Typography>
                </Box>
              </Alert>
            </>
          )}
          {phasesInBudget.length > 0 && (
            <Box sx={{ display: "grid", gap: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>Observação de cada fase (sai no PDF)</Typography>
              {phasesInBudget.map((ph) => (
                <TextField key={ph.id} size="small" multiline minRows={1} label={`${ph.title} — observação`} value={phaseNotes[ph.id] || ""}
                  onChange={(e) => setPhaseNotes((n) => ({ ...n, [ph.id]: e.target.value }))}
                  slotProps={{ input: { startAdornment: <Box component="span" sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: ph.color, mr: 1, flexShrink: 0 }} /> } }} />
              ))}
            </Box>
          )}
          <ProofChoice value={proof} onChange={setProof} amount={finalTotal} />
          <Typography>{`Soma dos procedimentos orçados: ${money(budgetTotal)}`}</Typography>
          {budgetTotal <= 0 && <Alert severity="warning">{"Informe o valor dos procedimentos para gerar o orçamento."}</Alert>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
            <TextField label="Desconto (%)" value={discMode === "pct" ? terms.discountPercent : (discount ? String(discount).replace(".", ",") : "")} onChange={(e) => { setDiscMode("pct"); setTerms({ ...terms, discountPercent: e.target.value.replace(/[^\d.,]/g, ""), discountValue: "" }); }} helperText={discMode === "pct" && discount > 0 ? `= ${money(discountInMoney)} de desconto` : undefined} slotProps={{ htmlInput: { inputMode: "decimal" } }} />
            <TextField label="Desconto (R$)" placeholder="0,00" value={discMode === "val" ? terms.discountValue : (discountInMoney ? formatBRL(String(discountInMoney).replace(".", ",")) : "")} onChange={(e) => { setDiscMode("val"); setTerms({ ...terms, discountValue: e.target.value.replace(/[^\d.,]/g, ""), discountPercent: "0" }); }} onBlur={() => discMode === "val" && setTerms((t) => ({ ...t, discountValue: formatBRL(t.discountValue) }))} helperText={discMode === "val" && discount > 0 ? `= ${String(discount).replace(".", ",")}% do total` : "Use este campo se o desconto for um valor fechado"} slotProps={{ htmlInput: { inputMode: "decimal" } }} />
            <TextField label="Entrada (R$)" placeholder="0,00" value={terms.entryAmount} onChange={(e) => setTerms({ ...terms, entryAmount: e.target.value.replace(/[^\d.,]/g, "") })} onBlur={() => setTerms((t) => ({ ...t, entryAmount: formatBRL(t.entryAmount) }))} slotProps={{ htmlInput: { inputMode: "decimal" }, input: { startAdornment: <InputAdornment position="start">R$</InputAdornment> } }} />
            <TextField select label="Parcelas" value={terms.installments} onChange={(e) => setTerms({ ...terms, installments: e.target.value })}>
              {Array.from({ length: 30 }, (_, k) => String(k + 1)).map((n) => <MenuItem key={n} value={n}>{`${n}x`}</MenuItem>)}
            </TextField>
            <TextField select label="Forma de pagamento" value={terms.paymentMethod} onChange={(e) => setTerms({ ...terms, paymentMethod: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
            <TextField select label="Validade" value={terms.validDays} onChange={(e) => setTerms({ ...terms, validDays: e.target.value })}>
              {["7", "15", "30", "60", "90"].map((d) => <MenuItem key={d} value={d}>{`${d} dias`}</MenuItem>)}
            </TextField>
          </Box>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 800 }}>{`Total: ${money(finalTotal)}`}</Typography>
            <Typography variant="body2">{`Entrada: ${money(entry)} • Saldo: ${installments}x de ${money(installmentValue)}`}</Typography>
          </Paper>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setBudgetOpen(false)}>Cancelar</Button>
          <Button variant="contained" disabled={busy || !canCreate || !proof} onClick={() => void createProposal()}>{busy ? "Gerando..." : !proof ? "Escolha o comprovante" : "Gerar orçamento"}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(dueFor)} onClose={() => setDueFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Vencimento das parcelas</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Escolha a data que o paciente combinou. As demais parcelas vencem no mesmo dia dos meses seguintes.</Typography>
          {Number((dueFor as BudgetExtra | null)?.entryAmount || 0) > 0 && (
            <TextField fullWidth type="date" label="Vencimento da entrada" value={entryDue} onChange={(e) => setEntryDue(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ mb: 2 }} />
          )}
          <TextField fullWidth type="date" label="Vencimento da 1ª parcela" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          {issuerOpts.length > 0 && <TextField select fullWidth label="Para quem é o faturamento (empresa da nota / recibo)" value={issuer} onChange={(e) => setIssuer(e.target.value)} sx={{ mt: 2 }}>{issuerOpts.map((o) => <MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>)}</TextField>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDueFor(null)}>Cancelar</Button>
          <Button variant="contained" color="success" disabled={!firstDue || busy} onClick={() => { const b = dueFor as BudgetExtra; setDueFor(null); void approveAndPrepare(b, { firstDueDate: firstDue, entryDueDate: entryDue || undefined, issuerEntity: issuerOpts.length ? issuer : undefined }); }}>Aprovar orçamento</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(editDue)} onClose={() => setEditDue(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Editar vencimentos</DialogTitle>
        <DialogContent>
          {editDue?.rows.map((r, idx) => (
            <Box key={r.installment} sx={{ display: "flex", gap: 1.5, alignItems: "center", mt: 1.5 }}>
              <Typography sx={{ minWidth: 90, fontWeight: 700 }}>{r.installment === 0 ? "Entrada" : `Parcela ${r.installment}`}</Typography>
              <TextField size="small" type="date" value={r.dueDate} disabled={r.paid} onChange={(e) => setEditDue({ ...editDue, rows: editDue.rows.map((x, j) => (j === idx ? { ...x, dueDate: e.target.value } : x)) })} slotProps={{ inputLabel: { shrink: true } }} helperText={r.paid ? "Já recebida" : undefined} />
            </Box>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDue(null)}>Cancelar</Button>
          <Button variant="contained" disabled={busy || !editDue?.rows.every((r) => r.dueDate)} onClick={() => { const e = editDue!; setEditDue(null); void run(async () => { await updateBudgetDueDates(e.id, e.rows.filter((r) => !r.paid).map((r) => ({ installment: r.installment, dueDate: r.dueDate }))); }, "Vencimentos atualizados."); }}>Salvar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}