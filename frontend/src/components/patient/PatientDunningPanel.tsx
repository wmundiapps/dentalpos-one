import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import GavelIcon from "@mui/icons-material/Gavel";
import { CHANNEL_LABEL, PatientDunningApi, STAGE_LABEL, type PatientDunningState } from "../../services/DunningApi";
import { errorMessage, toast } from "../../utils/toast";

const NOTICE_STATUS: Record<string, string> = { SENT: "Enviado", PENDING: "Aguardando envio", FAILED: "Falhou", CANCELLED: "Cancelado" };
const NOTICE_COLOR: Record<string, "success" | "warning" | "error" | "default"> = { SENT: "success", PENDING: "warning", FAILED: "error", CANCELLED: "default" };

// Régua de cobrança deste paciente: começa DESATIVADA. Só cobra quando alguém ativa aqui; dá para pausar ou desativar a qualquer momento.
export default function PatientDunningPanel({ patientId }: { patientId: string }) {
  const [st, setSt] = useState<PatientDunningState | null>(null);
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => { PatientDunningApi.load(patientId).then(setSt).catch((e) => setError(errorMessage(e, "Não foi possível carregar a régua."))); }, [patientId]);
  useEffect(() => { load(); }, [load]);

  const change = async (status: "ACTIVE" | "PAUSED" | "OFF") => {
    if (status === "PAUSED" && !until) { setError("Escolha até quando pausar (ou ative/desative)."); return; }
    setBusy(true); setError("");
    try { await PatientDunningApi.set(patientId, { status, ...(status === "PAUSED" ? { pausedUntil: until } : {}) }); toast.success(status === "ACTIVE" ? "Régua ativada para este paciente." : status === "PAUSED" ? "Régua pausada." : "Régua desativada."); load(); }
    catch (e) { setError(errorMessage(e, "Não foi possível salvar.")); }
    finally { setBusy(false); }
  };
  if (!st) return error ? <Alert severity="error">{error}</Alert> : null;

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <GavelIcon color="warning" fontSize="small" />
        <Typography sx={{ fontWeight: 900 }}>Régua de cobrança deste paciente</Typography>
        <Chip size="small" color={st.status === "ACTIVE" ? "success" : st.status === "PAUSED" ? "warning" : "default"} label={st.status === "ACTIVE" ? "Ativa" : st.status === "PAUSED" ? `Pausada${st.pausedUntil ? ` até ${new Date(st.pausedUntil).toLocaleDateString("pt-BR")}` : ""}` : "Desativada"} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Por padrão a régua fica desativada. Ative aqui só depois de conferir o financeiro deste paciente. Pausar suspende os avisos; desativar cancela os que ainda não saíram.</Typography>
      {!st.clinicEnabled && <Alert severity="info" sx={{ mb: 1.5 }}>A régua geral da clínica está desligada (Financeiro). Mesmo ativada aqui, nada é enviado enquanto ela estiver desligada.</Alert>}
      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
        <ToggleButtonGroup exclusive size="small" value={st.status} onChange={(_, v) => { if (v === "ACTIVE" || v === "OFF") void change(v); }} disabled={busy}>
          <ToggleButton value="ACTIVE" color="success">Ativar</ToggleButton>
          <ToggleButton value="OFF">Desativar</ToggleButton>
        </ToggleButtonGroup>
        <TextField size="small" type="date" label="Pausar até" value={until} onChange={(e) => setUntil(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 170 }} />
        <Button size="small" variant="outlined" disabled={busy || !until} onClick={() => void change("PAUSED")}>Pausar</Button>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>Canais da régua: {st.channels.map((c) => CHANNEL_LABEL[c] || c).join(", ")}. O encaminhamento a cartório nunca é automático: a decisão é sempre da equipe financeira.</Typography>
      {error && <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError("")}>{error}</Alert>}

      <Typography sx={{ fontWeight: 800, mt: 2 }}>Histórico dos avisos</Typography>
      {st.notices.length === 0 ? <Typography variant="body2" color="text.secondary">Nenhum aviso de cobrança enviado a este paciente.</Typography> : st.notices.map((n) => (
        <Box key={n.id} sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", py: 0.4, borderTop: "1px solid", borderColor: "divider" }}>
          <Typography variant="body2" sx={{ minWidth: 86 }}>{new Date(n.sentAt || n.createdAt).toLocaleDateString("pt-BR")}</Typography>
          <Chip size="small" label={STAGE_LABEL(n.stage)} color={n.stage === "LEGAL" ? "error" : "default"} />
          <Chip size="small" variant="outlined" label={CHANNEL_LABEL[n.channel] || n.channel} />
          <Chip size="small" color={NOTICE_COLOR[n.status] || "default"} label={NOTICE_STATUS[n.status] || n.status} />
          {n.errorMessage && n.status !== "SENT" && <Typography variant="caption" color="text.secondary">{n.errorMessage}</Typography>}
        </Box>
      ))}
    </Paper>
  );
}
