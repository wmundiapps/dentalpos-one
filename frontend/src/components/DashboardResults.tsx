import { useEffect, useState } from "react";
import { Box, Dialog, DialogContent, DialogTitle, Paper, Typography } from "@mui/material";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type Results = {
  finance: boolean;
  noShow: { count: number; total: number; percent: number };
  gone: { count: number; names: string[] };
  budgets?: { created: number; approved: number; approvalPercent: number };
  money?: { approved: number; booked: number; received: number };
};

async function loadResults(): Promise<Results> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}/dashboard/results`, { headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "x-clinic-id": clinicId } : {}) } });
  if (!r.ok) throw new Error("falha");
  return r.json();
}

// Faixa "Resultados dos últimos 30 dias": só leitura, fica acima dos números do dia e não altera nada do sistema.
export default function DashboardResults() {
  const [data, setData] = useState<Results | null>(null);
  const [showGone, setShowGone] = useState(false);
  useEffect(() => { loadResults().then(setData).catch(() => setData(null)); }, []);
  if (!data) return null;
  const tiles: { title: string; value: string; sub: string; color: string; onClick?: () => void }[] = [];
  if (data.budgets) {
    tiles.push({ title: "Orçamentos aprovados", value: `${data.budgets.approvalPercent}%`, sub: `${data.budgets.approved} de ${data.budgets.created} criados`, color: "#1565C0" });
  }
  if (data.money) {
    const m = data.money;
    const pct = (v: number) => (m.approved ? Math.round((v / m.approved) * 100) : 0);
    tiles.push({ title: "Aprovado que virou financeiro lançado", value: `${pct(m.booked)}%`, sub: `${brl(m.booked)} de ${brl(m.approved)} aprovados`, color: pct(m.booked) < 95 ? "#EF6C00" : "#2E7D32" });
    tiles.push({ title: "Aprovado que já foi recebido", value: `${pct(m.received)}%`, sub: `${brl(m.received)} recebidos`, color: "#2E7D32" });
  }
  tiles.push({ title: "Faltas", value: `${data.noShow.percent}%`, sub: `${data.noShow.count} de ${data.noShow.total} consultas`, color: data.noShow.percent > 15 ? "#C62828" : "#2E7D32" });
  tiles.push({ title: "Sumiram no meio do tratamento", value: String(data.gone.count), sub: "aprovado há +45 dias e sem consulta", color: data.gone.count ? "#AD1457" : "#2E7D32", onClick: data.gone.count ? () => setShowGone(true) : undefined });
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Resultados dos últimos 30 dias</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" }, gap: 1.5 }}>
        {tiles.map((t) => (
          <Paper key={t.title} variant="outlined" role={t.onClick ? "button" : undefined} onClick={t.onClick} sx={{ p: 1.5, borderLeft: `5px solid ${t.color}`, cursor: t.onClick ? "pointer" : "default" }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{t.title}</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900, lineHeight: 1.2 }}>{t.value}</Typography>
            <Typography variant="caption" color="text.secondary">{t.sub}</Typography>
          </Paper>
        ))}
      </Box>
      <Dialog open={showGone} onClose={() => setShowGone(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>Sumiram no meio do tratamento — {data.gone.count}</DialogTitle>
        <DialogContent dividers>
          {data.gone.names.map((n) => <Typography key={n} variant="body2" sx={{ py: 0.4 }}>{n}</Typography>)}
          {data.gone.count > data.gone.names.length && <Typography variant="caption" color="text.secondary">Mostrando os primeiros {data.gone.names.length}.</Typography>}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
