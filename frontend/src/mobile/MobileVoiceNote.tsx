import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, CircularProgress, Dialog, Fab, IconButton, TextField, Typography } from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import StopIcon from "@mui/icons-material/Stop";
import CloseIcon from "@mui/icons-material/Close";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { useSearchParams } from "react-router-dom";
import { runAi } from "../services/AiApi";
import { createClinicalDocument } from "../services/ClinicalDocumentService";

// Notas inteligentes: dite pelo microfone do celular, organize com IA (gasta 1 crédito de IA) e guarde no prontuário como rascunho.
const SYSTEM = "Você organiza anotações clínicas de um dentista, em português do Brasil. Reescreva o texto ditado em tópicos curtos e claros (queixa, procedimento realizado, materiais, orientações, retorno), corrigindo erros de transcrição. Não invente fatos nem diagnósticos que não estejam no texto. Responda só com a nota.";

export default function MobileVoiceNote() {
  const [params] = useSearchParams();
  const patientId = params.get("patientId") || "";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "success" | "info"; text: string } | null>(null);
  const rec = useRef<any>(null);
  const SR = typeof window !== "undefined" ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null;

  useEffect(() => () => { try { rec.current?.stop(); } catch { /* já parado */ } }, []);

  const toggle = () => {
    if (!SR) { setMsg({ type: "info", text: "Este navegador não dita por voz. Use o microfone do teclado do celular para ditar no campo." }); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = "pt-BR"; r.continuous = true; r.interimResults = false;
    r.onresult = (e: any) => {
      let add = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) add += e.results[i][0].transcript + " ";
      if (add) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${add}`.trimStart());
    };
    r.onerror = () => { setListening(false); setMsg({ type: "error", text: "Não consegui usar o microfone. Libere a permissão do microfone no navegador." }); };
    r.onend = () => setListening(false);
    rec.current = r; setMsg(null); setListening(true); r.start();
  };

  const organize = async () => {
    if (!text.trim()) return;
    setBusy(true); setMsg(null);
    try { const r = await runAi({ task: "RESUMO", system: SYSTEM, prompt: text }); setText(r.texto); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Não foi possível usar a IA agora." }); }
    finally { setBusy(false); }
  };

  const save = async () => {
    if (!patientId || !text.trim()) return;
    setBusy(true); setMsg(null);
    try {
      const user = JSON.parse(localStorage.getItem("dentalpos.user") || "null") as { firstName?: string; lastName?: string } | null;
      const name = `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Profissional";
      await createClinicalDocument({ patientId, professionalName: name, documentType: "REPORT", title: `Nota inteligente • ${new Date().toLocaleDateString("pt-BR")}`, content: text, status: "DRAFT" });
      setMsg({ type: "success", text: "Nota guardada em Documentos do paciente, como rascunho." });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Não foi possível guardar a nota." }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Fab onClick={() => setOpen(true)} aria-label="Notas inteligentes com IA" sx={{ position: "fixed", right: 16, bottom: 92, zIndex: 1250, color: "#fff", background: "linear-gradient(135deg,#5B5BF0,#F59E4B)" }}><MicIcon /></Fab>
      <Dialog fullScreen open={open} onClose={() => setOpen(false)}>
        <Box sx={{ display: "flex", alignItems: "center", p: 1 }}>
          <IconButton onClick={() => setOpen(false)} aria-label="Fechar"><CloseIcon /></IconButton>
          <Typography sx={{ fontWeight: 900, flex: 1 }}>Notas inteligentes com IA</Typography>
        </Box>
        <Box sx={{ p: 2, display: "grid", gap: 1.5 }}>
          <Typography color="text.secondary">Toque no microfone e fale. Depois organize com a IA e revise antes de guardar.</Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="contained" color={listening ? "error" : "primary"} startIcon={listening ? <StopIcon /> : <MicIcon />} onClick={toggle} sx={{ borderRadius: 99, flex: 1, py: 1.2 }}>{listening ? "Parar" : "Ditar"}</Button>
            <Button variant="outlined" startIcon={busy ? <CircularProgress size={16} /> : <AutoAwesomeIcon />} disabled={busy || !text.trim()} onClick={organize} sx={{ borderRadius: 99, flex: 1 }}>Organizar com IA</Button>
          </Box>
          <TextField multiline minRows={10} placeholder="Sua nota aparece aqui" value={text} onChange={(e) => setText(e.target.value)} />
          {msg && <Alert severity={msg.type}>{msg.text}</Alert>}
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="outlined" disabled={!text.trim()} onClick={() => { void navigator.clipboard?.writeText(text); setMsg({ type: "success", text: "Texto copiado." }); }} sx={{ borderRadius: 99, flex: 1 }}>Copiar</Button>
            <Button variant="contained" color="success" disabled={busy || !text.trim() || !patientId} onClick={save} sx={{ borderRadius: 99, flex: 1 }}>Guardar no prontuário</Button>
          </Box>
          {!patientId && <Typography variant="caption" color="text.secondary">Para guardar no prontuário, abra esta nota de dentro da ficha de um paciente.</Typography>}
        </Box>
      </Dialog>
    </>
  );
}
