import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Typography } from "@mui/material";
import ReportGmailerrorredIcon from "@mui/icons-material/ReportGmailerrorred";
import { createReceptionAlert, loadReceptionAlerts, resolveReceptionAlert, type ReceptionAlert } from "../../services/ReceptionAlertApi";

// Alerta para a recepção: paciente que ficou devendo, sumiu ou causou confusão. `manage` mostra os botões de criar e encerrar.
export default function ReceptionAlertBanner({ patientId, manage = false }: { patientId?: string | null; manage?: boolean }) {
  const [alerts, setAlerts] = useState<ReceptionAlert[]>([]);
  const [kinds, setKinds] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("DEVENDO");
  const [note, setNote] = useState("");
  const [block, setBlock] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!patientId) { setAlerts([]); return; }
    loadReceptionAlerts(patientId).then((d) => { setAlerts(d.alerts); setKinds(d.kinds); }).catch(() => setAlerts([]));
  }, [patientId]);
  useEffect(load, [load]);

  const save = async () => {
    if (!patientId) return;
    setError("");
    try {
      await createReceptionAlert(patientId, { kind, note, blockBooking: block });
      setOpen(false); setNote(""); load();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  const resolve = async (a: ReceptionAlert) => {
    if (!window.confirm("Encerrar este alerta? O paciente poderá voltar a agendar.")) return;
    try { await resolveReceptionAlert(a.id); load(); } catch (e) { window.alert(e instanceof Error ? e.message : "Não foi possível encerrar."); }
  };

  if (!patientId) return null;
  return (
    <Box sx={{ mb: 1.5 }}>
      {alerts.map((a) => (
        <Alert key={a.id} severity="error" icon={<ReportGmailerrorredIcon />} sx={{ mb: 1, border: "2px solid", borderColor: "error.main" }}
          action={manage ? <Button color="inherit" size="small" onClick={() => resolve(a)}>Encerrar alerta</Button> : undefined}>
          <Typography sx={{ fontWeight: 900 }}>ALERTA DA RECEPÇÃO — {kinds[a.kind] || a.kind}{a.blockBooking ? " — NÃO AGENDAR" : ""}</Typography>
          {a.note && <Typography variant="body2">{a.note}</Typography>}
          <Typography variant="caption">{a.createdByName ? `Por ${a.createdByName} em ` : "Em "}{new Date(a.createdAt).toLocaleDateString("pt-BR")}</Typography>
        </Alert>
      ))}
      {manage && <Button size="small" color="error" variant="outlined" onClick={() => setOpen(true)}>Criar alerta para a recepção</Button>}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Alerta para a recepção</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          <TextField select label="Motivo" value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(kinds).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
          </TextField>
          <TextField multiline rows={3} required label="O que aconteceu" value={note} onChange={(e) => setNote(e.target.value)} />
          <FormControlLabel control={<Checkbox checked={block} onChange={(e) => setBlock(e.target.checked)} />} label="Bloquear novos agendamentos até encerrar o alerta" />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="contained" color="error" onClick={save}>Salvar alerta</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
