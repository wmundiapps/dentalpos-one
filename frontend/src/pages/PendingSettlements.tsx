import { useEffect, useState, useCallback } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import { SettlementApi, type SettlementRequestRow } from "../services/SettlementApi";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const br = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—");
const brDay = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—");
const DETAIL_LABELS: Record<string, string> = { checkNumber: "Nº do cheque", checkBank: "Banco do cheque", checkHolder: "Nome no cheque", checkDate: "Bom para", cardBrand: "Bandeira", cardLast4: "Final do cartão", authCode: "Autorização/NSU", cardInstallments: "Parcelas", receiptNumber: "Nº do recibo", receivedBy: "Recebido por", bankName: "Banco", bankAccount: "Conta onde entrou", transactionId: "Transação" };

// Baixas aguardando autorização: quem tem permissão confere os comprovantes e autoriza com a própria senha.
export default function PendingSettlements() {
  const [tab, setTab] = useState<"PENDENTE" | "APROVADA" | "RECUSADA">("PENDENTE");
  const [rows, setRows] = useState<SettlementRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<SettlementRequestRow | null>(null);
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => { setLoading(true); SettlementApi.list(tab).then(setRows).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, [tab]);
  useEffect(load, [load]);
  const show = async (r: SettlementRequestRow) => { setMsg(""); setPassword(""); setNote(""); try { setOpen({ ...r, ...(await SettlementApi.get(r.id)), entry: r.entry }); } catch (e) { setError(e instanceof Error ? e.message : "Erro"); } };
  const decide = async (approve: boolean) => {
    if (!open) return; setBusy(true); setMsg("");
    try { if (approve) await SettlementApi.approve(open.id, password, note); else await SettlementApi.reject(open.id, password, note); setOpen(null); load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Erro"); }
    finally { setBusy(false); }
  };

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h5" sx={{ fontWeight: 900 }}>Baixas a autorizar</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Pagamentos registrados pela equipe. A parcela só fica paga depois da autorização, com a sua senha.</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
        <Tab value="PENDENTE" label="Pendentes" /><Tab value="APROVADA" label="Autorizadas" /><Tab value="RECUSADA" label="Recusadas" />
      </Tabs>
      {loading ? <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress /></Box> : (
        <Box sx={{ display: "grid", gap: 1 }}>
          {!rows.length && <Alert severity="info">Nenhuma baixa {tab === "PENDENTE" ? "pendente" : tab === "APROVADA" ? "autorizada" : "recusada"}.</Alert>}
          {rows.map((r) => (
            <Paper key={r.id} variant="outlined" onClick={() => void show(r)} sx={{ p: 1.5, borderRadius: 3, cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
              <Box>
                <Typography sx={{ fontWeight: 800 }}>{r.entry?.personName || "Paciente"}</Typography>
                <Typography variant="body2" color="text.secondary">{r.methodLabel} • pago em {brDay(r.paidAt)} • registrado por {r.requestedByName} em {br(r.createdAt)}</Typography>
                {r.decidedByName && <Typography variant="body2" color="text.secondary">{r.status === "APROVADA" ? "Autorizada" : "Recusada"} por {r.decidedByName} em {br(r.decidedAt)}</Typography>}
              </Box>
              <Box sx={{ textAlign: "right" }}><Typography sx={{ fontWeight: 900 }}>{money(r.amount)}</Typography><Chip size="small" color={r.status === "PENDENTE" ? "warning" : r.status === "APROVADA" ? "success" : "error"} label={r.status === "PENDENTE" ? "Pendente" : r.status === "APROVADA" ? "Autorizada" : "Recusada"} /></Box>
            </Paper>
          ))}
        </Box>
      )}
      <Dialog open={!!open} onClose={busy ? undefined : () => setOpen(null)} fullWidth maxWidth="sm" scroll="body">
        {open && (<>
          <DialogTitle sx={{ fontWeight: 900 }}>{open.entry?.personName} • {money(open.amount)}</DialogTitle>
          <DialogContent>
            <Typography><b>Forma:</b> {open.methodLabel} • <b>Data:</b> {brDay(open.paidAt)}</Typography>
            <Typography><b>Registrado por:</b> {open.requestedByName} em {br(open.createdAt)}</Typography>
            {open.entry && <Typography><b>Parcela:</b> {open.entry.installment && open.entry.installments ? `${open.entry.installment}/${open.entry.installments}` : "1/1"} • vence {brDay(open.entry.dueDate)} • {open.entry.description}</Typography>}
            {Object.entries(open.details || {}).map(([k, v]) => <Typography key={k}><b>{DETAIL_LABELS[k] || k}:</b> {v}</Typography>)}
            {open.note && <Typography><b>Observações:</b> {open.note}</Typography>}
            {open.decidedByName && <Alert severity={open.status === "APROVADA" ? "success" : "error"} sx={{ my: 1 }}>{open.status === "APROVADA" ? "Autorizada" : "Recusada"} por {open.decidedByName} em {br(open.decidedAt)}{open.decisionNote ? ` — ${open.decisionNote}` : ""}</Alert>}
            <Typography sx={{ fontWeight: 800, mt: 1.5 }}>Comprovantes</Typography>
            {!(open.proofs || []).length && <Typography color="text.secondary">Nenhum comprovante anexado.</Typography>}
            <Box sx={{ display: "grid", gap: 1, mt: 0.5 }}>
              {(open.proofs || []).map((p, i) => p.data.startsWith("data:application/pdf")
                ? <Button key={i} variant="outlined" component="a" href={p.data} download={p.name}>Abrir PDF: {p.name}</Button>
                : <Box key={i} component="img" src={p.data} alt={p.name} sx={{ width: "100%", borderRadius: 2, border: "1px solid", borderColor: "divider" }} />)}
            </Box>
            {open.status === "PENDENTE" && (
              <Box sx={{ display: "grid", gap: 1.2, mt: 2 }}>
                <TextField size="small" label="Observação da decisão" value={note} onChange={(e) => setNote(e.target.value)} />
                <TextField size="small" type="password" label="Sua senha para confirmar" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                {msg && <Alert severity="error">{msg}</Alert>}
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(null)} disabled={busy}>Fechar</Button>
            {open.status === "PENDENTE" && <>
              <Button color="error" onClick={() => void decide(false)} disabled={busy || !password || !note.trim()}>Recusar (explique no campo acima)</Button>
              <Button variant="contained" color="success" onClick={() => void decide(true)} disabled={busy || !password}>Autorizar baixa</Button>
            </>}
          </DialogActions>
        </>)}
      </Dialog>
    </Box>
  );
}
