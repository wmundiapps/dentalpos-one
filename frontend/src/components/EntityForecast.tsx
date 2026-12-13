import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { createEntityTransfer, loadEntities, loadEntityForecast, type EntityForecast as Forecast, type EntityOption } from "../services/FinancialApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const monthNow = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7);

// Previsão de caixa do mês por empresa + total geral. Só aparece nas clínicas com a separação por empresa liberada.
export default function EntityForecast({ onChanged }: { onChanged?: () => void }) {
  const [options, setOptions] = useState<EntityOption[] | null>(null);
  const [month, setMonth] = useState(monthNow());
  const [data, setData] = useState<Forecast | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ from: "UNINGA", to: "ROBSON", amount: "", kind: "DISTRIBUICAO_LUCRO" as "PRO_LABORE" | "DISTRIBUICAO_LUCRO", date: "", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { loadEntities().then((r) => setOptions(r.enabled ? r.entities : null)).catch(() => setOptions(null)); }, []);
  const load = useCallback(() => { loadEntityForecast(month).then(setData).catch(() => setData(null)); }, [month]);
  useEffect(() => { if (options) load(); }, [options, load]);
  if (!options || !data) return null;

  const save = async () => {
    const amount = Number(form.amount.replace(/\./g, "").replace(",", "."));
    setBusy(true); setError("");
    try {
      await createEntityTransfer({ from: form.from, to: form.to, amount, kind: form.kind, date: form.date || undefined, note: form.note || undefined });
      setOpen(false); setForm({ ...form, amount: "", note: "" }); load(); onChanged?.();
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao lançar."); } finally { setBusy(false); }
  };
  const tone = (v: number) => (v < 0 ? "#C62828" : "#2E7D32");
  const robson = data.entities.find((e) => e.code === "ROBSON");

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3 }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", mb: 1.5 }}>
        <Typography sx={{ fontWeight: 900, flex: 1, minWidth: 220 }}>Previsão de caixa por empresa</Typography>
        <TextField size="small" type="month" label="Mês" value={month} onChange={(e) => setMonth(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <Button size="small" variant="contained" onClick={() => setOpen(true)}>Lançar retirada (pró-labore / lucros)</Button>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 1 }}>
        <Box sx={{ p: 1.2, borderRadius: 2, bgcolor: "action.hover", border: "2px solid", borderColor: "primary.main" }}>
          <Typography sx={{ fontWeight: 900 }}>TOTAL GERAL (todas as empresas)</Typography>
          <Typography variant="body2">Entrou: <b>{brl(data.global.received)}</b></Typography>
          <Typography variant="body2">Gastou: <b>{brl(data.global.spent)}</b></Typography>
          <Typography variant="body2">Saldo: <b style={{ color: tone(data.global.balance) }}>{brl(data.global.balance)}</b></Typography>
          <Typography variant="caption" color="text.secondary">A receber {brl(data.global.toReceive)} · A pagar {brl(data.global.toPay)}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 800 }}>Previsão final do mês: <span style={{ color: tone(data.global.projected) }}>{brl(data.global.projected)}</span></Typography>
        </Box>
        {data.entities.map((e) => (
          <Box key={e.code} sx={{ p: 1.2, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
            <Typography sx={{ fontWeight: 900 }}>{e.label}</Typography>
            <Typography variant="body2">Entrou: <b>{brl(e.received)}</b>{e.transfersIn ? ` (+ ${brl(e.transfersIn)} de repasses)` : ""}</Typography>
            <Typography variant="body2">Gastou: <b>{brl(e.spent)}</b>{e.transfersOut ? ` (+ ${brl(e.transfersOut)} retirados)` : ""}</Typography>
            <Typography variant="body2">Saldo: <b style={{ color: tone(e.balance) }}>{brl(e.balance)}</b></Typography>
            <Typography variant="caption" color="text.secondary">A receber {brl(e.toReceive)} · A pagar {brl(e.toPay)}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 800 }}>Previsão: <span style={{ color: tone(e.projected) }}>{brl(e.projected)}</span></Typography>
          </Box>
        ))}
      </Box>
      {robson && data.robsonFrom.length > 0 && (
        <Typography variant="body2" sx={{ mt: 1.5 }}><b>Robson recebeu {brl(robson.transfersIn)} no mês:</b> {data.robsonFrom.map((r) => `${brl(r.amount)} de ${r.label}`).join(" + ")}</Typography>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>Retiradas viram despesa na empresa de origem e receita para quem recebeu; o total geral não conta esses repasses duas vezes.</Typography>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Lançar retirada</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField select label="Tipo" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as typeof form.kind })}>
            <MenuItem value="DISTRIBUICAO_LUCRO">Distribuição de lucro</MenuItem>
            <MenuItem value="PRO_LABORE">Pró-labore</MenuItem>
          </TextField>
          <TextField select label="Sai de (despesa nesta empresa)" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}>{options.map((o) => <MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>)}</TextField>
          <TextField select label="Vai para (receita de quem recebe)" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}>{options.map((o) => <MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>)}</TextField>
          <TextField label="Valor (R$)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <TextField type="date" label="Data" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} helperText="Vazio = hoje" />
          <TextField label="Observação" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="contained" disabled={busy || !form.amount} onClick={() => void save()}>Lançar</Button></DialogActions>
      </Dialog>
    </Paper>
  );
}
