import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Typography } from "@mui/material";
import type { BackendPatient } from "../../services/PatientApi";
import { cancelFinancialEntry, createFinancialEntry } from "../../services/FinancialApi";
import { addMonthsKeepDay, brl, buildPlan, debtCharges, printRenegotiationContract, type DebtLine, type Terms } from "../../utils/renegotiationContract";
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
  const [f, setF] = useState({ withCharges: false, fine: "2", interest: "1", discount: "", entry: "", entryDate: todayKey(), installments: "6", firstDue: addMonthsKeepDay(todayKey(), 1), method: "Boleto", lateFine: "2", lateInterest: "1", accelerate: "15", cancelOld: true });
  const [contractDone, setContractDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setSel(Object.fromEntries(debts.map((d) => [d.id, true]))); setContractDone(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = useMemo(() => debts.filter((d) => sel[d.id]), [debts, sel]);
  const terms: Terms = useMemo(() => ({
    withCharges: f.withCharges, finePercent: num(f.fine), monthlyInterestPercent: num(f.interest), discount: num(f.discount), entry: num(f.entry), entryDate: f.entryDate,
    installments: Math.min(30, Math.max(1, Math.round(num(f.installments)))), firstDue: f.firstDue, paymentMethod: f.method, lateFinePercent: num(f.lateFine), lateInterestPercent: num(f.lateInterest), accelerateDays: Math.max(1, Math.round(num(f.accelerate))),
  }), [f]);
  const plan = useMemo(() => buildPlan(chosen, terms), [chosen, terms]);
  const totalOpen = useMemo(() => debts.reduce((a, d) => a + d.amount, 0), [debts]);
  const totalOverdue = useMemo(() => debts.filter((d) => d.overdue).reduce((a, d) => a + d.amount, 0), [debts]);
  const valid = chosen.length > 0 && plan.total > 0 && Boolean(f.firstDue) && (num(f.entry) <= 0 || Boolean(f.entryDate));

  const generate = async () => {
    const ok = await printRenegotiationContract(patient, chosen, terms, plan);
    if (!ok) { toast.error("O navegador bloqueou a janela do contrato. Permita pop-ups e tente de novo."); return; }
    setContractDone(true);
  };

  const apply = async () => {
    if (!window.confirm(`Lançar ${plan.lines.length} novo(s) lançamento(s) no financeiro (${brl(plan.total)})${f.cancelOld ? ` e marcar ${chosen.length} parcela(s) antiga(s) como renegociadas (canceladas)` : ""}? Faça isso só depois que o paciente assinar o contrato.`)) return;
    setBusy(true);
    const created: string[] = [];
    try {
      const stamp = dmy(todayKey());
      for (const l of plan.lines) {
        const e = await createFinancialEntry({
          patientId: patient.id, type: "INCOME", description: `Renegociação de débitos — ${l.label}`, category: "Renegociação", personName: patient.fullName,
          amount: l.amount, dueDate: l.dueDate, paymentMethod: f.method, origin: "RENEGOCIACAO", notes: `Contrato de renegociação de ${stamp}. Origem: ${chosen.length} parcela(s) antiga(s) (${brl(plan.principal)}).`,
        });
        created.push(e.id);
      }
      let failed = 0;
      if (f.cancelOld) for (const d of chosen) { try { await cancelFinancialEntry(d.id, `Renegociado — contrato de reparcelamento de ${stamp}`); } catch { failed++; } }
      toast.success(failed ? `Novas parcelas lançadas. ${failed} parcela(s) antiga(s) não puderam ser canceladas: cancele manualmente.` : "Novas parcelas lançadas no financeiro do paciente.");
      onDone(); onClose();
    } catch (e) {
      toast.error(errorMessage(e, `Falha ao lançar. ${created.length ? `${created.length} lançamento(s) já criado(s): confira o financeiro antes de repetir.` : "Nada foi alterado."}`));
      if (created.length) onDone();
    } finally { setBusy(false); }
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontWeight: 900 }}>Renegociar / reparcelar débitos — {patient.fullName}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
        <Alert severity="info" icon={false}>Modelo de contrato de confissão e reparcelamento. Recomenda-se revisão do seu advogado antes de usar. Nada é lançado no financeiro até você confirmar, depois do contrato assinado.</Alert>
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
          <TextField select label="Encargos dos atrasados" value={f.withCharges ? "S" : "N"} onChange={(e) => setF((s) => ({ ...s, withCharges: e.target.value === "S" }))}>
            <MenuItem value="N">Sem multa e juros</MenuItem><MenuItem value="S">Calcular multa e juros até hoje</MenuItem>
          </TextField>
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
        {contractDone && (
          <Alert severity="success" icon={false}>
            <b>Contrato gerado.</b> Imprima, colha as assinaturas e, depois que o paciente assinar, lance as novas parcelas no financeiro.
            <Box><FormControlLabel control={<Checkbox checked={f.cancelOld} onChange={(e) => setF((s) => ({ ...s, cancelOld: e.target.checked }))} />} label="Marcar as parcelas antigas selecionadas como renegociadas (cancela também o boleto/Pix em aberto no Asaas)" /></Box>
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Fechar</Button>
        <Button variant="contained" disabled={!valid || busy} onClick={() => void generate()}>Confirmar e gerar contrato</Button>
        {contractDone && <Button variant="contained" color="success" disabled={!valid || busy} onClick={() => void apply()}>{busy ? "Lançando…" : "Lançar no financeiro (contrato assinado)"}</Button>}
      </DialogActions>
    </Dialog>
  );
}
