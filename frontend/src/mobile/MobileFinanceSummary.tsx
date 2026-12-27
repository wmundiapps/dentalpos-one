import { useEffect, useMemo, useState } from "react";
import { Box, Button, Chip, Dialog, IconButton, Paper, Typography } from "@mui/material";
import FilterListIcon from "@mui/icons-material/FilterList";
import CloseIcon from "@mui/icons-material/Close";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { loadFinancialEntries, type FinancialEntry } from "../services/FinancialApi";

// Resumo no estilo do Simples Dental: Hoje / Desse mês, com Receitas, Despesas, Saldo (realizado e previsto) e filtros.
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Period = "hoje" | "mes" | "tudo";
type Filters = { tipo: "" | "INCOME" | "EXPENSE"; status: "" | "PAID" | "PENDING"; atraso: boolean };
const NONE: Filters = { tipo: "", status: "", atraso: false };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function MobileFinanceSummary() {
  const [rows, setRows] = useState<FinancialEntry[] | null>(null);
  const [period, setPeriod] = useState<Period>("mes");
  const [filters, setFilters] = useState<Filters>(NONE);
  const [draft, setDraft] = useState<Filters>(NONE);
  const [open, setOpen] = useState(false);
  useEffect(() => { loadFinancialEntries().then(setRows).catch(() => setRows([])); }, []);

  const t = useMemo(() => {
    const now = new Date(); const today = ymd(now); const month = today.slice(0, 7);
    const inPeriod = (e: FinancialEntry) => {
      const key = String(e.status === "PAID" && e.paidAt ? e.paidAt : e.dueDate).slice(0, 10);
      return period === "tudo" ? true : period === "hoje" ? key === today : key.slice(0, 7) === month;
    };
    const list = (rows || []).filter((e) => e.status !== "CANCELLED" && String(e.origin) !== "REPASSE_INTERNO" && inPeriod(e)).filter((e) => {
      if (filters.tipo && e.type !== filters.tipo) return false;
      if (filters.status && e.status !== filters.status) return false;
      if (filters.atraso && !(e.status === "PENDING" && String(e.dueDate).slice(0, 10) < today)) return false;
      return true;
    });
    const sum = (type: string, paidOnly: boolean) => list.filter((e) => e.type === type && (!paidOnly || e.status === "PAID")).reduce((s, e) => s + e.amount, 0);
    const rec = sum("INCOME", true), recP = sum("INCOME", false), desp = sum("EXPENSE", true), despP = sum("EXPENSE", false);
    return { rec, recP, desp, despP, saldo: rec - desp, saldoP: recP - despP };
  }, [rows, period, filters]);

  const active = [filters.tipo === "INCOME" ? "Receitas" : filters.tipo === "EXPENSE" ? "Despesas" : "", filters.status === "PAID" ? "Pagas" : filters.status === "PENDING" ? "Não pagas" : "", filters.atraso ? "Em atraso" : ""].filter(Boolean);
  const block = (label: string, v: number, prev: number, color: string) => (
    <Box>
      <Typography color="text.secondary" sx={{ fontWeight: 700 }}>{label}</Typography>
      <Typography sx={{ fontWeight: 900, fontSize: 28, color }}>{brl(v)}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: "right" }}>Total previsto {brl(prev)}</Typography>
    </Box>
  );
  const chip = (label: string, on: boolean, click: () => void) => <Chip label={label} onClick={click} color={on ? "primary" : "default"} variant={on ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />;

  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <Box sx={{ display: "flex", gap: 0.8, overflowX: "auto", pb: 0.5 }}>
        <Chip icon={<FilterListIcon />} label={active.length ? `Filtros (${active.length})` : "Filtros"} onClick={() => { setDraft(filters); setOpen(true); }} variant="outlined" sx={{ fontWeight: 700 }} />
        {chip("Hoje", period === "hoje", () => setPeriod("hoje"))}
        {chip("Desse mês", period === "mes", () => setPeriod("mes"))}
        <Chip icon={<CalendarMonthIcon />} label="Todos" onClick={() => setPeriod("tudo")} color={period === "tudo" ? "primary" : "default"} variant={period === "tudo" ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />
      </Box>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 4, display: "grid", gap: 2, opacity: rows ? 1 : 0.5 }}>
        {block("Receitas", t.rec, t.recP, "#2e7d32")}
        {block("Despesas", t.desp, t.despP, "#c62828")}
        {block("Saldo", t.saldo, t.saldoP, "#1976d2")}
      </Paper>
      <Dialog fullScreen open={open} onClose={() => setOpen(false)}>
        <Box sx={{ display: "flex", alignItems: "center", p: 1 }}><IconButton onClick={() => setOpen(false)} aria-label="Fechar"><CloseIcon /></IconButton><Typography sx={{ fontWeight: 900 }}>Filtros</Typography></Box>
        <Box sx={{ p: 2, display: "grid", gap: 1.5 }}>
          <Typography sx={{ fontWeight: 800 }}>Tipos de lançamento</Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            {chip("Receitas", draft.tipo === "INCOME", () => setDraft({ ...draft, tipo: draft.tipo === "INCOME" ? "" : "INCOME" }))}
            {chip("Despesas", draft.tipo === "EXPENSE", () => setDraft({ ...draft, tipo: draft.tipo === "EXPENSE" ? "" : "EXPENSE" }))}
          </Box>
          <Typography sx={{ fontWeight: 800 }}>Status</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {chip("Pagas", draft.status === "PAID", () => setDraft({ ...draft, status: draft.status === "PAID" ? "" : "PAID" }))}
            {chip("Não pagas", draft.status === "PENDING", () => setDraft({ ...draft, status: draft.status === "PENDING" ? "" : "PENDING" }))}
            {chip("Em atraso", draft.atraso, () => setDraft({ ...draft, atraso: !draft.atraso }))}
          </Box>
          <Button variant="contained" color="success" onClick={() => { setFilters(draft); setOpen(false); }} sx={{ borderRadius: 99, py: 1.4, fontWeight: 800 }}>Filtrar</Button>
          <Button onClick={() => { setDraft(NONE); setFilters(NONE); setOpen(false); }}>Limpar</Button>
        </Box>
      </Dialog>
    </Box>
  );
}
