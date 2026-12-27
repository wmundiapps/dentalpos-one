import { useEffect, useMemo, useState } from "react";
import { Alert, Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from "@mui/material";
import TeethPicker from "../odontogram/TeethPicker";
import { loadBackendPatients, type BackendPatient } from "../../services/PatientApi";
import { buildContractText } from "../../utils/contractText";
import { createClinicalDocument } from "../../services/ClinicalDocumentService";
import { readSessionUser } from "../../services/DemoAccess";
import { approveBudget, listBudgets, type BudgetRow } from "../../services/BudgetApi";
import { PricingApi, type PlanLineIn, type PlanMatrix, type PlanMethod, type PlanResult, type PriceAccess, type PriceProcedure } from "../../services/PricingApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const PRIO: Record<string, string> = { ALTA: "Alta", MEDIA: "Moderada", BAIXA: "Baixa" };
const IMPLANT: Record<string, string> = { COMPLETO: "Implante, provisório e dentes definitivos", PROVISORIO: "Implante e provisório (definitivo não incluso)", SOMENTE: "Somente o implante (sem provisório nem definitivo)" };
const MATERIAL = ["Zircônia", "Metalocerâmica", "Resina"];

type Row = PlanLineIn & { key: number; name: string; isImplant: boolean; previous?: string };
const REASON: Array<[string, string]> = [["MANUTENCAO", "Manutenção (cobrada)"], ["GARANTIA", "Garantia (não cobrada)"], ["TROCA", "Troca de serviço"], ["NOVO_FORA_GARANTIA", "Serviço novo fora de garantia"]];
const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// "Gerar orçamento": odontograma, procedimentos linha por linha (preço copiado da tabela), prioridade e fase, e todas as condições de pagamento.
export default function BudgetPlanDialog({ open, onClose, procs, access, initialPatientId = "" }: { open: boolean; onClose: () => void; procs: PriceProcedure[]; access: PriceAccess; initialPatientId?: string }) {
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [patient, setPatient] = useState<BackendPatient | null>(null);
  const [teeth, setTeeth] = useState<number[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [notes, setNotes] = useState("");
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [savedId, setSavedId] = useState("");
  const [confirmImplant, setConfirmImplant] = useState(false);
  const [tab, setTab] = useState(0);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [chosen, setChosen] = useState("");
  const [chosenSrc, setChosenSrc] = useState<{ source: { type: string; key?: string; phase?: number; indexes?: number[] }; atendimento: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<BudgetRow[]>([]);
  useEffect(() => { if (open) loadBackendPatients().then((l) => { setPatients(l); if (initialPatientId) setPatient((p) => p || l.find((x) => x.id === initialPatientId) || null); }).catch(() => undefined); }, [open, initialPatientId]);
  // Orçamentos anteriores do paciente (aprovados ou em aberto): avisa quando um procedimento já constava, para classificar.
  useEffect(() => { if (patient) listBudgets().then((r) => setPast((r as BudgetRow[]).filter((b) => b.patientId === patient.id && b.status !== "CANCELLED"))).catch(() => setPast([])); else setPast([]); }, [patient]);
  const previousOf = (name: string) => {
    const n = norm(name);
    const b = past.find((x) => norm(`${x.description} ${((x as any).optionsJson?.priceItems || []).map((i: any) => i.name).join(" ")}`).includes(n));
    return b ? `${new Date((b as any).createdAt || b.validUntil).toLocaleDateString("pt-BR")} (${b.status === "APPROVED" ? "aprovado" : "em aberto"})` : "";
  };

  const add = (p: PriceProcedure) => {
    const isImplant = /implante/i.test(p.name);
    setRows((r) => [...r, { key: Date.now() + r.length, procedureId: p.id, name: p.name, teeth: [...teeth], priority: "ALTA", phase: null, extraDiscountPct: 0, implantMode: isImplant ? "COMPLETO" : null, material: isImplant ? "Zircônia" : null, isImplant, previous: previousOf(p.name), reason: null }]);
    setPlan(null); setSavedId(""); setChosen("");
  };
  const upd = (key: number, patch: Partial<Row>) => { setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x))); setPlan(null); setSavedId(""); setChosen(""); };
  const items: PlanLineIn[] = useMemo(() => rows.map(({ key: _k, name: _n, isImplant: _i, previous: _p, ...l }) => l), [rows]);
  const missingReason = rows.some((r) => r.previous && !r.reason);
  const needConfirm = rows.some((r) => r.implantMode && r.implantMode !== "COMPLETO");

  const calc = async () => { setErr(""); setBusy(true); try { setPlan(await PricingApi.plan(items)); setTab(0); } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao calcular."); } finally { setBusy(false); } };
  const save = async () => {
    if (!patient) return; setErr(""); setBusy(true);
    try { const r = await PricingApi.savePlan({ patientId: patient.id, items, notes, implantConfirmed: confirmImplant }); setSavedId(r.id); setOk("Orçamento guardado na íntegra em Orçamentos salvos."); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro ao guardar."); } finally { setBusy(false); }
  };
  const choose = async (b: { source: { type: string; key?: string; phase?: number; indexes?: number[] }; atendimento: string; method: string; installments: number; entry: number }, label: string) => {
    if (!savedId) { setErr("Guarde o orçamento antes de registrar a opção aprovada."); return; }
    try { await PricingApi.choosePlan(savedId, b); setChosen(label); setChosenSrc({ source: b.source, atendimento: b.atendimento }); setOk("Opção aprovada pelo paciente registrada."); } catch (e) { setErr(e instanceof Error ? e.message : "Erro."); }
  };
  const [approved, setApproved] = useState(false);
  // Aprovar e autorizar: gera o financeiro e, junto, o contrato de prestação de serviços (rascunho em Documentos e Contratos) com a cláusula de personalização.
  const approve = async () => {
    if (!savedId || !chosen || !plan || !patient || !chosenSrc) return;
    if (!window.confirm("APROVAR E AUTORIZAR este orçamento? Isso gera o financeiro (entrada e parcelas) e o contrato, com a opção que o paciente escolheu.")) return;
    try {
      const row = (await approveBudget(savedId)) as BudgetRow & { payments?: Array<{ installment: number; amount: number; dueDate: string }> };
      setApproved(true);
      try {
        const src = chosenSrc.source;
        const inc = plan.lines.filter((l, i) => src.type === "phase" ? l.phase === src.phase : src.type === "procedures" ? (src.indexes || []).includes(i) : src.key === "ALTA" ? l.priority === "ALTA" : src.key === "MEDIA_ALTA" ? l.priority !== "BAIXA" : true);
        const user = readSessionUser();
        const professional = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "Profissional responsável";
        const items = inc.map((l) => ({ procedure: l.name, tooth: l.teeth.join(", "), planningData: { unitValue: l.base * l.qty } }));
        const base = await buildContractText({ patient: patient as never, budget: row as never, items: items as never, professional });
        const upper = (t: string) => t.toUpperCase();
        const reasons = inc.filter((l) => l.reason).map((l) => `${l.name}: ${({ MANUTENCAO: "MANUTENÇÃO (COBRADA)", GARANTIA: "GARANTIA (NÃO COBRADA)", TROCA: "TROCA DE SERVIÇO", NOVO_FORA_GARANTIA: "SERVIÇO NOVO FORA DE GARANTIA" } as Record<string, string>)[l.reason!]}`);
        const clause = [
          "", "CLÁUSULA DE PERSONALIZAÇÃO DO ORÇAMENTO",
          upper(`Este contrato foi personalizado a partir do orçamento de ${new Date().toLocaleDateString("pt-BR")}. Opção escolhida pelo paciente: ${chosen}.`),
          upper(`Quem atende: ${({ PARTICULAR: "equipe particular", CONVENIO: "equipe do convênio", CURSO: "alunos e professores do curso (clínica-escola)" } as Record<string, string>)[chosenSrc.atendimento] || chosenSrc.atendimento}.`),
          upper(plan.warnings.changeModality), upper(plan.warnings.schedule),
          ...(plan.implants.length ? [upper(`Implantes: ${plan.implants.map((i) => `${i.title}${i.teeth.length ? ` (dentes ${i.teeth.join(", ")})` : ""}`).join("; ")}.`), ...plan.implants.filter((i) => i.mode !== "COMPLETO").map((i) => upper(i.warning))] : []),
          ...(plan.notIncluded.length ? [upper(`Itens não incluídos neste orçamento, a serem cobrados quando combinados e realizados: ${plan.notIncluded.join(", ")}.`)] : []),
          ...(plan.phases.length > 1 ? [upper(`Tratamento por fases: ${plan.phases.map((ph) => `fase ${ph.phase} (${ph.procedures.join(", ")})`).join("; ")}. Ao chegar o momento da próxima fase, os valores serão revisados e o financeiro apresentado ao paciente.`)] : []),
          ...(reasons.length ? [upper(`Procedimentos já constantes em orçamento anterior: ${reasons.join("; ")}.`)] : []),
        ].join("\n");
        await createClinicalDocument({ patientId: patient.id, professionalName: professional, documentType: "CLINICAL_CONTRACT", title: `Contrato • ${patient.fullName} • ${new Date().toLocaleDateString("pt-BR")}`, content: `${base}\n${clause}`, templateId: undefined, status: "DRAFT" });
        setOk("Orçamento aprovado e autorizado. O financeiro e o contrato (rascunho, em Documentos e Contratos) foram gerados. Revise o contrato antes de emitir.");
      } catch { setOk("Orçamento aprovado e financeiro gerado, mas o contrato não pôde ser criado. Gere-o em Orçamentos e Tratamentos."); }
    } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao aprovar."); }
  };
  const print = () => {
    const el = document.getElementById("plan-print"); if (!el) return;
    const w = window.open("", "_blank"); if (!w) return;
    w.document.write(`<html><head><title>Orçamento</title><style>body{font-family:Arial;font-size:12px;padding:16px}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #999;padding:4px;text-align:left}b{font-weight:800}</style></head><body><h2>Orçamento — ${patient?.fullName || ""}</h2>${el.innerHTML}</body></html>`);
    w.document.close(); w.print();
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <DialogTitle>Gerar orçamento</DialogTitle>
      <DialogContent dividers>
        {err && <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setErr("")}>{err}</Alert>}
        {ok && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setOk("")}>{ok}</Alert>}
        <Box sx={{ display: "grid", gap: 2 }}>
          <Autocomplete options={patients} value={patient} getOptionLabel={(p) => p.fullName} onChange={(_, v) => setPatient(v)} renderInput={(p) => <TextField {...p} label="Paciente" />} />
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>1. Odontograma: escolha os dentes do procedimento</Typography>
            <TeethPicker teeth={TEETH} value={teeth} onChange={setTeeth} label="Dentes" />
            <Autocomplete sx={{ mt: 2 }} options={procs} groupBy={(p) => p.specialty} getOptionLabel={(p) => `${p.name} — ${brl(p.basePrice)}`} value={null} onChange={(_, v) => { if (v) add(v); }} renderInput={(p) => <TextField {...p} label="2. Adicionar procedimento (usa os dentes escolhidos; preço copiado da tabela)" />} />
          </Paper>
          {rows.length > 0 && (
            <Paper variant="outlined" sx={{ overflow: "auto" }}>
              <Table size="small">
                <TableHead><TableRow><TableCell>Procedimento</TableCell><TableCell>Dentes</TableCell><TableCell width={140}>Prioridade</TableCell><TableCell width={90}>Fase</TableCell>{access.canDiscount && <TableCell width={110}>Desc. extra %</TableCell>}<TableCell /></TableRow></TableHead>
                <TableBody>{rows.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell>{r.name}{r.previous && (
                      <Alert severity="warning" sx={{ mt: 1 }}><b>ESTE PROCEDIMENTO JÁ CONSTAVA EM ORÇAMENTO DE {r.previous.toUpperCase()}. CONFIRME O QUE É:</b>
                        <TextField select size="small" fullWidth sx={{ mt: 1 }} label="Manutenção, garantia, troca ou serviço novo?" value={r.reason || ""} onChange={(e) => upd(r.key, { reason: e.target.value || null })}>{REASON.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField></Alert>)}
                    {r.isImplant && (
                      <Box sx={{ mt: 1, display: "grid", gap: 1 }}>
                        <TextField select size="small" label="Como oferecer o implante" value={r.implantMode || "COMPLETO"} onChange={(e) => upd(r.key, { implantMode: e.target.value })}>{Object.entries(IMPLANT).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
                        {r.implantMode === "COMPLETO" && <TextField select size="small" label="Material do dente definitivo" value={r.material || "Zircônia"} onChange={(e) => upd(r.key, { material: e.target.value })}>{MATERIAL.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}</TextField>}
                      </Box>)}</TableCell>
                    <TableCell>{r.teeth.length ? r.teeth.join(", ") : "—"}</TableCell>
                    <TableCell><TextField select size="small" value={r.priority} onChange={(e) => upd(r.key, { priority: e.target.value })}>{Object.entries(PRIO).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField></TableCell>
                    <TableCell><TextField size="small" placeholder="auto" value={r.phase ?? ""} onChange={(e) => upd(r.key, { phase: e.target.value ? Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) : null })} /></TableCell>
                    {access.canDiscount && <TableCell><TextField size="small" value={r.extraDiscountPct || ""} placeholder="0" onChange={(e) => upd(r.key, { extraDiscountPct: Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, "")) || 0 })} /></TableCell>}
                    <TableCell><Button size="small" color="inherit" onClick={() => { setRows((a) => a.filter((x) => x.key !== r.key)); setPlan(null); }}>Tirar</Button></TableCell>
                  </TableRow>))}</TableBody>
              </Table>
              <Typography variant="caption" color="text.secondary" sx={{ p: 1, display: "block" }}>Fase em branco: o sistema sugere pela prioridade (alta = fase 1, moderada = fase 2, baixa = fase 3). Você pode trocar.</Typography>
            </Paper>
          )}
          {needConfirm && (
            <Alert severity="warning">
              <b>CONFIRME COM O PACIENTE:</b> neste orçamento há implante sem a prótese definitiva e/ou sem o provisório. O que não estiver incluso será cobrado quando for combinado e realizado.
              <FormControlLabel control={<Checkbox checked={confirmImplant} onChange={(e) => setConfirmImplant(e.target.checked)} />} label="Confirmei com o paciente" />
            </Alert>
          )}
          <TextField size="small" label="Observações (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Typography variant="body2" color="text.secondary">Data do orçamento: <b>{new Date().toLocaleDateString("pt-BR")}</b></Typography>
          <Box><Button variant="contained" disabled={!rows.length || busy || missingReason} onClick={() => void calc()}>Calcular orçamento (todas as condições)</Button>{missingReason && <Typography variant="caption" color="error" sx={{ ml: 1 }}>Classifique os procedimentos que já constavam em orçamento anterior.</Typography>}</Box>

          {plan && (
            <Box id="plan-print" sx={{ display: "grid", gap: 2 }}>
              <Alert severity="info" icon={false}><b>{plan.warnings.changeModality}</b><br /><b>{plan.warnings.schedule}</b></Alert>
              {plan.implants.map((i, k) => <Alert key={k} severity={i.mode === "COMPLETO" ? "info" : "warning"}><b>{i.title}{i.teeth.length ? ` (dentes ${i.teeth.join(", ")})` : ""}{i.material ? ` — ${i.material}` : ""}:</b> <b>{i.warning}</b></Alert>)}
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable">
                {plan.scenarios.map((s, i) => <Tab key={s.key} label={`Opção ${"ABC"[i]}`} />)}<Tab label="Opção D — por fases" /><Tab label="Opção E — por procedimento" />
              </Tabs>
              {tab < plan.scenarios.length && (() => { const s = plan.scenarios[tab]; return (
                <OptionCard key={s.key} title={`Opção ${"ABC"[tab]}: ${s.label}`} base={s.baseTotal} matrices={[s.matrix]} showWarnings={tab > 0} warnings={plan.warnings}
                  onChoose={(c, label) => void choose({ source: { type: "scenario", key: s.key }, ...c }, `Opção ${"ABC"[tab]} — ${label}`)} />); })()}
              {tab === plan.scenarios.length && plan.phases.map((ph) => (
                <OptionCard key={ph.phase} title={`Fase ${ph.phase}`} subtitle={ph.procedures.join("; ")} base={ph.baseTotal} matrices={[ph.matrix]} showWarnings warnings={plan.warnings}
                  onChoose={(c, label) => void choose({ source: { type: "phase", phase: ph.phase }, ...c }, `Fase ${ph.phase} — ${label}`)} />))}
              {tab === plan.scenarios.length + 1 && <ByProcedure plan={plan} onChoose={(idx, names, c, label) => void choose({ source: { type: "procedures", indexes: idx }, ...c }, `${names} — ${label}`)} />}
              <Typography variant="caption" color="text.secondary">{plan.settings.notes}</Typography>
              {chosen && <Alert severity="success"><b>Opção aprovada pelo paciente:</b> {chosen}</Alert>}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        <Button variant="contained" color="success" size="large" sx={{ fontWeight: 900 }} disabled={!savedId || !chosen || approved} onClick={() => void approve()}>{approved ? "Orçamento aprovado" : "Aprovar e autorizar orçamento"}</Button>
        <Button disabled={!plan} onClick={print}>Imprimir</Button>
        <Button variant="contained" disabled={!plan || !patient || !!savedId || busy || (needConfirm && !confirmImplant)} onClick={() => void save()}>{savedId ? "Orçamento guardado" : "Guardar orçamento"}</Button>
      </DialogActions>
    </Dialog>
  );
}

const ATEND: Array<[string, string, string]> = [["PARTICULAR", "Particular", "Equipe particular (profissionais da clínica)"], ["CONVENIO", "Convênio", "Equipe do convênio"], ["CURSO", "Curso / Escola", "Alunos e professores do curso (clínica-escola)"]];
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const nvv = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/\./g, "").replace(",", ".")) || 0);

// Mesmo cálculo do servidor: juros proporcionais ao valor financiado (total menos a entrada).
function compose(parts: PlanMethod[], n: number, entryIn: number) {
  const first = parts[0];
  const total = r2(parts.reduce((a, m) => a + m.total, 0));
  const k = Math.min(Math.max(1, n), first.maxInstallments);
  const entry = Math.min(Math.max(0, r2(entryIn)), Math.max(0, total - 0.01));
  const o = first.options[k - 1];
  const ratio = first.total > 0 ? o.installment / first.total : 1 / k;
  const installment = r2((total - entry) * ratio);
  const name: Record<string, string> = { DINHEIRO: "dinheiro", PIX: "PIX", DEBITO: "cartão de débito", CREDITO: "cartão de crédito", BOLETO: "boleto" };
  const text = k === 1 && entry <= 0 ? `${brl(total)} à vista no ${name[first.method]}` : `${entry > 0 ? `${brl(entry)} de entrada + ` : ""}${k}x de ${brl(installment)} no ${name[first.method]}${k > 1 ? (o.interest ? ` (com juros de ${o.ratePct}% ao mês)` : " (sem juros)") : ""}`;
  return { total, entry, k, installment, totalPaid: r2(entry + installment * k), text, blocked: parts.some((m) => m.blocked) };
}

type Choice = { atendimento: string; method: string; installments: number; entry: number };

// Uma opção do orçamento: quem atende, forma de pagamento, valor total, entrada, parcelas e o plano final já com os juros.
function OptionCard({ title, subtitle, base, matrices, showWarnings, warnings, onChoose }: { title: string; subtitle?: string; base: number; matrices: PlanMatrix[]; showWarnings: boolean; warnings: { changeModality: string; schedule: string }; onChoose: (c: Choice, label: string) => void }) {
  const [atend, setAtend] = useState("PARTICULAR");
  const [method, setMethod] = useState("PIX");
  const [entry, setEntry] = useState("");
  const [n, setN] = useState(1);
  const profile = atend === "PARTICULAR" ? "PARTICULAR" : "CONVENIO_ESCOLA";
  const parts = matrices.map((m) => m.find((x) => x.profile === profile)!.methods.find((x) => x.method === method)!);
  const first = parts[0];
  const f = compose(parts, n, nvv(entry));
  const team = ATEND.find((a) => a[0] === atend)![2];
  const allMethods = matrices[0][0].methods;
  return (
    <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 1.5 }}>
      <Typography sx={{ fontWeight: 800 }}>{title} — valor-base {brl(base)}</Typography>
      {subtitle && <Typography variant="body2">{subtitle}</Typography>}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "repeat(5, 1fr)" } }}>
        <TextField select size="small" label="Quem vai atender" value={atend} onChange={(e) => setAtend(e.target.value)}>{ATEND.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
        <TextField select size="small" label="Forma de pagamento" value={method} onChange={(e) => { setMethod(e.target.value); setN(1); }}>{allMethods.map((m) => <MenuItem key={m.method} value={m.method}>{m.label}</MenuItem>)}</TextField>
        <TextField size="small" label="Valor total (com desconto da forma)" value={brl(f.total)} slotProps={{ htmlInput: { readOnly: true } }} />
        <TextField size="small" label="Valor da entrada (R$)" value={entry} onChange={(e) => setEntry(e.target.value.replace(/[^\d.,]/g, ""))} />
        {first.maxInstallments > 1
          ? <TextField select size="small" label="Número de parcelas" value={Math.min(n, first.maxInstallments)} onChange={(e) => setN(Number(e.target.value))}>{Array.from({ length: first.maxInstallments }, (_, i) => i + 1).map((k) => <MenuItem key={k} value={k}>{k}x{k > first.freeMax ? " (com juros)" : k > 1 ? " (sem juros)" : " (à vista)"}</MenuItem>)}</TextField>
          : <TextField size="small" label="Número de parcelas" value="À vista" slotProps={{ htmlInput: { readOnly: true } }} />}
      </Box>
      <Alert severity={f.blocked ? "warning" : "success"} icon={false}>
        <b>Plano final:</b> {f.blocked ? "abaixo do preço mínimo autorizado: falar com a direção." : f.text}
        {!f.blocked && f.entry > 0 && <Typography variant="caption" sx={{ display: "block" }}>Total pago: {brl(f.totalPaid)}</Typography>}
      </Alert>
      <Typography variant="body2"><b>QUEM VAI ATENDER: {team.toUpperCase()}.</b></Typography>
      {showWarnings && <Typography variant="body2"><b>{warnings.changeModality} {warnings.schedule}</b></Typography>}
      <Box><Button size="small" variant="outlined" disabled={f.blocked} onClick={() => onChoose({ atendimento: atend, method, installments: f.k, entry: f.entry }, `${ATEND.find((a) => a[0] === atend)![1]}: ${f.text}`)}>O paciente escolheu esta opção</Button></Box>
    </Paper>
  );
}

// Opção E: só o que o paciente pediu. Marque os procedimentos e monte o plano só deles.
function ByProcedure({ plan, onChoose }: { plan: PlanResult; onChoose: (idx: number[], names: string, c: Choice, label: string) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const chosen = plan.procedures.filter((p) => sel.includes(p.index));
  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography sx={{ fontWeight: 800 }}>Fazer só o que o paciente pediu: marque os procedimentos</Typography>
        {plan.procedures.map((p) => (
          <FormControlLabel key={p.index} sx={{ display: "flex" }} control={<Checkbox checked={sel.includes(p.index)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, p.index] : s.filter((x) => x !== p.index)))} />}
            label={`${p.name}${p.teeth.length ? ` (dentes ${p.teeth.join(", ")})` : ""} — base ${brl(p.baseTotal)} — prioridade ${PRIO[p.priority] || p.priority}`} />
        ))}
      </Paper>
      {chosen.length > 0 && <OptionCard key={sel.join("-")} title="Opção E: só o que o paciente pediu" base={chosen.reduce((a, p) => a + p.baseTotal, 0)} matrices={chosen.map((p) => p.matrix)} showWarnings warnings={plan.warnings}
        onChoose={(c, label) => onChoose(sel, chosen.map((p) => p.name).join(", "), c, label)} />}
    </Box>
  );
}
