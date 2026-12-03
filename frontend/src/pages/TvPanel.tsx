import { useCallback, useEffect, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { loadBackendAppointments, type BackendAppointment } from "../services/AppointmentApi";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
type TvItem = { id: string; status: string; time: string; name: string; doctor: string; room: string };

// Painel para a TV da recepção: tela cheia, sem menu, letras grandes e nomes protegidos (primeiro nome + inicial).
const sameDay = (iso: string, ref: Date) => { const d = new Date(iso); return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate(); };
const shortName = (full: string) => { const p = full.trim().split(/\s+/); const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); return p.length < 2 ? cap(p[0] || "Paciente") : `${cap(p[0])} ${p[p.length - 1].charAt(0).toUpperCase()}.`; };
const fromApp = (a: BackendAppointment): TvItem => ({ id: a.id, status: a.status, time: new Date(a.scheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), name: shortName(a.patient?.fullName || "Paciente"), doctor: `${a.doctor?.user?.firstName || ""} ${a.doctor?.user?.lastName || ""}`.trim(), room: a.room?.trim() || "" });
const clinicLocal = () => { try { return JSON.parse(localStorage.getItem("dentalpos.clinic.identity.v1") || "{}").name || "CompletoDonto"; } catch { return "CompletoDonto"; } };

export default function TvPanel() {
  const token = new URLSearchParams(window.location.search).get("t") || "";
  const [items, setItems] = useState<TvItem[]>([]);
  const [clinic, setClinic] = useState(clinicLocal());
  const [revoked, setRevoked] = useState("");
  const [now, setNow] = useState(new Date());
  const [offline, setOffline] = useState(false);
  const [fs, setFs] = useState(Boolean(document.fullscreenElement));

  const load = useCallback(async () => {
    try {
      if (token) {
        const r = await fetch(`${API}/public/tv-panel?t=${encodeURIComponent(token)}`, { cache: "no-store" });
        if (r.status === 401) { const d = await r.json().catch(() => ({})); setRevoked(d?.error || "Link inválido."); return; }
        if (!r.ok) throw new Error("falha");
        const d = await r.json() as { clinicName: string; items: TvItem[] };
        setItems(d.items); setClinic(d.clinicName); setRevoked("");
      } else {
        const all = await loadBackendAppointments();
        const today = new Date();
        setItems(all.filter((a) => sameDay(a.scheduledAt, today)).map(fromApp));
      }
      setOffline(false);
    } catch { setOffline(true); }
  }, [token]);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 15000);
    const c = window.setInterval(() => setNow(new Date()), 1000);
    const onFs = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    let lock: { release: () => Promise<void> } | null = null;
    const keepAwake = async () => { try { lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") || null; } catch { /* opcional */ } };
    void keepAwake();
    const onVis = () => { if (document.visibilityState === "visible") void keepAwake(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(t); window.clearInterval(c); document.removeEventListener("fullscreenchange", onFs); document.removeEventListener("visibilitychange", onVis); void lock?.release(); };
  }, [load]);

  const byTime = (a: TvItem, b: TvItem) => a.time.localeCompare(b.time);
  const inService = items.filter((a) => a.status === "IN_PROGRESS" || a.status === "ROOM_PREPARATION").sort(byTime);
  const waiting = items.filter((a) => a.status === "WAITING").sort(byTime);
  const coming = items.filter((a) => a.status === "CONFIRMED" || a.status === "SCHEDULED").sort(byTime).slice(0, 6);

  const card = (a: TvItem, color: string, sub: string) => (
    <Box key={a.id} sx={{ bgcolor: "rgba(255,255,255,0.07)", borderLeft: `10px solid ${color}`, borderRadius: 3, px: 4, py: 2.2, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
      <Box>
        <Typography sx={{ fontSize: { xs: 28, md: 44 }, fontWeight: 900, lineHeight: 1.1 }}>{a.name}</Typography>
        <Typography sx={{ fontSize: { xs: 16, md: 24 }, opacity: 0.8 }}>{[a.doctor ? `Dr(a). ${a.doctor}` : "", a.room].filter(Boolean).join(" • ") || "Consultório"}</Typography>
      </Box>
      <Typography sx={{ fontSize: { xs: 16, md: 26 }, fontWeight: 800, color, textAlign: "right" }}>{sub}</Typography>
    </Box>
  );
  const column = (title: string, color: string, rows: TvItem[], sub: (a: TvItem) => string, empty: string) => (
    <Box sx={{ display: "grid", gap: 1.5, alignContent: "start" }}>
      <Typography sx={{ fontSize: { xs: 20, md: 30 }, fontWeight: 900, letterSpacing: 2, color, textTransform: "uppercase" }}>{title}</Typography>
      {rows.length === 0 ? <Typography sx={{ fontSize: 22, opacity: 0.5 }}>{empty}</Typography> : rows.map((a) => card(a, color, sub(a)))}
    </Box>
  );

  if (revoked) return <Box sx={{ minHeight: "100vh", bgcolor: "#0B1220", color: "#fff", display: "grid", placeItems: "center", p: 4, textAlign: "center" }}><Typography sx={{ fontSize: 28, fontWeight: 800 }}>{revoked}</Typography></Box>;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#0B1220", color: "#fff", p: { xs: 2, md: 5 }, cursor: fs ? "none" : "default" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4, gap: 2, flexWrap: "wrap" }}>
        <Typography sx={{ fontSize: { xs: 26, md: 42 }, fontWeight: 900 }}>{clinic}</Typography>
        <Box sx={{ textAlign: "right" }}>
          <Typography sx={{ fontSize: { xs: 30, md: 56 }, fontWeight: 900, lineHeight: 1 }}>{now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Typography>
          <Typography sx={{ opacity: 0.7, fontSize: { xs: 14, md: 20 } }}>{now.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</Typography>
        </Box>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, gap: { xs: 3, md: 6 } }}>
        {column("Em atendimento", "#22C55E", inService, (a) => (a.status === "ROOM_PREPARATION" ? "Preparando a sala" : "Em atendimento"), "Nenhum atendimento agora")}
        <Box sx={{ display: "grid", gap: 4, alignContent: "start" }}>
          {column("Aguardando", "#F59E0B", waiting, () => "Aguarde ser chamado", "Ninguém aguardando")}
          {coming.length > 0 && column("Próximos", "#38BDF8", coming, (a) => a.time, "")}
        </Box>
      </Box>
      {offline && <Typography sx={{ position: "fixed", bottom: 12, left: 16, color: "#FCA5A5", fontSize: 16 }}>Sem conexão — tentando atualizar…</Typography>}
      {!fs && <Button variant="contained" sx={{ position: "fixed", bottom: 16, right: 16 }} onClick={() => void document.documentElement.requestFullscreen?.()}>Tela cheia</Button>}
    </Box>
  );
}
