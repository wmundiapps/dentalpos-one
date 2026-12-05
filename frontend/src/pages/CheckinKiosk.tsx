import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, Typography } from "@mui/material";
import { describeFace, loadFaceApi, useCamera } from "../utils/faceCamera";

// Tablet de autoatendimento: o paciente se identifica pelo rosto (ou digita o CPF) e a chegada vai direto para o painel.
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
type Appt = { id: string; time: string; doctor: string };
type Out = { status: "ARRIVED" | "CHOOSE" | "NO_APPT" | "ALREADY" | "DONE_ALREADY" | "NONE"; firstName?: string; appointment?: Appt; appointments?: Appt[]; ticket?: string };
type Screen = "scan" | "cpf" | "choose" | "done" | "enroll";

const maskCpf = (d: string) => d.replace(/(\d{3})(\d{0,3})(\d{0,3})(\d{0,2}).*/, (_m, a, b, c, e) => [a, b && `.${b}`, c && `.${c}`, e && `-${e}`].filter(Boolean).join(""));
const dr = (n: string) => (n ? `Dr(a). ${n}` : "");

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}


const shellBox = (children: React.ReactNode) => (
  <Box sx={{ minHeight: "100vh", bgcolor: "#F1F7F4", display: "grid", placeItems: "center", p: 3 }}>
    <Box sx={{ width: "min(780px, 100%)", textAlign: "center", display: "grid", gap: 2.5 }}>{children}</Box>
  </Box>
);
const bigTitle = { fontSize: { xs: 28, md: 44 }, fontWeight: 900, color: "#0f5132", lineHeight: 1.15 } as const;
const maskDate = (d: string) => [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("/");

// Cadastro do próprio rosto: CPF + data de nascimento → autorização → captura. Quem já tem rosto cadastrado precisa da recepção.
function EnrollFlow({ token, onExit }: { token: string; onExit: () => void }) {
  type Step = "cpf" | "birth" | "consent" | "capture" | "done" | "stop";
  const [step, setStep] = useState<Step>("cpf");
  const [cpf, setCpf] = useState("");
  const [birth, setBirth] = useState("");
  const [name, setName] = useState("");
  const [ticket, setTicket] = useState("");
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { videoRef, ready, error: camError, retry } = useCamera(step === "capture");

  useEffect(() => {
    if (step !== "done" && step !== "stop") return;
    const t = window.setTimeout(onExit, 9000);
    return () => window.clearTimeout(t);
  }, [step, onExit]);
  useEffect(() => {
    if (step === "done" || step === "stop") return;
    const t = window.setTimeout(onExit, 120000);
    return () => window.clearTimeout(t);
  }, [step, cpf, birth, consent, onExit]);

  const check = async () => {
    setBusy(true); setError("");
    try {
      const iso = `${birth.slice(4, 8)}-${birth.slice(2, 4)}-${birth.slice(0, 2)}`;
      const r = await post<{ status: string; firstName?: string; ticket?: string }>("/public/checkin/enroll-check", { t: token, cpf, birthDate: iso });
      if (r.status === "OK") { setName(r.firstName || ""); setTicket(r.ticket || ""); setStep("consent"); }
      else if (r.status === "ALREADY") { setName(r.firstName || ""); setMsg("Seu rosto já está cadastrado. Para refazer o cadastro, fale com a recepção."); setStep("stop"); }
      else { setMsg("Não encontramos o seu cadastro com esses dados. Fale com a recepção, por favor."); setStep("stop"); }
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível conferir."); }
    finally { setBusy(false); }
  };

  const capture = async () => {
    if (!videoRef.current) return;
    setBusy(true); setError("");
    try {
      const faceapi = await loadFaceApi();
      const samples: number[][] = [];
      for (let i = 0; i < 14 && samples.length < 3; i++) {
        const d = await describeFace(faceapi, videoRef.current);
        if (d.descriptor) samples.push(d.descriptor);
        await new Promise((r) => setTimeout(r, 450));
      }
      if (samples.length < 3) throw new Error("Não consegui ver o seu rosto com nitidez. Olhe para a câmera, com boa luz, e tente de novo.");
      await post("/public/checkin/enroll", { t: token, ticket, samples, consent: true });
      setStep("done");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível cadastrar."); }
    finally { setBusy(false); }
  };

  if (step === "done") return shellBox(<><Typography sx={{ fontSize: 90 }}>✅</Typography><Typography sx={bigTitle}>Pronto, {name}!</Typography><Typography sx={{ fontSize: { xs: 20, md: 28 }, color: "#334155" }}>Seu rosto foi cadastrado. Da próxima vez, é só olhar para a câmera para confirmar a sua chegada.</Typography><Box><Button size="large" variant="outlined" onClick={onExit}>Voltar ao início</Button></Box></>);
  if (step === "stop") return shellBox(<><Typography sx={{ fontSize: 90 }}>ℹ️</Typography><Typography sx={{ fontSize: { xs: 22, md: 32 }, color: "#334155" }}>{msg}</Typography><Box><Button size="large" variant="outlined" onClick={onExit}>Voltar ao início</Button></Box></>);

  if (step === "consent") return shellBox(<>
    <Typography sx={bigTitle}>Olá, {name}!</Typography>
    <Typography sx={{ fontSize: { xs: 18, md: 24 }, color: "#334155", textAlign: "left" }}>Para confirmar a sua chegada pelo rosto, precisamos da sua autorização. Guardamos apenas um código do seu rosto, não a foto, e você pode pedir a remoção quando quiser na recepção.</Typography>
    <FormControlLabel sx={{ justifyContent: "center", "& .MuiFormControlLabel-label": { fontSize: { xs: 18, md: 24 }, fontWeight: 700 } }} control={<Checkbox size="large" checked={consent} onChange={(e) => setConsent(e.target.checked)} sx={{ "& svg": { fontSize: 44 } }} />} label="Eu autorizo o uso do reconhecimento facial" />
    <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
      <Button size="large" color="inherit" onClick={onExit}>Cancelar</Button>
      <Button size="large" variant="contained" disabled={!consent} sx={{ px: 6, py: 1.6, fontSize: 22, fontWeight: 800 }} onClick={() => setStep("capture")}>Continuar</Button>
    </Box>
  </>);

  if (step === "capture") return shellBox(<>
    <Typography sx={bigTitle}>Olhe para a câmera</Typography>
    <Box sx={{ position: "relative", width: "min(560px, 100%)", aspectRatio: "4 / 3", mx: "auto", borderRadius: 6, overflow: "hidden", bgcolor: "#000", boxShadow: 3 }}>
      <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
      {!ready && !camError && <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><CircularProgress /></Box>}
    </Box>
    {camError && <Alert severity="error" action={<Button color="inherit" size="small" onClick={retry}>Tentar de novo</Button>}>{camError}</Alert>}
    {error && <Alert severity="error">{error}</Alert>}
    <Typography sx={{ fontSize: { xs: 18, md: 24 }, color: "#334155" }}>Fique de frente, sem óculos escuros nem boné, com o rosto bem iluminado.</Typography>
    <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
      <Button size="large" color="inherit" onClick={onExit}>Cancelar</Button>
      <Button size="large" variant="contained" disabled={!ready || busy} sx={{ px: 6, py: 1.6, fontSize: 22, fontWeight: 800 }} onClick={() => void capture()}>{busy ? "Capturando…" : "Cadastrar meu rosto"}</Button>
    </Box>
  </>);

  // cpf / birth: teclado numérico grande
  const isCpf = step === "cpf";
  const value = isCpf ? cpf : birth;
  const max = isCpf ? 11 : 8;
  const setValue = isCpf ? setCpf : setBirth;
  const key = (k: string) => setValue((c) => (k === "⌫" ? c.slice(0, -1) : c.length < max ? c + k : c));
  const next = () => { if (isCpf) { setStep("birth"); setError(""); } else void check(); };
  return shellBox(<>
    <Typography sx={bigTitle}>{isCpf ? "Cadastrar meu rosto: digite o seu CPF" : "Digite a sua data de nascimento"}</Typography>
    <Typography sx={{ fontSize: { xs: 30, md: 48 }, fontWeight: 800, letterSpacing: 2, minHeight: 64, color: "#111" }}>{isCpf ? maskCpf(cpf) || "___.___.___-__" : maskDate(birth) || "__/__/____"}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1.5, maxWidth: 460, mx: "auto", width: "100%" }}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].map((k) => (
        <Button key={k} variant="outlined" size="large" sx={{ py: 2.2, fontSize: 28, fontWeight: 800, bgcolor: "#fff" }} onClick={() => key(k)}>{k}</Button>
      ))}
      <Button variant="contained" size="large" disabled={value.length !== max || busy} sx={{ py: 2.2, fontSize: 22, fontWeight: 800 }} onClick={next}>{busy ? "…" : "OK"}</Button>
    </Box>
    <Box><Button size="large" color="inherit" onClick={isCpf ? onExit : () => { setStep("cpf"); setBirth(""); }}>Voltar</Button></Box>
  </>);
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

  if (screen === "enroll") return <EnrollFlow token={token} onExit={reset} />;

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
    <Box><Button size="large" variant={misses >= 2 || camError ? "contained" : "outlined"} sx={{ py: 1.6, px: 5, fontSize: 22, fontWeight: 800 }} onClick={() => { setScreen("cpf"); setCpf(""); setError(""); }}>Digitar CPF</Button>
      <Button size="large" color="inherit" sx={{ ml: 2, fontSize: 18, textDecoration: "underline" }} onClick={() => setScreen("enroll")}>Cadastrar meu rosto</Button></Box>
  </>);
}
