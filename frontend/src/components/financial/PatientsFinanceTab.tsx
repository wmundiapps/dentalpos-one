import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, TextField, Typography } from "@mui/material";
import AssessmentIcon from "@mui/icons-material/Assessment";
import { loadFinancialEntries, type FinancialEntry } from "../../services/FinancialApi";
import { loadBackendPatients, type BackendPatient } from "../../services/PatientApi";
import { loadBrandKit } from "../../services/BrandKitApi";
import { KIT_CSS, letterhead } from "../../utils/brandKit/templates";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const ymd = (iso: string) => { if (!iso) return ""; if (/T00:00:00(\.000)?Z$/.test(iso)) return iso.slice(0, 10); return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); };
const todayBR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const brDate = (iso: string) => { const y = ymd(iso); return y ? `${y.slice(8, 10)}/${y.slice(5, 7)}/${y.slice(0, 4)}` : "—"; };
const imported = (e: FinancialEntry) => ["CLINICORP", "IMPORTACAO"].includes(String(e.origin || ""));
const addMonths = (d: string, n: number) => { const [y, m, day] = d.split("-").map(Number); const dt = new Date(y, m - 1 + n, day); return dt.toLocaleDateString("sv-SE"); };

type Sit = "VENCIDA" | "ABERTA" | "AVENCER" | "PAGA";
const sitOf = (e: FinancialEntry): Sit => {
  if (e.status === "PAID") return "PAGA";
  if (ymd(e.dueDate) < todayBR()) return "VENCIDA"; // vencida pela data, inclusive as importadas do Clinicorp (aparecem marcadas como Clinicorp)
  return "AVENCER";
};
const sitLabel: Record<Sit, string> = { VENCIDA: "Vencida", ABERTA: "Em aberto", AVENCER: "A vencer", PAGA: "Paga" };
const sitColor = (s: Sit): "error" | "warning" | "success" | "info" => (s === "VENCIDA" ? "error" : s === "PAGA" ? "success" : s === "AVENCER" ? "info" : "warning");

function periodRange(p: string, from: string, to: string): { from: string; to: string } {
  const t = todayBR();
  if (p === "TUDO") return { from: "", to: "" };
  if (p === "MES") return { from: t.slice(0, 7) + "-01", to: addMonths(t.slice(0, 7) + "-01", 1) };
  if (p === "3M") return { from: addMonths(t, -3), to: "" };
  if (p === "6M") return { from: addMonths(t, -6), to: "" };
  if (p === "1A") return { from: addMonths(t, -12), to: "" };
  return { from, to };
}

export default function PatientsFinanceTab() {
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [openId, setOpenId] = useState("");
  const [repOpen, setRepOpen] = useState(false);
  const [sits, setSits] = useState<string>("ABERTA");
  const [period, setPeriod] = useState("TUDO");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [withImported, setWithImported] = useState("SIM");

  useEffect(() => {
    (async () => {
      try {
        const [e, p] = await Promise.all([loadFinancialEntries(), loadBackendPatients().catch(() => [] as BackendPatient[])]);
        setEntries(e.filter((x) => x.type === "INCOME" && x.status !== "CANCELLED"));
        setPatients(p);
      } catch (err) { setError(err instanceof Error ? err.message : "Erro ao carregar."); }
      finally { setLoading(false); }
    })();
  }, []);

  const nameOf = useMemo(() => { const m = new Map(patients.map((p) => [p.id, p.fullName])); return (e: FinancialEntry) => (e.patientId && m.get(e.patientId)) || e.personName || "—"; }, [patients]);

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; rows: FinancialEntry[] }>();
    for (const e of entries) {
      if (!e.patientId) continue;
      const g = map.get(e.patientId) || { key: e.patientId, name: nameOf(e), rows: [] };
      g.rows.push(e); map.set(e.patientId, g);
    }
    return [...map.values()].map((g) => {
      const open = g.rows.filter((r) => r.status !== "PAID");
      const overdue = open.filter((r) => sitOf(r) === "VENCIDA");
      return { ...g, open: open.reduce((a, r) => a + r.amount, 0), overdue: overdue.reduce((a, r) => a + r.amount, 0), paid: g.rows.filter((r) => r.status === "PAID").reduce((a, r) => a + r.amount, 0), nOverdue: overdue.length };
    }).filter((g) => (!onlyOpen || g.open > 0) && (!search || g.name.toLowerCase().includes(search.toLowerCase())))
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open || a.name.localeCompare(b.name));
  }, [entries, nameOf, search, onlyOpen]);

  const totals = useMemo(() => ({ open: groups.reduce((a, g) => a + g.open, 0), overdue: groups.reduce((a, g) => a + g.overdue, 0), n: groups.length }), [groups]);

  const buildRows = () => {
    const r = periodRange(period, from, to);
    const only = search.trim() ? new Set(groups.map((g) => g.key)) : null;
    const want = sits.split(",");
    return entries.filter((e) => {
      if (!e.patientId) return false;
      if (only && !only.has(e.patientId)) return false;
      if (withImported === "NAO" && imported(e)) return false;
      const s = sitOf(e);
      const ok = want.includes("TODAS") || (want.includes("ABERTA") ? s !== "PAGA" : false) || want.includes(s);
      if (!ok) return false;
      const d = ymd(e.dueDate);
      return (!r.from || d >= r.from) && (!r.to || d <= r.to);
    });
  };
  const preview = useMemo(() => buildRows(), [entries, sits, period, from, to, withImported, search, groups]); // eslint-disable-line react-hooks/exhaustive-deps

  const csv = () => {
    const rows = buildRows().sort((a, b) => nameOf(a).localeCompare(nameOf(b)) || ymd(a.dueDate).localeCompare(ymd(b.dueDate)));
    const lines = [["Paciente", "Descrição", "Parcela", "Vencimento", "Valor", "Situação", "Origem"].join(";")].concat(rows.map((e) => [nameOf(e), e.description, e.installment ? `${e.installment}/${e.installments || ""}` : "", brDate(e.dueDate), String(e.amount).replace(".", ","), sitLabel[sitOf(e)], e.origin || ""].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `financeiro-pacientes-${todayBR()}.csv`; a.click();
  };

  const print = async () => {
    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w) return;
    w.document.write('<p style="font-family:Arial;padding:40px">Preparando relatório…</p>');
    let head = "";
    try {
      const r = await loadBrandKit(); const c = r.clinic; const k = r.kit || {};
      const kc = { name: c.displayName || c.name, tagline: k.tagline || "", logo: c.logo || "", color: c.primaryColor || "#1565C0", rtName: k.rtName || "", rtCro: k.rtCro || "", cnpj: c.cnpj || "", phone: (c as any).phone || "", email: (c as any).email || "", address: (c as any).address || "", city: (c as any).city || "" };
      head = `<div class="bkit"><div style="--b:${esc(kc.color)}">${letterhead(kc as any)}</div></div>`;
    } catch { /* sem identidade */ }
    const rows = buildRows();
    const byP = new Map<string, FinancialEntry[]>();
    rows.forEach((e) => { const k = e.patientId as string; byP.set(k, [...(byP.get(k) || []), e]); });
    const blocks = [...byP.values()].sort((a, b) => nameOf(a[0]).localeCompare(nameOf(b[0]))).map((list) => {
      list.sort((a, b) => ymd(a.dueDate).localeCompare(ymd(b.dueDate)));
      const tot = list.reduce((a, e) => a + e.amount, 0);
      return `<h3>${esc(nameOf(list[0]))} <span style="float:right">${money(tot)}</span></h3><table><tr><th>Vencimento</th><th>Descrição</th><th>Situação</th><th style="text-align:right">Valor</th></tr>${list.map((e) => `<tr><td>${brDate(e.dueDate)}</td><td>${esc(e.description)}${e.installment ? ` (${e.installment}/${e.installments || ""})` : ""}${imported(e) ? " <i>(Clinicorp)</i>" : ""}</td><td>${sitLabel[sitOf(e)]}</td><td style="text-align:right">${money(e.amount)}</td></tr>`).join("")}</table>`;
    }).join("");
    const total = rows.reduce((a, e) => a + e.amount, 0);
    const r = periodRange(period, from, to);
    const perTxt = period === "TUDO" ? "Todo o período" : `${r.from ? brDate(r.from) : "início"} a ${r.to ? brDate(r.to) : "hoje"}`;
    const sitTxt = sits.split(",").map((s) => (s === "TODAS" ? "Todas" : sitLabel[s as Sit])).join(", ");
    w.document.open();
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Financeiro dos pacientes</title><style>${KIT_CSS}
body{font-family:Arial,sans-serif;padding:24px;color:#222;font-size:12px}h2{margin:12px 0 4px}h3{margin:16px 0 4px;border-bottom:1px solid #999;padding-bottom:2px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:3px 6px;text-align:left}.noprint{margin-bottom:12px}@media print{.noprint{display:none}}</style></head><body><div class="noprint"><button onclick="window.print()">Imprimir</button></div>${head}<h2>Financeiro dos pacientes</h2><p>Situação: <b>${esc(sitTxt)}</b> · Período (vencimento): <b>${esc(perTxt)}</b> · Emitido em ${brDate(todayBR())}</p>${blocks || "<p>Nenhuma parcela encontrada para os filtros.</p>"}<h2 style="text-align:right">Total: ${money(total)} — ${byP.size} paciente(s), ${rows.length} parcela(s)</h2></body></html>`);
    w.document.close();
  };

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
        <TextField size="small" label="Buscar paciente" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 220 }} />
        <TextField select size="small" label="Mostrar" value={onlyOpen ? "A" : "T"} onChange={(e) => setOnlyOpen(e.target.value === "A")} sx={{ minWidth: 180 }}>
          <MenuItem value="A">Só com valores em aberto</MenuItem><MenuItem value="T">Todos os pacientes</MenuItem>
        </TextField>
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2">{totals.n} paciente(s) · Em aberto <b>{money(totals.open)}</b> · Vencido <b style={{ color: "#d32f2f" }}>{money(totals.overdue)}</b></Typography>
        <Button variant="contained" startIcon={<AssessmentIcon />} onClick={() => setRepOpen(true)}>Gerar relatório</Button>
      </Paper>
      {loading ? <Typography>Carregando…</Typography> : groups.length === 0 ? <Alert severity="info">Nenhum paciente encontrado.</Alert> : groups.map((g) => (
        <Paper key={g.key} variant="outlined" sx={{ mb: 1, borderRadius: 2 }}>
          <Box onClick={() => setOpenId(openId === g.key ? "" : g.key)} sx={{ p: 1.5, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", cursor: "pointer" }}>
            <Typography sx={{ fontWeight: 800, flex: 1, minWidth: 180 }}>{g.name}</Typography>
            {g.nOverdue > 0 && <Chip size="small" color="error" label={`${g.nOverdue} vencida(s): ${money(g.overdue)}`} />}
            <Chip size="small" color="warning" variant="outlined" label={`Em aberto ${money(g.open)}`} />
            <Chip size="small" color="success" variant="outlined" label={`Pago ${money(g.paid)}`} />
          </Box>
          <Collapse in={openId === g.key} unmountOnExit>
            <Box sx={{ px: 1.5, pb: 1.5 }}>
              {[...g.rows].sort((a, b) => ymd(a.dueDate).localeCompare(ymd(b.dueDate))).map((e) => (
                <Box key={e.id} sx={{ display: "flex", gap: 1, alignItems: "center", py: 0.5, borderTop: "1px solid", borderColor: "divider", flexWrap: "wrap" }}>
                  <Typography variant="body2" sx={{ width: 90 }}>{brDate(e.dueDate)}</Typography>
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 160 }}>{e.description}{e.installment ? ` (${e.installment}/${e.installments || ""})` : ""}{imported(e) ? " · Clinicorp" : ""}</Typography>
                  <Chip size="small" color={sitColor(sitOf(e))} label={sitLabel[sitOf(e)]} />
                  <Typography variant="body2" sx={{ width: 100, textAlign: "right", fontWeight: 700 }}>{money(e.amount)}</Typography>
                </Box>
              ))}
            </Box>
          </Collapse>
        </Paper>
      ))}
      <Dialog open={repOpen} onClose={() => setRepOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Relatório financeiro dos pacientes</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          <TextField select label="Situação" value={sits} onChange={(e) => setSits(e.target.value)}>
            <MenuItem value="VENCIDA">Vencidas</MenuItem>
            <MenuItem value="ABERTA">Em aberto (vencidas + a vencer)</MenuItem>
            <MenuItem value="AVENCER">A vencer</MenuItem>
            <MenuItem value="PAGA">Pagas</MenuItem>
            <MenuItem value="TODAS">Todas</MenuItem>
          </TextField>
          <TextField select label="Período (pelo vencimento)" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <MenuItem value="TUDO">Todo o período</MenuItem>
            <MenuItem value="MES">Este mês</MenuItem>
            <MenuItem value="3M">Últimos 3 meses</MenuItem>
            <MenuItem value="6M">Últimos 6 meses</MenuItem>
            <MenuItem value="1A">Último ano</MenuItem>
            <MenuItem value="CUSTOM">Por período (de/até)</MenuItem>
          </TextField>
          {period === "CUSTOM" && <Box sx={{ display: "flex", gap: 1 }}>
            <TextField fullWidth type="date" label="De" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField fullWidth type="date" label="Até" value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          </Box>}
          <TextField select label="Parcelas importadas do Clinicorp" value={withImported} onChange={(e) => setWithImported(e.target.value)}>
            <MenuItem value="SIM">Incluir (marcadas como Clinicorp)</MenuItem>
            <MenuItem value="NAO">Não incluir</MenuItem>
          </TextField>
          {search.trim() && <Alert severity="info" icon={false}>Relatório só dos pacientes filtrados na busca: <b>{search.trim()}</b> ({groups.length}). Limpe a busca para incluir todos.</Alert>}
          <Alert severity={preview.length ? "info" : "warning"}>{preview.length === 0 ? "Nenhuma parcela com estes filtros. Tente \"Em aberto\" ou \"Todas\" e período \"Todo o período\". " : ""}{preview.length} parcela(s), {new Set(preview.map((e) => e.patientId)).size} paciente(s), total {money(preview.reduce((a, e) => a + e.amount, 0))}</Alert>
        </DialogContent>
        <DialogActions><Button onClick={() => setRepOpen(false)}>Fechar</Button><Button onClick={csv}>Baixar planilha</Button><Button variant="contained" onClick={() => void print()}>Imprimir / PDF</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
