import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, TextField, Typography } from "@mui/material";
import { ContactNowApi, type ContactPreview, type ContactResult } from "../services/DunningApi";

const LABEL: Record<string, string> = { WHATSAPP: "WhatsApp", SMS: "SMS", TELEGRAM: "Telegram", EMAIL: "E-mail" };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Cobrança imediata de um lançamento a receber: mostra a mensagem e os canais disponíveis, e envia só o que a pessoa marcar.
export default function ContactNowDialog({ entryId, onClose, onDone }: { entryId: string | null; onClose: () => void; onDone?: () => void }) {
  const [data, setData] = useState<ContactPreview | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needForce, setNeedForce] = useState(false);
  const [result, setResult] = useState<ContactResult | null>(null);

  useEffect(() => {
    if (!entryId) return;
    setData(null); setError(""); setResult(null); setNeedForce(false);
    ContactNowApi.preview(entryId).then((d) => { setData(d); setPicked(d.channels.filter((c) => c.available).map((c) => c.channel)); }).catch((e) => setError(e instanceof Error ? e.message : "Não foi possível preparar o contato."));
  }, [entryId]);

  const send = async (force = false) => {
    if (!entryId) return;
    setBusy(true); setError("");
    try { const r = await ContactNowApi.send(entryId, picked, force); setResult(r); setNeedForce(false); onDone?.(); }
    catch (e) { const m = e instanceof Error ? e.message : "Não foi possível enviar."; setError(m); setNeedForce(/Confirme para enviar de novo/.test(m)); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={Boolean(entryId)} onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 900 }}>{data ? `Entrar em contato: ${data.patientName}` : "Entrar em contato agora"}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
        {error && <Alert severity={needForce ? "warning" : "error"}>{error}</Alert>}
        {!data && !error && <Typography color="text.secondary">Preparando a mensagem...</Typography>}
        {data && !result && (
          <>
            <Typography><b>{brl(data.amount)}</b> • vencimento {data.dueISO.split("-").reverse().join("/")}{data.daysOverdue > 0 ? ` • ${data.daysOverdue} dia(s) em atraso` : " • ainda não venceu"}</Typography>
            {data.imported && <Alert severity="warning">Esta parcela veio do Clinicorp. Confira se já foi paga lá antes de enviar: a baixa dessas parcelas é manual.</Alert>}
            {data.lastContactAt && <Alert severity="info">Último contato sobre este lançamento: {new Date(data.lastContactAt).toLocaleString("pt-BR")}.</Alert>}
            <TextField label="Mensagem que será enviada" value={data.message} multiline minRows={4} slotProps={{ input: { readOnly: true } }} />
            <Box sx={{ display: "grid", gap: 0.3 }}>
              <Typography sx={{ fontWeight: 800 }}>Enviar por</Typography>
              {data.channels.map((c) => (
                <Box key={c.channel}>
                  <FormControlLabel control={<Checkbox checked={picked.includes(c.channel)} disabled={!c.available} onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, c.channel] : cur.filter((x) => x !== c.channel)))} />} label={LABEL[c.channel]} />
                  {!c.available && <Typography variant="caption" color="text.secondary" sx={{ display: "block", ml: 4, mt: -0.8 }}>{c.reason}</Typography>}
                </Box>
              ))}
            </Box>
          </>
        )}
        {result && (
          <Box sx={{ display: "grid", gap: 0.8 }}>
            <Alert severity={result.sent ? "success" : "error"}>{result.sent ? `Mensagem enviada por ${result.sent} canal(is).` : "Nenhuma mensagem foi enviada."}</Alert>
            {result.results.map((r) => <Typography key={r.channel} color={r.ok ? "success.main" : "error.main"}>{r.ok ? "✓" : "✗"} {LABEL[r.channel] || r.channel}{r.ok ? ": enviado" : `: ${r.reason || "falhou"}`}</Typography>)}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>{result ? "Fechar" : "Cancelar"}</Button>
        {!result && data && <Button variant="contained" color="warning" disabled={busy || picked.length === 0} onClick={() => void send(needForce)}>{busy ? "Enviando..." : needForce ? "Enviar de novo mesmo assim" : "Enviar agora"}</Button>}
      </DialogActions>
    </Dialog>
  );
}
