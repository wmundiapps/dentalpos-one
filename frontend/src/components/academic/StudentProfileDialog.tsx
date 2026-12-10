import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import { AcademicApi, type AcademicDoc, type AcademicEnrollment, type AcademicInstallment } from "../../services/AcademicApi";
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
  const [settle, setSettle] = useState<AcademicInstallment | null>(null);
  const [sf, setSf] = useState({ paymentMethod: "Boleto", paidAt: todayIso(), receipt: "", note: "" });
  const [sFile, setSFile] = useState<File | null>(null);
  const [sBusy, setSBusy] = useState(false);
  const [sErr, setSErr] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [docs, setDocs] = useState<AcademicDoc[] | null>(null);
  const [docMsg, setDocMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const eid = enrollment?.id;
  const loadDocs = () => { if (eid) AcademicApi.docs(eid).then(setDocs).catch(() => setDocs([])); };
  useEffect(() => { setDocs(null); setDocMsg(null); loadDocs(); }, [eid]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const openSettle = (p: AcademicInstallment) => { setSettle(p); setSf({ paymentMethod: "Boleto", paidAt: todayIso(), receipt: "", note: "" }); setSFile(null); setSErr(""); };
  const confirmSettle = async () => {
    if (!settle) return;
    if (!sf.receipt.trim() && !sFile) { setSErr("Informe o número do comprovante ou anexe o comprovante de pagamento."); return; }
    if (sFile && sFile.size > 1_000_000) { setSErr("Arquivo grande demais (máximo 1 MB). Reduza o PDF ou tire uma foto menor."); return; }
    setSBusy(true); setSErr("");
    try {
      let dataUrl: string | undefined;
      if (sFile) dataUrl = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Não foi possível ler o arquivo.")); r.readAsDataURL(sFile); });
      await AcademicApi.settleInstallment(e.id, settle.id, { paymentMethod: sf.paymentMethod, paidAt: `${sf.paidAt}T12:00:00-03:00`, paymentReceipt: sf.receipt.trim() || undefined, note: sf.note.trim() || undefined, name: sFile?.name, dataUrl });
      setSettle(null); loadDocs(); onChanged();
    } catch (err) { setSErr(err instanceof Error ? err.message : "Não foi possível dar a baixa."); }
    finally { setSBusy(false); }
  };
  const proofOf = (p: AcademicInstallment) => (docs || []).find((d) => d.kind === "COMPROVANTE" && d.name.startsWith(`Comprovante ${p.number === 0 ? "entrada" : `parcela ${p.number}`} — `));
  const upload = async (file: File) => {
    if (file.size > 1_000_000) { setDocMsg({ ok: false, text: "Arquivo grande demais (máximo 1 MB). Reduza o PDF ou tire uma foto menor." }); return; }
    setUploading(true); setDocMsg(null);
    try {
      const dataUrl: string = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Não foi possível ler o arquivo.")); r.readAsDataURL(file); });
      await AcademicApi.addDoc(e.id, file.name, dataUrl);
      setDocMsg({ ok: true, text: "Contrato assinado anexado." }); loadDocs();
    } catch (err) { setDocMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível anexar." }); }
    finally { setUploading(false); }
  };
  const openDoc = async (d: AcademicDoc) => {
    const w = window.open("", "_blank");
    try {
      const r = await AcademicApi.getDoc(e.id, d.id);
      const bin = atob(r.dataUrl.split(",")[1] || ""); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: r.mime }));
      if (w) w.location.href = url; else window.open(url, "_blank");
    } catch (err) { w?.close(); setDocMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível abrir." }); }
  };
  const removeDoc = async (d: AcademicDoc) => {
    if (!window.confirm(`Remover o anexo "${d.name}"?`)) return;
    try { await AcademicApi.deleteDoc(e.id, d.id); loadDocs(); } catch (err) { setDocMsg({ ok: false, text: err instanceof Error ? err.message : "Não foi possível remover." }); }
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
          <Tab label="Dados cadastrais" /><Tab label="Contrato" /><Tab label="Financeiro" />
        </Tabs>
      </DialogTitle>
      <DialogContent dividers sx={{ minHeight: 360 }}>
        {tab === 2 && (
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
                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {p.bankSlipUrl && p.status === "PENDING" && <Button size="small" href={p.bankSlipUrl} target="_blank" rel="noreferrer">Abrir boleto</Button>}
                      {p.status === "PENDING" && !cancelled && <Button size="small" color="success" onClick={() => openSettle(p)}>Dar baixa manual</Button>}
                      {p.status === "PAID" && proofOf(p) && <Button size="small" onClick={() => void openDoc(proofOf(p) as AcademicDoc)}>Ver comprovante</Button>}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
        {tab === 0 && (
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
              <TextField label="UF" value={f.state} onChange={set("state")} />
            </Box>
            <TextField label="Observações do aluno" value={f.notes} onChange={set("notes")} multiline minRows={3} />
            <Box><Button variant="contained" disabled={saving} onClick={() => void save()}>{saving ? "Salvando…" : "Salvar dados"}</Button></Box>
          </Box>
        )}
        {tab === 1 && (
          <Box sx={{ display: "grid", gap: 1.2 }}>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
              <Button variant="contained" onClick={() => onContract(e)}>Imprimir contrato</Button>
              <Button variant="outlined" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? "Enviando…" : "Anexar contrato assinado"}</Button>
              <input ref={fileRef} type="file" accept="application/pdf,image/*" hidden onChange={(ev) => { const file = ev.target.files?.[0]; ev.target.value = ""; if (file) void upload(file); }} />
              <Typography variant="caption" color="text.secondary">PDF ou foto, até 1 MB.</Typography>
            </Box>
            {docMsg && <Alert severity={docMsg.ok ? "success" : "error"} onClose={() => setDocMsg(null)}>{docMsg.text}</Alert>}
            <Typography sx={{ fontWeight: 800 }}>Contrato assinado</Typography>
            {docs === null ? <Typography variant="body2" color="text.secondary">Carregando…</Typography> : docs.filter((d) => d.kind !== "COMPROVANTE").length === 0 ? <Alert severity="warning">Nenhum contrato assinado anexado ainda.</Alert> : docs.filter((d) => d.kind !== "COMPROVANTE").map((d) => (
              <Box key={d.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, py: 0.6, borderBottom: "1px solid", borderColor: "divider" }}>
                <Box><Typography sx={{ fontWeight: 700 }}>{d.name}</Typography><Typography variant="caption" color="text.secondary">Anexado em {dmy(String(d.createdAt))}</Typography></Box>
                <Box><Button size="small" onClick={() => void openDoc(d)}>Abrir</Button><Button size="small" color="error" onClick={() => void removeDoc(d)}>Remover</Button></Box>
              </Box>
            ))}
            <Typography sx={{ fontWeight: 800, mt: 1 }}>Dados da matrícula</Typography>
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
      <Dialog open={Boolean(settle)} onClose={() => { if (!sBusy) setSettle(null); }} fullWidth maxWidth="xs">
        <DialogTitle>Dar baixa manual</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          {settle && <Alert severity="info" icon={false}>{settle.number === 0 ? "Entrada" : `Parcela ${settle.number}`} • {brl(settle.amount)} • vence em {dmy(settle.dueDate)}. Use só quando o aluno pagou e a baixa automática não aconteceu.</Alert>}
          <TextField select label="Forma de pagamento" value={sf.paymentMethod} onChange={(ev) => setSf({ ...sf, paymentMethod: ev.target.value })}>
            {["Boleto", "PIX", "Cartão", "Transferência", "Dinheiro"].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </TextField>
          <TextField label="Data do pagamento" type="date" value={sf.paidAt} onChange={(ev) => setSf({ ...sf, paidAt: ev.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayIso() } }} />
          <TextField label="Número do comprovante (opcional se anexar)" value={sf.receipt} onChange={(ev) => setSf({ ...sf, receipt: ev.target.value })} />
          <Box>
            <Button component="label" variant="outlined" size="small">{sFile ? "Trocar comprovante" : "Anexar comprovante de pagamento"}<input hidden type="file" accept="application/pdf,image/*" onChange={(ev) => setSFile(ev.target.files?.[0] || null)} /></Button>
            {sFile && <Typography variant="caption" sx={{ ml: 1 }}>{sFile.name}</Typography>}
          </Box>
          <TextField multiline minRows={2} label="Observação (opcional)" value={sf.note} onChange={(ev) => setSf({ ...sf, note: ev.target.value })} />
          <Alert severity="warning" icon={false}>Esta baixa é só no sistema. Se o boleto ainda estiver aberto na Asaas e o aluno pagou por outro meio, cancele o boleto lá.</Alert>
          {sErr && <Alert severity="error">{sErr}</Alert>}
        </DialogContent>
        <DialogActions><Button disabled={sBusy} onClick={() => setSettle(null)}>Cancelar</Button><Button variant="contained" color="success" disabled={sBusy} onClick={() => void confirmSettle()}>{sBusy ? "Salvando…" : "Confirmar baixa"}</Button></DialogActions>
      </Dialog>
    </Dialog>
  );
}
