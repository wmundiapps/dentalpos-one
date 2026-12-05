import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Paper, Typography } from "@mui/material";
import { appointmentFlowAction, loadBackendAppointments, type BackendAppointment, type FlowAction } from "../services/AppointmentApi";

// Painel de atendimento no celular: fila do dia por consultório, com um botão grande para o próximo passo de cada paciente.
type FlowStatus = "SCHEDULED" | "CONFIRMED" | "WAITING" | "ROOM_PREPARATION" | "IN_PROGRESS" | "COMPLETED";
const LABELS: Record<FlowStatus, string> = { SCHEDULED: "Agendado", CONFIRMED: "Confirmado", WAITING: "Aguardando", ROOM_PREPARATION: "Sala em preparação", IN_PROGRESS: "Em atendimento", COMPLETED: "Finalizado" };
const COLORS: Record<FlowStatus, { bg: string; fg: string; border: string }> = {
  SCHEDULED: { bg: "#F1F5F9", fg: "#334155", border: "#94A3B8" }, CONFIRMED: { bg: "#E0F2FE", fg: "#075985", border: "#0EA5E9" }, WAITING: { bg: "#FEF3C7", fg: "#92400E", border: "#F59E0B" },
  ROOM_PREPARATION: { bg: "#DBEAFE", fg: "#1E40AF", border: "#3B82F6" }, IN_PROGRESS: { bg: "#DCFCE7", fg: "#166534", border: "#22C55E" }, COMPLETED: { bg: "#F3E8FF", fg: "#6B21A8", border: "#A855F7" },
};
const ORDER: Record<FlowStatus, number> = { IN_PROGRESS: 0, ROOM_PREPARATION: 1, WAITING: 2, CONFIRMED: 3, SCHEDULED: 4, COMPLETED: 5 };
const isFlow = (s: string): s is FlowStatus => s in LABELS;
const sameDay = (iso: string, ref: Date) => { const d = new Date(iso); return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate(); };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const doctorName = (a: BackendAppointment) => `${a.doctor?.user?.firstName || ""} ${a.doctor?.user?.lastName || ""}`.trim() || "Profissional";
const place = (a: BackendAppointment) => a.room?.trim() || doctorName(a);

function nextActions(status: string): Array<{ label: string; action: FlowAction; primary: boolean }> {
  switch (status) {
    case "SCHEDULED": case "CONFIRMED": return [{ label: "Confirmar chegada", action: "ARRIVED", primary: true }];
    case "WAITING": return [{ label: "Iniciar atendimento", action: "START", primary: true }, { label: "Sala em preparação", action: "PREPARE_ROOM", primary: false }];
    case "ROOM_PREPARATION": return [{ label: "Iniciar atendimento", action: "START", primary: true }];
    case "IN_PROGRESS": return [{ label: "Atendimento finalizado", action: "FINISH", primary: true }];
    default: return [];
  }
}

export default function MobileFlow() {
  const [items, setItems] = useState<BackendAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try { const all = await loadBackendAppointments(); const today = new Date(); setItems(all.filter((a) => isFlow(a.status) && sameDay(a.scheduledAt, today))); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Erro ao carregar o painel."); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(true), 30000); return () => window.clearInterval(t); }, [load]);

  const run = async (id: string, action: FlowAction) => {
    setBusy(id);
    try { await appointmentFlowAction(id, action); await load(true); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao atualizar."); await load(true); } finally { setBusy(""); }
  };

  const groups = useMemo(() => {
    const split = new Set(items.map(place)).size > 1;
    const map = new Map<string, BackendAppointment[]>();
    for (const a of items) { const k = split ? place(a) : "Fila do dia"; map.set(k, [...(map.get(k) || []), a]); }
    const sortFn = (a: BackendAppointment, b: BackendAppointment) => ORDER[a.status as FlowStatus] - ORDER[b.status as FlowStatus] || a.scheduledAt.localeCompare(b.scheduledAt);
    return [...map.entries()].map(([name, rows]) => ({ name, rows: [...rows].sort(sortFn) })).sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);
  const count = (s: FlowStatus) => items.filter((a) => a.status === s).length;

  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", alignItems: "center" }}>
        <Chip label={`Aguardando ${count("WAITING")}`} sx={{ bgcolor: COLORS.WAITING.bg, color: COLORS.WAITING.fg, fontWeight: 800 }} />
        <Chip label={`Atendendo ${count("IN_PROGRESS")}`} sx={{ bgcolor: COLORS.IN_PROGRESS.bg, color: COLORS.IN_PROGRESS.fg, fontWeight: 800 }} />
        <Chip label={`Finalizados ${count("COMPLETED")}`} sx={{ bgcolor: COLORS.COMPLETED.bg, color: COLORS.COMPLETED.fg, fontWeight: 800 }} />
        <Box sx={{ flex: 1 }} />
        <Button size="small" onClick={() => void load()} disabled={loading}>Atualizar</Button>
      </Box>
      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      {!loading && items.length === 0 && <Alert severity="info">Nenhum paciente agendado para hoje.</Alert>}
      {groups.map((g) => (
        <Box key={g.name} sx={{ display: "grid", gap: 1 }}>
          {groups.length > 1 && <Typography sx={{ fontWeight: 900, bgcolor: "#0F172A", color: "#fff", px: 1.5, py: 0.8, borderRadius: 2 }}>{g.name}</Typography>}
          {g.rows.map((a) => {
            const st = a.status as FlowStatus; const c = COLORS[st];
            return (
              <Paper key={a.id} elevation={0} sx={{ p: 1.5, borderRadius: 3, bgcolor: c.bg, borderLeft: `6px solid ${c.border}`, display: "grid", gap: 1 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                  <Typography sx={{ fontWeight: 900, fontSize: 18 }}>{hhmm(a.scheduledAt)}</Typography>
                  <Chip size="small" label={LABELS[st]} sx={{ bgcolor: "#fff", color: c.fg, border: `1px solid ${c.border}`, fontWeight: 800 }} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{a.patient?.fullName || "Paciente"}</Typography>
                  <Typography variant="body2" color="text.secondary">{[a.procedure, `Dr(a). ${doctorName(a)}`, a.room].filter(Boolean).join(" • ")}</Typography>
                </Box>
                <Box sx={{ display: "grid", gap: 0.8 }}>
                  {nextActions(a.status).map((b) => <Button key={b.action} size="large" variant={b.primary ? "contained" : "outlined"} disabled={busy === a.id} onClick={() => void run(a.id, b.action)}>{b.label}</Button>)}
                  {a.status === "WAITING" && <Button size="small" color="inherit" disabled={busy === a.id} onClick={() => void run(a.id, "UNDO_ARRIVAL")}>Desfazer chegada</Button>}
                </Box>
              </Paper>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}
