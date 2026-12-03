import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import { AcademicApi, type AcademicEnrollment } from "../../services/AcademicApi";
import { brl, dmy } from "./moneyInput";

const maskCpf = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : v; };
const todayIso = () => new Date().toLocaleDateString("sv-SE");

type Props = {
  enrollment: AcademicEnrollment | null;
  all: AcademicEnrollment[];
  onClose: () => void;
  onChanged: () => void;
  onContract: (e: AcademicEnrollment) => void;
  onBoletos: (e: AcademicEnrollment) => void;
  onCancel: (e: AcademicEnrollment) => void;
  busy: boolean;
};

// Perfil do aluno: dados cadastrais (editáveis), situação financeira e acompanhamento das parcelas.
export default function StudentProfileDialog({ enrollment, all, onClose, onChanged, onContract, onBoletos, onCancel, busy }: Props) {
  const [tab, setTab] = useState(0);
  const [f, setF] = useState({ studentName: "", cpf: "", rg: "", email: "", phone: "", birthDate: "", address: "", city: "", state: "", cohort: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!enrollment) return;
    setTab(0); setMsg(null);
    setF({ studentName: enrollment.studentName, cpf: enrollment.cpf, rg: enrollment.rg || "", email: enrollment.email || "", phone: enrollment.phone || "", birthDate: enrollment.birthDate?.slice(0, 10) || "", address: enrollment.address || "", city: enrollment.city || "", state: enrollment.state || "", cohort: enrollment.cohort || "", notes: enrollment.notes || "" });
  }, [enrollment]);

  const fin = useMemo(() => {
    const rows = (enrollment?.installments || []).filter((p) => p.status !== "CANCELLED");
    const today = todayIso();
    const paid = rows.filter((p) => p.status === "PAID"), open = rows.filter((p) => p.status !== "PAID");
    const late = open.filter((p) => p.dueDate.slice(0, 10) < today);
    const sum = (a: typeof rows) => a.reduce((s, p) => s + p.amount, 0);
    const total = sum(rows);
    return { rows, paid, open, late, paidAmt: sum(paid), openAmt: sum(open), lateAmt: sum(late), total, pct: total > 0 ? Math.round((sum(paid) / total) * 100) : 0, next: open.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] };
  }, [enrollment]);

  if (!enrollment) return null;
  const e = enrollment;
  const cancelled = e.status === "CANCELLED";
  const others = all.filter((x) => x.cpf === e.cpf && x.id !== e.id);
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value });
  const save = async () => {
    setSaving(true); setMsg(null);
    try { await AcademicApi.updateStudent(e.id, f); setMsg({ ok: true, text: "Dados salvos." }); onChanged(); }
    catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível salvar." }); }
    finally { setSaving(false); }
  };
  const stat = (label: string, value: string, color?: string) => (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, flex: "1 1 140px" }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontWeight: 900, fontSize: 20, color }}>{value}</Typography>
    </Paper>
  );

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ pb: 0.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          <Box>
            <Typography sx={{ fontWeight: 900, fontSize: 22 }}>{e.studentName}</Typography>
            <Typography variant="body2" color="text.secondary">{e.courseName}{e.cohort ? ` • Turma ${e.cohort}` : ""} • CPF {maskCpf(e.cpf)}</Typography>
          </Box>
          <Chip label={cancelled ? "Matrícula cancelada" : fin.late.length ? `${fin.late.length} em atraso` : fin.open.length === 0 && fin.rows.length > 0 ? "Quitado" : "Em dia"} color={cancelled ? "default" : fin.late.length ? "error" : "success"} />
        </Box>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: 1 }}>
          <Tab label="Financeiro" /><Tab label="Dados cadastrais" /><Tab label="Matrícula" />
        </Tabs>
      </DialogTitle>
      <DialogContent dividers sx={{ minHeight: 360 }}>
        {tab === 0 && (
          <Box sx={{ display: "grid", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
              {stat("Total do contrato", brl(fin.total))}
              {stat("Pago", brl(fin.paidAmt), "#2e7d32")}
              {stat("Em aberto", brl(fin.openAmt))}
              {stat("Em atraso", brl(fin.lateAmt), fin.lateAmt > 0 ? "#c62828" : undefined)}
            </Box>
            <Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}><Typography variant="body2">{fin.paid.length} de {fin.rows.length} parcelas pagas</Typography><Typography variant="body2" sx={{ fontWeight: 800 }}>{fin.pct}%</Typography></Box>
              <LinearProgress variant="determinate" value={fin.pct} sx={{ height: 8, borderRadius: 4 }} />
              {fin.next && !cancelled && <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: "block" }}>Próximo vencimento: {fin.next.number === 0 ? "entrada" : `parcela ${fin.next.number}`} em {dmy(fin.next.dueDate)} — {brl(fin.next.amount)}</Typography>}
            </Box>
            <Box>
              {e.installments.map((p) => {
                const late = p.status === "PENDING" && p.dueDate.slice(0, 10) < todayIso();
                return (
                  <Box key={p.id} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "110px 110px 120px 1fr auto" }, gap: 1, py: 0.9, borderTop: "1px solid", borderColor: "divider", alignItems: "center", fontSize: 13.5 }}>
                    <Box sx={{ fontWeight: 800 }}>{p.number === 0 ? "Entrada" : `Parcela ${p.number}/${e.installmentsCount}`}</Box>
                    <Box>{dmy(p.dueDate)}</Box>
                    <Box sx={{ fontWeight: 700 }}>{brl(p.amount)}</Box>
                    <Box><Chip size="small" color={p.status === "PAID" ? "success" : late ? "error" : "default"} label={p.status === "PAID" ? `Paga${p.paidAt ? ` em ${dmy(String(p.paidAt))}` : ""}` : p.status === "CANCELLED" ? "Cancelada" : late ? "Em atraso" : p.hasBoleto ? "Boleto emitido" : "A emitir"} /></Box>
                    <Box>{p.bankSlipUrl && p.status === "PENDING" && <Button size="small" href={p.bankSlipUrl} target="_blank" rel="noreferrer">Abrir boleto</Button>}</Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
        {tab === 1 && (
          <Box sx={{ display: "grid", gap: 1.5, pt: 0.5 }}>
            {msg && <Alert severity={msg.ok ? "success" : "error"} onClose={() => setMsg(null)}>{msg.text}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" }, gap: 1.5 }}>
              <TextField label="Nome completo" value={f.studentName} onChange={set("studentName")} />
              <TextField label="CPF" value={f.cpf} onChange={set("cpf")} />
              <TextField label="RG" value={f.rg} onChange={set("rg")} />
              <TextField label="E-mail" value={f.email} onChange={set("email")} />
              <TextField label="Telefone / WhatsApp" value={f.phone} onChange={set("phone")} />
              <TextField type="date" label="Nascimento" value={f.birthDate} onChange={set("birthDate")} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField label="Endereço" value={f.address} onChange={set("address")} />
              <TextField label="Cidade" value={f.city} onChange={set("city")} />
              <TextField label="UF" value={f.state} onChange={set("state")} slotProps={{ htmlInput: { maxLength: 2 } }} />
            </Box>
            <TextField label="Observações do aluno" value={f.notes} onChange={set("notes")} multiline minRows={3} />
            <Box><Button variant="contained" disabled={saving} onClick={() => void save()}>{saving ? "Salvando…" : "Salvar dados"}</Button></Box>
          </Box>
        )}
        {tab === 2 && (
          <Box sx={{ display: "grid", gap: 1.2 }}>
            {([["Curso", e.courseName], ["Carga horária", e.workloadHours ? `${e.workloadHours} h` : "—"], ["Turma", e.cohort || "—"], ["Matriculado em", dmy(String(e.createdAt))], ["Valor do curso", brl(e.grossAmount)], ["Desconto", brl(e.discountAmount)], ["Valor contratado", brl(e.totalAmount)], ["Entrada", brl(e.entryAmount)], ["Parcelas", e.installmentsCount ? `${e.installmentsCount}x` : "À vista"], ["Forma de pagamento", e.paymentMethod]] as Array<[string, string]>).map(([k, v]) => (
              <Box key={k} sx={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid", borderColor: "divider", py: 0.5 }}><Typography color="text.secondary">{k}</Typography><Typography sx={{ fontWeight: 700 }}>{v}</Typography></Box>
            ))}
            {others.length > 0 && <Alert severity="info">Este aluno tem outra(s) matrícula(s): {others.map((o) => o.courseName).join(", ")}.</Alert>}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", justifyContent: "space-between", px: 2 }}>
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <Button onClick={() => onContract(e)}>Contrato</Button>
          {!cancelled && <Button variant="outlined" disabled={busy} onClick={() => onBoletos(e)}>{busy ? "Emitindo…" : "Boletos (PDF)"}</Button>}
          {!cancelled && <Button color="error" onClick={() => onCancel(e)}>Cancelar matrícula</Button>}
        </Box>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}
