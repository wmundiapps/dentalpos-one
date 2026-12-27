import { useEffect, useState } from "react";
import { Alert, Box, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import MobileFinanceSummary from "./MobileFinanceSummary";
import { loadFinancialDashboard, type FinancialDashboard } from "../services/FinancialApi";

// Resumo do financeiro no celular: números do mês e vencimentos dos próximos 7 dias.
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dmy = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");

export default function MobileFinance() {
  const navigate = useNavigate();
  const [d, setD] = useState<FinancialDashboard | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { loadFinancialDashboard().then(setD).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar o financeiro.")); }, []);
  const card = (label: string, value: number, color?: string, to?: string) => (
    <Paper variant="outlined" onClick={to ? () => navigate(to) : undefined} sx={{ p: 1.5, borderRadius: 3, cursor: to ? "pointer" : "default", "&:active": to ? { bgcolor: "action.hover" } : undefined }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontWeight: 900, fontSize: 22, color }}>{brl(value)}</Typography>
    </Paper>
  );
  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <MobileFinanceSummary />
      {error && <Alert severity="error">{error}</Alert>}
      {!d && !error && <Typography color="text.secondary">Carregando…</Typography>}
      {d && (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.2 }}>
            {card("A receber", d.receivable, undefined, "/recebiveis?situacao=todas")}
            {card("Em atraso", d.overdue, d.overdue > 0 ? "#c62828" : undefined, "/recebiveis?situacao=atrasados")}
            {card("Recebido", d.received, "#2e7d32", "/recebiveis?situacao=pagas")}
            {card("A pagar", d.payable, undefined, "/financeiro?tipo=Despesa")}
          </Box>
          {card("Resultado de caixa", d.cashResult, d.cashResult < 0 ? "#c62828" : "#2e7d32", "/fechamento-caixa")}
          <Typography sx={{ fontWeight: 900, mt: 1 }}>Vencem nos próximos 7 dias <Typography component="span" variant="caption" color="text.secondary">(toque para abrir)</Typography></Typography>
          {d.dueNext7Days.length === 0 && <Alert severity="info">Nada vence nos próximos 7 dias.</Alert>}
          {d.dueNext7Days.map((e) => (
            <Paper key={e.id} variant="outlined" onClick={() => navigate(e.type === "INCOME" ? `/recebiveis?situacao=todas&busca=${encodeURIComponent(e.personName || "")}` : "/financeiro?tipo=Despesa")} sx={{ p: 1.2, borderRadius: 3, display: "flex", justifyContent: "space-between", gap: 1, cursor: "pointer", "&:active": { bgcolor: "action.hover" } }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }} noWrap>{e.personName || e.description}</Typography>
                <Typography variant="body2" color="text.secondary">{e.type === "INCOME" ? "A receber" : "A pagar"} • {dmy(e.dueDate)}</Typography>
              </Box>
              <Typography sx={{ fontWeight: 800, color: e.type === "INCOME" ? "#2e7d32" : "#c62828" }}>{brl(e.amount)}</Typography>
            </Paper>
          ))}
        </>
      )}
    </Box>
  );
}
