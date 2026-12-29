import { useState } from "react";
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from "@mui/material";
import { portalLogin, portalReschedule, portalView, type PortalView } from "../services/AutoBookingApi";

const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
const fmtAt = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

// Página pública /paciente?clinicId=...: usuário = primeiro nome, senha = CPF. Mostra só a consulta do próprio paciente.
export default function PatientPortal() {
  const clinicId = new URLSearchParams(window.location.search).get("clinicId") || "";
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [view, setView] = useState<PortalView | null>(null);
  const [pick, setPick] = useState<{ dateISO: string; time: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const enter = async () => {
    setBusy(true); setError("");
    try { const r = await portalLogin(clinicId, user, password); setToken(r.token); setPassword(""); setView(await portalView(r.token)); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  };
  const confirm = async () => {
    if (!pick) return;
    setBusy(true); setError("");
    try { const r = await portalReschedule(token, pick); setDone(`${r.message} ${fmtAt(r.at)}.`); setView(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível remarcar."); }
    finally { setBusy(false); }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f4f7fb", p: { xs: 2, md: 4 }, display: "flex", justifyContent: "center" }}>
      <Paper sx={{ p: { xs: 2, md: 4 }, maxWidth: 560, width: "100%", alignSelf: "flex-start" }}>
        <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>Área do paciente</Typography>
        {done ? <Alert severity="success">{done}</Alert> : !view ? (
          <Stack spacing={2}>
            <TextField label="Usuário (seu primeiro nome)" value={user} onChange={(e) => setUser(e.target.value)} fullWidth />
            <TextField label="Senha (seu CPF)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth />
            {error && <Alert severity="error">{error}</Alert>}
            <Button variant="contained" size="large" disabled={busy || !user.trim() || password.replace(/\D/g, "").length < 11} onClick={enter}>Entrar</Button>
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Typography>Olá, {view.firstName}!</Typography>
            {view.appointment ? <Alert severity="info">Sua consulta: <b>{fmtAt(view.appointment.at)}</b> ({view.appointment.procedure})</Alert> : null}
            {view.rule && <Alert severity="warning">{view.rule}</Alert>}
            {view.message && <Alert severity="info">{view.message}</Alert>}
            {view.canReschedule && (view.days || []).map((d) => (
              <Box key={d.dateISO}>
                <Typography sx={{ fontWeight: 700, textTransform: "capitalize" }}>{fmtDay(d.dateISO)}</Typography>
                <Stack direction="row" useFlexGap sx={{ mt: 0.5, flexWrap: "wrap", gap: 1 }}>
                  {d.times.map((t) => <Chip key={t} label={t} clickable color={pick?.dateISO === d.dateISO && pick.time === t ? "primary" : "default"} onClick={() => setPick({ dateISO: d.dateISO, time: t })} />)}
                </Stack>
              </Box>
            ))}
            {error && <Alert severity="error">{error}</Alert>}
            {pick && <Button variant="contained" size="large" disabled={busy} onClick={confirm}>{`Remarcar para ${fmtDay(pick.dateISO)} às ${pick.time}`}</Button>}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
