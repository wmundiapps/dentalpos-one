import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Switch, TextField, Typography } from "@mui/material";
import { AcademicApi, type AcademicCourse, type AcademicEnrollment } from "../../services/AcademicApi";
import StudentProfileDialog from "./StudentProfileDialog";
import { printEnrollmentContract } from "../../utils/enrollmentContract";
import { brl, dmy, parseMoney } from "./moneyInput";

const today = () => new Date().toLocaleDateString("sv-SE");
const addMonths = (iso: string, n: number) => { const [y, m, d] = iso.split("-").map(Number); const dt = new Date(y, m - 1 + n, 1); const last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate(); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`; };
const BLANK = { courseId: "", cohort: "", studentName: "", cpf: "", rg: "", birthDate: "", email: "", phone: "", address: "", city: "", state: "", gross: "", discount: "", entry: "", entryDue: today(), installments: "12", firstDue: addMonths(today(), 1), paymentMethod: "Boleto" };

export default function EnrollmentsPanel() {
  const [rows, setRows] = useState<AcademicEnrollment[] | null>(null);
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [useTiers, setUseTiers] = useState(false);
  const [tiers, setTiers] = useState<Array<{ count: string; amount: string }>>([{ count: "6", amount: "" }, { count: "12", amount: "" }]);
  const [cancelFor, setCancelFor] = useState<AcademicEnrollment | null>(null);
  const [cancelWhy, setCancelWhy] = useState("");
  const [profileId, setProfileId] = useState<string | null>(null);

  const load = useCallback(() => { Promise.all([AcademicApi.enrollments(), AcademicApi.courses()]).then(([e, c]) => { setRows(e); setCourses(c); setError(""); }).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar as matrículas.")); }, []);
  useEffect(() => { load(); }, [load]);

  const course = courses.find((c) => c.id === f.courseId);
  const calc = useMemo(() => {
    if (useTiers) {
      const plan = tiers.map((t) => ({ count: Math.max(0, Math.round(Number(t.count) || 0)), amount: parseMoney(t.amount) || 0 })).filter((t) => t.count > 0 && t.amount > 0);
      const entry = parseMoney(f.entry) || 0, n = plan.reduce((x, t) => x + t.count, 0), balance = plan.reduce((x, t) => x + t.count * t.amount, 0), total = entry + balance;
      const gross = Math.max(parseMoney(f.gross) || 0, total);
      return { gross, discount: gross - total, total, entry, n, balance, each: 0, plan };
    }
    const gross = parseMoney(f.gross) || 0, discount = Math.min(gross, parseMoney(f.discount) || 0), total = Math.max(0, gross - discount);
    const entry = Math.min(total, parseMoney(f.entry) || 0), n = Math.max(1, Number(f.installments) || 1), balance = total - entry;
    return { gross, discount, total, entry, n, balance, each: balance > 0 ? balance / n : 0, plan: [] as Array<{ count: number; amount: number }> };
  }, [f, useTiers, tiers]);
  const pickCourse = (id: string) => { const c = courses.find((x) => x.id === id); setF({ ...f, courseId: id, gross: c ? String(c.price).replace(".", ",") : f.gross, installments: c ? String(Math.min(c.maxInstallments, Number(f.installments) || 12)) : f.installments }); };
  const valid = Boolean(f.courseId) && f.studentName.trim().length >= 5 && f.cpf.replace(/\D/g, "").length >= 11 && calc.total > 0 && (calc.balance <= 0 || Boolean(f.firstDue)) && (useTiers ? calc.plan.length > 0 && calc.n <= 60 : !course || calc.n <= course.maxInstallments);

  const create = async () => {
    setBusy("create"); setError("");
    try {
      const r = await AcademicApi.enroll({ courseId: f.courseId, cohort: f.cohort, studentName: f.studentName, cpf: f.cpf, rg: f.rg, birthDate: f.birthDate, email: f.email, phone: f.phone, address: f.address, city: f.city, state: f.state, grossAmount: calc.gross, discountAmount: calc.discount, entryAmount: calc.entry, entryDueDate: f.entryDue, installments: calc.n, ...(useTiers ? { plan: calc.plan } : {}), firstDueDate: f.firstDue, paymentMethod: f.paymentMethod });
      setOpen(false); setF({ ...BLANK, entryDue: today(), firstDue: addMonths(today(), 1) }); setUseTiers(false); setTiers([{ count: "6", amount: "" }, { count: "12", amount: "" }]);
      setNotice(`Matrícula de ${r.studentName} criada. Use "Contrato" para imprimir e "Boletos (PDF)" para emitir os boletos.`);
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível matricular."); } finally { setBusy(""); }
  };
  const boletos = async (e: AcademicEnrollment) => {
    const win = window.open("", "_blank");
    win?.document.write('<p style="font-family:Arial;padding:40px">Emitindo boletos…</p>');
    setBusy(e.id); setError(""); setNotice("");
    try {
      const out = await AcademicApi.boletos(e.id);
      if (out.pdfBase64) {
        const bin = atob(out.pdfBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        if (win && !win.closed) win.location.href = url; else window.open(url, "_blank");
      } else win?.close();
      const failed = out.boletos.filter((b) => b.error);
      if (failed.length) setError(`${failed.length} parcela(s) com problema: ${failed.slice(0, 3).map((x) => `${x.number === 0 ? "entrada" : `parcela ${x.number}`} (${x.error})`).join("; ")}`); else setNotice("Boletos emitidos em PDF.");
      load();
    } catch (err) { win?.close(); setError(err instanceof Error ? err.message : "Erro ao emitir boletos."); } finally { setBusy(""); }
  };
  const contract = async (e: AcademicEnrollment) => { if (!(await printEnrollmentContract(e))) setError("O navegador bloqueou a janela. Permita pop-ups e tente de novo."); };
  const doCancel = async () => { if (!cancelFor) return; setBusy(cancelFor.id); try { await AcademicApi.cancel(cancelFor.id, cancelWhy); setCancelFor(null); setCancelWhy(""); load(); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao cancelar."); } finally { setBusy(""); } };
  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 900 }}>Alunos e matrículas</Typography>
        <Button variant="contained" disabled={!courses.some((c) => c.isActive)} onClick={() => setOpen(true)}>Nova matrícula</Button>
      </Box>
      {!courses.some((c) => c.isActive) && rows !== null && <Alert severity="info" sx={{ mb: 2 }}>Cadastre um curso na aba <b>Cursos</b> antes de matricular alunos.</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>{notice}</Alert>}
      {rows === null ? <Typography color="text.secondary">Carregando…</Typography> : rows.length === 0 ? <Typography color="text.secondary">Nenhuma matrícula ainda.</Typography> : rows.map((e) => {
        const paid = e.installments.filter((p) => p.status === "PAID").length;
        const cancelled = e.status === "CANCELLED";
        return (
          <Fragment key={e.id}>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2.4fr 2fr 1fr 1fr auto" }, gap: 1.5, py: 1.2, borderTop: "1px solid", borderColor: "divider", alignItems: "center", opacity: cancelled ? 0.55 : 1 }}>
              <Box><Typography onClick={() => setProfileId(e.id)} sx={{ fontWeight: 800, cursor: "pointer", color: "primary.main", "&:hover": { textDecoration: "underline" } }}>{e.studentName}</Typography><Typography variant="caption" color="text.secondary">{[e.phone, e.email].filter(Boolean).join(" • ") || e.cpf}</Typography></Box>
              <Box><Typography variant="body2">{e.courseName}</Typography>{e.cohort && <Typography variant="caption" color="text.secondary">Turma {e.cohort}</Typography>}</Box>
              <Typography sx={{ fontWeight: 800 }}>{brl(e.totalAmount)}</Typography>
              <Chip size="small" color={cancelled ? "default" : paid === e.installments.length && paid > 0 ? "success" : "warning"} label={cancelled ? "Cancelada" : `${paid}/${e.installments.length} pagas`} onClick={() => setExpanded(expanded === e.id ? null : e.id)} />
              <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                <Button size="small" onClick={() => setProfileId(e.id)}>Perfil</Button>
                <Button size="small" onClick={() => void contract(e)}>Contrato</Button>
                {!cancelled && <Button size="small" variant="contained" disabled={busy === e.id} onClick={() => void boletos(e)}>{busy === e.id ? "Emitindo…" : "Boletos (PDF)"}</Button>}
                {!cancelled && <Button size="small" color="inherit" onClick={() => { setCancelFor(e); setCancelWhy(""); }}>Cancelar</Button>}
              </Box>
            </Box>
            {expanded === e.id && (
              <Box sx={{ pl: 2, pb: 1.5 }}>
                {e.installments.map((p) => (
                  <Box key={p.id} sx={{ display: "flex", gap: 2, py: 0.3, fontSize: 13, alignItems: "center" }}>
                    <Box sx={{ width: 90, fontWeight: 700 }}>{p.number === 0 ? "Entrada" : `Parcela ${p.number}`}</Box><Box sx={{ width: 100 }}>{dmy(p.dueDate)}</Box><Box sx={{ width: 110 }}>{brl(p.amount)}</Box>
                    <Chip size="small" label={p.status === "PAID" ? "Paga" : p.status === "CANCELLED" ? "Cancelada" : p.hasBoleto ? "Boleto emitido" : "A emitir"} color={p.status === "PAID" ? "success" : "default"} />
                  </Box>
                ))}
              </Box>
            )}
          </Fragment>
        );
      })}

      <Dialog open={open} onClose={() => busy !== "create" && setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 800 }}>Nova matrícula</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" }, gap: 1.5 }}>
            <TextField select label="Curso" value={f.courseId} onChange={(e) => pickCourse(e.target.value)} required>{courses.filter((c) => c.isActive).map((c) => <MenuItem key={c.id} value={c.id}>{c.name} — {brl(c.price)}</MenuItem>)}</TextField>
            <TextField label="Turma (opcional)" value={f.cohort} onChange={set("cohort")} />
          </Box>
          <Typography sx={{ fontWeight: 800, mt: 1 }}>Dados do aluno</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" }, gap: 1.5 }}>
            <TextField label="Nome completo" value={f.studentName} onChange={set("studentName")} required />
            <TextField label="CPF" value={f.cpf} onChange={set("cpf")} required />
            <TextField label="RG" value={f.rg} onChange={set("rg")} />
            <TextField label="E-mail" value={f.email} onChange={set("email")} />
            <TextField label="Telefone / WhatsApp" value={f.phone} onChange={set("phone")} />
            <TextField type="date" label="Nascimento" value={f.birthDate} onChange={set("birthDate")} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField label="Endereço" value={f.address} onChange={set("address")} sx={{ gridColumn: { md: "1 / 2" } }} />
            <TextField label="Cidade" value={f.city} onChange={set("city")} />
            <TextField label="UF" value={f.state} onChange={set("state")} />
          </Box>
          <Typography sx={{ fontWeight: 800, mt: 1 }}>Valores e pagamento</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5 }}>
            <TextField label="Valor do curso (R$)" value={f.gross} onChange={set("gross")} />
            {!useTiers && <TextField label="Desconto (R$)" value={f.discount} onChange={set("discount")} />}
            <TextField label="Entrada (R$)" value={f.entry} onChange={set("entry")} />
            <TextField type="date" label="Vencimento da entrada" value={f.entryDue} onChange={set("entryDue")} slotProps={{ inputLabel: { shrink: true } }} />
            {!useTiers && <TextField select label="Parcelas" value={f.installments} onChange={set("installments")}>{Array.from({ length: course?.maxInstallments || 24 }, (_, i) => String(i + 1)).map((n) => <MenuItem key={n} value={n}>{n}x</MenuItem>)}</TextField>}
            <TextField type="date" label="Vencimento da 1ª parcela" value={f.firstDue} onChange={set("firstDue")} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField select label="Forma de pagamento" value={f.paymentMethod} onChange={set("paymentMethod")}>{["Boleto", "PIX", "Cartão", "Transferência"].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}</TextField>
          </Box>
          <FormControlLabel control={<Switch checked={useTiers} onChange={(e) => setUseTiers(e.target.checked)} />} label="Parcelas com valores diferentes (ex.: 6 parcelas de R$ 500 e depois 12 de R$ 700)" />
          {useTiers && (
            <Box sx={{ display: "grid", gap: 1, pl: 1 }}>
              {tiers.map((t, i) => (
                <Box key={i} sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
                  <Typography sx={{ minWidth: 70, fontWeight: 700 }}>{i === 0 ? "As primeiras" : "Depois"}</Typography>
                  <TextField size="small" label="Qtd. de parcelas" value={t.count} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, count: e.target.value.replace(/\D/g, "") } : x)))} sx={{ width: 150 }} />
                  <TextField size="small" label="Valor de cada (R$)" value={t.amount} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/[^\d.,]/g, "") } : x)))} sx={{ width: 170 }} />
                  {tiers.length > 1 && <Button size="small" color="inherit" onClick={() => setTiers(tiers.filter((_, j) => j !== i))}>Remover</Button>}
                </Box>
              ))}
              <Box><Button size="small" onClick={() => setTiers([...tiers, { count: "", amount: "" }])}>+ Adicionar outra faixa</Button></Box>
            </Box>
          )}
          <Alert severity={calc.total > 0 ? "info" : "warning"}>{calc.total > 0 && useTiers ? `Total ${brl(calc.total)}${calc.entry ? ` • entrada ${brl(calc.entry)}` : ""} • ${calc.plan.map((t) => `${t.count}x de ${brl(t.amount)}`).join(" + ")}${calc.discount > 0 ? ` • desconto sobre o valor do curso: ${brl(calc.discount)}` : ""}` : calc.total > 0 ? `Total ${brl(calc.total)}${calc.discount ? ` (desconto ${brl(calc.discount)})` : ""}${calc.entry ? ` • entrada ${brl(calc.entry)}` : ""} • ${calc.balance > 0 ? `${calc.n}x de ${brl(calc.each)}` : "sem parcelas"}` : "Informe o curso e o valor."}</Alert>
        </DialogContent>
        <DialogActions><Button disabled={busy === "create"} onClick={() => setOpen(false)}>Cancelar</Button><Button variant="contained" disabled={busy === "create" || !valid} onClick={() => void create()}>{busy === "create" ? "Matriculando…" : "Matricular"}</Button></DialogActions>
      </Dialog>

      <StudentProfileDialog enrollment={rows?.find((x) => x.id === profileId) || null} all={rows || []} onClose={() => setProfileId(null)} onChanged={load} onContract={(x) => void contract(x)} onBoletos={(x) => void boletos(x)} onCancel={(x) => { setCancelFor(x); setCancelWhy(""); }} busy={Boolean(profileId) && busy === profileId} />

      <Dialog open={Boolean(cancelFor)} onClose={() => setCancelFor(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Cancelar matrícula</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
          <Typography variant="body2" color="text.secondary">As parcelas em aberto desta matrícula serão canceladas no financeiro. Boletos já emitidos no Asaas precisam ser cancelados por lá.</Typography>
          <TextField label="Motivo" value={cancelWhy} onChange={(e) => setCancelWhy(e.target.value)} multiline minRows={2} autoFocus />
        </DialogContent>
        <DialogActions><Button onClick={() => setCancelFor(null)}>Voltar</Button><Button color="error" variant="contained" disabled={cancelWhy.trim().length < 3} onClick={() => void doCancel()}>Cancelar matrícula</Button></DialogActions>
      </Dialog>
    </Paper>
  );
}
