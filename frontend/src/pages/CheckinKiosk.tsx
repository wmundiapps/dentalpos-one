import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";
import { describeFace, loadFaceApi, useCamera } from "../utils/faceCamera";

// Tablet de autoatendimento: o paciente se identifica pelo rosto (ou digita o CPF) e a chegada vai direto para o painel.
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
type Appt = { id: string; time: string; doctor: string };
type Out = { status: "ARRIVED" | "CHOOSE" | "NO_APPT" | "ALREADY" | "DONE_ALREADY" | "NONE"; firstName?: string; appointment?: Appt; appointments?: Appt[]; ticket?: string };
type Screen = "scan" | "cpf" | "choose" | "done";

const maskCpf = (d: string) => d.replace(/(\d{3})(\d{0,3})(\d{0,3})(\d{0,2}).*/, (_m, a, b, c, e) => [a, b && `.${b}`, c && `.${c}`, e && `-${e}`].filter(Boolean).join(""));
const dr = (n: string) => (n ? `Dr(a). ${n}` : "");

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}

export default function CheckinKiosk() {
  const token = new URLSearchParams(window.location.search).get("t") || "";
  const [screen, setScreen] = useState<Screen>("scan");
  const { videoRef, ready, error: camError, retry } = useCamera(screen === "scan");
  const [hint, setHint] = useState("Carregando…");
  const [out, setOut] = useState<Out | null>(null);
  const [cpf, setCpf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [misses, setMisses] = useState(0);
  const working = useRef(false);
  const pausedUntil = useRef(0);

  const reset = useCallback(() => { setScreen("scan"); setOut(null); setCpf(""); setError(""); setMisses(0); setHint("Olhe para a câmera"); pausedUntil.current = Date.now() + 500; }, []);

  // Volta sozinho para a leitura depois de mostrar o resultado.
  useEffect(() => {
    if (screen !== "done") return;
    const t = window.setTimeout(reset, 8000);
    return () => window.clearTimeout(t);
  }, [screen, reset]);
  useEffect(() => {
    if (screen !== "cpf" && screen !== "choose") return;
    const t = window.setTimeout(reset, 90000);
    return () => window.clearTimeout(t);
  }, [screen, cpf, reset]);

  const show = (o: Out) => { setOut(o); setScreen(o.status === "CHOOSE" ? "choose" : "done"); };

  useEffect(() => {
    if (screen !== "scan" || !ready) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      let faceapi: Awaited<ReturnType<typeof loadFaceApi>>;
      try { faceapi = await loadFaceApi(); } catch { setHint("Não consegui carregar o reconhecimento. Digite o CPF."); return; }
      setHint("Olhe para a câmera");
      const tick = async () => {
        if (stop) return;
        if (!working.current && Date.now() > pausedUntil.current && videoRef.current) {
          working.current = true;
          try {
            const d = await describeFace(faceapi, videoRef.current);
            if (d.count === 0) setHint("Olhe para a câmera");
            else if (d.count > 1) setHint("Uma pessoa por vez, por favor");
            else if (d.far) setHint("Chegue um pouco mais perto");
            else if (d.descriptor) {
              setHint("Reconhecendo…");
              const r = await post<Out>("/public/checkin/face", { t: token, descriptor: d.descriptor });
              if (r.status === "NONE") { setMisses((n) => n + 1); setHint("Não consegui te reconhecer. Tente de novo ou digite o CPF."); pausedUntil.current = Date.now() + 2500; }
              else show(r);
            }
          } catch (e) { setHint(e instanceof Error ? e.message : "Erro no reconhecimento."); pausedUntil.current = Date.now() + 5000; }
          finally { working.current = false; }
        }
        timer = setTimeout(() => void tick(), 700);
      };
      void tick();
    })();
    return () => { stop = true; clearTimeout(timer); };
  }, [screen, ready, token, videoRef]);

  const sendCpf = async () => {
    setBusy(true); setError("");
    try { show(await post<Out>("/public/checkin/cpf", { t: token, cpf })); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível consultar."); }
    finally { setBusy(false); }
  };
  const confirm = async (appointmentId: string) => {
    setBusy(true); setError("");
    try { const r = await post<Out>("/public/checkin/confirm", { t: token, ticket: out?.ticket, appointmentId }); show({ ...r, firstName: out?.firstName }); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível confirmar."); }
    finally { setBusy(false); }
  };

  const shell = (children: React.ReactNode) => (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F1F7F4", display: "grid", placeItems: "center", p: 3 }}>
      <Box sx={{ width: "min(780px, 100%)", textAlign: "center", display: "grid", gap: 2.5 }}>{children}</Box>
    </Box>
  );
  const big = { fontSize: { xs: 28, md: 44 }, fontWeight: 900, color: "#0f5132", lineHeight: 1.15 } as const;

  if (token.length < 43) return shell(<Alert severity="error">Este link do tablet está incompleto ou foi alterado (aplicativos como o WhatsApp podem cortar caracteres). Gere um novo link em Painel de atendimentos &gt; Tablet de chegada e abra-o direto no navegador do tablet.</Alert>);

  if (screen === "done" && out) {
    const ok = out.status === "ARRIVED";
    const msg = out.status === "ARRIVED" ? `Sua chegada foi confirmada${out.appointment ? ` (${out.appointment.time}${out.appointment.doctor ? ` · ${dr(out.appointment.doctor)}` : ""})` : ""}. Aguarde ser chamado(a).`
      : out.status === "ALREADY" ? "Você já está na sala de espera. Aguarde ser chamado(a)."
      : out.status === "DONE_ALREADY" ? "O seu atendimento de hoje já foi iniciado ou concluído."
      : "Não encontramos uma consulta sua para hoje. Fale com a recepção, por favor.";
    return shell(<>
      <Typography sx={{ fontSize: 90 }}>{ok ? "✅" : "ℹ️"}</Typography>
      <Typography sx={big}>{out.firstName ? `Olá, ${out.firstName}!` : "Atenção"}</Typography>
      <Typography sx={{ fontSize: { xs: 20, md: 28 }, color: "#334155" }}>{msg}</Typography>
      <Box><Button size="large" variant="outlined" onClick={reset}>Voltar ao início</Button></Box>
    </>);
  }

  if (screen === "choose" && out) {
    return shell(<>
      <Typography sx={big}>Olá, {out.firstName}!</Typography>
      <Typography sx={{ fontSize: { xs: 18, md: 26 }, color: "#334155" }}>Toque na sua consulta para confirmar a chegada:</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ display: "grid", gap: 1.5 }}>
        {(out.appointments || []).map((a) => (
          <Button key={a.id} size="large" variant="contained" disabled={busy} sx={{ py: 2.2, fontSize: { xs: 20, md: 28 }, fontWeight: 800 }} onClick={() => void confirm(a.id)}>{a.time}{a.doctor ? ` — ${dr(a.doctor)}` : ""}</Button>
        ))}
      </Box>
      <Box><Button size="large" color="inherit" onClick={reset}>Não sou {out.firstName}</Button></Box>
    </>);
  }

  if (screen === "cpf") {
    const key = (k: string) => setCpf((c) => (k === "⌫" ? c.slice(0, -1) : c.length < 11 ? c + k : c));
    return shell(<>
      <Typography sx={big}>Digite o seu CPF</Typography>
      <Typography sx={{ fontSize: { xs: 30, md: 48 }, fontWeight: 800, letterSpacing: 2, minHeight: 64, color: "#111" }}>{maskCpf(cpf) || "___.___.___-__"}</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1.5, maxWidth: 460, mx: "auto", width: "100%" }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].map((k) => (
          <Button key={k} variant="outlined" size="large" sx={{ py: 2.2, fontSize: 28, fontWeight: 800, bgcolor: "#fff" }} onClick={() => key(k)}>{k}</Button>
        ))}
        <Button variant="contained" size="large" disabled={cpf.length !== 11 || busy} sx={{ py: 2.2, fontSize: 22, fontWeight: 800 }} onClick={() => void sendCpf()}>{busy ? "…" : "OK"}</Button>
      </Box>
      <Box><Button size="large" color="inherit" onClick={reset}>Voltar para a câmera</Button></Box>
    </>);
  }

  return shell(<>
    <Typography sx={big}>Confirme a sua chegada</Typography>
    <Box sx={{ position: "relative", width: "min(560px, 100%)", aspectRatio: "4 / 3", mx: "auto", borderRadius: 6, overflow: "hidden", bgcolor: "#000", boxShadow: 3 }}>
      <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
      {!ready && !camError && <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><CircularProgress /></Box>}
    </Box>
    {camError ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={retry}>Tentar de novo</Button>}>{camError}</Alert> : <Typography sx={{ fontSize: { xs: 20, md: 28 }, fontWeight: 700, color: "#334155" }}>{hint}</Typography>}
    <Box><Button size="large" variant={misses >= 2 || camError ? "contained" : "outlined"} sx={{ py: 1.6, px: 5, fontSize: 22, fontWeight: 800 }} onClick={() => { setScreen("cpf"); setCpf(""); setError(""); }}>Digitar CPF</Button></Box>
  </>);
}
