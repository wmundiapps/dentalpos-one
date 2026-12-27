import { useCallback, useEffect, useMemo, useState } from "react";
import EmailButton from "../components/EmailButton";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, IconButton, Paper, Tab, Tabs, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import EventIcon from "@mui/icons-material/Event";
import PaymentsIcon from "@mui/icons-material/Payments";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import AddIcon from "@mui/icons-material/Add";
import WhatsAppButton from "../components/WhatsAppButton";
import ReceptionAlertBanner from "../components/patient/ReceptionAlertBanner";
import PatientAlertBanner from "../components/patient/PatientAlertBanner";
import OffsmartBanner from "../components/patient/OffsmartBanner";
import PatientDataTab from "../components/patient/PatientDataTab";
import PatientBillingTab from "../components/patient/PatientBillingTab";
import PatientLabTab from "../components/patient/PatientLabTab";
import MedicalHistoryTab from "../components/patient/MedicalHistoryTab";
import ExecutedProcedures from "../components/patient/ExecutedProcedures";
import QuickScheduleDialog from "../components/QuickScheduleDialog";
import ClinicalRecord from "../pages/ClinicalRecord";
import OdontogramPeriodontogram from "../pages/OdontogramPeriodontogram";
import TreatmentPlanning from "../pages/TreatmentPlanning";
import ClinicalFiles from "../pages/ClinicalFiles";
import ClinicalDocuments from "../pages/ClinicalDocuments";
import { Consultas } from "../pages/PatientFile";
import { loadBackendPatient, type BackendPatient } from "../services/PatientApi";
import { loadBackendAppointments, type BackendAppointment } from "../services/AppointmentApi";
import { loadFinancialEntries, type FinancialEntry } from "../services/FinancialApi";
import { listBudgets, type BudgetRow } from "../services/BudgetApi";
import { loadClinicalRecord } from "../services/ClinicalAnamnesisApi";
import type { ClinicalRecordData } from "../types/clinicalAnamnesis";

// Ficha do paciente no celular: cartão com foto, "Editar paciente" e "Conversar" (WhatsApp), resumo (Sobre) e abas do prontuário.
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dh = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const TABS: Array<[string, string]> = [["sobre", "Sobre"], ["orcamentos", "Orçamentos"], ["tratamentos", "Tratamentos"], ["anamnese", "Anamnese"], ["odontograma", "Odontograma"], ["imagens", "Imagens"], ["documentos", "Documentos"], ["debitos", "Débitos"], ["atendimentos", "Atendimentos"], ["laboratorio", "Laboratório"], ["historico", "Histórico médico"]];

function Item({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, py: 1.5, borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
      <Box sx={{ color: "text.secondary", pt: 0.3 }}>{icon}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{title}</Typography>
        <Box sx={{ color: "text.secondary" }}>{children}</Box>
      </Box>
    </Box>
  );
}

export default function MobilePatientFile() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const patientId = params.get("patientId") || "";
  const [patient, setPatient] = useState<BackendPatient | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(params.get("aba") && TABS.some(([k]) => k === params.get("aba")) ? String(params.get("aba")) : "sobre");
  const [sub, setSub] = useState<"tratamentos" | "evolucoes">("tratamentos");
  const [appts, setAppts] = useState<BackendAppointment[]>([]);
  const [apptsLoading, setApptsLoading] = useState(true);
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const [record, setRecord] = useState<ClinicalRecordData | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const reloadAppts = useCallback(() => {
    loadBackendAppointments().then((r) => setAppts(r.filter((a) => a.patientId === patientId))).catch(() => undefined).finally(() => setApptsLoading(false));
  }, [patientId]);

  useEffect(() => {
    if (!patientId) { setError("Selecione um paciente para abrir a ficha."); return; }
    loadBackendPatient(patientId).then(setPatient).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar o paciente."));
    reloadAppts();
    loadFinancialEntries().then((r) => setEntries(r.filter((e) => e.patientId === patientId))).catch(() => undefined);
    listBudgets().then((r) => setBudgets(r.filter((b) => b.patientId === patientId))).catch(() => undefined);
    loadClinicalRecord(patientId).then((b) => setRecord(b.record.data)).catch(() => setRecord(null));
  }, [patientId, reloadAppts]);

  const { proxima, ultima, atraso } = useMemo(() => {
    const agora = new Date().toISOString();
    const proxima = appts.filter((a) => a.scheduledAt >= agora && a.status !== "CANCELLED").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
    const ultima = appts.filter((a) => a.scheduledAt < agora && a.status !== "CANCELLED").sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
    const atraso = entries.filter((e) => e.type === "INCOME" && e.status === "PENDING" && new Date(e.dueDate).getTime() < Date.now() - 86400000);
    return { proxima, ultima, atraso };
  }, [appts, entries]);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!patient) return <Box sx={{ display: "grid", placeItems: "center", p: 6 }}><CircularProgress /></Box>;

  const atrasoTotal = atraso.reduce((s, e) => s + e.amount, 0);
  const alertas = [...(record?.allergies || []).map((a) => `Alergia: ${a}`), ...(record?.systemicDiseases || []), ...(record?.clinicalAlerts || []), ...(record?.riskConditions || [])];

  return (
    <Box sx={{ mx: -1, "& .MuiTab-root": { textTransform: "none", fontWeight: 700, fontSize: 16 } }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1, pb: 0.5 }}>
        <IconButton onClick={() => navigate(-1)} aria-label="Voltar"><ArrowBackIcon /></IconButton>
        <Typography sx={{ fontSize: 18 }}>Ficha de <b>{patient.fullName}</b></Typography>
      </Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons={false} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
        {TABS.map(([k, l]) => <Tab key={k} value={k} label={l} />)}
      </Tabs>

      <Box sx={{ p: 1.5, display: "grid", gap: 1.5 }}>
        {tab === "sobre" && (
          <>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: "grid", gap: 2 }}>
              <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                <Avatar sx={{ width: 76, height: 76, fontSize: 30, bgcolor: "primary.main" }}>{patient.fullName.slice(0, 1).toUpperCase()}</Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, fontSize: 20 }}>{patient.fullName}</Typography>
                  <Typography color="text.secondary">{patient.phone}</Typography>
                  <Box sx={{ mt: 0.5, display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                    <Chip size="small" color={patient.status === "Inativo" ? "default" : "success"} label={patient.status || "Ativo"} />
                    {patient.treatment && <Chip size="small" variant="outlined" label={patient.treatment} />}
                  </Box>
                </Box>
              </Box>
              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                <Button variant="contained" onClick={() => setEditOpen(true)} sx={{ borderRadius: 99, fontWeight: 800, py: 1.2 }}>Editar paciente</Button>
                <WhatsAppButton phone={patient.phone} label="Conversar" size="medium" />
              </Box>
              {patient.email && <EmailButton email={patient.email} label="Enviar e-mail" size="medium" />}
              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                <Button variant="outlined" startIcon={<EventIcon />} onClick={() => setScheduleOpen(true)} sx={{ borderRadius: 99 }}>Agendar</Button>
                <Button variant="outlined" startIcon={<AddIcon />} onClick={() => navigate(`/tabela-precos?novo=1&paciente=${encodeURIComponent(patient.id)}`)} sx={{ borderRadius: 99 }}>Novo orçamento</Button>
              </Box>
            </Paper>
            <ReceptionAlertBanner patientId={patient.id} manage />
            <OffsmartBanner patientId={patient.id} canRedeem />
            <PatientAlertBanner patientId={patient.id} />
            <Paper variant="outlined" sx={{ px: 2, borderRadius: 3 }}>
              <Item icon={<WarningAmberIcon />} title="Alertas">{alertas.length ? alertas.join(" • ") : "Nenhum alerta a mostrar"}</Item>
              <Item icon={<EventIcon />} title="Próxima consulta">{proxima ? `${dh(proxima.scheduledAt)} • ${proxima.procedure}` : "Nenhuma consulta próxima"}</Item>
              <Item icon={<PaymentsIcon />} title="Débitos em atraso">
                {atraso.length ? <Typography component="span" sx={{ color: "error.main", fontWeight: 800 }}>{brl(atrasoTotal)} em {atraso.length} parcela(s)</Typography> : "Nenhum débito em atraso"}
              </Item>
              <Item icon={<TrendingUpIcon />} title="Última evolução">{ultima ? `${dh(ultima.scheduledAt)} • ${ultima.procedure}` : "Nenhum registro anotado"}</Item>
            </Paper>
          </>
        )}
        {tab === "orcamentos" && (
          <>
            {budgets.length === 0 && <Alert severity="info">Nenhum orçamento cadastrado ainda. Que tal começar criando um?</Alert>}
            {budgets.map((b) => (
              <Paper key={b.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                  <Typography sx={{ fontWeight: 800 }}>{b.description || "Orçamento"}</Typography>
                  <Chip size="small" label={b.status} />
                </Box>
                <Typography color="text.secondary">{brl(b.totalAmount)}{b.installments > 1 ? ` • ${b.installments}x de ${brl(b.installmentValue)}` : ""}</Typography>
              </Paper>
            ))}
            <Button fullWidth variant="contained" startIcon={<AddIcon />} onClick={() => navigate(`/tabela-precos?novo=1&paciente=${encodeURIComponent(patient.id)}`)} sx={{ borderRadius: 99, py: 1.4, fontWeight: 800 }}>Adicionar orçamento</Button>
            <TreatmentPlanning initialPatientId={patient.id} />
          </>
        )}
        {tab === "tratamentos" && (
          <>
            <ToggleButtonGroup exclusive fullWidth value={sub} onChange={(_, v) => v && setSub(v)} size="small">
              <ToggleButton value="tratamentos">Tratamentos</ToggleButton>
              <ToggleButton value="evolucoes">Evoluções</ToggleButton>
            </ToggleButtonGroup>
            {sub === "tratamentos" ? <TreatmentPlanning initialPatientId={patient.id} /> : <ExecutedProcedures patientId={patient.id} />}
          </>
        )}
        {tab === "anamnese" && <ClinicalRecord embedded />}
        {tab === "odontograma" && <OdontogramPeriodontogram startFullscreen embedded />}
        {tab === "imagens" && <ClinicalFiles fixedPatientId={patient.id} />}
        {tab === "documentos" && <ClinicalDocuments fixedPatientId={patient.id} />}
        {tab === "debitos" && <PatientBillingTab patient={patient} />}
        {tab === "atendimentos" && <Consultas rows={appts} loading={apptsLoading} agendar={() => setScheduleOpen(true)} />}
        {tab === "laboratorio" && <PatientLabTab patient={patient} />}
        {tab === "historico" && <MedicalHistoryTab patient={patient} data={record} loading={false} />}
      </Box>

      <Dialog fullScreen open={editOpen} onClose={() => setEditOpen(false)}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, p: 1 }}>
          <IconButton onClick={() => setEditOpen(false)} aria-label="Fechar"><CloseIcon /></IconButton>
          <Typography sx={{ fontWeight: 800 }}>Editar paciente</Typography>
        </Box>
        <Box sx={{ p: 1.5 }}><PatientDataTab patient={patient} onSaved={(p) => { setPatient(p); setEditOpen(false); }} /></Box>
      </Dialog>
      <QuickScheduleDialog open={scheduleOpen} onClose={() => setScheduleOpen(false)} onSaved={reloadAppts} fixedPatient={patient} />
    </Box>
  );
}
