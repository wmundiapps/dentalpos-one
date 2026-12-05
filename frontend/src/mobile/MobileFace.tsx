import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Autocomplete, Box, Button, Checkbox, CircularProgress, FormControlLabel, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import { appointmentFlowAction } from "../services/AppointmentApi";
import { loadBackendPatients, type BackendPatient } from "../services/PatientApi";
import { describeFace, loadFaceApi, useCamera } from "../utils/faceCamera";
import { enrollFace, faceStatus, identifyFace, removeFace, type FaceMatch } from "../services/FaceApi";

// Chegada por rosto no celular: câmera em cima, resultado embaixo, tudo com botões grandes.
const ELIGIBLE = ["SCHEDULED", "CONFIRMED", "NO_SHOW"];
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Receive() {
  const navigate = useNavigate();
  // Câmera de trás por padrão: a recepção aponta o celular para o paciente.
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const { videoRef, ready, error: camError, retry } = useCamera(true, facing);
  const [loading, setLoading] = useState(true);
  const [hint, setHint] = useState("Carregando o reconhecimento…");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ kind: "MATCH" | "CANDIDATES"; items: FaceMatch[]; note: string; arrivedId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const pausedUntil = useRef(0);
  const working = useRef(false);

  useEffect(() => {
    if (!ready) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      let faceapi: Awaited<ReturnType<typeof loadFaceApi>>;
      try { faceapi = await loadFaceApi(); } catch { setError("Não consegui carregar o reconhecimento facial."); setLoading(false); return; }
      setLoading(false); setHint("Aponte para o rosto do paciente.");
      const tick = async () => {
        if (stop) return;
        if (!working.current && Date.now() > pausedUntil.current && videoRef.current) {
          working.current = true;
          try {
            const d = await describeFace(faceapi, videoRef.current);
            if (d.count === 0) setHint("Aponte para o rosto do paciente.");
            else if (d.count > 1) setHint("Uma pessoa por vez, por favor.");
            else if (d.far) setHint("Chegue um pouco mais perto.");
            else if (d.descriptor) {
              setHint("Reconhecendo…");
              const r = await identifyFace(d.descriptor);
              if (r.status === "NONE" || !r.matches?.length) setHint("Não reconheci. Procure o paciente pelo nome em Pacientes.");
              else if (r.status === "MATCH") {
                const m = r.matches[0];
                const open = m.appointments.filter((a) => ELIGIBLE.includes(a.status));
                let arrivedId: string | undefined;
                let note = "Sem consulta marcada para hoje.";
                if (open.length === 1) { await appointmentFlowAction(open[0].id, "ARRIVED"); arrivedId = open[0].id; note = `Chegada registrada (${hhmm(open[0].scheduledAt)} · ${open[0].procedure}).`; }
                else if (open.length > 1) note = "Há mais de uma consulta hoje. Escolha qual marcar como chegada.";
                else if (m.appointments.some((a) => a.status === "WAITING")) note = "Já estava na sala de espera.";
                else if (m.appointments.length) note = "A consulta de hoje já está em andamento ou concluída.";
                setResult({ kind: "MATCH", items: [m], note, arrivedId });
                pausedUntil.current = Date.now() + 15000;
              } else { setResult({ kind: "CANDIDATES", items: r.matches, note: "Não tenho certeza. Confirme quem é:" }); pausedUntil.current = Date.now() + 15000; }
            }
          } catch (e) { setError(e instanceof Error ? e.message : "Erro no reconhecimento."); pausedUntil.current = Date.now() + 5000; }
          finally { working.current = false; }
        }
        timer = setTimeout(() => void tick(), 800);
      };
      void tick();
    })();
    return () => { stop = true; clearTimeout(timer); };
  }, [ready, videoRef]);

  const reset = useCallback(() => { setResult(null); setHint("Aponte para o rosto do paciente."); pausedUntil.current = 0; }, []);
  const mark = async (patient: FaceMatch, appointmentId: string) => {
    setBusy(true); setError("");
    try { await appointmentFlowAction(appointmentId, "ARRIVED"); setResult({ kind: "MATCH", items: [patient], note: "Chegada registrada na agenda.", arrivedId: appointmentId }); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível registrar a chegada."); } finally { setBusy(false); }
  };
  const undo = async () => {
    if (!result?.arrivedId) return reset();
    setBusy(true);
    try { await appointmentFlowAction(result.arrivedId, "UNDO_ARRIVAL"); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível desfazer."); } finally { setBusy(false); reset(); }
  };

  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 3 }}>
        <Box sx={{ position: "relative", borderRadius: 2, overflow: "hidden", bgcolor: "#000", aspectRatio: "4 / 3" }}>
          <video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", transform: facing === "user" ? "scaleX(-1)" : "none" }} />
          {(loading || !ready) && !camError && <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><CircularProgress /></Box>}
        </Box>
        {!camError && <Typography sx={{ mt: 1, textAlign: "center", fontWeight: 700 }}>{hint}</Typography>}
        <Box sx={{ textAlign: "center" }}><Button size="small" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>Virar a câmera ({facing === "user" ? "frontal" : "de trás"})</Button></Box>
        {camError && <Alert severity="error" sx={{ mt: 1 }} action={<Button color="inherit" size="small" onClick={retry}>Tentar de novo</Button>}>{camError}</Alert>}
        {error && <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError("")}>{error}</Alert>}
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        {!result && <Typography color="text.secondary">Quando o paciente olhar para a câmera, a chegada é marcada na agenda sozinha.</Typography>}
        {result?.kind === "MATCH" && result.items[0] && (
          <Box sx={{ display: "grid", gap: 1.2 }}>
            <Typography variant="h6" sx={{ fontWeight: 900 }}>{result.items[0].fullName}</Typography>
            <Alert severity={result.arrivedId ? "success" : "info"}>{result.note}</Alert>
            {result.note.startsWith("Há mais de uma") && result.items[0].appointments.filter((a) => ELIGIBLE.includes(a.status)).map((a) => (
              <Button key={a.id} size="large" variant="outlined" disabled={busy} onClick={() => void mark(result.items[0], a.id)}>{hhmm(a.scheduledAt)} · {a.procedure}</Button>
            ))}
            <Button size="large" variant="contained" onClick={() => navigate(`/ficha-paciente?patientId=${result.items[0].patientId}`)}>Abrir ficha</Button>
            <Button color="warning" disabled={busy} onClick={() => void undo()}>Não é esta pessoa</Button>
            <Button onClick={reset}>Próximo paciente</Button>
          </Box>
        )}
        {result?.kind === "CANDIDATES" && (
          <Box sx={{ display: "grid", gap: 1 }}>
            <Typography sx={{ fontWeight: 800 }}>{result.note}</Typography>
            {result.items.map((m) => {
              const open = m.appointments.filter((a) => ELIGIBLE.includes(a.status));
              return <Button key={m.patientId} size="large" variant="outlined" sx={{ justifyContent: "flex-start", textAlign: "left" }} disabled={busy} onClick={() => { if (open.length === 1) void mark(m, open[0].id); else setResult({ kind: "MATCH", items: [m], note: open.length ? "Há mais de uma consulta hoje. Escolha qual marcar como chegada." : "Sem consulta marcada para hoje." }); }}>{m.fullName}</Button>;
            })}
            <Button onClick={reset}>Nenhum deles</Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}

function Enroll() {
  const { videoRef, ready, error: camError, retry } = useCamera(true);
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [patient, setPatient] = useState<BackendPatient | null>(null);
  const [enrolled, setEnrolled] = useState<boolean | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { loadBackendPatients().then(setPatients).catch(() => setError("Não consegui carregar os pacientes.")); }, []);
  useEffect(() => { setEnrolled(null); setMsg(""); if (patient) faceStatus(patient.id).then((s) => setEnrolled(s.enrolled)).catch(() => setEnrolled(null)); }, [patient]);

  const capture = async () => {
    if (!patient || !videoRef.current) return;
    setBusy(true); setError(""); setMsg("");
    try {
      const faceapi = await loadFaceApi();
      const samples: number[][] = [];
      for (let i = 0; i < 14 && samples.length < 3; i++) {
        const d = await describeFace(faceapi, videoRef.current);
        if (d.descriptor) samples.push(d.descriptor);
        await new Promise((r) => setTimeout(r, 450));
      }
      if (samples.length < 3) throw new Error("Não consegui ver um rosto com nitidez. Olhe para a câmera, com boa luz, e tente de novo.");
      await enrollFace(patient.id, samples);
      setEnrolled(true); setConsent(false); setMsg("Rosto cadastrado.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível cadastrar."); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!patient) return;
    setBusy(true); setError("");
    try { await removeFace(patient.id); setEnrolled(false); setMsg("Rosto removido."); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível remover."); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <Paper variant="outlined" sx={{ p: 1, borderRadius: 3 }}>
        <Box sx={{ borderRadius: 2, overflow: "hidden", bgcolor: "#000", aspectRatio: "4 / 3" }}>
          <video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
        </Box>
        {camError && <Alert severity="error" sx={{ mt: 1 }} action={<Button color="inherit" size="small" onClick={retry}>Tentar de novo</Button>}>{camError}</Alert>}
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: "grid", gap: 1.5 }}>
        <Autocomplete options={patients} value={patient} onChange={(_, v) => setPatient(v)} getOptionLabel={(p) => p.fullName} renderInput={(params) => <TextField {...params} label="Paciente" />} noOptionsText="Nenhum paciente encontrado" />
        {patient && enrolled !== null && <Alert severity={enrolled ? "success" : "info"}>{enrolled ? "Este paciente já tem o rosto cadastrado." : "Este paciente ainda não tem o rosto cadastrado."}</Alert>}
        <FormControlLabel sx={{ alignItems: "flex-start" }} control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />} label="O paciente autorizou, de forma livre e informada, o uso do reconhecimento facial para identificá-lo na recepção. Guardamos apenas um código do rosto, não a foto, e ele pode pedir a remoção quando quiser." />
        <Button size="large" variant="contained" disabled={!patient || !consent || !ready || busy} onClick={() => void capture()}>{busy ? "Capturando…" : "Capturar e cadastrar rosto"}</Button>
        {enrolled && <Button color="error" disabled={busy} onClick={() => void remove()}>Remover rosto</Button>}
        {msg && <Alert severity="success">{msg}</Alert>}
        {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      </Paper>
    </Box>
  );
}

export default function MobileFace() {
  const [tab, setTab] = useState(0);
  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ mb: 1.5 }}>
        <Tab label="Receber" />
        <Tab label="Cadastrar rosto" />
      </Tabs>
      {tab === 0 ? <Receive key="r" /> : <Enroll key="e" />}
    </Box>
  );
}
