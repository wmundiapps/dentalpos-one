import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, IconButton, Paper, Typography } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { appointmentFlowAction, loadBackendAppointments, type BackendAppointment, type FlowAction } from "../services/AppointmentApi";

// Agenda do celular: um dia por vez, cartões grandes, chegada com um toque e ligação/WhatsApp direto.
const STATUS: Record<string, { label: string; color: "default" | "info" | "warning" | "success" | "secondary" | "error" }> = {
  SCHEDULED: { label: "Agendado", color: "default" }, CONFIRMED: { label: "Confirmado", color: "info" }, WAITING: { label: "Aguardando", color: "warning" },
  ROOM_PREPARATION: { label: "Sala em preparação", color: "info" }, IN_PROGRESS: { label: "Em atendimento", color: "success" }, COMPLETED: { label: "Finalizado", color: "secondary" },
  NO_SHOW: { label: "Faltou", color: "error" }, CANCELLED: { label: "Cancelado", color: "default" },
};
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const digits = (v?: string | null) => String(v || "").replace(/\D/g, "");

export default function MobileAgenda() {
  const [day, setDay] = useState(() => new Date());
  const [all, setAll] = useState<BackendAppointment[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setAll(await loadBackendAppointments()); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao carregar a agenda."); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 60000); return () => window.clearInterval(t); }, [load]);

  const rows = useMemo(() => all.filter((a) => ymd(new Date(a.scheduledAt)) === ymd(day) && a.status !== "CANCELLED").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)), [all, day]);
  const move = (n: number) => setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12));
  const act = async (id: string, action: FlowAction) => { setBusy(id); try { await appointmentFlowAction(id, action); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível atualizar."); } finally { setBusy(""); } };
  const isToday = ymd(day) === ymd(new Date());

  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <Paper variant="outlined" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", p: 0.5, borderRadius: 3 }}>
        <IconButton onClick={() => move(-1)} aria-label="Dia anterior"><ChevronLeftIcon /></IconButton>
        <Box sx={{ textAlign: "center" }} onClick={() => setDay(new Date())}>
          <Typography sx={{ fontWeight: 900, textTransform: "capitalize" }}>{day.toLocaleDateString("pt-BR", { weekday: "long" })}{isToday ? " (hoje)" : ""}</Typography>
          <Typography variant="body2" color="text.secondary">{day.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })} • {rows.length} consulta(s)</Typography>
        </Box>
        <IconButton onClick={() => move(1)} aria-label="Próximo dia"><ChevronRightIcon /></IconButton>
      </Paper>
      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      {!loading && rows.length === 0 && <Alert severity="info">Nenhuma consulta neste dia.</Alert>}
      {rows.map((a) => {
        const st = STATUS[a.status] || { label: a.status, color: "default" as const };
        const phone = digits(a.patient?.phone);
        const doctor = `${a.doctor?.user?.firstName || ""} ${a.doctor?.user?.lastName || ""}`.trim();
        return (
          <Paper key={a.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3, display: "grid", gap: 1 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "center" }}>
              <Typography sx={{ fontWeight: 900, fontSize: 20 }}>{hhmm(a.scheduledAt)}</Typography>
              <Chip size="small" color={st.color} label={st.label} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{a.patient?.fullName || "Paciente"}</Typography>
              <Typography variant="body2" color="text.secondary">{[a.procedure, doctor && `Dr(a). ${doctor}`, a.room].filter(Boolean).join(" • ")}</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {["SCHEDULED", "CONFIRMED", "NO_SHOW"].includes(a.status) && <Button variant="contained" disabled={busy === a.id} onClick={() => void act(a.id, "ARRIVED")}>Chegou</Button>}
              {a.status === "WAITING" && <Button variant="contained" disabled={busy === a.id} onClick={() => void act(a.id, "START")}>Iniciar atendimento</Button>}
              {a.status === "ROOM_PREPARATION" && <Button variant="contained" disabled={busy === a.id} onClick={() => void act(a.id, "START")}>Iniciar atendimento</Button>}
              {a.status === "IN_PROGRESS" && <Button variant="contained" color="success" disabled={busy === a.id} onClick={() => void act(a.id, "FINISH")}>Finalizar</Button>}
              {phone && <Button variant="outlined" href={`tel:+55${phone}`}>Ligar</Button>}
              {phone && <Button variant="outlined" color="success" href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer">WhatsApp</Button>}
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}
