import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Tab, Tabs, Typography } from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import BiotechIcon from "@mui/icons-material/Biotech";
import SummarizeIcon from "@mui/icons-material/Summarize";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import GridOnIcon from "@mui/icons-material/GridOn";
import RequestQuoteIcon from "@mui/icons-material/RequestQuote";
import ImageIcon from "@mui/icons-material/Image";
import PaymentsIcon from "@mui/icons-material/Payments";
import EventIcon from "@mui/icons-material/Event";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import QuickScheduleDialog from "../components/QuickScheduleDialog";
import type { ReactNode } from "react";
import PageHeader from "../components/PageHeader";
import PatientHeader, { type ClinicalAlerts } from "../components/patient/PatientHeader";
import PatientAlertBanner from "../components/patient/PatientAlertBanner";
import ReceptionAlertBanner from "../components/patient/ReceptionAlertBanner";
import OffsmartBanner from "../components/patient/OffsmartBanner";
import TreatmentStageSwitch from "../components/patient/TreatmentStageSwitch";
import ScanFolderView from "../components/ScanFolderView";
import { isScanFile, listClinicalFiles } from "../services/ClinicalFileService";
import FolderIcon from "@mui/icons-material/Folder";
import DescriptionIcon from "@mui/icons-material/Description";
import { PATIENT_STAGE_EVENT } from "./TreatmentPlanning";
import ExecutedProcedures from "../components/patient/ExecutedProcedures";
import MedicalHistoryTab from "../components/patient/MedicalHistoryTab";
import PatientDataTab from "../components/patient/PatientDataTab";
import PatientBillingTab from "../components/patient/PatientBillingTab";
import PatientLabTab from "../components/patient/PatientLabTab";
import ClinicalRecord from "./ClinicalRecord";
import OdontogramPeriodontogram from "./OdontogramPeriodontogram";
import TreatmentPlanning from "./TreatmentPlanning";
import ClinicalFiles from "./ClinicalFiles";
import ClinicalDocuments from "./ClinicalDocuments";
import { loadBackendPatient, type BackendPatient } from "../services/PatientApi";
import PatientOriginCard from "../components/PatientOriginCard";
import { loadBackendAppointments, type BackendAppointment } from "../services/AppointmentApi";
import { getTreatmentPlan } from "../services/TreatmentPlanApi";
import { loadClinicalRecord } from "../services/ClinicalAnamnesisApi";
import type { ClinicalRecordData } from "../types/clinicalAnamnesis";

const STATUS_CONSULTA: Record<string, string> = { SCHEDULED: "Agendado", CONFIRMED: "Confirmado", WAITING: "Aguardando confirmação", IN_PROGRESS: "Em atendimento", COMPLETED: "Finalizado", FINALIZED: "Finalizado", CANCELLED: "Cancelado", NO_SHOW: "Faltou" };

function doctorName(a: BackendAppointment) {
  if (!a.doctor) return "";
  return `Dr(a). ${a.doctor.user.firstName} ${a.doctor.user.lastName}`.trim();
}
function dataHora(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function Consultas({ rows, loading, agendar }: { rows: BackendAppointment[]; loading: boolean; agendar: () => void }) {
  if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 200 }}><CircularProgress /></Box>;
  const agora = new Date().toISOString();
  const futuras = rows.filter((a) => a.scheduledAt >= agora && a.status !== "CANCELLED").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const passadas = rows.filter((a) => a.scheduledAt < agora || a.status === "CANCELLED").sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  const lista = (itens: BackendAppointment[], vazio: string) => itens.length
    ? <Box sx={{ display: "grid", gap: 1, mb: 3 }}>{itens.map((a) => (
        <Paper key={a.id} variant="outlined" sx={{ p: 2 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
            <Box>
              <Typography sx={{ fontWeight: 800 }}>{a.procedure}</Typography>
              <Typography variant="body2" color="text.secondary">{dataHora(a.scheduledAt)}{doctorName(a) ? ` • ${doctorName(a)}` : ""}</Typography>
            </Box>
            <Chip size="small" label={STATUS_CONSULTA[a.status] || a.status} />
          </Box>
        </Paper>))}
      </Box>
    : <Typography color="text.secondary" sx={{ mb: 3 }}>{vazio}</Typography>;
  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>{"Próximos atendimentos"}</Typography>
        <Button variant="contained" color="success" startIcon={<EventAvailableIcon />} onClick={agendar}>Novo agendamento</Button>
      </Box>
      {lista(futuras, "Nenhum atendimento futuro.")}
      <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>{"Atendimentos anteriores"}</Typography>
      {lista(passadas, "Nenhum atendimento anterior.")}
    </Box>
  );
}

function Resumo({ patient, plan, appts, ir, agendar }: { patient: BackendPatient; plan: { progress: number | null; pending: number | null }; appts: BackendAppointment[]; ir: (k: string) => void; agendar: () => void }) {
  const agora = new Date().toISOString();
  const proxima = appts.filter((a) => a.scheduledAt >= agora && a.status !== "CANCELLED").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const ultima = appts.filter((a) => a.scheduledAt < agora).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
  const cards: Array<[string, string]> = [
    ["Execução do tratamento", plan.progress === null ? "—" : `${plan.progress}%`],
    ["Procedimentos pendentes", plan.pending === null ? "—" : String(plan.pending)],
    ["Próximo atendimento", proxima ? dataHora(proxima.scheduledAt) : "Nenhum agendado"],
    ["Último atendimento", ultima ? dataHora(ultima.scheduledAt) : "—"],
  ];
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4,1fr)" }, gap: 2 }}>
        {cards.map(([t, v]) => (
          <Paper key={t} variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Typography variant="body2" color="text.secondary">{t}</Typography>
            <Typography variant="h6" sx={{ fontWeight: 900 }}>{v}</Typography>
          </Paper>
        ))}
      </Box>
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
        <Typography sx={{ fontWeight: 900, mb: 1 }}>Atalhos</Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => ir("cobranca")}>Gerar financeiro</Button>
          <Button variant="contained" color="success" startIcon={<EventAvailableIcon />} onClick={agendar}>Agendar consulta</Button>
          <Button variant="contained" startIcon={<ImageIcon />} onClick={() => ir("exames")}>Adicionar exame ou imagem</Button>
          <Button variant="outlined" startIcon={<AssignmentIndIcon />} onClick={() => ir("prontuario")}>{"Abrir prontuário"}</Button>
          <Button variant="outlined" startIcon={<GridOnIcon />} onClick={() => ir("odontograma")}>Odontograma</Button>
          <Button variant="outlined" startIcon={<RequestQuoteIcon />} onClick={() => ir("plano")}>{"Plano e orçamento"}</Button>
        </Box>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
        <Typography sx={{ fontWeight: 900, mb: 1 }}>Dados cadastrais</Typography>
        <Typography><b>Telefone:</b> {patient.phone}</Typography>
        {patient.email && <Typography><b>E-mail:</b> {patient.email}</Typography>}
        {patient.cpf && <Typography><b>CPF:</b> {patient.cpf}</Typography>}
        {patient.birthDate && <Typography><b>Nascimento:</b> {new Date(patient.birthDate).toLocaleDateString("pt-BR")}</Typography>}
        {patient.city && <Typography><b>Cidade:</b> {patient.city}</Typography>}
        <Typography sx={{ mt: 1 }}><b>Tratamento principal:</b> {patient.treatment || "Não definido"}</Typography>
      </Paper>
    </Box>
  );
}

export default function PatientFile() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const patientId = searchParams.get("patientId") || "";
  const [patient, setPatient] = useState<BackendPatient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const abaInicial = (): string => { const a = searchParams.get("aba") || ""; return ["cobranca", "financeiro"].includes(a) ? "cobranca" : ["odontograma", "prontuario"].includes(a) ? "prontuario" : a === "historico" ? "historico" : a === "executados" ? "executados" : a === "escaneamentos" || a === "fotos" ? "prontuario" : a === "laboratorio" ? "laboratorio" : a === "dados" ? "dados" : "resumo"; };
  const [tab, setTab] = useState(abaInicial());
  const [clinicalSub, setClinicalSub] = useState(searchParams.get("aba") === "fotos" ? "exames" : searchParams.get("aba") === "escaneamentos" ? "escaneamentos" : ["odontograma", "prontuario"].includes(searchParams.get("aba") || "") ? "odontograma" : "ficha");
  const [scanCount, setScanCount] = useState<number | null>(null);
  const loadScanCount = useCallback(() => { if (patientId) listClinicalFiles(patientId).then((r) => setScanCount(r.filter(isScanFile).length)).catch(() => setScanCount(null)); }, [patientId]);
  useEffect(() => { loadScanCount(); }, [loadScanCount]);
  const [record, setRecord] = useState<ClinicalRecordData | null>(null);
  const [recordLoading, setRecordLoading] = useState(true);
  const [appts, setAppts] = useState<BackendAppointment[]>([]);
  const [apptsLoading, setApptsLoading] = useState(true);
  const [plan, setPlan] = useState<{ progress: number | null; pending: number | null }>({ progress: null, pending: null });
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const reloadAppts = useCallback(() => {
    if (!patientId) return;
    loadBackendAppointments()
      .then((rows) => setAppts(rows.filter((a) => a.patientId === patientId)))
      .catch(() => undefined);
  }, [patientId]);

  useEffect(() => {
    let active = true;
    if (!patientId) { setError("Selecione um paciente para abrir a ficha."); setLoading(false); return; }
    setLoading(true); setError(""); setTab(abaInicial());
    loadBackendPatient(patientId)
      .then((d) => { if (active) setPatient(d); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "Erro ao carregar paciente."); })
      .finally(() => { if (active) setLoading(false); });
    setRecordLoading(true);
    loadClinicalRecord(patientId)
      .then((b) => { if (active) setRecord(b.record.data); })
      .catch(() => { if (active) setRecord(null); })
      .finally(() => { if (active) setRecordLoading(false); });
    setApptsLoading(true);
    loadBackendAppointments()
      .then((rows) => { if (active) setAppts(rows.filter((a) => a.patientId === patientId)); })
      .catch(() => undefined)
      .finally(() => { if (active) setApptsLoading(false); });
    getTreatmentPlan(patientId)
      .then((p) => { if (active) setPlan({ progress: p.progressPercent, pending: p.items.filter((i) => i.status !== "COMPLETED" && i.status !== "CANCELLED").length }); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [patientId]);

  // Aprovar o orçamento ou gerar o contrato muda a fase no servidor: recarrega o paciente para a chave refletir.
  useEffect(() => {
    const reload = () => { if (patientId) loadBackendPatient(patientId).then(setPatient).catch(() => undefined); };
    window.addEventListener(PATIENT_STAGE_EVENT, reload);
    return () => window.removeEventListener(PATIENT_STAGE_EVENT, reload);
  }, [patientId]);

  const nome = patient?.fullName || "";
  useEffect(() => {
    if (!patient) return;
    const next = new URLSearchParams(searchParams);
    let changed = false;
    if (next.get("patient") !== nome) { next.set("patient", nome); changed = true; }
    if (next.get("paciente") !== nome) { next.set("paciente", nome); changed = true; }
    if (changed) navigate(`/ficha-paciente?${next.toString()}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient]);

  const alerts: ClinicalAlerts = useMemo(() => ({
    allergies: record?.allergies?.length ? record.allergies : (patient?.allergies ? [patient.allergies] : []),
    diseases: record?.systemicDiseases || [],
    medications: record?.medications?.length ? record.medications : (patient?.medications ? [patient.medications] : []),
    alerts: [...(record?.clinicalAlerts || []), ...(record?.riskConditions || [])],
  }), [record, patient]);

  const ir = useCallback((k: string) => {
    // Atalhos antigos levam para a aba certa do caderno.
    if (["ficha", "plano", "odontograma", "exames", "escaneamentos"].includes(k)) { setTab("prontuario"); setClinicalSub(k); return; }
    if (k === "documentos") { setTab("documentos"); return; }
    if (k === "prontuario") { setTab("prontuario"); setClinicalSub("odontograma"); return; }
    if (k === "financeiro") { setTab("cobranca"); return; }
    setTab(k);
  }, []);
  const agendar = useCallback(() => setScheduleOpen(true), []);

  const abas: Array<{ key: string; label: string; icon: ReactNode }> = [
    { key: "resumo", label: "Resumo", icon: <SummarizeIcon /> },
    { key: "dados", label: "Dados pessoais", icon: <PersonIcon /> },
    { key: "cobranca", label: "Financeiro", icon: <PaymentsIcon /> },
    { key: "laboratorio", label: "Laboratório", icon: <BiotechIcon /> },
    { key: "prontuario", label: "Prontuário clínico", icon: <AssignmentIndIcon /> },
    { key: "documentos", label: "Documentos", icon: <DescriptionIcon /> },
    { key: "executados", label: "Procedimentos executados", icon: <GridOnIcon /> },
    { key: "historico", label: "Histórico Médico", icon: <MonitorHeartIcon /> },
    { key: "atendimentos", label: "Atendimentos", icon: <EventIcon /> },
  ];

  if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress /></Box>;
  if (error || !patient) {
    return (
      <Box>
        <PageHeader title="Ficha do paciente" description={"Cadastro, histórico, prontuário, exames, orçamento e atendimentos em um só lugar."} />
        <Alert severity="error">{error || "Paciente não encontrado."}</Alert>
      </Box>
    );
  }

  return (
    <Box>
      <ReceptionAlertBanner patientId={patient.id} manage />
      <OffsmartBanner patientId={patient.id} canRedeem />
      <PatientAlertBanner patientId={patient.id} />
      <PatientHeader patient={patient} alerts={alerts} />
      <PatientOriginCard patientId={patient.id} />
      <TreatmentStageSwitch patient={patient} onSaved={setPatient} onOpenBudget={() => ir("plano")} />
      <Paper variant="outlined" sx={{ p: 1.5, mb: 2, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
        <Typography variant="body2" color="text.secondary">
          {(() => {
            const agora = new Date().toISOString();
            const proxima = appts.filter((a) => a.scheduledAt >= agora && a.status !== "CANCELLED").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
            return proxima ? `Próximo atendimento: ${dataHora(proxima.scheduledAt)} • ${proxima.procedure}` : "Nenhum atendimento futuro agendado.";
          })()}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}><Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => setTab("cobranca")}>Gerar financeiro</Button><Button variant="contained" color="success" startIcon={<EventAvailableIcon />} onClick={agendar}>Agendar consulta</Button><Button variant="outlined" startIcon={<FolderIcon />} onClick={() => { setTab("prontuario"); setClinicalSub("escaneamentos"); }}>{`Pasta de escaneamentos${scanCount ? ` (${scanCount})` : ""}`}</Button></Box>
      </Paper>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2,1fr)", sm: "repeat(4,1fr)", lg: "repeat(9,1fr)" }, gap: 1, mb: 2 }}>
        {abas.map((a) => {
          const ativo = tab === a.key;
          return (
            <Paper key={a.key} variant="outlined" onClick={() => { setTab(a.key); if (a.key === "prontuario") setClinicalSub("odontograma"); }}
              sx={{ p: 1.2, borderRadius: 2, cursor: "pointer", textAlign: "center", borderColor: ativo ? "primary.main" : "divider", bgcolor: ativo ? "primary.main" : "background.paper", color: ativo ? "#fff" : "text.primary", "&:hover": { borderColor: "primary.main" } }}>
              <Box sx={{ display: "flex", justifyContent: "center", mb: 0.3 }}>{a.icon}</Box>
              <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.1, display: "block" }}>{a.label}</Typography>
            </Paper>
          );
        })}
      </Box>
      <Paper variant="outlined" sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
        {tab === "resumo" && <Resumo patient={patient} plan={plan} appts={appts} ir={ir} agendar={agendar} />}
        {tab === "dados" && <PatientDataTab patient={patient} onSaved={setPatient} />}
        {tab === "cobranca" && <PatientBillingTab patient={patient} />}
        {tab === "laboratorio" && <PatientLabTab patient={patient} />}
        {tab === "prontuario" && (
          <Box>
            <Tabs value={clinicalSub} onChange={(_, v) => setClinicalSub(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
              <Tab value="ficha" label="Ficha clínica e anamnese" />
              <Tab value="plano" label="Orçamento e procedimentos" />
              <Tab value="odontograma" label="Odontograma" />
              <Tab value="exames" label="Fotos, etiquetas, exames, DICOM e STL" />
              <Tab value="escaneamentos" label={`Escaneamentos${scanCount ? ` (${scanCount})` : ""}`} />
            </Tabs>
            {clinicalSub === "ficha" && <ClinicalRecord embedded />}
            {clinicalSub === "plano" && <TreatmentPlanning initialPatientId={patient.id} />}
            {clinicalSub === "odontograma" && <OdontogramPeriodontogram startFullscreen embedded />}
            {clinicalSub === "exames" && <ClinicalFiles fixedPatientId={patient.id} />}
            {clinicalSub === "escaneamentos" && <ScanFolderView patientId={patient.id} onChanged={loadScanCount} />}
          </Box>
        )}
        {tab === "documentos" && <ClinicalDocuments fixedPatientId={patient.id} />}
        {tab === "executados" && <ExecutedProcedures patientId={patient.id} />}
        {tab === "historico" && <MedicalHistoryTab patient={patient} data={record} loading={recordLoading} />}
        {tab === "atendimentos" && <Consultas rows={appts} loading={apptsLoading} agendar={agendar} />}
      </Paper>
      <QuickScheduleDialog open={scheduleOpen} onClose={() => setScheduleOpen(false)} onSaved={reloadAppts} fixedPatient={patient} />
    </Box>
  );
}