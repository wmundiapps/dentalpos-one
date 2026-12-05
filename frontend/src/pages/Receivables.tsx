import { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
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
const isImported = (e: FinancialEntry) => ["CLINICORP", "IMPORTACAO"].includes(String(e.origin || ""));

type Situation = "Pago" | "Atrasada" | "A pagar";
const situation = (e: FinancialEntry): Situation => {
  if (e.status === "PAID") return "Pago";
  if (isImported(e)) return "A pagar";
  return ymd(e.dueDate) < todayBR() ? "Atrasada" : "A pagar";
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
  const lateOnly = params.get("situacao") === "atrasados";
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"Todas" | Situation>(lateOnly ? "Atrasada" : "Todas");
  useEffect(() => { setFilter(lateOnly ? "Atrasada" : "Todas"); }, [lateOnly]);
  const [month, setMonth] = useState("");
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
    .filter((e) => (!q || e.personName.toLowerCase().includes(q)) && (filter === "Todas" || situation(e) === filter) && (!month || ymd(e.dueDate).startsWith(month)))
    .sort((a, b) => ymd(a.dueDate).localeCompare(ymd(b.dueDate))), [entries, q, filter, month]);
  const current = patients.find((p) => p.key === selected) || null;

  const open = entries.filter((e) => e.status !== "PAID");
  const lateAll = entries.filter((e) => situation(e) === "Atrasada");

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 0.5 }}>{lateOnly ? "Atrasados" : "Recebíveis"}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Todas as parcelas a receber dos pacientes. Clique no nome para ver quantas estão a pagar, pagas e atrasadas.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5, mb: 2 }}>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">Pacientes com parcelas em aberto</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }}>{patients.filter((p) => p.toPay + p.late > 0).length}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">Parcelas em aberto</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }}>{open.length}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption">Valor a receber</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }}>{money(open.reduce((t, e) => t + e.amount, 0))}</Typography></Paper>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}><Typography variant="caption" color="error.main">Atrasadas</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }} color="error.main">{lateAll.length} • {money(lateAll.reduce((t, e) => t + e.amount, 0))}</Typography></Paper>
      </Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1.5 }}>
        <TextField size="small" placeholder="Buscar paciente..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }} />
        {(
          <>
            {(["Todas", "A pagar", "Atrasada", "Pago"] as const).map((x) => <Chip key={x} label={x} color={filter === x ? "primary" : "default"} onClick={() => setFilter(x)} />)}
            <TextField size="small" type="month" label="Vencimento" slotProps={{ inputLabel: { shrink: true } }} value={month} onChange={(e) => setMonth(e.target.value)} />
            {month && <Button size="small" onClick={() => setMonth("")}>Todos os meses</Button>}
          </>
        )}
        <Button size="small" onClick={() => navigate("/financeiro?tipo=Receita")}>Abrir Contas a Receber</Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{rows.length} parcela(s) • {money(rows.reduce((t, e) => t + e.amount, 0))}</Typography>
      {loading ? <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress /></Box> : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "auto" }}>
          {(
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
                <Paper variant="outlined" sx={{ p: 1.2, textAlign: "center" }}><Typography variant="caption">A pagar</Typography><Typography sx={{ fontWeight: 900, fontSize: 22 }}>{current.toPay}</Typography><Typography variant="caption">{money(current.toPayTotal)}</Typography></Paper>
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
