import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { listBudgets, sendBudgetEmail, type BudgetRow } from "../services/BudgetApi";
import { DentalChartService } from "../services/DentalChartService";
import { getTreatmentPlan, type TreatmentPlanItem } from "../services/TreatmentPlanApi";
import { loadBackendPatients, type BackendPatient } from "../services/PatientApi";
import { SalesApi, type WhatsRow } from "../services/PricingApi";
import { Sales5787Api } from "../services/Sales5787Api";
import { buildBudgetPdf, downloadBlob, printPdf } from "../utils/budgetPdf";
import { scopeTitle } from "../utils/budgetScope";
import { readSessionUser } from "../services/DemoAccess";
import { money } from "../utils/money";

type Row = BudgetRow & { optionsJson?: { treatmentItemIds?: string[]; scope?: string; priceItems?: Array<{ name: string }>; followUp?: { sent?: Array<{ n: number; at: string; ch: string[] }>; stopped?: boolean; stopReason?: string } } | null; createdAt?: string };
const STATUS: Record<string, string> = { PENDING: "Em aberto", APPROVED: "Aprovado", CANCELLED: "Cancelado", REJECTED: "Recusado", EXPIRED: "Vencido" };
const COLOR: Record<string, "warning" | "success" | "default" | "error"> = { PENDING: "warning", APPROVED: "success", CANCELLED: "default", REJECTED: "error", EXPIRED: "default" };
const dmy = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

// Seção própria dos orçamentos/planos salvos: lista da clínica inteira, PDF, envio ao paciente e ligação com o CRM.
export default function SavedBudgets() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [status, setStatus] = useState("PENDING");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [queue, setQueue] = useState<WhatsRow[]>([]);
  const loadQueue = () => SalesApi.whatsapp().then((r) => setQueue(r.rows)).catch(() => undefined);

  useEffect(() => {
    void loadQueue();
    listBudgets().then((r) => setRows(r as Row[])).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar os orçamentos."));
    loadBackendPatients().then(setPatients).catch(() => undefined);
  }, []);

  const patientOf = (b: Row) => patients.find((p) => p.id === b.patientId);
  // Busca por palavra-chave: paciente, procedimento, descrição, data (dd/mm/aaaa ou mês), valor, forma de pagamento e situação.
  const haystack = (b: Row) => {
    const d = new Date(b.createdAt || b.validUntil);
    const dates = [dmy(b.createdAt || b.validUntil), d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }), dmy(b.validUntil)];
    return [b.patient?.fullName || patientOf(b)?.fullName || "", b.description, ...(b.optionsJson?.priceItems || []).map((i) => i.name), ...dates, String(b.totalAmount), money(Number(b.totalAmount || 0)), STATUS[b.status] || b.status, (b as any).paymentMethod || "", `${b.installments}x`]
      .join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };
  const shown = useMemo(() => {
    const terms = q.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).filter(Boolean);
    return rows
      .filter((b) => status === "ALL" || b.status === status)
      .filter((b) => { if (!terms.length) return true; const h = haystack(b); return terms.every((t) => h.includes(t)); })
      .sort((a, c) => String(c.createdAt || c.validUntil).localeCompare(String(a.createdAt || a.validUntil)));
  }, [rows, status, q, patients]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = shown.reduce((s, b) => s + Number(b.totalAmount || 0), 0);

  async function pdf(b: Row): Promise<{ blob: Blob; fileName: string }> {
    const plan = await getTreatmentPlan(b.patientId);
    const ids = b.optionsJson?.treatmentItemIds || [];
    const items: TreatmentPlanItem[] = ids.length ? plan.items.filter((i) => ids.includes(i.id)) : plan.items.filter((i) => i.status !== "CANCELLED");
    const user = readSessionUser();
    const clinicName = user?.clinic?.displayName || user?.clinic?.name || "Clínica odontológica";
    // Odontograma colorido pela condição de cada dente (se a ficha clínica não abrir, o PDF sai sem ele).
    const [chart, findings] = await Promise.all([DentalChartService.chart(b.patientId).catch(() => null), DentalChartService.findings().catch(() => [])]);
    const colors = Object.fromEntries(findings.filter((f) => f.color).map((f) => [f.code, f.color as string]));
    return buildBudgetPdf({ budget: b, patient: patientOf(b), items, clinicName, odontogram: chart ? { entries: chart.entries, colors } : undefined, professionalName: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "" });
  }
  async function act(b: Row, kind: "download" | "print" | "whatsapp" | "email" | "crm") {
    setBusy(`${b.id}:${kind}`); setError(""); setNotice("");
    const pre = kind === "print" ? window.open("", "_blank") : null;
    try {
      const p = patientOf(b);
      const name = b.patient?.fullName || p?.fullName || "Paciente";
      if (kind === "crm") {
        const leads = await Sales5787Api.leads();
        const tag = `Orçamento ${b.id}`;
        const existing = leads.find((l) => (l.notes || "").includes(tag));
        const input = { name, phone: p?.phone || "", email: p?.email || "", source: "Orçamento salvo", stage: b.status === "APPROVED" ? "WON" : "BUDGET", estimatedValue: Number(b.totalAmount || 0), notes: `${tag} • ${b.description} • ${money(Number(b.totalAmount || 0))}` };
        if (existing) await Sales5787Api.updateLead(existing.id, { stage: input.stage, estimatedValue: input.estimatedValue });
        else await Sales5787Api.createLead(input);
        setNotice(existing ? "Negociação do CRM atualizada." : "Orçamento enviado ao CRM (etapa Orçamento).");
        return;
      }
      const { blob, fileName } = await pdf(b);
      if (kind === "print") printPdf(blob, pre);
      else {
        if (!(kind === "email" && p?.email)) downloadBlob(blob, fileName);
        const msg = `Olá, ${name.split(" ")[0]}! Segue o orçamento do seu tratamento (${money(Number(b.totalAmount || 0))}), válido até ${dmy(b.validUntil)}. Qualquer dúvida estou à disposição.`;
        if (kind === "whatsapp") {
          const phone = (p?.phone || "").replace(/\D/g, "");
          window.open(`https://wa.me/${phone.length <= 11 ? `55${phone}` : phone}?text=${encodeURIComponent(msg)}`, "_blank");
          setNotice("PDF baixado. Anexe o arquivo na conversa do WhatsApp que abriu.");
        } else if (kind === "email" && p?.email) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          const r = await sendBudgetEmail(b.id, { pdfBase64: btoa(bin), fileName });
          setNotice(`Orçamento enviado por e-mail para ${r.to}, com o PDF anexado.`);
        } else if (kind === "email") {
          window.location.href = `mailto:${p?.email || ""}?subject=${encodeURIComponent("Orçamento do seu tratamento")}&body=${encodeURIComponent(msg)}`;
          setNotice("O paciente não tem e-mail cadastrado. O PDF foi baixado; anexe no e-mail que abriu.");
        } else setNotice("PDF do orçamento baixado.");
      }
    } catch (e) {
      pre?.close();
      setError(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally { setBusy(""); }
  }

  return (
    <Box>
      <PageHeader title="Orçamentos salvos" description="Todos os orçamentos e planos de tratamento da clínica, com PDF, envio ao paciente e ligação com o CRM. Os orçamentos em aberto ficam aqui até serem aprovados." actionLabel="Novo orçamento" onAction={() => navigate("/tabela-precos")} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
        <TextField size="small" select label="Situação" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 160 }}>
          <MenuItem value="ALL">Todos</MenuItem>
          {Object.entries(STATUS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Buscar (nome, procedimento, data, valor...)" value={q} onChange={(e) => setQ(e.target.value)} sx={{ minWidth: 320 }} />
        <Typography sx={{ ml: "auto", fontWeight: 800 }}>{shown.length} orçamento(s) • {money(total)}</Typography>
      </Paper>
      {queue.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderColor: "success.main" }}>
          <Typography sx={{ fontWeight: 900 }}>WhatsApp de hoje: {queue.length} paciente(s) com orçamento para lembrar</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>A mensagem já vem pronta. Clique em Abrir, envie e depois em Enviado para não repetir.</Typography>
          {queue.map((w) => (
            <Box key={w.budgetId} sx={{ display: "flex", gap: 1, alignItems: "center", py: 0.4, flexWrap: "wrap" }}>
              <Typography sx={{ minWidth: 220, fontWeight: 700 }}>{w.name}</Typography>
              <Chip size="small" label={w.step === 1 ? "Valores + convite" : w.step === 2 ? "Reforço" : `Aviso ${w.step}`} />
              <Typography variant="body2">{money(w.total)}</Typography>
              <Button size="small" variant="outlined" color="success" component="a" href={w.link} target="_blank" rel="noreferrer">Abrir WhatsApp</Button>
              <Button size="small" onClick={() => void SalesApi.whatsappDone(w.budgetId).then(() => { void loadQueue(); listBudgets().then((r) => setRows(r as Row[])); })}>Enviado</Button>
            </Box>
          ))}
        </Paper>
      )}
      {shown.length === 0 && !error && <Alert severity="info">Nenhum orçamento nesta situação.</Alert>}
      {shown.map((b) => {
        const name = b.patient?.fullName || patientOf(b)?.fullName || "Paciente";
        const is = (k: string) => busy === `${b.id}:${k}`;
        return (
          <Paper key={b.id} variant="outlined" sx={{ p: 2, mb: 1.2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900 }}>{name}</Typography>
                <Typography variant="body2" color="text.secondary">{b.description}</Typography>
                <Box sx={{ display: "flex", gap: 0.7, mt: 0.7, flexWrap: "wrap" }}>
                  <Chip size="small" color={COLOR[b.status] || "default"} label={STATUS[b.status] || b.status} />
                  <Chip size="small" variant="outlined" label={scopeTitle(b.optionsJson?.scope)} />
                  <Chip size="small" variant="outlined" label={`${b.installments}x de ${money(b.installmentValue)}`} />
                  <Chip size="small" variant="outlined" label={`Válido até ${dmy(b.validUntil)}`} />
                  {b.status === "PENDING" && (b.optionsJson?.followUp?.stopped
                    ? <Chip size="small" color="default" label="Avisos pausados" />
                    : <Chip size="small" color="info" variant="outlined" label={`Avisos enviados: ${b.optionsJson?.followUp?.sent?.length || 0}`} />)}
                </Box>
              </Box>
              <Typography sx={{ fontWeight: 900, fontSize: 22 }}>{money(Number(b.totalAmount || 0))}</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
              <Button size="small" variant="contained" disabled={!!busy} onClick={() => navigate(`/orcamentos-tratamentos?patientId=${encodeURIComponent(b.patientId)}`)}>Abrir plano</Button>
              <Button size="small" variant="outlined" disabled={!!busy} onClick={() => void act(b, "download")}>{is("download") ? "Gerando…" : "PDF"}</Button>
              <Button size="small" variant="outlined" disabled={!!busy} onClick={() => void act(b, "print")}>Imprimir</Button>
              <Button size="small" variant="outlined" color="success" disabled={!!busy} onClick={() => void act(b, "whatsapp")}>WhatsApp</Button>
              <Button size="small" variant="outlined" disabled={!!busy} onClick={() => void act(b, "email")}>E-mail</Button>
              <Button size="small" variant="outlined" color="secondary" disabled={!!busy} onClick={() => void act(b, "crm")}>{is("crm") ? "Enviando…" : "Mandar para o CRM"}</Button>
              {b.status === "PENDING" && <Button size="small" color="inherit" onClick={() => void SalesApi.followStop(b.id, !b.optionsJson?.followUp?.stopped).then(() => listBudgets().then((r) => setRows(r as Row[])))}>{b.optionsJson?.followUp?.stopped ? "Retomar avisos" : "Pausar avisos"}</Button>}
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}
