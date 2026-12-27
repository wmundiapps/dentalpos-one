import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { loadBackendPatients, type BackendPatient } from "../services/PatientApi";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PricingApi, type PriceAccess, type PriceLog, type PriceProcedure, type PriceSettings, type QuoteResult, type SavedQuote } from "../services/PricingApi";
import { buildQuotePdf } from "../utils/pricingPdf";
import BudgetPlanDialog from "../components/pricing/BudgetPlanDialog";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const METHODS: Array<[string, string]> = [["CARTAO", "Cartão de crédito"], ["PIX", "PIX"], ["DINHEIRO", "Dinheiro em espécie"], ["BOLETO", "Boleto"]];
const KIND: Record<string, string> = { INCLUSAO: "Inclusão", ALTERACAO: "Alteração", EXCLUSAO: "Exclusão (inativado)", REATIVACAO: "Reativação", REAJUSTE: "Reajuste", REGRA: "Regra/taxa", IMPORTACAO: "Importação" };
const nv = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));

type Line = { procedureId: string; qty: number; extra: string };

export default function PriceTable() {
  const [tab, setTab] = useState(0);
  const [access, setAccess] = useState<PriceAccess | null>(null);
  const [settings, setSettings] = useState<PriceSettings | null>(null);
  const [procs, setProcs] = useState<PriceProcedure[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [params] = useSearchParams();
  const [planOpen, setPlanOpen] = useState(params.get("novo") === "1");

  const load = useCallback(async () => {
    try { const d = await PricingApi.overview(); setAccess(d.access); setSettings(d.settings); setProcs(d.procedures); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const canEdit = !!access?.canEdit;
  const tabs = ["Orçamento e simulador", ...(canEdit ? ["Tabela de preços", "Reajuste", "Regras e juros", "Histórico"] : []), "Orçamentos salvos"];
  const name = tabs[tab] || tabs[0];

  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Tabela de preços e orçamentos" description="Preços internos, negociação, parcelamento e orçamento em PDF. Clínica convencional e clínica-escola." />
      <Box sx={{ mb: 2 }}><Button variant="contained" size="large" onClick={() => setPlanOpen(true)} disabled={!access}>Gerar orçamento</Button></Box>
      {access && <BudgetPlanDialog initialPatientId={params.get("paciente") || ""} open={planOpen} onClose={() => setPlanOpen(false)} procs={procs.filter((p) => p.active)} access={access} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>{notice}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 2 }}>{tabs.map((t) => <Tab key={t} label={t} />)}</Tabs>
      {settings && name === "Orçamento e simulador" && <QuoteTab procs={procs.filter((p) => p.active)} settings={settings} access={access!} onSaved={() => setNotice("Orçamento salvo.")} />}
      {settings && name === "Tabela de preços" && <TableTab procs={procs} onChanged={load} setNotice={setNotice} setError={setError} />}
      {name === "Reajuste" && <AdjustTab specialties={[...new Set(procs.map((p) => p.specialty))].sort()} onDone={(m) => { setNotice(m); void load(); }} setError={setError} />}
      {settings && name === "Regras e juros" && <RulesTab settings={settings} onSaved={(s) => { setSettings(s); setNotice("Regras salvas."); }} setError={setError} />}
      {name === "Histórico" && <HistoryTab />}
      {name === "Orçamentos salvos" && <SavedTab settings={settings} />}
    </Box>
  );
}

function QuoteTab({ procs, settings, access, onSaved }: { procs: PriceProcedure[]; settings: PriceSettings; access: PriceAccess; onSaved: () => void }) {
  const [clinicType, setClinicType] = useState("CONVENCIONAL");
  const [method, setMethod] = useState("CARTAO");
  const [n, setN] = useState(1);
  const [lines, setLines] = useState<Line[]>([]);
  const [pick, setPick] = useState<PriceProcedure | null>(null);
  const navigate = useNavigate();
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  const [patientObj, setPatientObj] = useState<BackendPatient | null>(null);
  const [patient, setPatient] = useState("");
  const [notes, setNotes] = useState("");
  useEffect(() => { loadBackendPatients().then(setPatients).catch(() => undefined); }, []);
  const [q, setQ] = useState<QuoteResult | null>(null);
  const [err, setErr] = useState("");
  const max = method === "CARTAO" ? settings.cardMax : method === "BOLETO" ? settings.boletoMax : 1;
  const free = method === "CARTAO" ? settings.cardFreeMax : settings.boletoFreeMax;
  const body = useMemo(() => ({ clinicType, method, installments: Math.min(n, max), items: lines.map((l) => ({ procedureId: l.procedureId, qty: l.qty, extraDiscountPct: nv(l.extra) })) }), [clinicType, method, n, max, lines]);

  useEffect(() => {
    if (!lines.length) { setQ(null); setErr(""); return; }
    const t = setTimeout(() => { PricingApi.simulate(body).then((r) => { setQ(r); setErr(""); }).catch((e) => { setQ(null); setErr(e instanceof Error ? e.message : "Erro"); }); }, 250);
    return () => clearTimeout(t);
  }, [body, lines.length]);

  const save = async () => {
    try { const r = await PricingApi.saveQuote({ ...body, patientName: patient, notes }); onSaved(); setQ(r.quote); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro ao salvar."); }
  };
  const createBudget = async () => {
    if (!patientObj) return;
    try { await PricingApi.createBudget({ ...body, patientId: patientObj.id, notes }); navigate("/orcamentos-salvos"); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro ao criar o orçamento."); }
  };
  const pdf = async () => { if (q) await buildQuotePdf(q, { patientName: patient || "Paciente", clinicName: localStorage.getItem("dentalpos.clinicName") || "Clínica Ravel", settings, notes }); };

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr 1fr" } }}>
        <TextField select label="Tipo de clínica" value={clinicType} onChange={(e) => setClinicType(e.target.value)} helperText={clinicType === "ESCOLA" ? `Desconto de ${settings.schoolDiscount}% sobre o preço-base (casos elegíveis, com supervisão docente)` : ""}>
          <MenuItem value="CONVENCIONAL">Clínica convencional</MenuItem><MenuItem value="ESCOLA">Clínica-escola</MenuItem>
        </TextField>
        <TextField select label="Forma de pagamento" value={method} onChange={(e) => { setMethod(e.target.value); setN(1); }}>{METHODS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
        {max > 1 ? <TextField select label="Parcelas" value={Math.min(n, max)} onChange={(e) => setN(Number(e.target.value))} helperText={`Sem juros até ${free}x`}>{Array.from({ length: max }, (_, i) => i + 1).map((k) => <MenuItem key={k} value={k}>{k}x{k > free ? " (com juros)" : ""}</MenuItem>)}</TextField> : <TextField disabled label="Parcelas" value="À vista" />}
        <Autocomplete freeSolo options={patients} value={patientObj} getOptionLabel={(p) => (typeof p === "string" ? p : p.fullName)} onChange={(_, v) => { if (v && typeof v !== "string") { setPatientObj(v); setPatient(v.fullName); } else setPatientObj(null); }} inputValue={patient} onInputChange={(_, v) => setPatient(v)} renderInput={(p) => <TextField {...p} label="Paciente" />} />
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Autocomplete options={procs} value={pick} groupBy={(p) => p.specialty} getOptionLabel={(p) => `${p.name} — ${brl(p.basePrice)}`} onChange={(_, v) => { if (v) { setLines((l) => [...l, { procedureId: v.id, qty: 1, extra: "" }]); setPick(null); } }} renderInput={(p) => <TextField {...p} label="Adicionar procedimento" />} />
        {q && lines.length > 0 && (
          <Table size="small" sx={{ mt: 2 }}>
            <TableHead><TableRow><TableCell>Procedimento</TableCell><TableCell width={80}>Qtd</TableCell>{access.canDiscount && <TableCell width={120}>Desc. adicional %</TableCell>}<TableCell align="right">Unitário</TableCell><TableCell align="right">Total</TableCell>{access.canEdit && <TableCell align="right">Margem</TableCell>}<TableCell /></TableRow></TableHead>
            <TableBody>{lines.map((l, i) => { const it = q.items[i]; return (
              <TableRow key={i}>
                <TableCell>{it?.name}<Typography variant="caption" sx={{ display: "block" }} color="text.secondary">{it?.specialty} • {it?.unit}</Typography>{it?.belowMin && <Chip size="small" color="warning" label="Abaixo do mínimo" />}</TableCell>
                <TableCell><TextField size="small" type="number" value={l.qty} onChange={(e) => setLines((a) => a.map((x, j) => j === i ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x))} /></TableCell>
                {access.canDiscount && <TableCell><TextField size="small" value={l.extra} placeholder="0" onChange={(e) => setLines((a) => a.map((x, j) => j === i ? { ...x, extra: e.target.value.replace(/[^\d.,]/g, "") } : x))} /></TableCell>}
                <TableCell align="right">{it ? brl(it.unitPrice) : ""}</TableCell><TableCell align="right">{it ? brl(it.total) : ""}</TableCell>
                {access.canEdit && <TableCell align="right">{it?.margin !== undefined ? `${it.margin}%` : ""}</TableCell>}
                <TableCell><Button size="small" color="inherit" onClick={() => setLines((a) => a.filter((_, j) => j !== i))}>Tirar</Button></TableCell>
              </TableRow>); })}</TableBody>
          </Table>
        )}
        {err && <Alert severity="warning" sx={{ mt: 2 }}>{err}</Alert>}
        {q && (
          <Box sx={{ mt: 2, display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }}>
            <Typography variant="h6">Total {brl(q.total)}</Typography>
            <Typography>{q.installments > 1 ? `${q.installments}x de ${brl(q.installment)}${q.interest ? ` com juros (total ${brl(q.totalPaid)}; ${q.ratePct}% ao mês)` : " sem juros"}` : "À vista"}</Typography>
            {access.canEdit && q.marginPct !== undefined && <Typography color={q.marginPct < 0 ? "error" : "text.secondary"}>Margem {q.marginPct}% • custo {brl(q.cost || 0)}</Typography>}
            {q.warnings.map((w) => <Chip key={w} color="warning" label={w} />)}
          </Box>
        )}
        <TextField sx={{ mt: 2 }} fullWidth size="small" label="Observações do orçamento (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Box sx={{ mt: 2, display: "flex", gap: 1 }}>
          <Button variant="contained" disabled={!q || !patientObj} onClick={() => void createBudget()}>Criar orçamento do paciente</Button>
          <Button variant="outlined" disabled={!q || !patient.trim()} onClick={() => void save()}>Só simular e guardar</Button>
          <Button variant="outlined" disabled={!q} onClick={() => void pdf()}>Baixar PDF</Button>
          {!patientObj && q && <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center" }}>Escolha o paciente da lista para criar o orçamento em Orçamentos salvos.</Typography>}
        </Box>
      </Paper>
    </Box>
  );
}

function TableTab({ procs, onChanged, setNotice, setError }: { procs: PriceProcedure[]; onChanged: () => void; setNotice: (s: string) => void; setError: (s: string) => void }) {
  const [search, setSearch] = useState("");
  const [spec, setSpec] = useState("");
  const [edit, setEdit] = useState<Partial<PriceProcedure> | null>(null);
  const specs = [...new Set(procs.map((p) => p.specialty))].sort();
  const rows = procs.filter((p) => (!spec || p.specialty === spec) && (!search || p.name.toLowerCase().includes(search.toLowerCase())));
  const save = async () => {
    if (!edit) return;
    try { edit.id ? await PricingApi.updateProcedure(edit.id, edit) : await PricingApi.createProcedure(edit); setEdit(null); onChanged(); setNotice("Procedimento salvo."); }
    catch (e) { setError(e instanceof Error ? e.message : "Erro ao salvar."); }
  };
  const toggle = async (p: PriceProcedure) => { try { await PricingApi.updateProcedure(p.id, { active: !p.active }); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : "Erro."); } };
  const importSeed = async () => { try { const r = await PricingApi.seed(); setNotice(`${r.imported} procedimentos importados da planilha da Clínica Ravel.`); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : "Erro."); } };
  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        <TextField size="small" label="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
        <TextField size="small" select label="Especialidade" value={spec} onChange={(e) => setSpec(e.target.value)} sx={{ minWidth: 220 }}><MenuItem value="">Todas</MenuItem>{specs.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
        <Button variant="contained" onClick={() => setEdit({ specialty: spec || specs[0] || "", unit: "unidade", basePrice: 0, operationalCost: 0, labCost: 0 })}>Novo procedimento</Button>
        {procs.length === 0 && <Button variant="outlined" onClick={() => void importSeed()}>Importar tabela da Clínica Ravel (planilha)</Button>}
      </Box>
      <Paper variant="outlined" sx={{ overflow: "auto" }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>Especialidade</TableCell><TableCell>Procedimento</TableCell><TableCell>Unidade</TableCell><TableCell align="right">Preço-base</TableCell><TableCell align="right">Custo oper.</TableCell><TableCell align="right">Custo lab.</TableCell><TableCell align="right">Mínimo</TableCell><TableCell align="right">Margem</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>{rows.map((p) => { const cost = (p.operationalCost || 0) + (p.labCost || 0); const m = p.basePrice > 0 ? Math.round(((p.basePrice - cost) / p.basePrice) * 1000) / 10 : 0; return (
            <TableRow key={p.id} sx={{ opacity: p.active ? 1 : 0.5 }}>
              <TableCell>{p.specialty}</TableCell><TableCell>{p.name}</TableCell><TableCell>{p.unit}</TableCell>
              <TableCell align="right">{brl(p.basePrice)}</TableCell><TableCell align="right">{brl(p.operationalCost || 0)}</TableCell><TableCell align="right">{brl(p.labCost || 0)}</TableCell>
              <TableCell align="right">{p.minPrice != null ? brl(p.minPrice) : "—"}</TableCell><TableCell align="right">{cost > 0 ? `${m}%` : "—"}</TableCell>
              <TableCell><Button size="small" onClick={() => setEdit(p)}>Editar</Button><Button size="small" color="inherit" onClick={() => void toggle(p)}>{p.active ? "Inativar" : "Reativar"}</Button></TableCell>
            </TableRow>); })}</TableBody>
        </Table>
      </Paper>
      <Typography variant="caption" color="text.secondary">Procedimentos inativados saem dos orçamentos, mas ficam guardados e podem ser reativados.</Typography>
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="sm">
        <DialogTitle>{edit?.id ? "Editar procedimento" : "Novo procedimento"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          <Autocomplete freeSolo options={specs} inputValue={edit?.specialty || ""} onInputChange={(_, v) => setEdit((e) => ({ ...e, specialty: v }))} renderInput={(p) => <TextField {...p} label="Especialidade" />} />
          <TextField label="Procedimento" value={edit?.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <TextField label="Unidade (unidade, arco, sessão...)" value={edit?.unit || ""} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} />
          {(["basePrice", "operationalCost", "labCost", "minPrice"] as const).map((k) => (
            <TextField key={k} label={{ basePrice: "Preço-base (R$)", operationalCost: "Custo operacional (R$)", labCost: "Custo laboratorial (R$)", minPrice: "Preço mínimo autorizado (R$, vazio = sem mínimo)" }[k]} value={edit?.[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value.replace(/[^\d.,]/g, "") as any })} />
          ))}
        </DialogContent>
        <DialogActions><Button onClick={() => setEdit(null)}>Cancelar</Button><Button variant="contained" onClick={() => void save()}>Salvar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

function AdjustTab({ specialties, onDone, setError }: { specialties: string[]; onDone: (m: string) => void; setError: (s: string) => void }) {
  const [pct, setPct] = useState("");
  const [spec, setSpec] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const v = nv(pct);
    if (!v || !window.confirm(`Reajustar ${spec || "TODA a tabela"} em ${v > 0 ? "+" : ""}${v}%? Isso muda o preço-base e o mínimo de todos os procedimentos ativos${spec ? " dessa especialidade" : ""}. Fica registrado no histórico.`)) return;
    setBusy(true);
    try { const r = await PricingApi.adjust(v, spec || undefined); onDone(`${r.updated} procedimentos reajustados.`); setPct(""); } catch (e) { setError(e instanceof Error ? e.message : "Erro."); } finally { setBusy(false); }
  };
  return (
    <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 2, maxWidth: 520 }}>
      <TextField select label="Aplicar em" value={spec} onChange={(e) => setSpec(e.target.value)}><MenuItem value="">Toda a tabela</MenuItem>{specialties.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
      <TextField label="Percentual (ex.: 8 para +8%, -5 para -5%)" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d.,-]/g, ""))} />
      <Button variant="contained" disabled={busy || !pct} onClick={() => void run()}>Aplicar reajuste</Button>
    </Paper>
  );
}

function RulesTab({ settings, onSaved, setError }: { settings: PriceSettings; onSaved: (s: PriceSettings) => void; setError: (s: string) => void }) {
  const [f, setF] = useState<Record<string, string>>({});
  useEffect(() => { const o: Record<string, string> = {}; for (const [k, v] of Object.entries(settings)) if (typeof v !== "object") o[k] = String(v); for (const [k, v] of Object.entries(settings.cardRates)) o[`c${k}`] = String(v); for (const [k, v] of Object.entries(settings.boletoRates)) o[`b${k}`] = String(v); setF(o); }, [settings]);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const field = (k: string, label: string, help?: string) => <TextField key={k} label={label} helperText={help} value={f[k] ?? ""} onChange={set(k)} />;
  const save = async () => {
    const cardRates: Record<string, string> = {}, boletoRates: Record<string, string> = {};
    for (let i = 1; i <= 60; i++) { if (f[`c${i}`] !== undefined && f[`c${i}`] !== "") cardRates[i] = f[`c${i}`]; if (f[`b${i}`] !== undefined && f[`b${i}`] !== "") boletoRates[i] = f[`b${i}`]; }
    try { onSaved(await PricingApi.saveSettings({ ...f, cardRates, boletoRates } as any)); } catch (e) { setError(e instanceof Error ? e.message : "Erro."); }
  };
  const cardN = Array.from({ length: Math.max(0, nv(f.cardMax || "0") - nv(f.cardFreeMax || "0")) }, (_, i) => nv(f.cardFreeMax || "0") + 1 + i);
  const bolN = Array.from({ length: Math.max(0, nv(f.boletoMax || "0") - nv(f.boletoFreeMax || "0")) }, (_, i) => nv(f.boletoFreeMax || "0") + 1 + i);
  return (
    <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 2 }}>
      <Alert severity="info">Os juros abaixo são valores iniciais de sugestão. Ajuste conforme a taxa real da maquininha e o contrato do boleto.</Alert>
      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Descontos (aplicados em sequência, não somados)</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(4,1fr)" } }}>
        {field("pixDiscount", "Desconto PIX (%)")}{field("cashDiscount", "Desconto dinheiro (%)")}{field("schoolDiscount", "Desconto clínica-escola (%)")}{field("extraDiscountMaxPct", "Desconto adicional máx. sem a direção (%)", "Quem tem permissão de aprovar financeiro")}
      </Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Parcelamento</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(4,1fr)" } }}>
        {field("cardFreeMax", "Cartão sem juros até (x)")}{field("cardMax", "Cartão máximo (x)")}{field("boletoFreeMax", "Boleto sem juros até (x)")}{field("boletoMax", "Boleto máximo (x)")}
        {field("cardMonthlyRate", "Juros cartão (% ao mês)", "Vale para todas as parcelas acima do limite sem juros")}{field("boletoMonthlyRate", "Juros boleto (% ao mês)")}{field("validityDays", "Validade do orçamento (dias)")}
      </Box>
      {cardN.length > 0 && <><Typography variant="body2" sx={{ fontWeight: 700 }}>Juros do cartão por número de parcelas (% ao mês; vazio = usa o padrão)</Typography><Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill,minmax(110px,1fr))" }}>{cardN.map((i) => <TextField key={i} size="small" label={`${i}x`} value={f[`c${i}`] ?? ""} onChange={set(`c${i}`)} />)}</Box></>}
      {bolN.length > 0 && <><Typography variant="body2" sx={{ fontWeight: 700 }}>Juros do boleto por número de parcelas</Typography><Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill,minmax(110px,1fr))" }}>{bolN.map((i) => <TextField key={i} size="small" label={`${i}x`} value={f[`b${i}`] ?? ""} onChange={set(`b${i}`)} />)}</Box></>}
      <TextField multiline minRows={2} label="Texto de rodapé do orçamento" value={f.notes ?? ""} onChange={set("notes")} />
      <Box><Button variant="contained" onClick={() => void save()}>Salvar regras</Button></Box>
    </Paper>
  );
}

function HistoryTab() {
  const [rows, setRows] = useState<PriceLog[]>([]);
  useEffect(() => { PricingApi.history().then((r) => setRows(r.rows)).catch(() => undefined); }, []);
  return (
    <Paper variant="outlined" sx={{ overflow: "auto" }}>
      <Table size="small"><TableHead><TableRow><TableCell>Quando</TableCell><TableCell>Quem</TableCell><TableCell>O quê</TableCell><TableCell>Procedimento / campo</TableCell><TableCell>De</TableCell><TableCell>Para</TableCell><TableCell>Obs.</TableCell></TableRow></TableHead>
        <TableBody>{rows.map((r) => <TableRow key={r.id}><TableCell>{new Date(r.createdAt).toLocaleString("pt-BR")}</TableCell><TableCell>{r.actorName || "-"}</TableCell><TableCell>{KIND[r.kind] || r.kind}</TableCell><TableCell>{r.procedure || ""}{r.field ? ` • ${r.field}` : ""}</TableCell><TableCell>{r.oldValue ?? ""}</TableCell><TableCell>{r.newValue ?? ""}</TableCell><TableCell>{r.note || ""}</TableCell></TableRow>)}</TableBody></Table>
      {rows.length === 0 && <Typography sx={{ p: 2 }} color="text.secondary">Nenhuma alteração registrada ainda.</Typography>}
    </Paper>
  );
}

function SavedTab({ settings }: { settings: PriceSettings | null }) {
  const [rows, setRows] = useState<SavedQuote[]>([]);
  useEffect(() => { PricingApi.quotes().then((r) => setRows(r.rows)).catch(() => undefined); }, []);
  const pdf = async (r: SavedQuote) => {
    if (!settings) return;
    const q: QuoteResult = { clinicType: r.clinicType, method: r.payment.method, installments: r.payment.installments, installment: r.payment.installment, totalPaid: r.payment.totalPaid, interest: r.payment.interest, ratePct: r.payment.ratePct, total: r.totals.total, items: r.items, warnings: [] };
    await buildQuotePdf(q, { patientName: r.patientName, clinicName: localStorage.getItem("dentalpos.clinicName") || "Clínica Ravel", settings, number: r.id.slice(-6).toUpperCase() });
  };
  return (
    <Paper variant="outlined" sx={{ overflow: "auto" }}>
      <Table size="small"><TableHead><TableRow><TableCell>Data</TableCell><TableCell>Paciente</TableCell><TableCell>Tipo</TableCell><TableCell>Itens</TableCell><TableCell align="right">Total</TableCell><TableCell>Feito por</TableCell><TableCell /></TableRow></TableHead>
        <TableBody>{rows.map((r) => <TableRow key={r.id}><TableCell>{new Date(r.createdAt).toLocaleDateString("pt-BR")}</TableCell><TableCell>{r.patientName}</TableCell><TableCell>{r.clinicType === "ESCOLA" ? "Clínica-escola" : "Convencional"}</TableCell><TableCell>{r.items.length}</TableCell><TableCell align="right">{brl(r.totals.total)}</TableCell><TableCell>{r.createdByName || "-"}</TableCell><TableCell><Button size="small" onClick={() => void pdf(r)}>PDF</Button></TableCell></TableRow>)}</TableBody></Table>
      {rows.length === 0 && <Typography sx={{ p: 2 }} color="text.secondary">Nenhum orçamento salvo ainda.</Typography>}
    </Paper>
  );
}
