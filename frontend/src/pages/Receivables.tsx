import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper,
  MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, useMediaQuery, Typography,
} from "@mui/material";
import { useNavigate, useSearchParams } from "react-router-dom";
import SearchIcon from "@mui/icons-material/Search";
import { loadFinancialEntries, type FinancialEntry } from "../services/FinancialApi";
import SettlementRequestDialog from "../components/SettlementRequestDialog";
import { SettlementApi } from "../services/SettlementApi";
import { loadBackendAppointments, loadBackendDoctors, type BackendDoctor } from "../services/AppointmentApi";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const ymd = (iso: string) => {
  if (!iso) return "";
  if (/T00:00:00(\.000)?Z$/.test(iso)) return iso.slice(0, 10);
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
};
const todayBR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const brDate = (iso: string) => { const y = ymd(iso); return y ? `${y.slice(8, 10)}/${y.slice(5, 7)}/${y.slice(0, 4)}` : "—"; };

type Situation = "Pago" | "Atrasada" | "A vencer" | "Sem registro";
const situation = (e: FinancialEntry): Situation => {
  // Pago de verdade = tem forma de pagamento, comprovante ou foi baixa automática. Pago sem nenhum registro de onde o dinheiro entrou não conta como recebido.
  if (e.status === "PAID") return e.paymentMethod || e.paymentReceipt || e.settledByName ? "Pago" : "Sem registro";
  return ymd(e.dueDate) < todayBR() ? "Atrasada" : "A vencer";
};
const color = (s: Situation): "success" | "error" | "warning" => (s === "Pago" ? "success" : s === "Atrasada" || s === "Sem registro" ? "error" : "warning");
const parcel = (e: FinancialEntry) => (e.installment && e.installments ? `${e.installment}/${e.installments}` : "1/1");
const key = (e: FinancialEntry) => e.patientId || `nome:${e.personName}`;

interface PatientSummary {
  key: string; name: string; patientId?: string | null; entries: FinancialEntry[];
  toPay: number; paid: number; late: number; toPayTotal: number; lateTotal: number; paidTotal: number; nextDue: string;
}

export default function Receivables() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = params.get("situacao");
  const initial: "Todas" | Situation = mode === "atrasados" ? "Atrasada" : mode === "todas" ? "Todas" : mode === "pagas" ? "Pago" : "A vencer";
  const buscaParam = params.get("busca") || "";
  const mobile = useMediaQuery("(max-width:900px)");
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const storeKey = `dentalpos.recebiveis.filtros.${mode || "avencer"}`;
  const saved = buscaParam ? null : (() => { try { return JSON.parse(sessionStorage.getItem(storeKey) || "null") as { sit: "Todas" | Situation; from: string; to: string; doc: string; q: string } | null; } catch { return null; } })();
  const [search, setSearch] = useState(buscaParam || (saved?.q ?? ""));
  const [filter, setFilter] = useState<"Todas" | Situation>(saved?.sit ?? initial);
  const [from, setFrom] = useState(saved?.from ?? "");
  const [to, setTo] = useState(saved?.to ?? "");
  const [doctorId, setDoctorId] = useState(saved?.doc ?? "");
  const [dSit, setDSit] = useState<"Todas" | Situation>(saved?.sit ?? initial);
  const [dFrom, setDFrom] = useState(saved?.from ?? "");
  const [dTo, setDTo] = useState(saved?.to ?? "");
  const [dDoc, setDDoc] = useState(saved?.doc ?? "");
  const [dSearch, setDSearch] = useState(buscaParam || (saved?.q ?? ""));
  const first = useRef(true);
  useEffect(() => { try { sessionStorage.setItem(storeKey, JSON.stringify({ sit: filter, from, to, doc: doctorId, q: search })); } catch { /* sem armazenamento */ } }, [storeKey, filter, from, to, doctorId, search]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const s2 = (() => { try { return JSON.parse(sessionStorage.getItem(storeKey) || "null"); } catch { return null; } })();
    const sit = s2?.sit ?? initial; setFilter(sit); setDSit(sit);
  }, [initial]); // eslint-disable-line react-hooks/exhaustive-deps
  const [doctors, setDoctors] = useState<BackendDoctor[]>([]);
  const [patientDoctor, setPatientDoctor] = useState<Map<string, string>>(new Map());
  const apply = () => { setFilter(dSit); setFrom(dFrom); setTo(dTo); setDoctorId(dDoc); setSearch(dSearch); };
  const clear = () => { setDSit("Todas"); setDFrom(""); setDTo(""); setDDoc(""); setDSearch(""); setFilter("Todas"); setFrom(""); setTo(""); setDoctorId(""); setSearch(""); };
  const preset = (kind: "hoje" | "mes" | "anterior" | "ano" | "tudo") => {
    const t = todayBR(); const y = Number(t.slice(0, 4)); const m = Number(t.slice(5, 7));
    const pad = (n: number) => String(n).padStart(2, "0");
    const last = (yy: number, mm: number) => new Date(yy, mm, 0).getDate();
    if (kind === "hoje") { setDFrom(t); setDTo(t); }
    else if (kind === "mes") { setDFrom(`${y}-${pad(m)}-01`); setDTo(`${y}-${pad(m)}-${pad(last(y, m))}`); }
    else if (kind === "anterior") { const yy = m === 1 ? y - 1 : y; const mm = m === 1 ? 12 : m - 1; setDFrom(`${yy}-${pad(mm)}-01`); setDTo(`${yy}-${pad(mm)}-${pad(last(yy, mm))}`); }
    else if (kind === "ano") { setDFrom(`${y}-01-01`); setDTo(`${y}-12-31`); }
    else { setDFrom(""); setDTo(""); }
  };
  const [selected, setSelected] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [baixa, setBaixa] = useState<FinancialEntry | null>(null);
  const reloadPending = () => { SettlementApi.list("PENDENTE").then((l) => setPendingIds(new Set(l.map((x) => x.financialEntryId)))).catch(() => undefined); };
  useEffect(reloadPending, []);

  useEffect(() => {
    loadFinancialEntries()
      .then((all) => setEntries(all.filter((e) => e.type === "INCOME" && e.status !== "CANCELLED")))
      .catch((e) => setError(e?.message || "Não foi possível carregar os recebíveis."))
      .finally(() => setLoading(false));
    loadBackendDoctors().then(setDoctors).catch(() => undefined);
    loadBackendAppointments().then((list) => {
      const latest = new Map<string, { at: string; doctor: string }>();
      for (const a of list) { const cur = latest.get(a.patientId); if (!cur || a.scheduledAt > cur.at) latest.set(a.patientId, { at: a.scheduledAt, doctor: a.doctorId }); }
      setPatientDoctor(new Map([...latest].map(([k, v]) => [k, v.doctor])));
    }).catch(() => undefined);
  }, []);

  const patients = useMemo(() => {
    const map = new Map<string, PatientSummary>();
    for (const e of entries) {
      const k = key(e);
      const p = map.get(k) || { key: k, name: e.personName, patientId: e.patientId, entries: [], toPay: 0, paid: 0, late: 0, toPayTotal: 0, lateTotal: 0, paidTotal: 0, nextDue: "" };
      p.entries.push(e);
      const s = situation(e);
      if (s === "Pago") { p.paid++; p.paidTotal += e.amount; }
      else if (s === "Atrasada") { p.late++; p.lateTotal += e.amount; }
      else if (s === "A vencer") { p.toPay++; p.toPayTotal += e.amount; }
      if (s === "A vencer" || s === "Atrasada") { const d = ymd(e.dueDate); if (!p.nextDue || d < p.nextDue) p.nextDue = d; }
      map.set(k, p);
    }
    return [...map.values()].sort((a, b) => b.late - a.late || a.name.localeCompare(b.name));
  }, [entries]);

  const q = search.trim().toLowerCase();
  const rows = useMemo(() => entries
    .filter((e) => (!q || e.personName.toLowerCase().includes(q)) && (filter === "Todas" || situation(e) === filter) && (!doctorId || (e.patientId && patientDoctor.get(e.patientId) === doctorId)) && (!from || ymd(e.dueDate) >= from) && (!to || ymd(e.dueDate) <= to))
    .sort((a, b) => (filter === "Pago" ? ymd(b.dueDate).localeCompare(ymd(a.dueDate)) : ymd(a.dueDate).localeCompare(ymd(b.dueDate)))), [entries, q, filter, from, to, doctorId, patientDoctor]);
  const current = patients.find((p) => p.key === selected) || null;

  const sum = (l: FinancialEntry[]) => l.reduce((t, e) => t + e.amount, 0);
  const soon = entries.filter((e) => situation(e) === "A vencer");
  const lateAll = entries.filter((e) => situation(e) === "Atrasada");
  const paidAll = entries.filter((e) => situation(e) === "Pago");
  const noTrace = entries.filter((e) => situation(e) === "Sem registro");
  const title = filter === "Atrasada" ? "Atrasados" : filter === "Todas" ? "Todas as parcelas" : filter === "Pago" ? "Parcelas pagas" : "Recebíveis (a vencer)";
  const subtitle = filter === "Atrasada" ? "Parcelas que já passaram do vencimento e não foram pagas. Não são recebíveis: são atrasadas." : filter === "A vencer" ? "Parcelas que ainda vão vencer." : "Todas as parcelas dos pacientes, de qualquer data.";

  const baixaAction = (e: FinancialEntry) => {
    const s = situation(e);
    if (s === "Pago") return null;
    if (pendingIds.has(e.id)) return <Chip size="small" variant="outlined" color="warning" label="Baixa pendente de autorização" />;
    return <Button size="small" variant="outlined" onClick={() => setBaixa(e)}>Dar baixa</Button>;
  };
  const label = (e: FinancialEntry) => { const s = situation(e); return s === "Sem registro" ? "Pago sem registro" : s; };

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 0.5 }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {subtitle} Clique no nome do paciente para ver quantas estão a vencer, pagas e atrasadas.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {noTrace.length > 0 && <Alert severity="warning" sx={{ mb: 2, borderRadius: 3 }} action={<Button color="inherit" size="small" onClick={() => { setDSit("Sem registro"); setFilter("Sem registro"); }}>Conferir</Button>}><b>{noTrace.length} parcela(s) marcadas como pagas sem registro de como e onde o dinheiro entrou</b> ({money(sum(noTrace))}). Não contam como recebidas. Confira e, se foi pago, registre a baixa com comprovante.</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5, mb: 2 }}>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">A vencer</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }}>{soon.length} • {money(sum(soon))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption" color="error.main">Atrasadas</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }} color="error.main">{lateAll.length} • {money(sum(lateAll))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption" color="success.main">Pagas</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }} color="success.main">{paidAll.length} • {money(sum(paidAll))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">Pacientes com parcelas em aberto</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }}>{patients.filter((p) => p.toPay + p.late > 0).length}</Typography></Paper>
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, mb: 2, borderRadius: 3, boxShadow: "0 2px 10px rgba(15,23,42,.06)" }}>
        <Box component="form" onSubmit={(ev) => { ev.preventDefault(); apply(); }}>
          <Typography sx={{ fontWeight: 900, mb: 1.5 }}>Filtros</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
            <TextField select size="small" label="Situação" value={dSit} onChange={(e) => setDSit(e.target.value as "Todas" | Situation)}>
              <MenuItem value="Todas">Todas (geral)</MenuItem>
              <MenuItem value="A vencer">A vencer</MenuItem>
              <MenuItem value="Atrasada">Atrasadas</MenuItem>
              <MenuItem value="Pago">Pagas</MenuItem>
              <MenuItem value="Sem registro">Pagas sem registro (conferir)</MenuItem>
            </TextField>
            <TextField select size="small" label="Profissional" value={dDoc} onChange={(e) => setDDoc(e.target.value)} helperText="Pelo profissional da última consulta do paciente">
              <MenuItem value="">Todos os profissionais</MenuItem>
              {doctors.map((d) => <MenuItem key={d.id} value={d.id}>{`${d.user.firstName} ${d.user.lastName}`.trim()}</MenuItem>)}
            </TextField>
            <TextField size="small" type="date" label="Vencimento de" slotProps={{ inputLabel: { shrink: true } }} value={dFrom} onChange={(e) => setDFrom(e.target.value)} />
            <TextField size="small" type="date" label="Vencimento até" slotProps={{ inputLabel: { shrink: true } }} value={dTo} onChange={(e) => setDTo(e.target.value)} />
          </Box>
          <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", my: 1.5 }}>
            {([["hoje", "Hoje"], ["mes", "Este mês"], ["anterior", "Mês anterior"], ["ano", "Este ano"], ["tudo", "Todo o período"]] as const).map(([k, l]) => <Chip key={k} size="small" variant="outlined" color="primary" label={l} onClick={() => preset(k)} />)}
          </Box>
          <TextField fullWidth size="small" label="Paciente" placeholder="Busque pelo nome do paciente" value={dSearch} onChange={(e) => setDSearch(e.target.value)} />
          <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
            <Button type="submit" variant="contained" startIcon={<SearchIcon />} sx={{ flex: { xs: 1, md: "none" }, minWidth: 140, fontWeight: 800 }}>Buscar</Button>
            <Button variant="outlined" onClick={clear}>Limpar</Button>
            <Button onClick={() => navigate("/financeiro?tipo=Receita")}>Abrir Contas a Receber</Button>
          </Box>
        </Box>
      </Paper>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{rows.length} parcela(s) • {money(rows.reduce((t, e) => t + e.amount, 0))}</Typography>
      {loading ? <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress /></Box> : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "auto" }}>
          {mobile ? (
            <Box>
              {rows.map((e) => { const s = situation(e); return (
                <Box key={e.id} sx={{ p: 1.5, textAlign: "left", borderBottom: "1px solid", borderColor: "divider" }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "flex-start" }}>
                    <Button size="small" sx={{ textTransform: "none", fontWeight: 800, textAlign: "left", p: 0, minWidth: 0, justifyContent: "flex-start" }} onClick={() => setSelected(key(e))}>{e.personName}</Button>
                    <Chip size="small" color={color(s)} label={label(e)} />
                  </Box>
                  <Typography variant="body2" color="text.secondary">Parcela {parcel(e)} • vence {brDate(e.dueDate)}{e.paidAt ? ` • pago ${brDate(e.paidAt)}` : ""}</Typography>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mt: 0.5 }}><Typography sx={{ fontWeight: 800 }}>{money(e.amount)}</Typography>{baixaAction(e)}</Box>
                </Box>); })}
              {!rows.length && <Typography sx={{ p: 2, textAlign: "center" }}>Nenhuma parcela encontrada.</Typography>}
            </Box>
          ) : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Paciente</TableCell><TableCell>Parcela</TableCell><TableCell>Vencimento</TableCell><TableCell align="right">Valor</TableCell><TableCell>Situação</TableCell><TableCell>Origem</TableCell><TableCell>Pagamento</TableCell><TableCell>Ação</TableCell></TableRow></TableHead>
              <TableBody>
                {rows.map((e) => { const s = situation(e); return (
                  <TableRow key={e.id} hover>
                    <TableCell><Button size="small" sx={{ textTransform: "none", fontWeight: 700, textAlign: "left" }} onClick={() => setSelected(key(e))}>{e.personName}</Button></TableCell>
                    <TableCell>{parcel(e)}</TableCell>
                    <TableCell>{brDate(e.dueDate)}</TableCell>
                    <TableCell align="right">{money(e.amount)}</TableCell>
                    <TableCell><Chip size="small" color={color(s)} label={label(e)} /></TableCell>
                    <TableCell>{e.description}</TableCell>
                    <TableCell>{e.paidAt ? brDate(e.paidAt) : ""}</TableCell>
                    <TableCell>{baixaAction(e)}</TableCell>
                  </TableRow>); })}
                {!rows.length && <TableRow><TableCell colSpan={8} align="center">Nenhuma parcela encontrada.</TableCell></TableRow>}
              </TableBody>
            </Table>
                    )}
        </Paper>
      )}
      <SettlementRequestDialog open={!!baixa} entry={baixa} onClose={() => setBaixa(null)} onDone={reloadPending} />
      <Dialog open={!!current} onClose={() => setSelected(null)} fullWidth maxWidth="sm" scroll="body">
        {current && (
          <>
            <DialogTitle sx={{ fontWeight: 900 }}>{current.name}</DialogTitle>
            <DialogContent>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, mb: 2 }}>
                <Paper variant="outlined" sx={{ p: 1.2, textAlign: "center" }}><Typography variant="caption">A vencer</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }}>{current.toPay}</Typography><Typography variant="caption">{money(current.toPayTotal)}</Typography></Paper>
                <Paper variant="outlined" sx={{ p: 1.2, textAlign: "center" }}><Typography variant="caption" color="success.main">Pagas</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }} color="success.main">{current.paid}</Typography><Typography variant="caption">{money(current.paidTotal)}</Typography></Paper>
                <Paper variant="outlined" sx={{ p: 1.2, textAlign: "center" }}><Typography variant="caption" color="error.main">Atrasadas</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }} color="error.main">{current.late}</Typography><Typography variant="caption">{money(current.lateTotal)}</Typography></Paper>
              </Box>
              <Table size="small">
                <TableHead><TableRow><TableCell>Parcela</TableCell><TableCell>Vencimento</TableCell><TableCell align="right">Valor</TableCell><TableCell>Situação</TableCell></TableRow></TableHead>
                <TableBody>
                  {[...current.entries].sort((a, b) => ymd(a.dueDate).localeCompare(ymd(b.dueDate))).map((e) => { const s = situation(e); return (
                    <TableRow key={e.id}><TableCell>{parcel(e)} {e.description ? `• ${e.description}` : ""}</TableCell><TableCell>{brDate(e.dueDate)}</TableCell><TableCell align="right">{money(e.amount)}</TableCell><TableCell><Chip size="small" color={color(s)} label={s === "Pago" && e.paidAt ? `Pago ${brDate(e.paidAt)}` : label(e)} /> {baixaAction(e)}</TableCell></TableRow>); })}
                </TableBody>
              </Table>
            </DialogContent>
            <DialogActions>
              {current.patientId && <Button onClick={() => navigate(`/pacientes/${current.patientId}`)}>Abrir ficha do paciente</Button>}
              <Button onClick={() => setSelected(null)}>Fechar</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
