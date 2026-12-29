import { useEffect, useState } from "react";
import { Alert, Box, Button, FormControlLabel, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import { loadAutoSettings, saveAutoSettings, type AutoSettings } from "../services/AutoBookingApi";

export default function AutoBookingSettings() {
  const [s, setS] = useState<AutoSettings | null>(null);
  const [times, setTimes] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { loadAutoSettings().then((r) => { setS(r); setTimes(r.times.join(", ")); }).catch((e) => setErr(e.message)); }, []);
  if (!s) return <Box sx={{ p: 3 }}>{err ? <Alert severity="error">{err}</Alert> : "Carregando..."}</Box>;
  const clinicLink = `${window.location.origin}/consulta?clinicId=${encodeURIComponent(localStorage.getItem("dentalpos.clinicId") || "")}`;
  const syncBot = async () => {
    setMsg(""); setErr("");
    try {
      const r = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:3000/api"}/revah-bridge/bot`, { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("dentalpos.token") || ""}`, "X-Clinic-ID": localStorage.getItem("dentalpos.clinicId") || "" } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error || "Não foi possível atualizar o bot.");
      setMsg("Bot do WhatsApp atualizado com as regras de agendamento, remarcação, financeiro e sugestões.");
    } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao atualizar o bot."); }
  };
  const save = async () => {
    setMsg(""); setErr("");
    try {
      const list = times.split(/[,\s;]+/).filter(Boolean);
      const r = await saveAutoSettings({ enabled: s.enabled, times: list, daysAhead: s.daysAhead, rescheduleDays: s.rescheduleDays, returnIntervalDays: s.returnIntervalDays, durationMinutes: s.durationMinutes });
      setS(r); setTimes(r.times.join(", ")); setMsg("Salvo.");
    } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao salvar."); }
  };
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 720 }}>
      <Typography variant="h5" gutterBottom sx={{ fontWeight: 800 }}>Agendamento automático</Typography>
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <FormControlLabel control={<Switch checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} />} label="Ligar a primeira consulta e o reagendamento automáticos" />
          <TextField label="Horários da primeira consulta (todos os dias)" helperText="Separe por vírgula. Ex.: 08:30, 11:45, 13:50, 17:45" value={times} onChange={(e) => setTimes(e.target.value)} />
          <TextField label="Duração da consulta (min)" type="number" value={s.durationMinutes} onChange={(e) => setS({ ...s, durationMinutes: Number(e.target.value) })} />
          <TextField label="Dias à frente para oferecer" type="number" value={s.daysAhead} onChange={(e) => setS({ ...s, daysAhead: Number(e.target.value) })} />
          <TextField label="Prazo para reagendar depois da falta (dias)" type="number" value={s.rescheduleDays} onChange={(e) => setS({ ...s, rescheduleDays: Number(e.target.value) })} helperText="Só 1 reagendamento por paciente. Depois do prazo, o paciente é orientado a falar com a clínica." />
          <TextField label="Intervalo de retorno para remarcar (dias)" type="number" value={s.returnIntervalDays} onChange={(e) => setS({ ...s, returnIntervalDays: Number(e.target.value) })} helperText="Ex.: 15, 21, 30. No portal do paciente (usuário = primeiro nome, senha = CPF) a remarcação vale uma vez, para até esse número de dias depois da data original. Para um paciente específico, escreva INTERVALO=21 nas observações da consulta." />
          <TextField label="Link do portal do paciente" value={clinicLink.replace("/consulta", "/paciente")} slotProps={{ input: { readOnly: true } }} />
          <Alert severity="info">A página só marca a consulta de avaliação. Quem precisa de procedimento é orientado a falar com a clínica.</Alert>
          <TextField label="Link para divulgar (WhatsApp, Instagram, anúncios)" value={clinicLink} slotProps={{ input: { readOnly: true } }} />
          {msg && <Alert severity="success">{msg}</Alert>}
          {err && <Alert severity="error">{err}</Alert>}
          <Button variant="contained" onClick={save}>Salvar</Button>
          <Button variant="outlined" onClick={syncBot}>Atualizar o bot do WhatsApp (Marketing)</Button>
        </Stack>
      </Paper>
    </Box>
  );
}
