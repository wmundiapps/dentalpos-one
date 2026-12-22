import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { loadEntities, loadFinancialEntries, settleFinancialEntry, updateFinancialEntry, type FinancialEntry } from "../services/FinancialApi";
import { deactivateRecurringBill, frequencyLabels, listRecurringBills, loadDebtors, loadForecast, loadReminders, updateRecurringBill, type Debtors, type Forecast, type RecurringBill, type Reminders } from "../services/FinancialPlanningApi";

const money = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const brDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "-");
const monthLabel = (ym: string) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }); };

export default function FinancialPlanningPanel({ reloadKey, onChanged }: { reloadKey: number; onChanged: () => void }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [months, setMonths] = useState(6);
  const [reminders, setReminders] = useState<Reminders | null>(null);
  const [debtors, setDebtors] = useState<Debtors | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [bills, setBills] = useState<RecurringBill[]>([]);
  const [error, setError] = useState("");
  const [entities, setEntities] = useState<Array<{ code: string; label: string }>>([]);
  const [fEntity, setFEntity] = useState("");
  const [fType, setFType] = useState("");
  const [fText, setFText] = useState("");
  const [fRateio, setFRateio] = useState(false);
  const [eb, setEb] = useState<{ bill: RecurringBill; description: string; personName: string; category: string; amount: string; dueDay: string; endDate: string; occurrences: string; paymentMethod: string; notes: string; issuerEntity: string; rateio: boolean; rateioNote: string; busy: boolean; err: string } | null>(null);
  const [view, setView] = useState<{ r: Reminders["items"][number]; entry: FinancialEntry | null; bill: RecurringBill | null; loading: boolean } | null>(null);
  const [ed, setEd] = useState({ amount: "", dueDate: "", method: "PIX", paidAt: "", receipt: "", busy: false, err: "" });
  const today = () => new Date().toLocaleDateString("sv-SE");
  const parseMoney = (raw: string) => { const t = raw.replace(/[^\d.,]/g, ""); if (!t) return NaN; const sep = Math.max(t.lastIndexOf(","), t.lastIndexOf(".")); const tail = sep >= 0 ? t.slice(sep + 1) : ""; if (sep >= 0 && tail.length > 0 && tail.length <= 2) return Math.round(Number(`${t.slice(0, sep).replace(/[.,]/g, "")}.${tail}`) * 100) / 100; return Number(t.replace(/[.,]/g, "")); };
  const initEdit = (e: FinancialEntry | null, r: Reminders["items"][number]) => setEd({ amount: String(e?.amount ?? r.amount).replace(".", ","), dueDate: String(e?.dueDate || r.dueDate).slice(0, 10), method: e?.paymentMethod || "PIX", paidAt: today(), receipt: "", busy: false, err: "" });
  const saveEntry = async (settle: boolean) => {
    const e = view?.entry; if (!e) return;
    const amount = parseMoney(ed.amount);
    if (!(amount > 0)) { setEd({ ...ed, err: "Informe um valor válido." }); return; }
    if (settle) {
      if (!ed.paidAt) { setEd({ ...ed, err: "Informe a data do pagamento." }); return; }
      if (ed.paidAt > today()) { setEd({ ...ed, err: "A data do pagamento não pode ser futura." }); return; }
      if (!["Dinheiro", "Permuta"].includes(ed.method) && !ed.receipt.trim()) { setEd({ ...ed, err: "Informe o número do comprovante." }); return; }
    }
    setEd({ ...ed, busy: true, err: "" });
    try {
      const changed = amount !== Number(e.amount) || ed.dueDate !== String(e.dueDate).slice(0, 10);
      if (changed) await updateFinancialEntry(e.id, { amount, dueDate: ed.dueDate });
      if (settle) await settleFinancialEntry(e.id, { paymentMethod: ed.method, paidAt: `${ed.paidAt}T12:00:00-03:00`, paymentReceipt: ed.receipt.trim() || undefined });
      setView(null); onChanged(); void load();
    } catch (err) { setEd((cur) => ({ ...cur, busy: false, err: err instanceof Error ? err.message : "Erro ao salvar." })); }
  };
  const openView = async (r: Reminders["items"][number]) => {
    const bill = r.recurringBillId ? bills.find((b) => b.id === r.recurringBillId) || null : null;
    setView({ r, entry: null, bill, loading: Boolean(r.entryId) });
    initEdit(null, r);
    if (!r.entryId) return;
    try { const all = await loadFinancialEntries(); const entry = all.find((e) => e.id === r.entryId) || null; initEdit(entry, r); setView({ r, entry, bill, loading: false }); }
    catch { setView({ r, entry: null, bill, loading: false }); }
  };

  const load = async () => {
    setError("");
    try {
      const [r, d, f, b] = await Promise.all([loadReminders(), loadDebtors(), loadForecast(months), listRecurringBills()]);
      setReminders(r); setDebtors(d); setForecast(f); setBills(b);
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao carregar o planejamento financeiro."); }
  };
  useEffect(() => { void load(); }, [reloadKey, months]);
  useEffect(() => { loadEntities().then((r) => setEntities(r.entities.map((x: any) => ({ code: x.code, label: x.label })))).catch(() => undefined); }, []);
  const entityName = (c?: string | null) => (c ? entities.find((e) => e.code === c)?.label || c : "");
  const TYPES = ["Tributário (impostos)", "Compras (materiais)", "Aluguel e condomínio", "Pessoal e folha", "Serviços", "Laboratório", "Marketing", "Sistemas e internet", "Energia, água e telefone", "Geral"];
  const typeOptions = Array.from(new Set([...TYPES, ...bills.map((b) => b.category).filter(Boolean)]));
  const shown = bills.filter((b) => (!fEntity || b.issuerEntity === fEntity) && (!fType || b.category === fType) && (!fRateio || b.rateio) && (!fText || `${b.description} ${b.personName}`.toLowerCase().includes(fText.toLowerCase())));
  const openEditBill = (b: RecurringBill) => setEb({ bill: b, description: b.description, personName: b.personName, category: b.category || "Geral", amount: String(b.amount).replace(".", ","), dueDay: String(b.dueDay), endDate: b.endDate ? String(b.endDate).slice(0, 10) : "", occurrences: b.occurrences ? String(b.occurrences) : "", paymentMethod: b.paymentMethod || "", notes: b.notes || "", issuerEntity: b.issuerEntity || "", rateio: Boolean(b.rateio), rateioNote: b.rateioNote || "", busy: false, err: "" });
  const saveBill = async () => {
    if (!eb) return;
    const n = parseMoney(eb.amount);
    if (!eb.description.trim() || !eb.personName.trim()) { setEb({ ...eb, err: "Informe a descrição e o favorecido." }); return; }
    if (!(n > 0)) { setEb({ ...eb, err: "Informe um valor válido." }); return; }
    const day = Number(eb.dueDay);
    if (!Number.isInteger(day) || day < 1 || day > 31) { setEb({ ...eb, err: "O dia do vencimento deve ser de 1 a 31." }); return; }
    setEb({ ...eb, busy: true, err: "" });
    try {
      await updateRecurringBill(eb.bill.id, { description: eb.description.trim(), personName: eb.personName.trim(), category: eb.category, amount: n, dueDay: day, endDate: eb.endDate || null, occurrences: eb.occurrences ? Number(eb.occurrences) : null, paymentMethod: eb.paymentMethod || null, notes: eb.notes || null, issuerEntity: eb.issuerEntity || null, rateio: eb.rateio, rateioNote: eb.rateio ? eb.rateioNote : null });
      setEb(null); onChanged(); void load();
    } catch (e) { setEb((cur) => (cur ? { ...cur, busy: false, err: e instanceof Error ? e.message : "Erro ao salvar." } : cur)); }
  };

  const goTo = (text: string) => navigate(`/financeiro?paciente=${encodeURIComponent(text)}`);
  const editAmount = async (b: RecurringBill) => {
    const raw = window.prompt(`Novo valor para ${b.description} (as contas futuras em aberto ser\u00e3o atualizadas):`, String(b.amount).replace(".", ","));
    if (!raw) return;
    const n = Number(raw.replace(/\./g, "").replace(",", "."));
    if (!(n > 0)) { setError("Valor inv\u00e1lido."); return; }
    try { await updateRecurringBill(b.id, { amount: n }); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao atualizar."); }
  };
  const toggleAuto = async (b: RecurringBill) => {
    try { await updateRecurringBill(b.id, { autoDebit: !b.autoDebit }); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao atualizar."); }
  };
  const endBill = async (b: RecurringBill) => {
    if (!window.confirm(`Encerrar a recorr\u00eancia de ${b.description}? A conta deste m\u00eas continua no relat\u00f3rio; as dos pr\u00f3ximos meses em aberto s\u00e3o canceladas.`)) return;
    try { await deactivateRecurringBill(b.id); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao encerrar."); }
  };

  const high = reminders?.high || 0;
  return (
    <Paper variant="outlined" sx={{ mb: 2, borderRadius: 3, overflow: "hidden" }}>
      <Box sx={{ display: "flex", alignItems: "center", borderBottom: expanded ? "1px solid" : "none", borderColor: "divider" }}>
      <Tabs value={tab} onChange={(_, v) => { setTab(v); setExpanded(true); }} variant="scrollable" scrollButtons="auto" sx={{ px: 1, minHeight: 38, flex: 1, "& .MuiTab-root": { minHeight: 38, py: 0.5, fontSize: 13 } }}>
        <Tab label={`Lembretes (${reminders?.total ?? 0})`} sx={{ color: high ? "error.main" : undefined, fontWeight: high ? 800 : undefined }} />
        <Tab label={`Quem est\u00e1 devendo (${debtors?.debtors ?? 0})`} />
        <Tab label={"Previs\u00e3o"} />
        <Tab label={`Contas recorrentes (${bills.filter((b) => b.isActive).length})`} />
      </Tabs>
      <Button size="small" onClick={() => setExpanded(!expanded)} sx={{ mr: 1, whiteSpace: "nowrap" }}>{expanded ? "Recolher ▲" : "Ver mais ▼"}</Button>
      </Box>
      {error && <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>}

      {expanded && tab === 0 && <Box sx={{ p: 1.5, maxHeight: 320, overflow: "auto" }}>
        {!reminders ? <Typography color="text.secondary">Carregando...</Typography>
          : reminders.items.length === 0 ? <Alert severity="success">{"Nenhuma pend\u00eancia: as contas do m\u00eas est\u00e3o lan\u00e7adas e em dia."}</Alert>
          : <Box sx={{ display: "grid", gap: 1 }}>{reminders.items.map((r, i) => (
            <Alert key={i} severity={r.severity === "HIGH" ? "error" : "warning"} sx={{ py: 0, "& .MuiAlert-message": { py: 0.5, fontSize: 13 } }} action={<Button color="inherit" size="small" onClick={() => void openView(r)}>Ver</Button>}>
              <b>{r.title}</b>{` \u2014 ${r.detail} \u2022 ${money(r.amount)} \u2022 venc. ${brDate(r.dueDate)}`}
            </Alert>))}</Box>}
      </Box>}

      {expanded && tab === 1 && <Box sx={{ p: 1.5, maxHeight: 320, overflow: "auto" }}>
        {!debtors ? <Typography color="text.secondary">Carregando...</Typography>
          : debtors.list.length === 0 ? <Alert severity="success">{"Nenhum paciente com parcela vencida."}</Alert>
          : <>
            <Typography sx={{ mb: 1, fontWeight: 800 }}>{`Total vencido: ${money(debtors.totalOverdue)} \u2022 ${debtors.debtors} devedor(es)`}</Typography>
            {debtors.list.map((d) => {
              const digits = (d.phone || "").replace(/\D/g, "");
              const wa = digits ? `https://wa.me/${digits.length <= 11 ? "55" + digits : digits}?text=${encodeURIComponent(`Ol\u00e1, ${d.name}! Consta em aberto na cl\u00ednica o valor de ${money(d.total)}. Podemos ajudar com a regulariza\u00e7\u00e3o?`)}` : "";
              return (
                <Box key={d.key} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr auto" }, gap: 1, py: 1.25, borderBottom: "1px solid", borderColor: "divider", alignItems: "center" }}>
                  <Box><Typography sx={{ fontWeight: 800 }}>{d.name}</Typography><Typography variant="body2" color="text.secondary">{`${d.count} parcela(s) \u2022 mais antiga ${brDate(d.oldestDueDate)}${d.phone ? ` \u2022 ${d.phone}` : ""}`}</Typography></Box>
                  <Typography sx={{ fontWeight: 800 }} color="error.main">{money(d.total)}</Typography>
                  <Chip size="small" color={d.daysOverdue > 60 ? "error" : d.daysOverdue > 30 ? "warning" : "default"} label={`${d.daysOverdue} dia(s) de atraso`} />
                  <Box sx={{ display: "flex", gap: 0.5 }}>{d.patientId && <Button size="small" variant="outlined" onClick={() => navigate(`/ficha-paciente?patientId=${encodeURIComponent(d.patientId as string)}&aba=financeiro`)}>Painel do paciente</Button>}<Button size="small" onClick={() => goTo(d.name)}>{"Lan\u00e7amentos"}</Button>{wa && <Button size="small" href={wa} target="_blank" rel="noopener">WhatsApp</Button>}</Box>
                </Box>);
            })}
          </>}
      </Box>}

      {expanded && tab === 2 && <Box sx={{ p: 1.5, maxHeight: 320, overflow: "auto" }}>
        <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 1, flexWrap: "wrap" }}>
          <TextField select size="small" label="Horizonte" value={months} onChange={(e) => setMonths(Number(e.target.value))} sx={{ width: 160 }}>{[3, 6, 12].map((m) => <MenuItem key={m} value={m}>{`${m} meses`}</MenuItem>)}</TextField>
          <Typography variant="caption" color="text.secondary">{forecast ? `Inclui lan\u00e7amentos em aberto, contas recorrentes e estimativa pela ${forecast.basis.toLowerCase()}. Passe o mouse no valor para ver a composi\u00e7\u00e3o.` : ""}</Typography>
        </Box>
        {!forecast ? <Typography color="text.secondary">Carregando...</Typography> :
          <Box sx={{ overflowX: "auto" }}>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", "& td, & th": { p: 1, borderBottom: "1px solid", borderColor: "divider", textAlign: "right", whiteSpace: "nowrap" }, "& td:first-of-type, & th:first-of-type": { textAlign: "left" } }}>
              <thead><tr><th>{"M\u00eas"}</th><th>Receitas previstas</th><th>Despesas previstas</th><th>Saldo do m\u00eas</th><th>Saldo acumulado</th></tr></thead>
              <tbody>{(() => { let acc = 0; return forecast.rows.map((r) => { acc += r.balance; return (
                <tr key={r.month}>
                  <td>{monthLabel(r.month)}</td>
                  <td title={`Recebido ${money(r.income.realized)} \u2022 em aberto ${money(r.income.open)} \u2022 recorrente ${money(r.income.recurring)} \u2022 estimado ${money(r.income.estimated)}`}>{money(r.income.total)}</td>
                  <td title={`Pago ${money(r.expense.realized)} \u2022 em aberto ${money(r.expense.open)} \u2022 recorrente ${money(r.expense.recurring)} \u2022 estimado ${money(r.expense.estimated)}`}>{money(r.expense.total)}</td>
                  <td style={{ color: r.balance < 0 ? "#d32f2f" : "#2e7d32", fontWeight: 800 }}>{money(r.balance)}</td>
                  <td style={{ color: acc < 0 ? "#d32f2f" : undefined }}>{money(acc)}</td>
                </tr>); }); })()}</tbody>
            </Box>
          </Box>}
      </Box>}

      {expanded && tab === 3 && <Box sx={{ p: 1.5, maxHeight: 320, overflow: "auto" }}>
        {bills.length === 0 ? <Alert severity="info">{"Nenhuma conta recorrente. Em \u201cNovo lan\u00e7amento\u201d, marque \u201cConta recorrente\u201d para cadastrar aluguel, energia, sistemas etc."}</Alert>
          : <>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
              <TextField size="small" label="Buscar" value={fText} onChange={(e) => setFText(e.target.value)} sx={{ minWidth: 150 }} />
              <TextField size="small" select label="Conta de quem" value={fEntity} onChange={(e) => setFEntity(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="">Todas</MenuItem>{entities.map((x) => <MenuItem key={x.code} value={x.code}>{x.label}</MenuItem>)}</TextField>
              <TextField size="small" select label="Tipo de despesa" value={fType} onChange={(e) => setFType(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="">Todos</MenuItem>{typeOptions.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField>
              <Button size="small" variant={fRateio ? "contained" : "outlined"} onClick={() => setFRateio(!fRateio)}>Só com rateio</Button>
              <Typography variant="body2" color="text.secondary" sx={{ alignSelf: "center" }}>{`${shown.length} de ${bills.length} • ${money(shown.filter((b) => b.isActive && b.type === "EXPENSE").reduce((a, b) => a + Number(b.amount), 0))} por mês em despesas`}</Typography>
            </Box>
            {shown.map((b) => (
            <Box key={b.id} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr auto" }, gap: 1, py: 1.25, borderBottom: "1px solid", borderColor: "divider", alignItems: "center", opacity: b.isActive ? 1 : 0.55 }}>
              <Box>
                <Typography sx={{ fontWeight: 800 }}>{b.description}</Typography>
                <Typography variant="body2" color="text.secondary">{`${b.personName} \u2022 ${frequencyLabels[b.frequency] || b.frequency} \u2022 dia ${b.dueDay}${b.occurrences ? ` \u2022 ${b.occurrences} vez(es)` : " \u2022 sem fim"}${b.endDate ? ` \u2022 at\u00e9 ${brDate(b.endDate)}` : ""}`}</Typography>
                <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, flexWrap: "wrap" }}>{b.category && <Chip size="small" color="primary" variant="outlined" label={b.category} />}{b.issuerEntity && <Chip size="small" label={entityName(b.issuerEntity)} />}{b.rateio && <Chip size="small" color="warning" title={b.rateioNote || ""} label={"Rateio"} />}{b.autoDebit && <Chip size="small" label={"D\u00e9bito autom\u00e1tico"} />}{b.amountIsVariable && <Chip size="small" variant="outlined" label={"Valor vari\u00e1vel"} />}{!b.isActive && <Chip size="small" label="Encerrada" />}</Box>
              </Box>
              <Typography sx={{ fontWeight: 800 }} color={b.type === "INCOME" ? "success.main" : "error.main"}>{money(b.amount)}</Typography>
              <Typography variant="body2" color="text.secondary">{b.type === "INCOME" ? "Receita" : "Despesa"}</Typography>
              {b.isActive ? <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                <Button size="small" variant="contained" onClick={() => openEditBill(b)}>Editar</Button>
                <Button size="small" onClick={() => void editAmount(b)}>Alterar valor</Button>
                <Button size="small" onClick={() => void toggleAuto(b)}>{b.autoDebit ? "Tirar d\u00e9bito autom." : "D\u00e9bito autom."}</Button>
                <Button size="small" color="inherit" onClick={() => void endBill(b)}>Encerrar</Button>
              </Box> : <span />}
            </Box>))}</>}
      </Box>}
      <Dialog open={Boolean(eb)} onClose={() => !eb?.busy && setEb(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Editar conta recorrente</DialogTitle>
        <DialogContent>{eb && <Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          {eb.err && <Alert severity="error">{eb.err}</Alert>}
          <TextField label="Descrição" value={eb.description} onChange={(e) => setEb({ ...eb, description: e.target.value })} fullWidth />
          <TextField label="Favorecido / fornecedor" value={eb.personName} onChange={(e) => setEb({ ...eb, personName: e.target.value })} fullWidth />
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
            <TextField label="Valor (R$)" value={eb.amount} onChange={(e) => setEb({ ...eb, amount: e.target.value })} />
            <TextField label="Dia do vencimento" value={eb.dueDay} onChange={(e) => setEb({ ...eb, dueDay: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
            <TextField label="Termina em (opcional)" type="date" slotProps={{ inputLabel: { shrink: true } }} value={eb.endDate} onChange={(e) => setEb({ ...eb, endDate: e.target.value })} />
            <TextField label="Quantas vezes (opcional)" value={eb.occurrences} onChange={(e) => setEb({ ...eb, occurrences: e.target.value.replace(/\D/g, "") })} />
          </Box>
          <TextField select label="Tipo de despesa" value={eb.category} onChange={(e) => setEb({ ...eb, category: e.target.value })}>{Array.from(new Set([...typeOptions, eb.category])).map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField>
          <TextField select label="Conta de quem (empresa ou pessoa)" value={eb.issuerEntity} onChange={(e) => setEb({ ...eb, issuerEntity: e.target.value })}><MenuItem value="">Não definida</MenuItem>{entities.map((x) => <MenuItem key={x.code} value={x.code}>{x.label}</MenuItem>)}</TextField>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><Button size="small" variant={eb.rateio ? "contained" : "outlined"} color="warning" onClick={() => setEb({ ...eb, rateio: !eb.rateio })}>{eb.rateio ? "Rateio marcado" : "Marcar rateio"}</Button><Typography variant="body2" color="text.secondary">Use quando a conta é dividida entre empresas (ex.: condomínio).</Typography></Box>
          {eb.rateio && <TextField label="Como é o rateio? (ex.: 50% Clínica, 50% Uningá)" value={eb.rateioNote} onChange={(e) => setEb({ ...eb, rateioNote: e.target.value })} fullWidth />}
          <TextField label="Observações" value={eb.notes} onChange={(e) => setEb({ ...eb, notes: e.target.value })} multiline minRows={2} fullWidth />
          <Typography variant="caption" color="text.secondary">As contas futuras em aberto recebem as mudanças. As já pagas não mudam.</Typography>
        </Box>}</DialogContent>
        <DialogActions><Button onClick={() => setEb(null)} disabled={eb?.busy}>Cancelar</Button><Button variant="contained" onClick={() => void saveBill()} disabled={eb?.busy}>{eb?.busy ? "Salvando..." : "Salvar"}</Button></DialogActions>
      </Dialog>
      <Dialog open={Boolean(view)} onClose={() => setView(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{view?.r.title}</DialogTitle>
        <DialogContent>
          {view && (() => {
            const e = view.entry; const b = view.bill;
            const rows: Array<[string, string]> = [
              ["Conta", e?.description || b?.description || view.r.detail],
              ["Pessoa / fornecedor", e?.personName || b?.personName || "-"],
              ["Valor", money(e?.amount ?? view.r.amount)],
              ["Vencimento", brDate(e?.dueDate || view.r.dueDate)],
              ["Situação", e ? (e.status === "PAID" ? "Paga" : e.status === "CANCELLED" ? "Cancelada" : "Em aberto") : "Ainda não lançada neste mês"],
              ["Tipo", (e?.type || b?.type) === "INCOME" ? "A receber" : "A pagar"],
              ["Categoria", e?.category || b?.category || "-"],
              ["Forma de pagamento", e?.paymentMethod || b?.paymentMethod || "-"],
              ...(b ? [["Recorrência", `${frequencyLabels[b.frequency as keyof typeof frequencyLabels] || b.frequency} • dia ${b.dueDay}${b.autoDebit ? " • débito automático" : ""}`] as [string, string]] : []),
            ];
            if (view.loading) return <Typography color="text.secondary">Carregando...</Typography>;
            const open = Boolean(e && e.status === "PENDING");
            return (
              <>
                <Box sx={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 1, mt: 0.5 }}>
                  {rows.filter(([k]) => !(open && (k === "Valor" || k === "Vencimento"))).map(([k, v]) => (<><Typography key={`k${k}`} color="text.secondary" variant="body2">{k}</Typography><Typography key={`v${k}`} sx={{ fontWeight: 700 }}>{v}</Typography></>))}
                </Box>
                {open ? (
                  <Box sx={{ display: "grid", gap: 1.5, mt: 2, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
                    {view.bill?.amountIsVariable ? <Alert severity="warning">Conta de valor variável: informe o valor deste mês.</Alert> : null}
                    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
                      <TextField size="small" label="Valor (R$)" value={ed.amount} onChange={(x) => setEd({ ...ed, amount: x.target.value })} autoFocus={Boolean(view.bill?.amountIsVariable)} />
                      <TextField size="small" type="date" label="Vencimento" value={ed.dueDate} onChange={(x) => setEd({ ...ed, dueDate: x.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                    </Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Dar baixa (pagamento / recebimento)</Typography>
                    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
                      <TextField select size="small" label="Forma" value={ed.method} onChange={(x) => setEd({ ...ed, method: x.target.value })}>{["PIX", "Boleto", "Cartão", "Transferência", "Dinheiro", "Cheque", "Promissória", "Permuta"].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}</TextField>
                      <TextField size="small" type="date" label="Data do pagamento" value={ed.paidAt} onChange={(x) => setEd({ ...ed, paidAt: x.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                    </Box>
                    {!["Dinheiro", "Permuta"].includes(ed.method) ? <TextField size="small" label="Nº do comprovante" value={ed.receipt} onChange={(x) => setEd({ ...ed, receipt: x.target.value })} /> : null}
                    {ed.err ? <Alert severity="error">{ed.err}</Alert> : null}
                  </Box>
                ) : null}
              </>
            );
          })()}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setView(null)}>Fechar</Button>
          {view?.entry && view.entry.status === "PENDING" ? <Button variant="outlined" disabled={ed.busy} onClick={() => void saveEntry(false)}>Salvar valor/data</Button> : null}
          {view?.entry && view.entry.status === "PENDING" ? <Button variant="contained" color="success" disabled={ed.busy} onClick={() => void saveEntry(true)}>{ed.busy ? "Salvando…" : "Dar baixa"}</Button> : null}
          <Button variant="contained" onClick={() => { const t = view?.entry?.description || view?.r.detail.split(" - ")[0] || ""; setView(null); goTo(t); }}>Abrir no financeiro</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}