import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Typography } from "@mui/material";
import type { BackendPatient } from "../../services/PatientApi";
import { openPdfBase64, RenegotiationApi, type RenegotiationCreated } from "../../services/RenegotiationApi";
import { addMonthsKeepDay, brl, buildPlan, debtCharges, printRenegotiationContract, type DebtLine, type Plan, type Terms } from "../../utils/renegotiationContract";
import { errorMessage, toast } from "../../utils/toast";

const todayKey = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const dayOf = (iso: string) => (/T00:00:00(\.000)?Z$/.test(iso) ? iso.slice(0, 10) : new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }));
const dmy = (ymd: string) => ymd.split("-").reverse().join("/");
const num = (v: string) => Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;

export interface OpenDebt extends DebtLine { overdue: boolean }

// Renegociação e reparcelamento de débitos do paciente: escolhe as parcelas, define as condições, gera o contrato para assinatura
// e, só depois (com confirmação), lança as novas parcelas no financeiro e marca as antigas como renegociadas.
export default function RenegotiationDialog({ open, patient, debts, onClose, onDone }: { open: boolean; patient: BackendPatient; debts: OpenDebt[]; onClose: () => void; onDone: () => void }) {
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [f, setF] = useState({ contractDate: todayKey(), chargesDate: todayKey(), withCharges: false, fine: "2", interest: "1", discount: "", entry: "", entryDate: todayKey(), installments: "6", firstDue: addMonthsKeepDay(todayKey(), 1), method: "Boleto", lateFine: "2", lateInterest: "1", accelerate: "15", cancelOld: true });
  const [done, setDone] = useState<null | { res: RenegotiationCreated; chosen: DebtLine[]; terms: Terms; plan: Plan }>(null);
  const [signing, setSigning] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setSel(Object.fromEntries(debts.map((d) => [d.id, true]))); setDone(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = useMemo(() => debts.filter((d) => sel[d.id]), [debts, sel]);
  const terms: Terms = useMemo(() => ({
    contractDate: f.contractDate || todayKey(), chargesDate: f.chargesDate || f.contractDate || todayKey(), withCharges: f.withCharges, finePercent: num(f.fine), monthlyInterestPercent: num(f.interest), discount: num(f.discount), entry: num(f.entry), entryDate: f.entryDate,
    installments: Math.min(30, Math.max(1, Math.round(num(f.installments)))), firstDue: f.firstDue, paymentMethod: f.method, lateFinePercent: num(f.lateFine), lateInterestPercent: num(f.lateInterest), accelerateDays: Math.max(1, Math.round(num(f.accelerate))),
  }), [f]);
  const plan = useMemo(() => buildPlan(chosen, terms), [chosen, terms]);
  const totalOpen = useMemo(() => debts.reduce((a, d) => a + d.amount, 0), [debts]);
  const totalOverdue = useMemo(() => debts.filter((d) => d.overdue).reduce((a, d) => a + d.amount, 0), [debts]);
  const valid = chosen.length > 0 && plan.total > 0 && Boolean(f.firstDue) && (num(f.entry) <= 0 || Boolean(f.entryDate));

  // Fecha a renegociação: cria as parcelas novas, cancela as antigas, gera os boletos (se a forma for boleto) e abre o contrato.
  // Os valores ficam congelados no sistema: reabrir o contrato depois sai idêntico (sem refazer nada).
  const finalize = async () => {
    const msg = `Fechar a renegociação de ${brl(plan.total)}?\n\n• Cria ${plan.lines.length} parcela(s) nova(s) no financeiro${f.method === "Boleto" ? " e gera os boletos" : ""}.\n${f.cancelOld ? `• Marca ${chosen.length} parcela(s) antiga(s) como renegociadas (cancela boleto/Pix em aberto no Asaas).\n` : ""}\nO contrato é gerado e fica salvo; depois você anexa a versão assinada.`;
    if (!window.confirm(msg)) return;
    const win = window.open("", "_blank", "width=900,height=1000");
    win?.document.write('<p style="font-family:Arial;padding:40px">Fechando a renegociação…</p>');
    setBusy(true);
    try {
      const res = await RenegotiationApi.create(patient.id, { debtIds: chosen.map((d) => d.id), principal: plan.principal, charges: plan.charges, discount: plan.discount, total: plan.total, paymentMethod: f.method, contractDate: terms.contractDate, cancelOld: f.cancelOld, terms, lines: plan.lines });
      setDone({ res, chosen, terms, plan });
      onDone();
      await printRenegotiationContract(patient, chosen, terms, plan, win);
    } catch (e) { win?.close(); toast.error(errorMessage(e, "Não foi possível fechar a renegociação. Nada foi alterado.")); }
    finally { setBusy(false); }
  };

  const attachSigned = async (file: File) => {
    if (!done) return;
    if (file.size > 1_000_000) { toast.error("Arquivo grande demais (máximo 1 MB). Reduza o PDF ou tire uma foto menor."); return; }
    setSigning(true);
    try {
      const dataUrl: string = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Não foi possível ler o arquivo.")); r.readAsDataURL(file); });
      await RenegotiationApi.attachSigned(done.res.id, file.name, dataUrl);
      toast.success("Contrato assinado anexado."); onDone();
    } catch (e) { toast.error(errorMessage(e, "Não foi possível anexar.")); } finally { setSigning(false); }
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontWeight: 900 }}>Renegociar / reparcelar débitos — {patient.fullName}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
        <Alert severity="info" icon={false}>Modelo de contrato de confissão e reparcelamento (revise com seu advogado). Ao confirmar, a renegociação é fechada: as parcelas novas entram no financeiro, as antigas são marcadas como renegociadas e os boletos são gerados. O contrato fica salvo com os valores do dia; o assinado é anexado depois.</Alert>
        <Typography sx={{ fontWeight: 800 }}>1. Débitos a renegociar</Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          <Typography variant="body2">Dívida total em aberto: <b>{brl(totalOpen)}</b> (vencidas <b style={{ color: "#d32f2f" }}>{brl(totalOverdue)}</b> + a vencer <b>{brl(totalOpen - totalOverdue)}</b>) • selecionado: <b>{brl(plan.principal)}</b></Typography>
          <Box sx={{ flex: 1 }} />
          <Button size="small" onClick={() => setSel(Object.fromEntries(debts.map((d) => [d.id, true])))}>Selecionar tudo</Button>
          <Button size="small" onClick={() => setSel(Object.fromEntries(debts.map((d) => [d.id, d.overdue])))}>Só vencidas</Button>
          <Button size="small" onClick={() => setSel({})}>Limpar</Button>
        </Box>
        <Box sx={{ display: "grid", gap: 0.3, maxHeight: 220, overflow: "auto", border: "1px solid", borderColor: "divider", borderRadius: 2, p: 1 }}>
          {debts.length === 0 ? <Typography color="text.secondary">Este paciente não tem parcelas em aberto.</Typography> : debts.map((d) => (
            <FormControlLabel key={d.id} control={<Checkbox checked={Boolean(sel[d.id])} onChange={(e) => setSel((s) => ({ ...s, [d.id]: e.target.checked }))} />}
              label={`${d.description}${d.installments && d.installments > 1 ? ` (${d.installment || 1}/${d.installments})` : ""} — venc. ${dmy(dayOf(d.dueDate))} — ${brl(d.amount)}${d.overdue ? "" : " — a vencer"}`} />
          ))}
        </Box>
        <Typography sx={{ fontWeight: 800 }}>2. Condições</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 1.5 }}>
          <TextField type="date" label="Data do contrato" value={f.contractDate} onChange={set("contractDate")} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayKey() } }} />
          <TextField select label="Encargos dos atrasados" value={f.withCharges ? "S" : "N"} onChange={(e) => setF((s) => ({ ...s, withCharges: e.target.value === "S" }))}>
            <MenuItem value="N">Sem multa e juros</MenuItem><MenuItem value="S">Calcular multa e juros até a data escolhida</MenuItem>
          </TextField>
          <TextField type="date" label="Calcular multa e juros até" value={f.chargesDate} onChange={set("chargesDate")} slotProps={{ inputLabel: { shrink: true } }} disabled={!f.withCharges} helperText="Escolha a data no calendário" />
          <TextField label="Multa dos atrasados (%)" value={f.fine} onChange={set("fine")} disabled={!f.withCharges} />
          <TextField label="Juros dos atrasados (% ao mês)" value={f.interest} onChange={set("interest")} disabled={!f.withCharges} />
          <TextField label="Desconto (R$)" value={f.discount} onChange={set("discount")} placeholder="0,00" />
          <TextField label="Entrada (R$)" value={f.entry} onChange={set("entry")} placeholder="0,00" />
          <TextField type="date" label="Data da entrada" value={f.entryDate} onChange={set("entryDate")} slotProps={{ inputLabel: { shrink: true } }} disabled={num(f.entry) <= 0} />
          <TextField select label="Parcelas" value={f.installments} onChange={set("installments")}>{Array.from({ length: 30 }, (_, k) => String(k + 1)).map((n) => <MenuItem key={n} value={n}>{`${n}x`}</MenuItem>)}</TextField>
          <TextField type="date" label="Vencimento da 1ª parcela" value={f.firstDue} onChange={set("firstDue")} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField select label="Forma de pagamento" value={f.method} onChange={set("method")}>{["PIX", "Cartão", "Boleto", "Transferência", "Dinheiro"].map((m) => <MenuItem key={m} value={m}>{m === "Cartão" ? "Cartão de crédito" : m}</MenuItem>)}</TextField>
          <TextField label="Multa por atraso do acordo (%)" value={f.lateFine} onChange={set("lateFine")} />
          <TextField label="Juros por atraso do acordo (% ao mês)" value={f.lateInterest} onChange={set("lateInterest")} />
          <TextField label="Vencimento antecipado após (dias)" value={f.accelerate} onChange={set("accelerate")} />
        </Box>
        <Typography sx={{ fontWeight: 800 }}>3. Resumo</Typography>
        <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, p: 1.5 }}>
          <Typography variant="body2">Principal: <b>{brl(plan.principal)}</b>{plan.charges > 0 && <> + encargos <b>{brl(plan.charges)}</b></>}{plan.discount > 0 && <> − desconto <b>{brl(plan.discount)}</b></>} = <b>{brl(plan.total)}</b></Typography>
          {plan.lines.map((l, i) => <Typography key={i} variant="body2" color="text.secondary">{l.label} — {dmy(l.dueDate)} — {brl(l.amount)}</Typography>)}
          {chosen.length > 0 && debtCharges(chosen[0], terms).days === 0 && f.withCharges && <Typography variant="caption" color="text.secondary">Encargos só incidem sobre parcelas já vencidas.</Typography>}
        </Box>
        {!done && <FormControlLabel control={<Checkbox checked={f.cancelOld} onChange={(e) => setF((s2) => ({ ...s2, cancelOld: e.target.checked }))} />} label="Marcar as parcelas antigas selecionadas como renegociadas (cancela também o boleto/Pix em aberto no Asaas)" />}
        {done && (
          <Alert severity="success" icon={false}>
            <b>Renegociação fechada.</b> {done.res.createdCount} parcela(s) lançada(s) no financeiro e contrato gerado.
            {done.res.boletoErrors.length > 0 && <Box sx={{ color: "error.main" }}>Boletos: {done.res.boletoErrors.join(" | ")}. Não use "Gerar boleto" nas parcelas (pode duplicar): clique em "Emitir boletos que faltam", em "Renegociações deste paciente".</Box>}
            {done.res.notCancelled.length > 0 && <Box sx={{ color: "error.main" }}>Não foi possível cancelar: {done.res.notCancelled.map((n) => `${n.description} (${n.reason})`).join("; ")}. Cancele manualmente no histórico.</Box>}
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1 }}>
              <Button size="small" variant="outlined" onClick={() => void printRenegotiationContract(patient, done.chosen, done.terms, done.plan)}>Abrir contrato de novo</Button>
              {done.res.pdfBase64 && <Button size="small" variant="outlined" onClick={() => openPdfBase64(done.res.pdfBase64 as string)}>Abrir boletos (PDF)</Button>}
              <Button size="small" variant="contained" component="label" disabled={signing}>{signing ? "Enviando…" : "Anexar contrato assinado"}<input hidden type="file" accept="application/pdf,image/*" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) void attachSigned(fl); e.target.value = ""; }} /></Button>
            </Box>
            <Typography variant="caption" color="text.secondary">Você também pode anexar o assinado depois, em "Renegociações deste paciente".</Typography>
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>{done ? "Fechar" : "Cancelar"}</Button>
        {!done && <Button variant="contained" disabled={!valid || busy} onClick={() => void finalize()}>{busy ? "Fechando…" : "Confirmar e gerar contrato"}</Button>}
      </DialogActions>
    </Dialog>
  );
}
