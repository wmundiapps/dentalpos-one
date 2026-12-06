import { useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from "@mui/material";
import { SETTLEMENT_METHODS, SettlementApi, fileToProof, type SettlementMethod, type SettlementProof } from "../services/SettlementApi";

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  entry: { id: string; personName: string; amount: number; dueDate: string; installment?: number | null; installments?: number | null; description?: string } | null;
}
const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

// Pedido de baixa: registra como foi pago, onde o dinheiro entrou e anexa comprovantes. A parcela só vira "paga" depois da autorização.
export default function SettlementRequestDialog({ open, onClose, onDone, entry }: Props) {
  const [method, setMethod] = useState<SettlementMethod>("PIX");
  const [paidAt, setPaidAt] = useState(today());
  const [d, setD] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [proofs, setProofs] = useState<SettlementProof[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setD((x) => ({ ...x, [k]: v }));
  const field = (k: string, label: string, props: Record<string, unknown> = {}) => <TextField key={k} size="small" label={label} value={d[k] || ""} onChange={(e) => set(k, e.target.value)} {...props} />;

  const addFiles = async (files: FileList | null) => {
    if (!files) return; setError("");
    try {
      const next = [...proofs];
      for (const f of Array.from(files)) { if (next.length >= 3) break; next.push(await fileToProof(f)); }
      setProofs(next);
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao anexar."); }
  };
  const submit = async () => {
    if (!entry) return; setBusy(true); setError("");
    try {
      await SettlementApi.request(entry.id, { method, paidAt, details: d, proofs, note });
      setD({}); setNote(""); setProofs([]); onDone(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao registrar a baixa."); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" scroll="body">
      <DialogTitle sx={{ fontWeight: 900 }}>Dar baixa</DialogTitle>
      <DialogContent>
        {entry && <Typography sx={{ mb: 1.5 }}><b>{entry.personName}</b> • parcela {entry.installment && entry.installments ? `${entry.installment}/${entry.installments}` : "1/1"} • {money(entry.amount)}</Typography>}
        <Alert severity="info" sx={{ mb: 2 }}>A baixa fica <b>pendente de autorização</b> (Dr. Robson, Dra. Cássia ou Márcia). Até lá a parcela continua em aberto e o paciente continua sendo cobrado.</Alert>
        <Box sx={{ display: "grid", gap: 1.5 }}>
          <TextField select size="small" label="Como foi pago?" value={method} onChange={(e) => { setMethod(e.target.value as SettlementMethod); setD({}); }}>
            {SETTLEMENT_METHODS.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="Data do pagamento" slotProps={{ inputLabel: { shrink: true } }} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          {method === "CHEQUE" && <>{field("checkNumber", "Número do cheque *")}{field("checkBank", "Banco do cheque *")}{field("checkHolder", "Nome no cheque")}{field("checkDate", "Bom para (data)", { type: "date", slotProps: { inputLabel: { shrink: true } } })}</>}
          {(method === "CARTAO_CREDITO" || method === "CARTAO_DEBITO") && <>{field("cardBrand", "Bandeira *")}{field("cardLast4", "Final do cartão (4 dígitos)", { inputProps: { maxLength: 4 } })}{field("authCode", "Código de autorização / NSU")}{method === "CARTAO_CREDITO" && field("cardInstallments", "Parcelas no cartão")}</>}
          {method === "DINHEIRO" && <>{field("receiptNumber", "Número do recibo")}{field("receivedBy", "Quem recebeu o dinheiro")}<Alert severity="warning">Dinheiro: informe o número do recibo ou explique nas observações onde o valor ficou (caixa, depósito...).</Alert></>}
          {["PIX", "TRANSFERENCIA", "BOLETO", "OUTRO"].includes(method) && <>{field("bankName", "Banco")}{field("bankAccount", "Em qual conta o valor entrou? *")}{field("transactionId", "Código da transação / autenticação")}</>}
          <TextField size="small" label="Observações" multiline minRows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <Box>
            <Button component="label" variant="outlined" disabled={proofs.length >= 3}>Anexar comprovante{method !== "DINHEIRO" ? " *" : ""}<input hidden type="file" accept="image/*,application/pdf" multiple onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} /></Button>
            <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>Foto ou PDF • até 3 arquivos</Typography>
            <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mt: 1 }}>{proofs.map((p, i) => <Chip key={i} label={p.name} onDelete={() => setProofs((l) => l.filter((_, j) => j !== i))} />)}</Box>
          </Box>
          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancelar</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={busy || !entry}>{busy ? "Enviando..." : "Enviar para autorização"}</Button>
      </DialogActions>
    </Dialog>
  );
}
