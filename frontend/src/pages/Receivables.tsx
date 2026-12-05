import { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, useMediaQuery, Typography,
} from "@mui/material";
import { useNavigate, useSearchParams } from "react-router-dom";
import { loadFinancialEntries, type FinancialEntry } from "../services/FinancialApi";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const ymd = (iso: string) => {
  if (!iso) return "";
  if (/T00:00:00(\.000)?Z$/.test(iso)) return iso.slice(0, 10);
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
};
const todayBR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const brDate = (iso: string) => { const y = ymd(iso); return y ? `${y.slice(8, 10)}/${y.slice(5, 7)}/${y.slice(0, 4)}` : "—"; };

type Situation = "Pago" | "Atrasada" | "A vencer";
const situation = (e: FinancialEntry): Situation => {
  if (e.status === "PAID") return "Pago";
  return ymd(e.dueDate) < todayBR() ? "Atrasada" : "A vencer";
};
const color = (s: Situation): "success" | "error" | "warning" => (s === "Pago" ? "success" : s === "Atrasada" ? "error" : "warning");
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
  const initial: "Todas" | Situation = mode === "atrasados" ? "Atrasada" : mode === "todas" ? "Todas" : "A vencer";
  const mobile = useMediaQuery("(max-width:900px)");
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"Todas" | Situation>(initial);
  useEffect(() => { setFilter(initial); }, [initial]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    loadFinancialEntries()
      .then((all) => setEntries(all.filter((e) => e.type === "INCOME" && e.status !== "CANCELLED")))
      .catch((e) => setError(e?.message || "Não foi possível carregar os recebíveis."))
      .finally(() => setLoading(false));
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
      else { p.toPay++; p.toPayTotal += e.amount; }
      if (s !== "Pago") { const d = ymd(e.dueDate); if (!p.nextDue || d < p.nextDue) p.nextDue = d; }
      map.set(k, p);
    }
    return [...map.values()].sort((a, b) => b.late - a.late || a.name.localeCompare(b.name));
  }, [entries]);

  const q = search.trim().toLowerCase();
  const rows = useMemo(() => entries
    .filter((e) => (!q || e.personName.toLowerCase().includes(q)) && (filter === "Todas" || situation(e) === filter) && (!from || ymd(e.dueDate) >= from) && (!to || ymd(e.dueDate) <= to))
    .sort((a, b) => (filter === "Pago" ? ymd(b.dueDate).localeCompare(ymd(a.dueDate)) : ymd(a.dueDate).localeCompare(ymd(b.dueDate)))), [entries, q, filter, from, to]);
  const current = patients.find((p) => p.key === selected) || null;

  const sum = (l: FinancialEntry[]) => l.reduce((t, e) => t + e.amount, 0);
  const soon = entries.filter((e) => situation(e) === "A vencer");
  const lateAll = entries.filter((e) => situation(e) === "Atrasada");
  const paidAll = entries.filter((e) => situation(e) === "Pago");
  const title = filter === "Atrasada" ? "Atrasados" : filter === "Todas" ? "Todas as parcelas" : filter === "Pago" ? "Parcelas pagas" : "Recebíveis (a vencer)";
  const subtitle = filter === "Atrasada" ? "Parcelas que já passaram do vencimento e não foram pagas. Não são recebíveis: são atrasadas." : filter === "A vencer" ? "Parcelas que ainda vão vencer." : "Todas as parcelas dos pacientes, de qualquer data.";

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 0.5 }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {subtitle} Clique no nome do paciente para ver quantas estão a vencer, pagas e atrasadas.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5, mb: 2 }}>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">A vencer</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }}>{soon.length} • {money(sum(soon))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption" color="error.main">Atrasadas</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }} color="error.main">{lateAll.length} • {money(sum(lateAll))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption" color="success.main">Pagas</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }} color="success.main">{paidAll.length} • {money(sum(paidAll))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">Pacientes com parcelas em aberto</Typography><Typography sx={{ fontWeight: 900, fontSize: 20 }}>{patients.filter((p) => p.toPay + p.late > 0).length}</Typography></Paper>
      </Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1.5 }}>
        <TextField size="small" placeholder="Buscar paciente..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: { xs: "100%", md: 260 } }} />
        {(
          <>
            {(["Todas", "A vencer", "Atrasada", "Pago"] as const).map((x) => <Chip key={x} label={x} color={filter === x ? "primary" : "default"} onClick={() => setFilter(x)} />)}
            <TextField size="small" type="date" label="De" slotProps={{ inputLabel: { shrink: true } }} value={from} onChange={(e) => setFrom(e.target.value)} sx={{ width: 150 }} />
            <TextField size="small" type="date" label="Até" slotProps={{ inputLabel: { shrink: true } }} value={to} onChange={(e) => setTo(e.target.value)} sx={{ width: 150 }} />
            {(from || to) && <Button size="small" onClick={() => { setFrom(""); setTo(""); }}>Limpar período</Button>}
          </>
        )}
        <Button size="small" onClick={() => navigate("/financeiro?tipo=Receita")}>Abrir Contas a Receber</Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{rows.length} parcela(s) • {money(rows.reduce((t, e) => t + e.amount, 0))}</Typography>
      {loading ? <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress /></Box> : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "auto" }}>
          {mobile ? (
            <Box>
              {rows.map((e) => { const s = situation(e); return (
                <Box key={e.id} sx={{ p: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "flex-start" }}>
                    <Button size="small" sx={{ textTransform: "none", fontWeight: 800, textAlign: "left", p: 0, minWidth: 0, justifyContent: "flex-start" }} onClick={() => setSelected(key(e))}>{e.personName}</Button>
                    <Chip size="small" color={color(s)} label={s} />
                  </Box>
                  <Typography variant="body2" color="text.secondary">Parcela {parcel(e)} • vence {brDate(e.dueDate)}{e.paidAt ? ` • pago ${brDate(e.paidAt)}` : ""}</Typography>
                  <Typography sx={{ fontWeight: 800 }}>{money(e.amount)}</Typography>
                </Box>); })}
              {!rows.length && <Typography sx={{ p: 2, textAlign: "center" }}>Nenhuma parcela encontrada.</Typography>}
            </Box>
          ) : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Paciente</TableCell><TableCell>Parcela</TableCell><TableCell>Vencimento</TableCell><TableCell align="right">Valor</TableCell><TableCell>Situação</TableCell><TableCell>Origem</TableCell><TableCell>Pagamento</TableCell></TableRow></TableHead>
              <TableBody>
                {rows.map((e) => { const s = situation(e); return (
                  <TableRow key={e.id} hover>
                    <TableCell><Button size="small" sx={{ textTransform: "none", fontWeight: 700, textAlign: "left" }} onClick={() => setSelected(key(e))}>{e.personName}</Button></TableCell>
                    <TableCell>{parcel(e)}</TableCell>
                    <TableCell>{brDate(e.dueDate)}</TableCell>
                    <TableCell align="right">{money(e.amount)}</TableCell>
                    <TableCell><Chip size="small" color={color(s)} label={s} /></TableCell>
                    <TableCell>{e.description}</TableCell>
                    <TableCell>{e.paidAt ? brDate(e.paidAt) : ""}</TableCell>
                  </TableRow>); })}
                {!rows.length && <TableRow><TableCell colSpan={7} align="center">Nenhuma parcela encontrada.</TableCell></TableRow>}
              </TableBody>
            </Table>
                    )}
        </Paper>
      )}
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
                    <TableRow key={e.id}><TableCell>{parcel(e)} {e.description ? `• ${e.description}` : ""}</TableCell><TableCell>{brDate(e.dueDate)}</TableCell><TableCell align="right">{money(e.amount)}</TableCell><TableCell><Chip size="small" color={color(s)} label={s === "Pago" && e.paidAt ? `Pago ${brDate(e.paidAt)}` : s} /></TableCell></TableRow>); })}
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
