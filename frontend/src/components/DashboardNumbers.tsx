import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogContent, DialogTitle, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export type Row = { title: string; detail?: string; amount?: number; path?: string; phone?: string };
export type Block = { count: number; total?: number; rows: Row[] };
export type Data = { finance: boolean; blocks: Record<string, Block>; asaas: { connected: boolean; balance?: number; environment?: string; url?: string } };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export async function loadNumbers(): Promise<Data> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}/dashboard/numbers`, { headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "x-clinic-id": clinicId } : {}) } });
  if (!r.ok) throw new Error("falha");
  return r.json();
}


export function ListDialog({ open, onClose, extraRows }: { open: { title: string; block: Block } | null; onClose: () => void; extraRows?: undefined }) {
  const navigate = useNavigate();
  void extraRows;
  return (
      <Dialog open={Boolean(open)} onClose={() => onClose()} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 800 }}>{open?.title} — {open?.block.count}{open?.block.total !== undefined ? ` · ${brl(open.block.total)}` : ""}</DialogTitle>
        <DialogContent dividers>
          {open && open.block.rows.length === 0 && <Typography color="text.secondary">Nada nesta lista agora.</Typography>}
          <Box sx={{ display: "grid", gap: 1 }}>
            {open?.block.rows.map((r, i) => (
              <Box key={i} role={r.path ? "button" : undefined} onClick={() => { if (r.path) { onClose(); navigate(r.path); } }} sx={{ p: 1.2, border: "1px solid", borderColor: "divider", borderRadius: 2, cursor: r.path ? "pointer" : "default", display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", "&:hover": r.path ? { bgcolor: "action.hover" } : undefined }}>
                <Box sx={{ minWidth: 200, flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.title}</Typography>
                  {r.detail && <Typography variant="caption" color="text.secondary">{r.detail}</Typography>}
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  {r.amount !== undefined && <Typography variant="body2" sx={{ fontWeight: 800 }}>{brl(r.amount)}</Typography>}
                  {r.phone && r.phone.replace(/\D/g, "").length >= 10 && <Button size="small" variant="outlined" color="success" onClick={(e) => { e.stopPropagation(); const d = r.phone!.replace(/\D/g, ""); window.open(`https://wa.me/${d.startsWith("55") ? d : `55${d}`}`, "_blank", "noopener"); }}>WhatsApp</Button>}
                  {r.path && <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>Abrir →</Typography>}
                </Box>
              </Box>
            ))}
          </Box>
          <Button sx={{ mt: 2 }} onClick={() => onClose()}>Fechar</Button>
        </DialogContent>
      </Dialog>
  );
}

// Números da tela inicial: cada um abre a lista com nomes. Saldo do Asaas abre a conta (precisa entrar com o login do Asaas).
export default function DashboardNumbers() {
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState<{ title: string; block: Block } | null>(null);
  useEffect(() => { loadNumbers().then(setData).catch(() => setData(null)); }, []);
  if (!data) return null;
  const b = data.blocks;
  const tiles: { key: string; title: string; value: string; sub?: string; color: string; block?: Block }[] = [
    ...(data.finance ? [
      { key: "overdue", title: "Inadimplentes", value: String(b.overdue?.count ?? 0), sub: brl(b.overdue?.total ?? 0), color: "#C62828", block: b.overdue },
      { key: "payables", title: "Contas a pagar (hoje + 5 dias + vencidas)", value: String(b.payables?.count ?? 0), sub: brl(b.payables?.total ?? 0), color: "#EF6C00", block: b.payables },
      { key: "newOverdue", title: "Novos inadimplentes (72h)", value: String(b.newOverdue?.count ?? 0), sub: brl(b.newOverdue?.total ?? 0), color: "#AD1457", block: b.newOverdue },
      { key: "newReceivables", title: "Novos recebíveis lançados (72h)", value: String(b.newReceivables?.count ?? 0), sub: brl(b.newReceivables?.total ?? 0), color: "#1565C0", block: b.newReceivables },
      { key: "paidMonth", title: "Pagadores do mês", value: String(b.paidMonth?.count ?? 0), sub: brl(b.paidMonth?.total ?? 0), color: "#388E3C", block: b.paidMonth },
      { key: "liabilities", title: "Passivos (tudo a pagar)", value: String(b.liabilities?.count ?? 0), sub: brl(b.liabilities?.total ?? 0), color: "#D84315", block: b.liabilities },
      { key: "monthExpenses", title: "Despesas do mês", value: String(b.monthExpenses?.count ?? 0), sub: brl(b.monthExpenses?.total ?? 0), color: "#8D6E63", block: b.monthExpenses },
      { key: "paid", title: "Pagaram nos últimos 3 dias", value: String(b.paid?.count ?? 0), sub: brl(b.paid?.total ?? 0), color: "#2E7D32", block: b.paid },
    ] : []),
    { key: "lab", title: "No laboratório", value: String(b.lab?.count ?? 0), sub: "serviços em andamento", color: "#6A1B9A", block: b.lab },
    { key: "delivered", title: "Entregues (24h)", value: String(b.delivered?.count ?? 0), sub: "serviços do laboratório", color: "#00796B", block: b.delivered },
  ];
  const tile = (color: string) => ({ p: 1, borderRadius: 2, border: "1px solid", borderColor: "divider", borderLeft: `4px solid ${color}`, cursor: "pointer", textAlign: "left" as const, "&:hover": { bgcolor: "action.hover" } });
  return (
    <Box>
      <Typography sx={{ fontWeight: 800, mb: 1, fontSize: 15 }}>Resumo do dia — toque no número para ver a lista</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)", md: "repeat(4, 1fr)", xl: "repeat(6, 1fr)" }, gap: 1 }}>
        {tiles.map((t) => (
          <Paper key={t.key} elevation={0} role="button" tabIndex={0} sx={tile(t.color)} onClick={() => t.block && setOpen({ title: t.title, block: t.block })} onKeyDown={(e) => { if (e.key === "Enter" && t.block) setOpen({ title: t.title, block: t.block }); }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.15, fontSize: 11 }}>{t.title}</Typography>
            <Typography sx={{ fontWeight: 900, color: t.color, fontSize: 22, lineHeight: 1.2 }}>{t.value}</Typography>
            {t.sub && <Typography sx={{ fontWeight: 700, fontSize: 12 }}>{t.sub}</Typography>}
          </Paper>
        ))}
        {data.finance && data.asaas.connected && (
          <Paper elevation={0} role="link" tabIndex={0} sx={tile("#1565C0")} onClick={() => window.open(data.asaas.url || "https://www.asaas.com/login", "_blank", "noopener")} onKeyDown={(e) => { if (e.key === "Enter") window.open(data.asaas.url || "https://www.asaas.com/login", "_blank", "noopener"); }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.15, fontSize: 11 }}>Dinheiro disponível no Asaas{data.asaas.environment === "SANDBOX" ? " (teste)" : ""}</Typography>
            <Typography sx={{ fontWeight: 900, color: "#1565C0", fontSize: 20, lineHeight: 1.2 }}>{data.asaas.balance === undefined ? "—" : brl(data.asaas.balance)}</Typography>
            <Typography sx={{ fontWeight: 700, fontSize: 12 }}>Abrir conta no Asaas →</Typography>
          </Paper>
        )}
      </Box>
      <ListDialog open={open} onClose={() => setOpen(null)} />
    </Box>
  );
}
