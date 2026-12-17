import { useCallback, useEffect, useState } from "react";
import { Box, Button, Chip, Paper, Typography } from "@mui/material";
import type { BackendPatient } from "../../services/PatientApi";
import { openPdfBase64, RenegotiationApi, type RenegotiationSummary } from "../../services/RenegotiationApi";
import { brl, printRenegotiationContract, type Terms } from "../../utils/renegotiationContract";
import { errorMessage, toast } from "../../utils/toast";

const dmy = (ymd: string) => ymd.slice(0, 10).split("-").reverse().join("/");

// Renegociações já fechadas do paciente: reabre o contrato com os valores congelados, reimprime os boletos e guarda o contrato assinado.
export default function PatientRenegotiations({ patient, reloadKey }: { patient: BackendPatient; reloadKey?: number }) {
  const [rows, setRows] = useState<RenegotiationSummary[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => { RenegotiationApi.list(patient.id).then(setRows).catch(() => setRows([])); }, [patient.id]);
  useEffect(load, [load, reloadKey]);

  const openContract = async (id: string) => {
    const win = window.open("", "_blank", "width=900,height=1000");
    win?.document.write('<p style="font-family:Arial;padding:40px">Abrindo o contrato…</p>');
    setBusy(`c${id}`);
    try {
      const fr = await RenegotiationApi.show(id);
      const terms = { ...(fr.terms as Terms), contractDate: fr.contractDate };
      await printRenegotiationContract(patient, fr.debts.map((d) => ({ ...d })), terms, { principal: fr.principal, charges: fr.charges, discount: fr.discount, total: fr.total, lines: fr.lines }, win);
    } catch (e) { win?.close(); toast.error(errorMessage(e, "Não foi possível abrir o contrato.")); } finally { setBusy(""); }
  };
  const openBoletos = async (id: string) => {
    const win = window.open("", "_blank");
    win?.document.write('<p style="font-family:Arial;padding:40px">Carregando os boletos…</p>');
    setBusy(`b${id}`);
    try { openPdfBase64((await RenegotiationApi.boletos(id)).pdfBase64, win); }
    catch (e) { win?.close(); toast.error(errorMessage(e, "Não foi possível abrir os boletos.")); } finally { setBusy(""); }
  };
  const retry = async (id: string) => {
    if (!window.confirm("Emitir os boletos que faltam desta renegociação? Boletos que já existem não são duplicados.")) return;
    const win = window.open("", "_blank");
    win?.document.write('<p style="font-family:Arial;padding:40px">Emitindo os boletos que faltam…</p>');
    setBusy(`r${id}`);
    try {
      const r = await RenegotiationApi.retryBoletos(id);
      if (r.pdfBase64) openPdfBase64(r.pdfBase64, win); else win?.close();
      if (r.errors.length) toast.error(`Alguns boletos não foram emitidos: ${r.errors.join(" | ")}`);
      else toast.success(`Boletos prontos (${r.issued} emitido(s), ${r.recovered} recuperado(s)).`);
    } catch (e) { win?.close(); toast.error(errorMessage(e, "Não foi possível emitir os boletos.")); } finally { setBusy(""); }
  };
  const viewSigned = async (id: string) => {
    const win = window.open("", "_blank");
    try {
      const d = await RenegotiationApi.getSigned(id);
      const bytes = Uint8Array.from(atob(d.dataUrl.split(",")[1] || ""), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: d.mime }));
      if (win) win.location.href = url; else window.open(url, "_blank");
    } catch (e) { win?.close(); toast.error(errorMessage(e, "Não foi possível abrir o contrato assinado.")); }
  };
  const attach = async (id: string, file: File) => {
    if (file.size > 1_000_000) { toast.error("Arquivo grande demais (máximo 1 MB). Reduza o PDF ou tire uma foto menor."); return; }
    setBusy(`s${id}`);
    try {
      const dataUrl: string = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Não foi possível ler o arquivo.")); r.readAsDataURL(file); });
      await RenegotiationApi.attachSigned(id, file.name, dataUrl); toast.success("Contrato assinado anexado."); load();
    } catch (e) { toast.error(errorMessage(e, "Não foi possível anexar.")); } finally { setBusy(""); }
  };
  const removeSigned = async (id: string) => {
    if (!window.confirm("Remover o contrato assinado anexado?")) return;
    try { await RenegotiationApi.removeSigned(id); load(); } catch (e) { toast.error(errorMessage(e, "Não foi possível remover.")); }
  };

  if (!rows || rows.length === 0) return null;
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
      <Typography sx={{ fontWeight: 900, mb: 1 }}>Renegociações deste paciente</Typography>
      <Box sx={{ display: "grid", gap: 1 }}>
        {rows.map((r) => (
          <Box key={r.id} sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", borderTop: "1px solid", borderColor: "divider", pt: 1 }}>
            <Typography sx={{ fontWeight: 800, minWidth: 190 }}>Contrato de {dmy(r.contractDate)} — {brl(r.total)} ({r.paymentMethod})</Typography>
            <Chip size="small" color={r.signed ? "success" : "warning"} label={r.signed ? "Assinado anexado" : "Aguardando assinatura"} />
            <Box sx={{ flex: 1 }} />
            <Button size="small" disabled={busy === `c${r.id}`} onClick={() => void openContract(r.id)}>Abrir contrato</Button>
            {/boleto/i.test(r.paymentMethod) && <Button size="small" disabled={busy === `b${r.id}`} onClick={() => void openBoletos(r.id)}>Boletos (PDF)</Button>}
            {/boleto/i.test(r.paymentMethod) && <Button size="small" color="warning" disabled={busy === `r${r.id}`} onClick={() => void retry(r.id)}>{busy === `r${r.id}` ? "Emitindo…" : "Emitir boletos que faltam"}</Button>}
            {r.signed ? <>
              <Button size="small" onClick={() => void viewSigned(r.id)}>Ver assinado</Button>
              <Button size="small" color="error" onClick={() => void removeSigned(r.id)}>Remover</Button>
            </> : <Button size="small" variant="contained" component="label" disabled={busy === `s${r.id}`}>{busy === `s${r.id}` ? "Enviando…" : "Anexar assinado"}<input hidden type="file" accept="application/pdf,image/*" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) void attach(r.id, fl); e.target.value = ""; }} /></Button>}
          </Box>
        ))}
      </Box>
    </Paper>
  );
}
