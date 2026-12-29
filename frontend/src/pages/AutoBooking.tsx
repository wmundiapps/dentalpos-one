import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, TextField, Typography } from "@mui/material";
import { bookFirst, doReschedule, loadAutoInfo, loadReschedule, type AutoDay } from "../services/AutoBookingApi";

const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

// Página pública: /consulta?clinicId=... (primeira consulta) e /reagendar?clinicId=...&t=... (reagendar depois de falta, 1 vez).
export default function AutoBooking({ mode }: { mode: "first" | "reschedule" }) {
  const params = new URLSearchParams(window.location.search);
  const clinicId = params.get("clinicId") || "";
  const token = params.get("t") || "";
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<AutoDay[]>([]);
  const [clinic, setClinic] = useState("");
  const [blocked, setBlocked] = useState("");
  const [notice, setNotice] = useState("");
  const [pick, setPick] = useState<{ dateISO: string; time: string } | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    (async () => {
      try {
        if (mode === "first") {
          const r = await loadAutoInfo(clinicId);
          setClinic(r.clinic.name);
          if (!r.enabled) setBlocked(r.message || "Agendamento indisponível.");
          else { setDays(r.days || []); setNotice(r.notice || ""); }
        } else {
          const r = await loadReschedule(token);
          if (!r.eligible) setBlocked(r.message || "Não foi possível reagendar online.");
          else { setDays(r.days || []); setNotice(r.notice || ""); setName(r.patientName || ""); }
        }
      } catch (e) { setBlocked(e instanceof Error ? e.message : "Não foi possível carregar."); }
      finally { setLoading(false); }
    })();
  }, [mode, clinicId, token]);

  const confirm = async () => {
    if (!pick) return;
    setBusy(true); setError("");
    try {
      const r = mode === "first" ? await bookFirst(clinicId, { fullName: name, phone, ...pick }) : await doReschedule(token, pick);
      setDone(`${r.message} ${fmtDay(pick.dateISO)}, às ${pick.time}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir."); }
    finally { setBusy(false); }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f4f7fb", p: { xs: 2, md: 4 }, display: "flex", justifyContent: "center" }}>
      <Paper sx={{ p: { xs: 2, md: 4 }, maxWidth: 560, width: "100%", alignSelf: "flex-start" }}>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>{mode === "first" ? "Agende a sua consulta" : "Reagendar a sua consulta"}</Typography>
        {clinic && <Typography color="text.secondary" sx={{ mb: 2 }}>{clinic}</Typography>}
        {loading ? <CircularProgress /> : done ? <Alert severity="success">{done}</Alert> : blocked ? <Alert severity="info">{blocked}</Alert> : (
          <Stack spacing={2}>
            {notice && <Alert severity="warning" sx={{ fontWeight: 700 }}>{notice}</Alert>}
            {!days.length && <Alert severity="info">Não há horários livres nos próximos dias. Entre em contato com a clínica pelo telefone ou WhatsApp.</Alert>}
            {days.map((d) => (
              <Box key={d.dateISO}>
                <Typography  sx={{ fontWeight: 700, textTransform: "capitalize" }}>{fmtDay(d.dateISO)}</Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, flexWrap: "wrap", gap: 1 }}>
                  {d.times.map((t) => (
                    <Chip key={t} label={t} clickable color={pick?.dateISO === d.dateISO && pick.time === t ? "primary" : "default"} onClick={() => setPick({ dateISO: d.dateISO, time: t })} />
                  ))}
                </Stack>
              </Box>
            ))}
            {pick && mode === "first" && (
              <>
                <TextField label="Nome completo" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
                <TextField label="WhatsApp com DDD" value={phone} onChange={(e) => setPhone(e.target.value)} fullWidth />
              </>
            )}
            {error && <Alert severity="error">{error}</Alert>}
            {pick && <Button variant="contained" size="large" disabled={busy || (mode === "first" && (name.trim().length < 3 || phone.replace(/\D/g, "").length < 10))} onClick={confirm}>{busy ? "Confirmando..." : `Confirmar ${fmtDay(pick.dateISO)} às ${pick.time}`}</Button>}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
