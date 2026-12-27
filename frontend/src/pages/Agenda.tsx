import { loadFinanceChecks, type FinanceCheck } from "../services/FinanceCheckApi";
import { PENDING_ALERTS_EVENT } from "../services/PendingAlertsApi";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  TextField,
  ToggleButton,
  Switch,
  ToggleButtonGroup,
  Typography,
  FormControlLabel,
  Checkbox,
  Collapse,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material";
import AgendaMobileBar from "../components/agenda/AgendaMobileBar";
import { professionalColorMap } from "../components/AgendaCalendarBoard";
import { setAgendaLegend } from "../utils/agendaLegend";
import AddIcon from "@mui/icons-material/Add";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MiniMonthCalendar from "../components/MiniMonthCalendar";
import AgendaPrintDialog from "../components/AgendaPrintDialog";
import LinkIcon from "@mui/icons-material/Link";

import TuneIcon from "@mui/icons-material/Tune";

import PageHeader from "../components/PageHeader";
import NewBudgetButton from "../components/budget/NewBudgetButton";
import PendingBudgetsCard from "../components/budget/PendingBudgetsCard";
import ExportMenu from "../components/ExportMenu";
import AgendaCalendarBoard from "../components/AgendaCalendarBoard";
import ProcedurePicker from "../components/ProcedurePicker";
import SmartSchedulingAssistant from "../components/SmartSchedulingAssistant";
import SmartSchedulingSettingsDialog from "../components/SmartSchedulingSettingsDialog";
import AgendaAvailabilitySettingsDialog from "../components/AgendaAvailabilitySettingsDialog";
import AgendaMarkerPicker from "../components/AgendaMarkerPicker";
import { AgendaMarkersContext, type MarkerDot } from "../contexts/AgendaMarkers";
import { AppointmentMarkerApi, type AppointmentMarker } from "../services/AppointmentMarkerApi";
import NextProcedureHint from "../components/NextProcedureHint";
import PatientAlertBanner from "../components/patient/PatientAlertBanner";
import LabServiceOrderDialog, { type LabOrderPrefill } from "../components/LabServiceOrderDialog";
import { printLabLabels, printLabOrder } from "../utils/labOrderPrint";
import AgendaPatientSearch from "../components/AgendaPatientSearch";
import PatientSearchField, { formatPhoneBR, isValidPhoneBR, type PatientChoice } from "../components/PatientSearchField";
import DurationSelect from "../components/DurationSelect";
import { suggestDuration } from "../services/ProcedureDurations";
import { useLocation, useNavigate } from "react-router-dom";
import {
  changeAppointmentWithHistory,
  createAppointment,
  getAppointments,
  saveAppointments,
  getOperationalAlerts,
  subscribeOperations,
  updateAppointment,
} from "../services/OperationsHubService";

import ReceptionAlertBanner from "../components/patient/ReceptionAlertBanner";
import OffsmartBanner from "../components/patient/OffsmartBanner";
import { createBackendPatient, loadBackendPatients, type BackendPatient } from "../services/PatientApi";
import { getTreatmentPlan } from "../services/TreatmentPlanApi";
import { loadFinancialEntries } from "../services/FinancialApi";
import { toast } from "../utils/toast";
import FinancialHoldDialog from "../components/FinancialHoldDialog";
import CloseAgendaDialog from "../components/CloseAgendaDialog";
import { loadPatientHold } from "../services/FinancialHoldApi";
import AbsenceRecallDialog from "../components/AbsenceRecallDialog";
import AbsenceRecallBanner from "../components/AbsenceRecallBanner";
import { usePendingVisibility } from "../hooks/usePendingVisibility";
import { isFinancialHold, createBackendAppointment, loadNextProcedureHint, type NextProcedureHint as NextProcedureHintData, loadBackendAppointments, loadBackendDoctors, loadBackendAvailability, updateBackendAppointment, appointmentFlowAction, cancelBackendAppointment, updateDoctorConsultationValue, type BackendAppointment, type BackendDoctor, type ReminderSelection } from "../services/AppointmentApi";
import { loadTeamMembers, type TeamMember } from "../services/TeamApi";
import { loadOnlineBookingSettings, saveOnlineBookingSettings, type OnlineBookingSettings } from "../services/PublicBookingApi";
import {
  createAgendaBlock,
  deleteAgendaBlock,
  loadAgendaBlocks,
  loadBackendSchedules,
  loadRecurringBreaks,
  type AgendaBlock,
  type BackendSchedule,
  type RecurringBreak,
} from "../services/ScheduleApi";
import type { SmartScheduleSuggestion } from "../services/SmartSchedulingService";
import type { IntegratedAppointment } from "../types/operationsHub";
import type { AppointmentStatus } from "../types/appointment";

const iso = (date: Date) => {
  const copy = new Date(date);
  copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
  return copy.toISOString().slice(0, 10);
};
const today = () => iso(new Date());
const KEY = "dentalpos.agenda.notification-settings.v1";

type View = "day" | "week" | "month";
type Channel = "WhatsApp" | "SMS" | "E-mail" | "Telegram" | "Voz" | "Todos";
type StatusFilter = "Todos" | AppointmentStatus;
type PatientMode = "registered" | "new";

type AppointmentForm = {
  patientName: string;
  patientPhone: string;
  professionalName: string;
  procedure: string;
  nextProcedure: string;
  dateISO: string;
  time: string;
  room: string;
  category: NonNullable<IntegratedAppointment["category"]>;
  durationMinutes: number;
  laboratoryName: string;
};

const defaultProfessionals = ["Todos"];

function backendDoctorDisplayName(doctor: BackendDoctor) {
  return `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`.trim();
}
const onlineDays = [
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
];
const onlineTimeOptions = Array.from({ length: 29 }, (_, index) => {
  const totalMinutes = 7 * 60 + index * 30;
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
});

function agendaMinute(value: string) {
  const [hour, minute] = String(value || "").split(":").map(Number);
  return hour * 60 + minute;
}

function agendaWeekday(dateISO: string) {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

function withoutRecurringBreaks(
  slots: string[],
  recurringBreaks: RecurringBreak[],
  doctorId: string,
  dateISO: string,
  durationMinutes: number,
) {
  const dayOfWeek = agendaWeekday(dateISO);
  return slots.filter((time) => {
    const start = agendaMinute(time);
    const end = start + durationMinutes;
    return !recurringBreaks.some((item) => {
      if (item.doctorId !== doctorId || item.dayOfWeek !== dayOfWeek) return false;
      const breakStart = agendaMinute(item.startTime);
      const breakEnd = agendaMinute(item.endTime);
      return breakStart < end && breakEnd > start;
    });
  });
}

function appointmentRangeLabel(startTime: string, durationMinutes: number) {
  const [hour, minute] = startTime.split(":").map(Number);
  const start = hour * 60 + minute;
  const endInclusive = start + Math.max(1, durationMinutes) - 1;
  const endHour = Math.floor(endInclusive / 60);
  const endMinute = endInclusive % 60;
  return `${startTime}–${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;
}

function dateLabel(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function backendAppointmentId(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0;
  return -Math.abs(hash || 1);
}

function backendStatus(status: string, confirmation?: string | null): AppointmentStatus {
  if (status === "CANCELLED" && confirmation === "UNSCHEDULED") return "Desmarcado";
  const map: Record<string, AppointmentStatus> = {
    SCHEDULED: "Agendado",
    CONFIRMED: "Confirmado",
    WAITING: "Aguardando",
    ROOM_PREPARATION: "Sala em preparação",
    IN_PROGRESS: "Em atendimento",
    COMPLETED: "Finalizado",
    FINALIZED: "Finalizado",
    CANCELLED: "Cancelado",
    NO_SHOW: "Faltou",
  };
  return map[status] || "Agendado";
}

function backendRequestedBy(value: "Paciente" | "Clínica" | "Dentista" | "Outro") {
  return ({ Paciente: "PATIENT", Clínica: "CLINIC", Dentista: "DOCTOR", Outro: "OTHER" } as const)[value];
}

function backendChannel(value: Channel) {
  return ({ WhatsApp: "WHATSAPP", SMS: "SMS", "E-mail": "EMAIL", Telegram: "TELEGRAM", Voz: "VOICE", Todos: "TODOS" } as const)[value];
}

function historyAction(value: string): "Criado" | "Remarcado" | "Cancelado" | "Desmarcado" | "Faltou" | "Alterado" {
  if (value === "RESCHEDULED") return "Remarcado";
  if (value === "UNSCHEDULED") return "Desmarcado";
  if (value === "CANCELLED") return "Cancelado";
  if (value === "NO_SHOW") return "Faltou";
  if (value === "CREATED" || value === "ONLINE_REQUEST") return "Criado";
  return "Alterado";
}

function historyRequestedBy(value?: string | null): "Paciente" | "Clínica" | "Dentista" | "Outro" | undefined {
  if (!value) return undefined;
  if (value === "PATIENT") return "Paciente";
  if (value === "CLINIC") return "Clínica";
  if (value === "DOCTOR") return "Dentista";
  return "Outro";
}

function backendStatusValue(status: AppointmentStatus): string {
  const map: Record<AppointmentStatus, string> = {
    "Agendado": "SCHEDULED",
    "Confirmado": "CONFIRMED",
    "Aguardando": "WAITING",
    "Sala em preparação": "ROOM_PREPARATION",
    "Em atendimento": "IN_PROGRESS",
    "Finalizado": "COMPLETED",
    "Cancelado": "CANCELLED",
    "Desmarcado": "UNSCHEDULED",
    "Faltou": "NO_SHOW",
  };
  return map[status];
}
function mapBackendAppointment(appointment: BackendAppointment): IntegratedAppointment {
  const scheduled = new Date(appointment.scheduledAt);
  const doctorName = appointment.doctor?.user
    ? `Dr. ${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`.trim()
    : "Profissional";

  return {
    id: backendAppointmentId(appointment.id),
    backendId: appointment.id,
    patientId: appointment.patientId,
    patientName: appointment.patient?.fullName || "Paciente",
    patientPhone: appointment.patient?.phone || "",
    professionalName: doctorName,
    procedure: appointment.procedure,
    nextProcedure: appointment.nextProcedure || "Definir após atendimento",
    dateISO: iso(scheduled),
    time: scheduled.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false }),
    room: appointment.room || "A definir",
    status: backendStatus(appointment.status, appointment.confirmation),
    source: "Interno",
    category: "1ª consulta",
    durationMinutes: appointment.durationMinutes || 30,
    reminders: {
      onBooking: appointment.reminders?.some((item) => item.type === "ON_BOOKING" && item.status !== "CANCELLED") ?? true,
      oneDayBefore: appointment.reminders?.some((item) => item.type === "ONE_DAY_BEFORE" && item.status !== "CANCELLED") ?? true,
      onDay: appointment.reminders?.some((item) => item.type === "ON_DAY" && item.status !== "CANCELLED") ?? true,
    },
    createdAtISO: appointment.scheduledAt,
    confirmation: appointment.confirmation || undefined,
    confirmChannel: appointment.confirmChannel || undefined,
    history: (appointment.history || []).map((event) => ({
      id: backendAppointmentId(event.id),
      atISO: event.createdAt,
      action: historyAction(event.action),
      requestedBy: historyRequestedBy(event.requestedBy),
      reason: event.reason || undefined,
      previousDateISO: event.previousScheduledAt ? iso(new Date(event.previousScheduledAt)) : undefined,
      previousTime: event.previousScheduledAt ? new Date(event.previousScheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false }) : undefined,
      newDateISO: event.newScheduledAt ? iso(new Date(event.newScheduledAt)) : undefined,
      newTime: event.newScheduledAt ? new Date(event.newScheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false }) : undefined,
    })),
  };
}
function smartScheduleSnapshot(suggestion: SmartScheduleSuggestion | null): IntegratedAppointment["smartSchedule"] {
  if (!suggestion) return undefined;
  return {
    recommendedDurationMinutes: suggestion.recommendedDurationMinutes,
    recommendedReturnDateISO: suggestion.recommendedReturnDateISO,
    returnWindowStartISO: suggestion.returnWindowStartISO,
    returnWindowEndISO: suggestion.returnWindowEndISO,
    preferredWeekday: suggestion.preferredWeekday,
    preferredWeekdayLabel: suggestion.preferredWeekdayLabel,
    financialCadenceDays: suggestion.financialCadenceDays,
    financialCadenceLabel: suggestion.financialCadenceLabel,
    financialAlternativeDateISO: suggestion.financialAlternativeDateISO,
    reasons: suggestion.reasons,
    warnings: suggestion.warnings,
  };
}

function initialForm(dateISO: string, professionalName = ""): AppointmentForm {
  return {
    patientName: "",
    patientPhone: "",
    professionalName,
    procedure: "Consulta inicial / avaliação",
    nextProcedure: "Definir após atendimento",
    dateISO,
    time: "09:00",
    room: "Consultório 1",
    category: "1ª consulta",
    durationMinutes: 30,
    laboratoryName: "",
  };
}

// Com uma janela aberta (novo agendamento, edição...), a grade da agenda fica parada: cada letra digitada não redesenha a agenda inteira por trás.
function FreezeWhen({ when, children }: { when: boolean; children: ReactNode }) {
  const kept = useRef<ReactNode>(children);
  if (!when) kept.current = children;
  return <>{kept.current}</>;
}

export default function Agenda() {
  const navigate = useNavigate();
  const [items, setItems] = useState<IntegratedAppointment[]>(getAppointments);
  // No celular a agenda abre só com o dia (a tela toda); no computador, a semana.
  const [view, setView] = useState<View>(() => (typeof window !== "undefined" && window.matchMedia("(max-width: 899.95px)").matches ? "day" : "week"));
  const [date, setDate] = useState(today());
  const [professional, setProfessional] = useState("Todos");
  // Por padrão a agenda abre sozinha, grande; busca, filtros, atalhos e pendências ficam em "Mais opções".
  const [showMore, setShowMore] = useState(() => { try { return localStorage.getItem("dentalpos.agenda.showMore") === "1"; } catch { return false; } });
  // Link vindo do aviso de pendências: ?date=AAAA-MM-DD&view=day abre a agenda exatamente no dia do atendimento sem desfecho.
  const routeLocation = useLocation();
  useEffect(() => {
    const q = new URLSearchParams(routeLocation.search);
    const d = q.get("date");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setDate(d);
      const v = q.get("view");
      if (v === "day" || v === "week" || v === "month") setView(v);
    }
  }, [routeLocation.search]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(((new URLSearchParams(window.location.search).get("status")) || "Todos") as StatusFilter);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<IntegratedAppointment | null>(null);
  const [moveReq, setMoveReq] = useState<{ appointment: IntegratedAppointment; dateISO: string; time: string } | null>(null);
  const [moveReason, setMoveReason] = useState("");
  const [editingProc, setEditingProc] = useState(false);
  useEffect(() => { setEditingProc(false); }, [edit?.id]);
  const [compOpen, setCompOpen] = useState(false);
  const [compTitle, setCompTitle] = useState("");
  const [compDoctor, setCompDoctor] = useState("");
  const [compDate, setCompDate] = useState("");
  const [compStart, setCompStart] = useState("12:00");
  const [compEnd, setCompEnd] = useState("13:00");
  const [compBusy, setCompBusy] = useState(false);
  const [moveBusy, setMoveBusy] = useState(false);
  const refreshAfterQuickAction = async () => {
    const refreshed = (await loadBackendAppointments()).map(mapBackendAppointment);
    saveAppointments(refreshed);
    setItems(refreshed);
    setEdit(null);
    window.dispatchEvent(new Event(PENDING_ALERTS_EVENT)); // atualiza a faixa de pendências na hora
    toast.success("Agenda atualizada.");
  };
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const [labOrderPrefill, setLabOrderPrefill] = useState<LabOrderPrefill | null>(null);
  const [holdTarget, setHoldTarget] = useState<{ id: string; name: string; retry?: boolean } | null>(null);
  const holdResolvedFor = useRef<string | null>(null); // paciente cuja pendência foi mostrada e regularizada antes de agendar
  const [editReason, setEditReason] = useState("");
  const [editRequestedBy, setEditRequestedBy] = useState<"Paciente" | "Clínica" | "Dentista" | "Outro">("Paciente");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [availabilitySettingsOpen, setAvailabilitySettingsOpen] = useState(false);
  const [smartSuggestion, setSmartSuggestion] = useState<SmartScheduleSuggestion | null>(null);
  const [editSmartSuggestion, setEditSmartSuggestion] = useState<SmartScheduleSuggestion | null>(null);
  const [channel, setChannel] = useState<Channel>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}")?.channel;
      const valid: Channel[] = ["WhatsApp", "SMS", "E-mail", "Telegram", "Voz", "Todos"];
      return valid.includes(saved) ? saved : "WhatsApp";
    } catch {
      return "WhatsApp";
    }
  });
  const [reminderSelection, setReminderSelection] = useState<ReminderSelection>({
    onBooking: true,
    oneDayBefore: true,
    onDay: true,
  });
  const [form, setForm] = useState<AppointmentForm>(() => initialForm(date));
  const [assistants, setAssistants] = useState<TeamMember[]>([]);
  const [assistantId, setAssistantId] = useState("");
  const [patientMode, setPatientMode] = useState<PatientMode>("registered");
  const [patientChoice, setPatientChoice] = useState<PatientChoice>(null);
  const [backendPatients, setBackendPatients] = useState<BackendPatient[]>([]);
  const [backendDoctors, setBackendDoctors] = useState<BackendDoctor[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<BackendSchedule[]>([]);
  const [agendaBlocks, setAgendaBlocks] = useState<AgendaBlock[]>([]);
  const [closeAgendaOpen, setCloseAgendaOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [recurringBreaks, setRecurringBreaks] = useState<RecurringBreak[]>([]);
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [editAvailableTimes, setEditAvailableTimes] = useState<string[]>([]);
  const [editAvailabilityLoading, setEditAvailabilityLoading] = useState(false);
  const [editAvailabilityError, setEditAvailabilityError] = useState("");
  const [onlineSlotsOpen, setOnlineSlotsOpen] = useState(false);
  const [onlineSettings, setOnlineSettings] = useState<OnlineBookingSettings>({ enabled: false, slots: {} });
  const [onlineDoctorId, setOnlineDoctorId] = useState("");
  const [onlineDay, setOnlineDay] = useState(1);
  const [onlineSettingsLoading, setOnlineSettingsLoading] = useState(false);
  const [onlineSettingsSaving, setOnlineSettingsSaving] = useState(false);
  const [consultationValueInput, setConsultationValueInput] = useState("");
  const [materialAlerts, setMaterialAlerts] = useState<Map<string, string>>(new Map());
  const [financeChecks, setFinanceChecks] = useState<Record<string, FinanceCheck>>({});
  const [financialAlerts, setFinancialAlerts] = useState<Map<string, { open: number; overdue: number; check?: { kind: string; text: string } }>>(new Map());

  useEffect(() => subscribeOperations(() => setItems(getAppointments())), []);
  useEffect(() => {
    let active = true;
    loadBackendPatients()
      .then((patients) => {
        if (active) setBackendPatients(patients);
      })
      .catch(() => {
        if (active) setBackendPatients([]);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!backendPatients.length) {
      setMaterialAlerts(new Map());
      return;
    }
    Promise.all(
      backendPatients.map(async (patient) => {
        try {
          const plan = await getTreatmentPlan(patient.id);
          const supply = plan.items.find((item) => {
            const text = `${item.procedure}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            const pending = !["COMPLETED", "CANCELLED"].includes(String(item.status));
            return pending && /(enxerto|membrana|biomaterial|componente|material|parafuso)/.test(text);
          });
          return [patient.fullName.trim().toLowerCase(), supply?.procedure] as const;
        } catch {
          return [patient.fullName.trim().toLowerCase(), undefined] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      const next = new Map<string, string>();
      for (const [name, procedure] of entries) {
        if (procedure) next.set(name, procedure);
      }
      setMaterialAlerts(next);
    });
    return () => {
      active = false;
    };
  }, [backendPatients]);
  useEffect(() => {
    loadFinanceChecks().then(setFinanceChecks).catch(() => setFinanceChecks({}));
  }, []);
  useEffect(() => {
    let active = true;
    loadFinancialEntries()
      .then((rows) => {
        if (!active) return;
        const today = new Date().toISOString().slice(0, 10);
        const next = new Map<string, { open: number; overdue: number; check?: { kind: string; text: string } }>();
        for (const row of rows) {
          if (row.type !== "INCOME" || row.status === "CANCELLED") continue;
          const key = row.personName.trim().toLowerCase();
          const current = next.get(key) || { open: 0, overdue: 0 };
          if (row.status !== "PAID") {
            current.open += row.amount;
            if (row.dueDate.slice(0, 10) < today) current.overdue += row.amount;
          }
          next.set(key, current);
        }
        setFinancialAlerts(next);
      })
      .catch(() => {
        if (active) setFinancialAlerts(new Map());
      });
    return () => {
      active = false;
    };
  }, []);
  const financialWithChecks = useMemo(() => {
    const merged = new Map(financialAlerts);
    for (const [name, check] of Object.entries(financeChecks)) {
      const cur = merged.get(name) || { open: 0, overdue: 0 };
      merged.set(name, { ...cur, check });
    }
    return merged;
  }, [financialAlerts, financeChecks]);
  useEffect(() => {
    loadBackendDoctors().then(setBackendDoctors).catch(() => setBackendDoctors([]));
    loadTeamMembers().then((rows) => setAssistants(rows.filter((m) => (m.role === "ASB" || m.role === "TSB") && m.showInAgenda))).catch(() => setAssistants([]));
  }, []);

  // Fechar a agenda de um dentista no dia em que ele não atende (bloqueio do dia inteiro; reabrir remove o bloqueio).
  const closedDayBlock = (doctorId?: string) => {
    if (!doctorId) return undefined;
    const dayStart = new Date(`${date}T00:00:00`).getTime();
    const dayEnd = dayStart + 24 * 3600000;
    return agendaBlocks.find((block) => (block.doctorId === doctorId || !block.doctorId) && new Date(block.startAt).getTime() <= dayStart && new Date(block.endAt).getTime() >= dayEnd);
  };
  const toggleCloseDay = async (doctorId: string) => {
    const existing = closedDayBlock(doctorId);
    try {
      if (existing) {
        // Bloqueio sem profissional = feriado (ou dia fechado para todos): reabrir vale para a clínica inteira.
        if (!existing.doctorId && !window.confirm(`${existing.reason}. Reabrir a agenda neste dia para TODOS os profissionais da clínica?`)) return;
        await deleteAgendaBlock(existing.id);
        toast.success("Agenda reaberta para este dia.");
      } else {
        const booked = items.filter((a) => a.dateISO === date && a.professionalName === professional && !["Cancelado", "Desmarcado"].includes(a.status)).length;
        const note = booked ? `\n\nAtenção: já existem ${booked} consulta(s) marcada(s) neste dia. Elas não serão canceladas; remarque ou desmarque cada uma.` : "";
        if (!window.confirm(`Fechar a agenda de ${professional} em ${date.split("-").reverse().join("/")}? Nenhum horário novo poderá ser marcado nesse dia.${note}`)) return;
        const start = new Date(`${date}T00:00:00`);
        const end = new Date(start.getTime() + 24 * 3600000);
        await createAgendaBlock({ doctorId, startAt: start.toISOString(), endAt: end.toISOString(), reason: "Dentista não atende neste dia" });
        toast.success("Agenda fechada para este dia.");
      }
      await refreshAgendaConfiguration();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar o fechamento do dia.");
    }
  };

  const refreshAgendaConfiguration = async () => {
    const [schedules, blocks, breaks] = await Promise.all([
      loadBackendSchedules(),
      loadAgendaBlocks(),
      loadRecurringBreaks(),
    ]);
    setScheduleBlocks(schedules);
    setAgendaBlocks(blocks);
    setRecurringBreaks(breaks);
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadBackendSchedules(),
      loadAgendaBlocks(),
      loadRecurringBreaks(),
    ])
      .then(([schedules, blocks, breaks]) => {
        if (!active) return;
        setScheduleBlocks(schedules);
        setAgendaBlocks(blocks);
        setRecurringBreaks(breaks);
      })
      .catch(() => {
        if (!active) return;
        setScheduleBlocks([]);
        setAgendaBlocks([]);
        setRecurringBreaks([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setAvailableTimes([]);
      setAvailabilityError("");
      setAvailabilityLoading(false);
      return;
    }

    const normalizeName = (value: unknown) =>
      String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dra?|dr)\.?\s*/g, "").trim();

    const backendDoctor = backendDoctors.find((doctor) => {
      const fullName = `${doctor.user.firstName} ${doctor.user.lastName}`.trim();
      const candidate = normalizeName(fullName);
      const target = normalizeName(form.professionalName);
      return candidate === target || candidate.includes(target) || target.includes(candidate);
    });

    if (!backendDoctor || !form.dateISO || !form.durationMinutes) {
      setAvailableTimes([]);
      setAvailabilityError(
        !backendDoctor && form.professionalName
          ? "Selecione um profissional cadastrado para consultar os horários."
          : "",
      );
      setAvailabilityLoading(false);
      return;
    }

    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError("");

    void loadBackendAvailability({
      doctorId: backendDoctor.id,
      dateISO: form.dateISO,
      durationMinutes: Number(form.durationMinutes || 30),
    })
      .then((slots) => {
        if (!active) return;
        const safeSlots = withoutRecurringBreaks(
          slots,
          recurringBreaks,
          backendDoctor.id,
          form.dateISO,
          Number(form.durationMinutes || 30),
        );
        setAvailableTimes(safeSlots);
        setForm((current) => {
          const nextTime = safeSlots.includes(current.time) ? current.time : safeSlots[0] || "";
          return current.time === nextTime ? current : { ...current, time: nextTime };
        });
      })
      .catch((error) => {
        if (!active) return;
        setAvailableTimes([]);
        setAvailabilityError(
          error instanceof Error ? error.message : "Não foi possível consultar os horários disponíveis.",
        );
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, backendDoctors, recurringBreaks, form.professionalName, form.dateISO, form.durationMinutes]);

  useEffect(() => {
    if (!edit?.backendId) {
      setEditAvailableTimes([]);
      setEditAvailabilityError("");
      setEditAvailabilityLoading(false);
      return;
    }

    const normalizeName = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dra?|dr)\.?\s*/g, "").trim();
    const doctor = backendDoctors.find((item) => {
      const fullName = `${item.user.firstName} ${item.user.lastName}`.trim();
      const candidate = normalizeName(fullName);
      const target = normalizeName(edit.professionalName);
      return candidate === target || candidate.includes(target) || target.includes(candidate);
    });

    if (!doctor || !edit.dateISO || !edit.durationMinutes) {
      setEditAvailableTimes([]);
      setEditAvailabilityError("Não foi possível identificar profissional, data ou duração.");
      return;
    }

    let active = true;
    setEditAvailabilityLoading(true);
    setEditAvailabilityError("");

    void loadBackendAvailability({
      doctorId: doctor.id,
      dateISO: edit.dateISO,
      durationMinutes: Number(edit.durationMinutes || 30),
      excludeAppointmentId: edit.backendId,
    })
      .then((slots) => {
        if (!active) return;
        setEditAvailableTimes(
          withoutRecurringBreaks(
            slots,
            recurringBreaks,
            doctor.id,
            edit.dateISO,
            Number(edit.durationMinutes || 30),
          ),
        );
      })
      .catch((error) => {
        if (!active) return;
        setEditAvailableTimes([]);
        setEditAvailabilityError(
          error instanceof Error ? error.message : "Não foi possível consultar os horários.",
        );
      })
      .finally(() => {
        if (active) setEditAvailabilityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [edit?.backendId, edit?.dateISO, edit?.durationMinutes, edit?.professionalName, backendDoctors, recurringBreaks]);

  useEffect(() => {
    let active = true;

    // Só atualiza a tela (e grava no aparelho) se a agenda mudou: evita redesenhar tudo a cada 10 s enquanto a pessoa digita.
    let lastSignature = "";
    const refreshBackendAppointments = () => {
      void loadBackendAppointments()
        .then((appointments) => {
          if (!active) return;
          const signature = JSON.stringify(appointments);
          if (signature === lastSignature) return;
          lastSignature = signature;

          const backendItems = appointments.map(mapBackendAppointment);
          saveAppointments(backendItems);
          setItems(backendItems);
        })
        .catch(() => undefined);
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshBackendAppointments();
    };

    refreshBackendAppointments();

    const timer = window.setInterval(refreshBackendAppointments, 10000);
    window.addEventListener("focus", refreshBackendAppointments);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshBackendAppointments);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ channel }));
  }, [channel]);

  const range = useMemo(() => {
    const base = new Date(`${date}T12:00:00`);
    if (view === "day") return [date];
    if (view === "week") {
      const day = base.getDay() || 7;
      base.setDate(base.getDate() - day + 1);
      return Array.from({ length: 7 }, (_, index) => {
        const next = new Date(base);
        next.setDate(base.getDate() + index);
        return iso(next);
      });
    }
    const year = base.getFullYear();
    const month = base.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: days }, (_, index) => iso(new Date(year, month, index + 1)));
  }, [date, view]);

  const baseFiltered = useMemo(
    () =>
      items
        .filter((appointment) => appointment.status !== "Cancelado" && range.includes(appointment.dateISO) && (professional === "Todos" || appointment.professionalName === professional))
        .sort((a, b) => (a.dateISO + a.time).localeCompare(b.dateISO + b.time)),
    [items, professional, range],
  );

  const filtered = useMemo(
    () => baseFiltered.filter((appointment) => statusFilter === "Todos" || appointment.status === statusFilter),
    [baseFiltered, statusFilter],
  );

  const statusMetrics = useMemo(
    () => ({
      total: baseFiltered.filter((appointment) => appointment.status !== "Desmarcado").length,
      confirmed: baseFiltered.filter((appointment) => appointment.status === "Confirmado").length,
      waiting: baseFiltered.filter((appointment) => appointment.status === "Aguardando").length,
      inCare: baseFiltered.filter((appointment) => appointment.status === "Em atendimento").length,
      noShow: baseFiltered.filter((appointment) => appointment.status === "Faltou").length,
    }),
    [baseFiltered],
  );

  const professionals = useMemo(
    () =>
      Array.from(
        new Set([
          ...defaultProfessionals,
          ...backendDoctors.map(backendDoctorDisplayName),
          ...items.map((appointment) => appointment.professionalName),
        ]),
      ),
    [items, backendDoctors],
  );
  const isMobile = useMediaQuery((theme: Theme) => theme.breakpoints.down("md"));
  const colorMap = useMemo(() => professionalColorMap([...professionals, ...items.map((item) => item.professionalName)]), [professionals, items]);
  useEffect(() => {
    setAgendaLegend(professionals.filter((n) => n !== "Todos").map((name) => ({ name, color: colorMap.get(name.trim()) || "#1976d2" })));
    return () => setAgendaLegend([]);
  }, [professionals, colorMap]);
  const filterVisible = usePendingVisibility();
  const alerts = filterVisible(getOperationalAlerts()).filter((alert) => ["Agenda", "Pacientes", "Laboratório", "Financeiro"].includes(alert.area)).slice(0, 12);
  const normalizeProfessionalName = (value: unknown) =>
    String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dra?|dr)\.?\s*/g, "").trim();
  const selectedBackendDoctorId =
    professional === "Todos"
      ? undefined
      : backendDoctors.find((doctor) => {
          const fullName = `${doctor.user.firstName} ${doctor.user.lastName}`.trim();
          const candidate = normalizeProfessionalName(fullName);
          const target = normalizeProfessionalName(professional);
          return candidate === target || candidate.includes(target) || target.includes(candidate);
        })?.id;
  const normalizedPatientName = form.patientName.trim().toLowerCase();
  const selectedPatient =
    patientMode === "registered"
      ? backendPatients.find((patient) => patient.fullName.trim().toLowerCase() === normalizedPatientName)
      : undefined;

  const [markerDefs, setMarkerDefs] = useState<AppointmentMarker[]>([]);
  const [markerLinks, setMarkerLinks] = useState<Map<string, string[]>>(new Map());
  const loadMarkerDefs = () => AppointmentMarkerApi.list().then(setMarkerDefs).catch(() => undefined);
  useEffect(() => { void loadMarkerDefs(); }, []);
  const markerIdsKey = (filtered as Array<{ backendId?: string }>).map((a) => a.backendId || "").filter(Boolean).join(",");
  useEffect(() => {
    const ids = markerIdsKey ? markerIdsKey.split(",") : [];
    if (!ids.length) { setMarkerLinks(new Map()); return; }
    let alive = true;
    AppointmentMarkerApi.links(ids).then((rows) => { if (!alive) return; const m = new Map<string, string[]>(); rows.forEach((r) => m.set(r.appointmentId, [...(m.get(r.appointmentId) || []), r.markerId])); setMarkerLinks(m); }).catch(() => undefined);
    return () => { alive = false; };
  }, [markerIdsKey]);
  const markerDots = useMemo(() => {
    const out = new Map<string, MarkerDot[]>();
    for (const [apptId, ids] of markerLinks) out.set(apptId, ids.map((id) => markerDefs.find((d) => d.id === id)).filter(Boolean).map((d) => ({ name: (d as AppointmentMarker).name, color: (d as AppointmentMarker).color })));
    return out;
  }, [markerDefs, markerLinks]);
  const [nextHint, setNextHint] = useState<NextProcedureHintData | null>(null);
  useEffect(() => {
    setNextHint(null);
    if (!selectedPatient?.id) return;
    let alive = true;
    loadNextProcedureHint(selectedPatient.id).then((h) => {
      if (!alive || !h) return;
      setNextHint(h);
      setForm((cur) => (!cur.procedure.trim() || cur.procedure === "Consulta inicial / avaliação" ? { ...cur, procedure: h.nextProcedure, durationMinutes: suggestDuration(h.nextProcedure, cur.durationMinutes) } : cur));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [selectedPatient?.id]);

  const openNew = (prefill?: Partial<AppointmentForm>) => {
    setSmartSuggestion(null);
    setReminderSelection({ onBooking: true, oneDayBefore: true, onDay: true });
    setPatientMode("registered");
    const prefillPatient = prefill?.patientName
      ? backendPatients.find((patient) => patient.fullName.trim().toLowerCase() === String(prefill.patientName).trim().toLowerCase())
      : undefined;
    setPatientChoice(prefillPatient ? { mode: "registered", patient: prefillPatient } : null);

    const cleanPrefill = Object.fromEntries(
      Object.entries(prefill || {}).filter(([, value]) => value !== undefined),
    ) as Partial<AppointmentForm>;
    const targetDate = prefill?.dateISO || date;
    const defaultDoctorName = backendDoctors[0]
      ? `${backendDoctors[0].user.firstName} ${backendDoctors[0].user.lastName}`.trim()
      : "";

    setForm({
      ...initialForm(targetDate, defaultDoctorName),
      ...cleanPrefill,
      dateISO: targetDate,
    });
    setOpen(true);
  };

  const save = () => saveWith(false);
  const saveWith = async (anyway = false) => {
    if (!form.procedure.trim()) return;

    const normalizeName = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(dra?|dr)\.?\s*/g, "").trim();
    const onlyDigits = (value: string) => value.replace(/\D/g, "");

    let backendPatient =
      patientChoice?.mode === "registered"
        ? patientChoice.patient
        : patientMode === "registered"
          ? backendPatients.find(
              (patient) => normalizeName(patient.fullName) === normalizeName(form.patientName),
            )
          : undefined;

    let patientNameForAppointment = form.patientName.trim();
    let patientPhoneForAppointment = form.patientPhone.trim();

    if (patientChoice?.mode === "new") {
      const newChoice = patientChoice;
      const fullName = newChoice.fullName.trim();
      if (fullName.length < 3 || !isValidPhoneBR(newChoice.phone)) {
        window.alert("Para paciente novo, informe nome e telefone/WhatsApp com DDD.");
        return;
      }

      // Familiares dividem o telefone (mãe e filho menor): só reaproveita o cadastro se o NOME também for o mesmo.
      const existingByPhone = backendPatients.find(
        (patient) => onlyDigits(patient.phone) === onlyDigits(newChoice.phone) && normalizeName(patient.fullName) === normalizeName(fullName),
      );

      try {
        const createdPatient =
          existingByPhone ||
          (await createBackendPatient({
            fullName,
            phone: formatPhoneBR(newChoice.phone),
          } as Parameters<typeof createBackendPatient>[0]));
        backendPatient = createdPatient;
        patientNameForAppointment = createdPatient.fullName;
        patientPhoneForAppointment = createdPatient.phone;
        if (!existingByPhone) {
          setBackendPatients((current) =>
            [...current.filter((patient) => patient.id !== createdPatient.id), createdPatient].sort((a, b) =>
              a.fullName.localeCompare(b.fullName),
            ),
          );
        }
        setPatientMode("registered");
        setPatientChoice({ mode: "registered", patient: createdPatient });
        setForm((current) => ({
          ...current,
          patientName: createdPatient.fullName,
          patientPhone: createdPatient.phone,
        }));
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "Não foi possível cadastrar o novo paciente.");
        return;
      }
    } else if (!backendPatient) {
      window.alert("Digite o nome, CPF ou telefone do paciente. Se não existir, toque no botão \"Paciente novo\" logo abaixo do campo.");
      return;
    }

    const backendDoctor = backendDoctors.find((doctor) => {
      const fullName = `${doctor.user.firstName} ${doctor.user.lastName}`.trim();
      const candidate = normalizeName(fullName);
      const target = normalizeName(form.professionalName);
      return candidate === target || candidate.includes(target) || target.includes(candidate);
    });

    if (!backendDoctor) {
      window.alert("Profissional não encontrado no cadastro do sistema.");
      return;
    }

    const scheduledAt = new Date(`${form.dateISO}T${form.time}:00`);
    if (Number.isNaN(scheduledAt.getTime())) {
      window.alert("Data ou horário inválido.");
      return;
    }

    let backendCreated: BackendAppointment;
    try {
      backendCreated = await createBackendAppointment({
        evolutionId: nextHint && form.procedure.trim() === nextHint.nextProcedure ? nextHint.evolutionId : undefined,
        patientId: backendPatient.id,
        doctorId: backendDoctor.id,
        procedure: form.procedure,
        nextProcedure: form.nextProcedure || undefined,
        room: form.room || undefined,
        assistantId: assistantId || undefined,
        scheduledAt: scheduledAt.toISOString(),
        durationMinutes: Number(form.durationMinutes || 30),
        reminderChannel: backendChannel(channel),
        reminders: reminderSelection,
        scheduleAnyway: anyway || undefined,
        holdWasShown: holdResolvedFor.current === backendPatient.id || undefined,
      });
    } catch (error) {
      if (isFinancialHold(error)) {
        // Mantém o aviso e a abertura das opções de regularização; o botão "Agendar mesmo assim" repete o agendamento.
        setHoldTarget({ id: backendPatient.id, name: backendPatient.fullName, retry: true });
        return;
      }
      window.alert(error instanceof Error ? error.message : "Não foi possível salvar o agendamento.");
      return;
    }
    holdResolvedFor.current = null;
    // Aviso de pendência financeira: este é o único horário permitido até regularizar.
    void loadPatientHold(backendPatient.id).then((hold) => { if (hold.hasPending) setHoldTarget({ id: backendPatient.id, name: backendPatient.fullName }); }).catch(() => undefined);
    createAppointment({
      ...form,
      patientName: patientNameForAppointment,
      patientPhone: patientPhoneForAppointment,
      backendId: backendCreated.id,
      durationMinutes: Number(form.durationMinutes || 30),
      laboratoryName: form.laboratoryName || undefined,
      smartSchedule: smartScheduleSnapshot(smartSuggestion),
      status: "Agendado",
      source: "Interno",
      reminders: reminderSelection,
    });
    setAssistantId("");
    setOpen(false);
    setItems(getAppointments());
  };

  const move = (delta: number) => {
    const next = new Date(`${date}T12:00:00`);
    if (view === "month") {
      next.setMonth(next.getMonth() + delta, 1);
    } else {
      next.setDate(next.getDate() + delta * (view === "day" ? 1 : 7));
    }
    setDate(iso(next));
  };

  const step = (kind: "small" | "big", direction: -1 | 1) => {
    const next = new Date(`${date}T12:00:00`);
    if (view === "month") next.setMonth(next.getMonth() + direction * (kind === "small" ? 1 : 12), 1);
    else next.setDate(next.getDate() + direction * (kind === "small" ? 1 : 7));
    setDate(iso(next));
  };

  const copyBooking = async () => {
    const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
    const url = `${window.location.origin}${import.meta.env.BASE_URL}agendamento-online?clinicId=${encodeURIComponent(clinicId)}`;
    try {
      await navigator.clipboard.writeText(url);
      alert("Link de agendamento online copiado.");
    } catch {
      prompt("Copie o link de agendamento online:", url);
    }
  };

  const openOnlineSlots = async () => {
    setOnlineSlotsOpen(true);
    setOnlineSettingsLoading(true);
    try {
      const settings = await loadOnlineBookingSettings();
      setOnlineSettings(settings);
      const nextDoctorId = onlineDoctorId || backendDoctors[0]?.id || "";
      setOnlineDoctorId(nextDoctorId);
      const doctor = backendDoctors.find((item) => item.id === nextDoctorId);
      setConsultationValueInput(
        doctor?.consultationValue != null ? String(doctor.consultationValue) : "",
      );
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Não foi possível carregar os horários online.");
    } finally {
      setOnlineSettingsLoading(false);
    }
  };

  const selectedOnlineTimes =
    (onlineDoctorId && onlineSettings.slots?.[onlineDoctorId]?.[String(onlineDay)]) || [];

  const toggleOnlineTime = (time: string) => {
    if (!onlineDoctorId) return;
    setOnlineSettings((current) => {
      const doctorSlots = { ...(current.slots[onlineDoctorId] || {}) };
      const currentTimes = doctorSlots[String(onlineDay)] || [];
      doctorSlots[String(onlineDay)] = currentTimes.includes(time)
        ? currentTimes.filter((item) => item !== time)
        : [...currentTimes, time].sort();
      return {
        ...current,
        slots: {
          ...current.slots,
          [onlineDoctorId]: doctorSlots,
        },
      };
    });
  };

  const saveOnlineSlots = async () => {
    setOnlineSettingsSaving(true);
    try {
      const saved = await saveOnlineBookingSettings(onlineSettings);
      setOnlineSettings(saved);

      if (onlineDoctorId) {
        const trimmed = consultationValueInput.trim();
        const parsedValue = trimmed === "" ? null : Number(trimmed);
        if (parsedValue !== null && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
          window.alert("Informe um valor de consulta válido ou deixe em branco.");
          return;
        }
        const currentDoctor = backendDoctors.find((item) => item.id === onlineDoctorId);
        if ((currentDoctor?.consultationValue ?? null) !== parsedValue) {
          const updatedDoctor = await updateDoctorConsultationValue(onlineDoctorId, parsedValue);
          setBackendDoctors((current) =>
            current.map((item) => (item.id === onlineDoctorId ? { ...item, ...updatedDoctor } : item)),
          );
        }
      }

      window.alert("Horários e valor da consulta salvos.");
      setOnlineSlotsOpen(false);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Não foi possível salvar os horários online.");
    } finally {
      setOnlineSettingsSaving(false);
    }
  };

  const scheduleNextReturn = (appointment: IntegratedAppointment, returnDateISO: string) => {
    const patient = backendPatients.find((item) => item.fullName.toLowerCase() === appointment.patientName.toLowerCase());
    setEdit(null);
    setEditSmartSuggestion(null);
    openNew({
      patientName: appointment.patientName,
      patientPhone: patient?.phone || appointment.patientPhone || "",
      professionalName: appointment.professionalName,
      procedure: appointment.nextProcedure || appointment.procedure,
      nextProcedure: "Definir após atendimento",
      dateISO: returnDateISO,
      time: appointment.time,
      room: appointment.room,
      category: "Retorno",
      durationMinutes: appointment.smartSchedule?.recommendedDurationMinutes || appointment.durationMinutes || 30,
      laboratoryName: appointment.laboratoryName || "",
    });
  };

  return (
    <Box sx={{ textAlign: "left" }}>
      {isMobile ? (
        <AgendaMobileBar
          date={date} view={view} isToday={date === today()} onStep={step} onDate={setDate} onToday={() => setDate(today())} onView={setView}
          professionals={professionals} colors={colorMap} professional={professional} onProfessional={setProfessional}
          onNewAppointment={() => openNew({ dateISO: date })}
          onNewCommitment={() => { setCompDoctor(selectedBackendDoctorId || ""); setCompDate(date); setCompTitle(""); setCompStart("12:00"); setCompEnd("13:00"); setCompOpen(true); }}
          moreOpen={showMore} onToggleMore={() => setShowMore((v) => { const next = !v; try { localStorage.setItem("dentalpos.agenda.showMore", next ? "1" : "0"); } catch { /* sem armazenamento */ } return next; })}
          extra={<>
            <Button variant="outlined" onClick={() => setPrintOpen(true)}>Imprimir agenda</Button>
            <ExportMenu label="Baixar / imprimir agenda" build={() => {
              const inRange = items.filter((a) => range.includes(a.dateISO)).sort((a, b) => `${a.dateISO} ${a.time}`.localeCompare(`${b.dateISO} ${b.time}`));
              return { title: `Agenda de ${range[0].split("-").reverse().join("/")}${range.length > 1 ? ` a ${range[range.length - 1].split("-").reverse().join("/")}` : ""}`, fileBase: "agenda", headers: ["Data", "Hora", "Paciente", "Telefone", "Profissional", "Procedimento", "Sala", "Situação"], rows: inRange.map((a) => [a.dateISO.split("-").reverse().join("/"), a.time, a.patientName, a.patientPhone || "", a.professionalName, a.procedure, a.room, a.status]) };
            }} />
            {view === "day" && selectedBackendDoctorId ? <Button color="warning" variant={closedDayBlock(selectedBackendDoctorId) ? "contained" : "outlined"} onClick={() => void toggleCloseDay(selectedBackendDoctorId)}>{closedDayBlock(selectedBackendDoctorId) ? "Reabrir agenda do dia" : "Fechar agenda do dia"}</Button> : null}
          </>}
        />
      ) : (
      <PageHeader
        compact
        title="Agenda"
        actionLabel="Novo agendamento"
        actionIcon={<AddIcon />}
        onAction={() => openNew({ dateISO: date })}
        secondaryLabel="Novo compromisso"
        onSecondary={() => { setCompDoctor(selectedBackendDoctorId || ""); setCompDate(date); setCompTitle(""); setCompStart("12:00"); setCompEnd("13:00"); setCompOpen(true); }}
      />
      )}
      <AbsenceRecallDialog open={absenceOpen} onClose={() => setAbsenceOpen(false)} />
      {!isMobile && <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", mb: 1 }}><NewBudgetButton size="small" /><Box sx={{ flex: 1, minWidth: 260 }}><PendingBudgetsCard /></Box></Box>}
      <AgendaPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} items={items} professionals={professionals} defaultView={view} dateISO={date} defaultProfessional={professional} />
      <CloseAgendaDialog open={closeAgendaOpen} onClose={() => setCloseAgendaOpen(false)} doctors={backendDoctors} defaultDoctorId={selectedBackendDoctorId} defaultDate={date} appointments={items} onSaved={refreshAgendaConfiguration} />
      {holdTarget && <FinancialHoldDialog patientId={holdTarget.id} patientName={holdTarget.name} open onClose={() => setHoldTarget(null)} onResolved={(id) => { holdResolvedFor.current = id; }} onScheduleAnyway={holdTarget.retry ? () => { setHoldTarget(null); void saveWith(true); } : undefined} />}

      {!isMobile && <Paper variant="outlined" sx={{ p: 1, borderRadius: 3, mb: 1 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "minmax(300px,1fr) auto minmax(260px,1fr)" },
            gap: 1.5,
            alignItems: "center",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", justifyContent: { xs: "center", lg: "flex-start" } }}>
            <Button variant="outlined" onClick={() => move(-1)} aria-label="Período anterior" sx={{ minWidth: 44, fontSize: 24, lineHeight: 1 }}>‹</Button>
            <TextField
              size="small"
              type={view === "month" ? "month" : "date"}
              value={view === "month" ? date.slice(0, 7) : date}
              onChange={(event) => setDate(view === "month" ? `${event.target.value}-01` : event.target.value)}
              sx={{ minWidth: view === "month" ? 170 : 180 }}
            />
            <Button variant="outlined" onClick={() => move(1)} aria-label="Próximo período" sx={{ minWidth: 44, fontSize: 24, lineHeight: 1 }}>›</Button>
            <Button variant="contained" onClick={() => setDate(today())}>Hoje</Button>
            <Button variant="contained" size="small" onClick={() => setPrintOpen(true)}>Imprimir agenda</Button>
            <ExportMenu
              label="Baixar / imprimir agenda"
              build={() => {
                const inRange = items
                  .filter((a) => range.includes(a.dateISO))
                  .sort((a, b) => `${a.dateISO} ${a.time}`.localeCompare(`${b.dateISO} ${b.time}`));
                return {
                  title: `Agenda de ${range[0].split("-").reverse().join("/")}${range.length > 1 ? ` a ${range[range.length - 1].split("-").reverse().join("/")}` : ""}`,
                  fileBase: "agenda",
                  headers: ["Data", "Hora", "Paciente", "Telefone", "Profissional", "Procedimento", "Sala", "Situação"],
                  rows: inRange.map((a) => [a.dateISO.split("-").reverse().join("/"), a.time, a.patientName, a.patientPhone || "", a.professionalName, a.procedure, a.room, a.status]),
                };
              }}
            />
          </Box>

          <ToggleButtonGroup
            exclusive
            value={view}
            onChange={(_, value) => { if (value) setView(value); }}
            size="small"
            sx={{ justifySelf: "center" }}
          >
            <ToggleButton value="day">Dia</ToggleButton>
            <ToggleButton value="week">Semana</ToggleButton>
            <ToggleButton value="month">Mês</ToggleButton>
          </ToggleButtonGroup>
          {view === "day" && selectedBackendDoctorId ? (
            <Button
              size="small"
              variant={closedDayBlock(selectedBackendDoctorId) ? "contained" : "outlined"}
              color="warning"
              sx={{ justifySelf: "center" }}
              onClick={() => void toggleCloseDay(selectedBackendDoctorId)}
            >
              {closedDayBlock(selectedBackendDoctorId) ? "Reabrir agenda do dia" : "Fechar agenda do dia"}
            </Button>
          ) : null}

          <TextField
            size="small"
            select
            label="Agenda / profissional"
            value={professional}
            onChange={(event) => setProfessional(event.target.value)}
            sx={{ minWidth: 220, maxWidth: 320, justifySelf: { lg: "end" }, display: { xs: "block", md: "none" } }}
          >
            {professionals.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
          <Button
            variant={showMore ? "contained" : "outlined"}
            onClick={() => setShowMore((v) => { const next = !v; try { localStorage.setItem("dentalpos.agenda.showMore", next ? "1" : "0"); } catch { /* sem armazenamento */ } return next; })}
            sx={{ justifySelf: { lg: "end" } }}
          >
            {showMore ? "Ocultar opções" : "Mais opções"}
          </Button>
        </Box>

      </Paper>}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0,1fr)", md: "250px minmax(0,1fr)" },
          gap: 2,
          width: "100%",
          alignItems: "start",
        }}
      >
        <Paper variant="outlined" sx={{ display: { xs: "none", md: "block" }, p: 1.5, borderRadius: 3, position: "sticky", top: 8 }}>
          <MiniMonthCalendar dateISO={date} view={view} onSelect={(day) => setDate(day)} markedDates={new Set(items.filter((a) => a.status !== "Cancelado").map((a) => a.dateISO))} />
          <Typography sx={{ fontWeight: 900, fontSize: 14, mt: 2, mb: 0.5 }}>Profissionais</Typography>
          <Box sx={{ display: "grid", gap: 0.25, maxHeight: 320, overflowY: "auto" }}>
            {professionals.map((name) => (
              <FormControlLabel
                key={name}
                sx={{ m: 0 }}
                control={<Checkbox size="small" checked={professional === name} onChange={() => setProfessional(name)} />}
                label={<Typography variant="body2" sx={{ fontWeight: professional === name ? 800 : 500 }}>{name}</Typography>}
              />
            ))}
          </Box>
        </Paper>
        <Paper
          variant="outlined"
          sx={{
            borderRadius: 3,
            overflow: "hidden",
            minWidth: 0,
            width: "100%",
            bgcolor: "background.paper",
          }}
        >
          <Box
            sx={{
              display: isMobile ? "none" : "flex",
              px: 2,
              py: 1.25,
              bgcolor: "action.hover",
              borderBottom: 1,
              borderColor: "divider",
 alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              position: view === "day" ? "sticky" : "static",
              top: 0,
              zIndex: view === "day" ? 2 : "auto",
            }}
          >
            <Typography sx={{ fontWeight: 900 }}>
              {view === "month"
                ? new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
                : `${dateLabel(range[0])}${view === "week" ? ` a ${dateLabel(range[range.length - 1])}` : ""}`}
            </Typography>
            {view === "day" ? (
              <Button
                variant="contained"
                onClick={() => setView("week")}
              >
                ← Voltar para semana
              </Button>
            ) : null}
          </Box>
          <FreezeWhen when={open || Boolean(edit) || Boolean(moveReq) || compOpen || absenceOpen || settingsOpen || availabilitySettingsOpen || closeAgendaOpen || onlineSlotsOpen}>
          <AgendaMarkersContext.Provider value={markerDots}>
          <AgendaCalendarBoard
            view={view}
            dateISO={date}
            items={filtered}
            professional={professional}
            professionalId={selectedBackendDoctorId}
            professionalNames={professionals}
            scheduleBlocks={scheduleBlocks}
            agendaBlocks={agendaBlocks}
            recurringBreaks={recurringBreaks}
            materialAlerts={materialAlerts}
            financialAlerts={financialWithChecks}
            onDateChange={setDate}
            onDayOpen={(dayISO) => {
              setDate(dayISO);
              setView("day");
            }}
            onAppointmentClick={(appointment) => {
              setEdit(appointment);
              setEditReason("");
              setEditRequestedBy("Paciente");
              setEditSmartSuggestion(null);
            }}
            maxHeight="calc(100vh - 190px)"
            onNew={(prefill) => openNew(prefill)}
            onBlockClick={(block) => { if (!block.reason.startsWith("Compromisso")) return; if (window.confirm(`Excluir o compromisso "${block.reason.replace(/^Compromisso:\s*/, "")}"?`)) void (async () => { try { await deleteAgendaBlock(block.id); await refreshAgendaConfiguration(); toast.success("Compromisso excluído."); } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível excluir."); } })(); }}
            onMove={(appointment, dateISO, time) => { if (appointment.dateISO === dateISO && appointment.time === time) return; setMoveReq({ appointment, dateISO, time }); setMoveReason(""); }}
            onResize={async (appointment, durationMinutes) => {
              if (!appointment.backendId) return;
              await updateBackendAppointment(appointment.backendId, { durationMinutes, reason: "Duração ajustada na agenda (arrastando a borda)", requestedBy: backendRequestedBy("Clínica") });
              const refreshed = (await loadBackendAppointments()).map(mapBackendAppointment);
              saveAppointments(refreshed);
              setItems(refreshed);
              toast.success(`Duração alterada para ${durationMinutes} min.`);
            }}
          />
          </AgendaMarkersContext.Provider>
          </FreezeWhen>
        </Paper>
      </Box>
      <Collapse in={showMore} unmountOnExit>
        <Box sx={{ mb: 2 }}>
      <AgendaPatientSearch
        patients={backendPatients}
        appointments={items}
        onSchedule={(patient) => openNew({ patientName: patient.fullName, patientPhone: patient.phone || "", dateISO: date })}
        onGoToDate={(dateISO) => { setDate(dateISO); setView("day"); }}
        onOpenFile={(patient) => navigate(`/ficha-paciente?patientId=${encodeURIComponent(patient.id)}`)}
      />
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1 }}>
        <Button variant="outlined" onClick={() => setAbsenceOpen(true)}>Pacientes ausentes: convidar para retorno</Button>
      </Box>
      <AbsenceRecallBanner />
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mb: 2 }}>
        <Box sx={{ display: "flex", gap: 1, justifyContent: { xs: "center", lg: "flex-end" }, flexWrap: "wrap", mt: 1.25 }}>
          <Button startIcon={<LinkIcon />} onClick={copyBooking}>Agendamento online</Button>
          <Button onClick={() => void openOnlineSlots()}>Horários online</Button>
          <Button color="warning" variant="outlined" onClick={() => setCloseAgendaOpen(true)}>Fechar agenda</Button>
          <Button onClick={() => setAvailabilitySettingsOpen(true)}>Jornada / bloqueios</Button>
          <Button startIcon={<TuneIcon />} onClick={() => setSettingsOpen(true)}>Inteligência</Button>
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}>
          {([
            ["Todos", statusMetrics.total],
            ["Confirmado", statusMetrics.confirmed],
            ["Aguardando", statusMetrics.waiting],
            ["Em atendimento", statusMetrics.inCare],
            ["Faltou", statusMetrics.noShow],
          ] as Array<[StatusFilter, number]>).map(([label, count]) => (
            <Chip
              key={label}
              clickable
              onClick={() => setStatusFilter(label)}
              variant={statusFilter === label ? "filled" : "outlined"}
              color={label === "Faltou" ? "error" : label === "Confirmado" ? "success" : "default"}
              label={`${label} • ${count}`}
            />
          ))}
        </Box>
          </Paper>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 900, mb: 1 }}>Pendências até resolver</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>Financeiro, faltas, laboratório e agenda ficam visíveis para a equipe.</Typography>
          {alerts.length === 0 ? <Alert severity="success">Nenhuma pendência crítica agora.</Alert> : (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))", xl: "repeat(3, minmax(0, 1fr))" }, gap: 1, maxHeight: 420, overflow: "auto" }}>
              {alerts.map((alert) => (
                <Alert key={alert.id} severity={alert.severity}><b>{alert.title}</b><br />{alert.description}</Alert>
              ))}
            </Box>
          )}
        </Paper>
        </Box>
      </Collapse>

      <Dialog open={compOpen} onClose={() => !compBusy && setCompOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Novo compromisso</DialogTitle>
        <DialogContent>
          <Box sx={{ display: "grid", gap: 1.5, mt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">Reserva o horário na agenda, sem paciente (reunião, curso, almoço, pessoal...). Ninguém consegue agendar nesse horário.</Typography>
            <TextField size="small" label="Compromisso" placeholder="Ex.: Reunião com fornecedor" value={compTitle} onChange={(e) => setCompTitle(e.target.value)} autoFocus />
            <TextField select size="small" label="Profissional" value={compDoctor} onChange={(e) => setCompDoctor(e.target.value)}>
              <MenuItem value="">Toda a clínica</MenuItem>
              {backendDoctors.map((d) => <MenuItem key={d.id} value={d.id}>{`${d.user.firstName} ${d.user.lastName}`.trim()}</MenuItem>)}
            </TextField>
            <TextField size="small" type="date" label="Data" value={compDate} onChange={(e) => setCompDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField size="small" type="time" label="Início" value={compStart} onChange={(e) => setCompStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField size="small" type="time" label="Fim" value={compEnd} onChange={(e) => setCompEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} error={Boolean(compStart && compEnd && compEnd <= compStart)} />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button disabled={compBusy} onClick={() => setCompOpen(false)}>Cancelar</Button>
          <Button variant="contained" disabled={compBusy || compTitle.trim().length < 2 || !compDate || !compStart || !compEnd || compEnd <= compStart} onClick={async () => {
            const start = new Date(`${compDate}T${compStart}:00`); const end = new Date(`${compDate}T${compEnd}:00`);
            if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) { toast.error("Data ou horário inválido."); return; }
            const doc = backendDoctors.find((d) => d.id === compDoctor);
            setCompBusy(true);
            try {
              await createAgendaBlock({ doctorId: compDoctor || null, startAt: start.toISOString(), endAt: end.toISOString(), reason: `Compromisso: ${compTitle.trim()}${doc ? ` (${`${doc.user.firstName} ${doc.user.lastName}`.trim()})` : ""}` });
              await refreshAgendaConfiguration();
              toast.success("Compromisso agendado.");
              setCompOpen(false);
            } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar o compromisso."); }
            finally { setCompBusy(false); }
          }}>Salvar compromisso</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(moveReq)} onClose={() => !moveBusy && setMoveReq(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Mover agendamento</DialogTitle>
        <DialogContent>
          {moveReq ? (
            <Box sx={{ display: "grid", gap: 1.5, mt: 0.5 }}>
              <Typography sx={{ fontWeight: 800 }}>{moveReq.appointment.patientName}</Typography>
              <Typography variant="body2">De <b>{new Date(`${moveReq.appointment.dateISO}T12:00:00`).toLocaleDateString("pt-BR")} às {moveReq.appointment.time}</b> para <b>{new Date(`${moveReq.dateISO}T12:00:00`).toLocaleDateString("pt-BR")} às {moveReq.time}</b></Typography>
              <TextField size="small" label="Motivo da remarcação" value={moveReason} onChange={(e) => setMoveReason(e.target.value)} autoFocus />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button disabled={moveBusy} onClick={() => setMoveReq(null)}>Cancelar</Button>
          <Button variant="contained" disabled={moveBusy || moveReason.trim().length < 3} onClick={async () => {
            if (!moveReq?.appointment.backendId) return;
            const when = new Date(`${moveReq.dateISO}T${moveReq.time}:00`);
            if (Number.isNaN(when.getTime())) { toast.error("Data ou horário inválido."); return; }
            setMoveBusy(true);
            try {
              await updateBackendAppointment(moveReq.appointment.backendId, { scheduledAt: when.toISOString(), reason: moveReason.trim(), requestedBy: backendRequestedBy("Clínica") });
              const refreshed = (await loadBackendAppointments()).map(mapBackendAppointment);
              saveAppointments(refreshed);
              setItems(refreshed);
              toast.success("Agendamento remarcado.");
              setMoveReq(null);
            } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível remarcar."); }
            finally { setMoveBusy(false); }
          }}>Confirmar</Button>
        </DialogActions>
      </Dialog>

      <LabServiceOrderDialog
        open={Boolean(labOrderPrefill)}
        prefill={labOrderPrefill || undefined}
        onClose={() => setLabOrderPrefill(null)}
        onCreated={(order) => {
          setLabOrderPrefill(null);
          toast.success(`Ordem ${order.protocol} gerada e enviada às pendências do laboratório.`);
          printLabOrder(order);
          if (window.confirm(`Imprimir também as etiquetas do protocolo ${order.protocol} para colar nas moldeiras e na mordida em cera?`)) printLabLabels(order);
        }}
      />
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Novo agendamento</DialogTitle>
        <DialogContent sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2, pt: "12px!important" }}>
          <Box sx={{ gridColumn: { md: "1/-1" } }}>
            <PatientSearchField
              patients={backendPatients}
              value={patientChoice}
              autoFocus
              onChange={(value) => {
                setPatientChoice(value);
                setSmartSuggestion(null);
                setPatientMode(value?.mode === "new" ? "new" : "registered");
                setForm((current) => ({
                  ...current,
                  patientName: value?.mode === "registered" ? value.patient.fullName : value?.mode === "new" ? value.fullName : "",
                  patientPhone: value?.mode === "registered" ? value.patient.phone : value?.mode === "new" ? value.phone : "",
                }));
              }}
            />
          </Box>
          <Box sx={{ gridColumn: { md: "1/-1" }, p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
            <Typography sx={{ fontWeight: 900, mb: 1 }}>Confirmações do paciente</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "220px 1fr" }, gap: 1, alignItems: "start" }}>
              <TextField select size="small" label="Canal" value={channel} onChange={(event) => setChannel(event.target.value as Channel)}>
                <MenuItem value="Todos">Todos os canais configurados</MenuItem>
                <MenuItem value="WhatsApp">WhatsApp</MenuItem>
                <MenuItem value="SMS">SMS</MenuItem>
                <MenuItem value="E-mail">E-mail</MenuItem>
                <MenuItem value="Telegram">Telegram</MenuItem>
                <MenuItem value="Voz">Voz</MenuItem>
              </TextField>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <FormControlLabel control={<Checkbox checked={reminderSelection.onBooking} onChange={(e) => setReminderSelection((current) => ({ ...current, onBooking: e.target.checked }))} />} label="Ao agendar" />
                <FormControlLabel control={<Checkbox checked={reminderSelection.oneDayBefore} onChange={(e) => setReminderSelection((current) => ({ ...current, oneDayBefore: e.target.checked }))} />} label="1 dia antes" />
                <FormControlLabel control={<Checkbox checked={reminderSelection.onDay} onChange={(e) => setReminderSelection((current) => ({ ...current, onDay: e.target.checked }))} />} label="No dia" />
              </Box>
            </Box>
          </Box>
          <TextField
            select
            label="Profissional"
            value={form.professionalName}
            onChange={(event) => setForm({ ...form, professionalName: event.target.value })}
            helperText={!backendDoctors.length ? "Nenhum profissional cadastrado ainda." : undefined}
          >
            {backendDoctors.map((doctor) => {
              const fullName = `${doctor.user.firstName} ${doctor.user.lastName}`.trim();
              return (
                <MenuItem key={doctor.id} value={fullName}>
                  {fullName}
                </MenuItem>
              );
            })}
          </TextField>
          <TextField label="Sala" value={form.room} onChange={(event) => setForm({ ...form, room: event.target.value })} />
          {assistants.length > 0 && (
            <TextField select label="Auxiliar (opcional)" value={assistantId} onChange={(event) => setAssistantId(event.target.value)}>
              <MenuItem value="">Nenhum</MenuItem>
              {assistants.map((m) => <MenuItem key={m.id} value={m.id}>{`${m.fullName} (${m.role})`}</MenuItem>)}
            </TextField>
          )}
          <TextField
            select
            label="Categoria"
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value as NonNullable<IntegratedAppointment["category"]> })}
          >
            {["1ª consulta", "Em tratamento", "Retorno", "Pagamento", "Periódico", "Marketing", "Indicação", "Urgência", "Outro"].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
          <DurationSelect
            value={form.durationMinutes}
            procedure={form.procedure}
            onChange={(minutes) => setForm((current) => ({ ...current, durationMinutes: minutes }))}
          />
          <Box sx={{ gridColumn: { md: "1/-1" }, display: "grid", gap: 1 }}>
            <NextProcedureHint hint={nextHint} current={form.procedure} onUse={() => nextHint && setForm((cur) => ({ ...cur, procedure: nextHint.nextProcedure, durationMinutes: suggestDuration(nextHint.nextProcedure, cur.durationMinutes) }))} />
            <ProcedurePicker
              value={form.procedure}
              onChange={(name) => setForm((current) => ({ ...current, procedure: name, durationMinutes: suggestDuration(name, current.durationMinutes) }))}
            />
          </Box>
          <TextField type="date" label="Data" slotProps={{ inputLabel: { shrink: true } }} value={form.dateISO} onChange={(event) => setForm({ ...form, dateISO: event.target.value })} />
          <TextField
            select
            label="Horários disponíveis"
            value={availableTimes.includes(form.time) ? form.time : ""}
            onChange={(event) => setForm({ ...form, time: event.target.value })}
            disabled={availabilityLoading}
            helperText={
              availabilityLoading
                ? "Consultando a agenda do profissional..."
                : availabilityError
                  ? availabilityError
                  : availableTimes.length
                    ? `${availableTimes.length} horário(s) livre(s) para esta data e duração.`
                    : "Nenhum horário disponível para esta data e duração."
            }
          >
            {availabilityLoading ? (
              <MenuItem value="" disabled>Consultando horários...</MenuItem>
            ) : availableTimes.length === 0 ? (
              <MenuItem value="" disabled>Nenhum horário disponível</MenuItem>
            ) : (
              availableTimes.map((time) => (
                <MenuItem key={time} value={time}>
                  {appointmentRangeLabel(time, Number(form.durationMinutes || 30))}
                </MenuItem>
              ))
            )}
          </TextField>
          <TextField
            label="Laboratório (se houver)"
            placeholder="Ex.: Laboratório X"
            value={form.laboratoryName}
            onChange={(event) => setForm({ ...form, laboratoryName: event.target.value })}
            sx={{ gridColumn: { md: "1/-1" } }}
          />
          <Box sx={{ gridColumn: { md: "1/-1" } }}>
            <ProcedurePicker label="Próximo procedimento sugerido" value={form.nextProcedure} onChange={(name) => setForm({ ...form, nextProcedure: name })} />
          </Box>
          <Box sx={{ gridColumn: { md: "1/-1" } }}>
            {patientMode === "new" ? (
              <Alert severity="info">
                Paciente novo: o cadastro (nome e telefone) é criado junto com este agendamento. Os demais dados podem ser completados depois na ficha.
              </Alert>
            ) : (
              <><ReceptionAlertBanner patientId={selectedPatient?.id} /><OffsmartBanner patientId={selectedPatient?.id} /><SmartSchedulingAssistant
                patientId={selectedPatient?.id}
                patientName={form.patientName}
                procedure={form.procedure}
                category={form.category}
                currentAppointmentDateISO={form.dateISO}
                selectedDurationMinutes={form.durationMinutes}
                laboratoryName={form.laboratoryName}
                onApplyDuration={(minutes) => setForm((current) => ({ ...current, durationMinutes: minutes }))}
                onSuggestion={setSmartSuggestion}
              /></>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={save} disabled={!form.time || availabilityLoading}>Agendar e gerar lembretes</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(edit)} onClose={() => setEdit(null)} fullWidth maxWidth="md" scroll="body">
        <DialogTitle sx={{ fontSize: { xs: 28, md: 34 }, fontWeight: 900, lineHeight: 1.15, color: "text.primary", pb: 0.5 }}>
          {edit?.patientName}
        </DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          {edit ? (
            <>
              <PatientAlertBanner patientId={edit.patientId} compact />
              <Typography><b>{edit.dateISO.split("-").reverse().join("/")} às {edit.time}</b> • {edit.professionalName}</Typography>
              {(() => {
                // Últimas consultas do paciente (uma embaixo da outra, com a data) e o que está previsto para a próxima.
                const same = (a: IntegratedAppointment) => (edit.patientId && a.patientId === edit.patientId) || a.patientName.trim().toLowerCase() === edit.patientName.trim().toLowerCase();
                const key = (a: { dateISO: string; time: string }) => `${a.dateISO} ${a.time}`;
                const live = (a: IntegratedAppointment) => !["Cancelado", "Desmarcado"].includes(a.status) && a.id !== edit.id;
                const past = items.filter((a) => same(a) && live(a) && key(a) < key(edit)).sort((a, b) => key(b).localeCompare(key(a))).slice(0, 5);
                const next = items.filter((a) => same(a) && live(a) && key(a) > key(edit)).sort((a, b) => key(a).localeCompare(key(b)))[0];
                const planned = edit.nextProcedure && !/definir/i.test(edit.nextProcedure) ? edit.nextProcedure : "";
                const br = (d: string) => d.split("-").reverse().join("/");
                return (
                  <Box sx={{ p: 1.5, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
                    <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: ".08em", color: "text.secondary" }}>ÚLTIMAS CONSULTAS</Typography>
                    {past.length === 0 ? <Typography color="text.secondary" sx={{ mt: 0.5 }}>Nenhuma consulta anterior registrada.</Typography> : (
                      <Box sx={{ display: "grid", gap: 0.4, mt: 0.5 }}>
                        {past.map((a) => <Typography key={a.id}><b>{br(a.dateISO)}</b> — {a.procedure || "Sem procedimento"}</Typography>)}
                      </Box>
                    )}
                    <Typography variant="caption" sx={{ display: "block", mt: 1.2, fontWeight: 800, letterSpacing: ".08em", color: "text.secondary" }}>PRÓXIMA CONSULTA</Typography>
                    <Typography sx={{ mt: 0.3 }}>
                      {next ? <><b>{br(next.dateISO)} às {next.time}</b> — {next.procedure || "Sem procedimento"}</> : planned ? <>Ainda sem data — a fazer: <b>{planned}</b></> : <span style={{ opacity: 0.7 }}>Nada agendado nem planejado.</span>}
                      {next && planned ? <> (a fazer: {planned})</> : null}
                    </Typography>
                  </Box>
                );
              })()}
              <Box sx={{ p: 1.5, borderRadius: 2, borderLeft: "6px solid", borderColor: "primary.main", bgcolor: "action.hover" }}>
                <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: ".08em", color: "text.secondary" }}>O QUE O PACIENTE VAI FAZER NESTA CONSULTA</Typography>
                <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1.5 }}>
                  {editingProc ? (
                    <Box sx={{ flex: 1, mt: 0.5 }}><ProcedurePicker label="Procedimento" value={edit.procedure} onChange={(name) => setEdit((current) => (current ? { ...current, procedure: name } : current))} /></Box>
                  ) : (
                    <Typography sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 900, lineHeight: 1.2 }}>{edit.procedure || "Procedimento não informado"}</Typography>
                  )}
                  <Button size="small" variant={editingProc ? "contained" : "outlined"} startIcon={editingProc ? undefined : <EditOutlinedIcon />} sx={{ whiteSpace: "nowrap", mt: 0.5 }} onClick={() => setEditingProc((v) => !v)}>{editingProc ? "Pronto" : "Editar"}</Button>
                </Box>
              </Box>
              {edit.backendId && <AgendaMarkerPicker appointmentId={edit.backendId} defs={markerDefs} selected={markerLinks.get(edit.backendId) || []} onChange={(ids) => setMarkerLinks((cur) => new Map(cur).set(edit.backendId as string, ids))} onDefsChanged={() => void loadMarkerDefs()} />}
              <Accordion disableGutters variant="outlined" sx={{ borderRadius: 2, "&:before": { display: "none" } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 800 }}>Remarcar e editar detalhes</Typography></AccordionSummary>
                <AccordionDetails sx={{ display: "grid", gap: 2 }}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
                <TextField
                  select
                  label="Status"
                  value={edit.status}
                  onChange={(event) => setEdit({ ...edit, status: event.target.value as AppointmentStatus })}
                >
                  {["Agendado", "Confirmado", "Aguardando", "Sala em preparação", "Em atendimento", "Finalizado", "Desmarcado", "Cancelado", "Faltou"].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                </TextField>
                <DurationSelect
                  value={edit.durationMinutes || 30}
                  procedure={edit.procedure}
                  onChange={(minutes) => setEdit((current) => (current ? { ...current, durationMinutes: minutes } : current))}
                />
                <Box sx={{ gridColumn: { md: "1/-1" }, display: "grid", gap: 1.5 }}>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr auto" }, gap: 1.5, alignItems: "center" }}>
                    <ProcedurePicker label="Próximo procedimento" value={edit.nextProcedure} onChange={(name) => setEdit((current) => (current ? { ...current, nextProcedure: name } : current))} />
                    <Button variant="outlined" startIcon={<AddIcon />} onClick={() => { const d = new Date(`${edit.dateISO}T12:00:00`); d.setDate(d.getDate() + 7); scheduleNextReturn(edit, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); }}>Agendar próximo atendimento</Button>
                  </Box>
                </Box>
                <TextField
                  select
                  label="Profissional (trocar dentista)"
                  value={edit.professionalName}
                  onChange={(event) => setEdit({ ...edit, professionalName: event.target.value })}
                >
                  {backendDoctors.map((doctor) => {
                    const fullName = `${doctor.user.firstName} ${doctor.user.lastName}`.trim();
                    return <MenuItem key={doctor.id} value={fullName}>{fullName}</MenuItem>;
                  })}
                  {!backendDoctors.some((d) => `${d.user.firstName} ${d.user.lastName}`.trim() === edit.professionalName) ? <MenuItem value={edit.professionalName}>{edit.professionalName}</MenuItem> : null}
                </TextField>
                <TextField
                  type="date"
                  label="Remarcar data"
                  value={edit.dateISO}
                  onChange={(event) => setEdit({ ...edit, dateISO: event.target.value })}
                />
                <TextField
                  select
                  label="Horários disponíveis para remarcação"
                  value={edit.time}
                  disabled={editAvailabilityLoading}
                  onChange={(event) => setEdit({ ...edit, time: event.target.value })}
                  helperText={
                    editAvailabilityLoading
                      ? "Consultando jornada, bloqueios e horários ocupados..."
                      : editAvailabilityError
                        ? editAvailabilityError
                        : editAvailableTimes.length
                          ? `${editAvailableTimes.length} horário(s) disponível(is) nesta data.`
                          : "Nenhum outro horário disponível nesta data."
                  }
                >
                  {!editAvailableTimes.includes(edit.time) ? (
                    <MenuItem value={edit.time}>
                      {appointmentRangeLabel(edit.time, Number(edit.durationMinutes || 30))} • horário atual
                    </MenuItem>
                  ) : null}
                  {editAvailableTimes.map((time) => (
                    <MenuItem key={time} value={time}>
                      {appointmentRangeLabel(time, Number(edit.durationMinutes || 30))}
                    </MenuItem>
                  ))}
                </TextField>
                <Box sx={{ gridColumn: { md: "1/-1" }, p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                  <Typography sx={{ fontWeight: 900, mb: 1 }}>Confirmações do paciente</Typography>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "220px 1fr" }, gap: 1, alignItems: "start" }}>
                    <TextField select size="small" label="Canal" value={channel} onChange={(event) => setChannel(event.target.value as Channel)}>
                      <MenuItem value="WhatsApp">WhatsApp</MenuItem>
                      <MenuItem value="SMS">SMS</MenuItem>
                      <MenuItem value="E-mail">E-mail</MenuItem>
                      <MenuItem value="Telegram">Telegram</MenuItem>
                      <MenuItem value="Voz">Voz</MenuItem>
                    </TextField>
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                      <FormControlLabel control={<Checkbox checked={edit.reminders.onBooking} onChange={(e) => setEdit({ ...edit, reminders: { ...edit.reminders, onBooking: e.target.checked } })} />} label="Ao agendar" />
                      <FormControlLabel control={<Checkbox checked={edit.reminders.oneDayBefore} onChange={(e) => setEdit({ ...edit, reminders: { ...edit.reminders, oneDayBefore: e.target.checked } })} />} label="1 dia antes" />
                      <FormControlLabel control={<Checkbox checked={edit.reminders.onDay} onChange={(e) => setEdit({ ...edit, reminders: { ...edit.reminders, onDay: e.target.checked } })} />} label="No dia" />
                    </Box>
                  </Box>
                </Box>
                <TextField
                  label="Laboratório (se houver)"
                  value={edit.laboratoryName || ""}
                  onChange={(event) => setEdit({ ...edit, laboratoryName: event.target.value })}
                  sx={{ gridColumn: { md: "1/-1" } }}
                />
                <TextField
                  select
                  label="Alteração solicitada por"
                  value={editRequestedBy}
                  onChange={(event) => setEditRequestedBy(event.target.value as "Paciente" | "Clínica" | "Dentista" | "Outro")}
                >
                  {["Paciente", "Clínica", "Dentista", "Outro"].map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                </TextField>
                <TextField
                  required
                  label="Motivo da alteração"
                  placeholder="Ex.: paciente solicitou mudança de horário"
                  value={editReason}
                  onChange={(event) => setEditReason(event.target.value)}
                />
              </Box>

              <SmartSchedulingAssistant
                patientId={backendPatients.find((patient) => patient.fullName.toLowerCase() === edit.patientName.toLowerCase())?.id}
                patientName={edit.patientName}
                procedure={edit.procedure}
                category={edit.category}
                currentAppointmentDateISO={edit.dateISO}
                selectedDurationMinutes={edit.durationMinutes || 30}
                laboratoryName={edit.laboratoryName}
                onApplyDuration={(minutes) => setEdit((current) => current ? { ...current, durationMinutes: minutes } : current)}
                onApplyReturnDate={(returnDateISO) => scheduleNextReturn(edit, returnDateISO)}
                onSuggestion={setEditSmartSuggestion}
              />
                </AccordionDetails>
              </Accordion>
            </>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-start", alignItems: "center", gap: 1, p: 2, "& > :not(style) ~ :not(style)": { ml: 0 } }}>
          {edit ? (() => {
            const patient = backendPatients.find((item) => item.fullName.toLowerCase() === edit.patientName.toLowerCase());
            return (
              <>
                <Button variant="contained" disabled={!patient} onClick={() => patient && navigate(`/ficha-paciente?patientId=${encodeURIComponent(patient.id)}`)}>Ficha do paciente</Button><Button color="success" variant="contained" disabled={!patient} onClick={() => patient && navigate(`/ficha-paciente?patientId=${encodeURIComponent(patient.id)}&aba=cobranca`)}>Gerar financeiro</Button><Button variant="contained" color="secondary" disabled={!patient} onClick={() => patient && navigate(`/ficha-paciente?patientId=${encodeURIComponent(patient.id)}&aba=odontograma&profissional=${encodeURIComponent(edit.professionalName || "")}`)}>Prontuário e odontograma (registrar procedimento)</Button><Button disabled={!patient} onClick={() => patient && navigate(`/prontuario?patientId=${encodeURIComponent(patient.id)}`)}>Ficha clínica</Button>
                <Button onClick={() => navigate(`/financeiro?paciente=${encodeURIComponent(edit.patientName)}`)}>Financeiro</Button><Button startIcon={<AddIcon />} onClick={() => { const current = edit; setEdit(null); if (current) openNew({ patientName: current.patientName, patientPhone: current.patientPhone || "", professionalName: current.professionalName, dateISO: date }); }}>Agendar novo</Button>
              </>
            );
          })() : null}
          {edit ? (
            <>
              {edit.backendId && ["Agendado", "Confirmado", "Faltou"].includes(edit.status) ? (
                <Button
                  color="success"
                  variant="outlined"
                  onClick={async () => {
                    try {
                      // Hoje: Compareceu = chegada (o paciente entra na sala de espera).
                      // Dia anterior: o paciente já veio e já foi embora; registra como atendido para resolver a pendência.
                      const pastDay = edit.dateISO < iso(new Date());
                      await appointmentFlowAction(edit.backendId!, pastDay ? "ATTENDED" : "ARRIVED");
                      await refreshAfterQuickAction();
                      toast.success(pastDay ? "Comparecimento confirmado e atendimento registrado: pendência resolvida." : "Chegada confirmada: o paciente entrou na sala de espera.");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Não foi possível confirmar o comparecimento.");
                    }
                  }}
                >
                  Compareceu
                </Button>
              ) : null}
              {edit.backendId && ["Agendado", "Confirmado", "Aguardando", "Sala em preparação", "Em atendimento", "Faltou"].includes(edit.status) ? (
                <Button
                  color="success"
                  variant="outlined"
                  onClick={async () => {
                    try {
                      // Atendido = paciente já foi embora: finaliza o atendimento, sai da fila do Painel e resolve a pendência da agenda.
                      const attended = edit;
                      await appointmentFlowAction(edit.backendId!, "ATTENDED");
                      await refreshAfterQuickAction();
                      toast.success("Atendimento finalizado.");
                      if (window.confirm("Este atendimento gerou trabalho para o laboratório? Abrir a ordem de serviço agora.")) {
                        setLabOrderPrefill({ patientId: attended.patientId, patientName: attended.patientName, patientContact: attended.patientPhone, dentistName: attended.professionalName, appointmentId: attended.backendId });
                      }
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Não foi possível finalizar o atendimento.");
                    }
                  }}
                >
                  Atendido
                </Button>
              ) : null}
              {edit.backendId && edit.status !== "Cancelado" && edit.status !== "Desmarcado" ? (
                <Button
                  color="error"
                  variant="outlined"
                  onClick={async () => {
                    if (!window.confirm(`Confirmar que ${edit.patientName} desmarcou a consulta?`)) return;
                    try {
                      await cancelBackendAppointment(edit.backendId!, editReason.trim() || "Paciente desmarcou", "PATIENT", true);
                      await refreshAfterQuickAction();
                      toast.success("Consulta desmarcada e registrada no histórico.");
                    } catch (error) {
                      window.alert(error instanceof Error ? error.message : "Não foi possível desmarcar a consulta.");
                    }
                  }}
                >
                  Desmarcou
                </Button>
              ) : null}
              <Button
                color="warning"
                onClick={async () => {
                  // Com o agendamento já gravado, a falta é registrada na hora (como o Atendido), sem precisar salvar.
                  if (!edit.backendId || !["Agendado", "Confirmado", "Aguardando", "Sala em preparação"].includes(edit.status)) {
                    setEdit({ ...edit, status: "Faltou" });
                    return;
                  }
                  try {
                    await appointmentFlowAction(edit.backendId, "NO_SHOW");
                    await refreshAfterQuickAction();
                    toast.success("Falta registrada.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Não foi possível registrar a falta.");
                  }
                }}
              >
                Marcar falta
              </Button>
              <Button color="error" onClick={() => setEdit({ ...edit, status: "Cancelado" })}>Cancelar consulta</Button>
              <Button onClick={() => setLabOrderPrefill({ patientId: edit.patientId, patientName: edit.patientName, patientContact: edit.patientPhone, dentistName: edit.professionalName, appointmentId: edit.backendId })}>Ordem para o laboratório</Button>
            </>
          ) : null}
          <Button onClick={() => setEdit(null)}>Fechar</Button>
          {edit ? (
            <Button
              variant="contained"
              onClick={async () => {
                if (edit.backendId) {
                  // Só marcador (ou nada alterado): não há o que justificar nem o que salvar; o marcador já foi gravado ao escolher.
                  const original = items.find((i) => i.id === edit.id);
                  const changed = !original || (["dateISO", "time", "professionalName", "procedure", "nextProcedure", "room", "status", "durationMinutes", "category"] as const).some((k) => String(original[k] ?? "") !== String(edit[k] ?? ""));
                  if (!changed) { setEdit(null); return; }
                  if (!editReason.trim()) {
                    window.alert("Informe o motivo da alteração, remarcação, cancelamento ou falta.");
                    return;
                  }
                  const scheduledAt = new Date(`${edit.dateISO}T${edit.time}:00`);
                  if (Number.isNaN(scheduledAt.getTime())) {
                    window.alert("Data ou horário inválido.");
                    return;
                  }
                  try {
                    const nm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
                    const pickedDoctor = original && edit.professionalName !== original.professionalName ? backendDoctors.find((d) => nm(`${d.user.firstName} ${d.user.lastName}`) === nm(edit.professionalName)) : undefined;
                    await updateBackendAppointment(edit.backendId, {
                      ...(pickedDoctor ? { doctorId: pickedDoctor.id } : {}),
                      scheduledAt: scheduledAt.toISOString(),
                      durationMinutes: Number(edit.durationMinutes || 30),
                      procedure: edit.procedure,
                      nextProcedure: edit.nextProcedure,
                      room: edit.room,
                      status: backendStatusValue(edit.status),
                      reason: editReason.trim(),
                      requestedBy: backendRequestedBy(editRequestedBy),
                      reminderChannel: backendChannel(channel),
                      reminders: edit.reminders,
                    });
                    const refreshed = (await loadBackendAppointments()).map(mapBackendAppointment);
                    saveAppointments(refreshed);
                    setItems(refreshed);
                    setEdit(null);
                    toast.success("Alterações do agendamento salvas.");
                  } catch (error) {
                    window.alert(error instanceof Error ? error.message : "Não foi possível salvar as alterações.");
                  }
                  return;
                }
                changeAppointmentWithHistory(edit.id, {
                  dateISO: edit.dateISO,
                  time: edit.time,
                  status: edit.status,
                  requestedBy: editRequestedBy,
                  reason: editReason.trim(),
                });
                updateAppointment(edit.id, {
                  durationMinutes: edit.durationMinutes || 30,
                  laboratoryName: edit.laboratoryName,
                  smartSchedule: smartScheduleSnapshot(editSmartSuggestion),
                });
                setItems(getAppointments());
                setEdit(null);
              }}
            >
              Salvar alterações
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>

      <Dialog open={onlineSlotsOpen} onClose={() => setOnlineSlotsOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Horários disponíveis para agendamento online</DialogTitle>
        <DialogContent sx={{ pt: "12px!important", display: "grid", gap: 2 }}>
          <Alert severity="info">
            A equipe interna continua vendo todos os horários livres. Aqui você escolhe somente os horários que poderão aparecer para o paciente no agendamento online.
          </Alert>

          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Switch
              checked={onlineSettings.enabled}
              onChange={(event) =>
                setOnlineSettings((current) => ({ ...current, enabled: event.target.checked }))
              }
            />
            <Typography sx={{ fontWeight: 800 }}>
              Agendamento online {onlineSettings.enabled ? "ativo" : "desativado"}
            </Typography>
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
            <TextField
              select
              label="Profissional"
              value={onlineDoctorId}
              onChange={(event) => {
                const nextId = event.target.value;
                setOnlineDoctorId(nextId);
                const doctor = backendDoctors.find((item) => item.id === nextId);
                setConsultationValueInput(
                  doctor?.consultationValue != null ? String(doctor.consultationValue) : "",
                );
              }}
              disabled={onlineSettingsLoading}
            >
              {backendDoctors.map((doctor) => (
                <MenuItem key={doctor.id} value={doctor.id}>
                  {"Dr(a). " + doctor.user.firstName + " " + doctor.user.lastName}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Dia da semana"
              value={String(onlineDay)}
              onChange={(event) => setOnlineDay(Number(event.target.value))}
              disabled={onlineSettingsLoading}
            >
              {onlineDays.map((day) => (
                <MenuItem key={day.value} value={String(day.value)}>{day.label}</MenuItem>
              ))}
            </TextField>
          </Box>

          <TextField
            label="Valor da consulta deste profissional (R$)"
            placeholder="Ex.: 250"
            type="number"
            value={consultationValueInput}
            onChange={(event) => setConsultationValueInput(event.target.value)}
            disabled={onlineSettingsLoading || !onlineDoctorId}
            helperText="Usado na mensagem automática de confirmação enviada ao paciente."
            slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
          />

          <Box>
            <Typography sx={{ fontWeight: 900, mb: 1 }}>
              Selecione os horários que o paciente poderá escolher
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {onlineTimeOptions.map((time) => {
                const selected = selectedOnlineTimes.includes(time);
                return (
                  <Chip
                    key={time}
                    clickable
                    label={time}
                    color={selected ? "primary" : "default"}
                    variant={selected ? "filled" : "outlined"}
                    onClick={() => toggleOnlineTime(time)}
                  />
                );
              })}
            </Box>
          </Box>

          {!onlineDoctorId ? (
            <Alert severity="warning">Nenhum profissional cadastrado foi encontrado.</Alert>
          ) : selectedOnlineTimes.length === 0 ? (
            <Alert severity="warning">
              Nenhum horário foi liberado para este profissional neste dia. O paciente não verá horários online neste dia.
            </Alert>
          ) : (
            <Alert severity="success">
              {selectedOnlineTimes.length} horário(s) liberado(s) para este profissional neste dia.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOnlineSlotsOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={onlineSettingsLoading || onlineSettingsSaving || !onlineDoctorId}
            onClick={() => void saveOnlineSlots()}
          >
            {onlineSettingsSaving ? "Salvando..." : "Salvar horários online"}
          </Button>
        </DialogActions>
      </Dialog>

      <AgendaAvailabilitySettingsDialog
        open={availabilitySettingsOpen}
        onClose={() => {
          setAvailabilitySettingsOpen(false);
          void refreshAgendaConfiguration().catch(() => undefined);
        }}
        onChanged={(doctorId) => {
          void refreshAgendaConfiguration().catch(() => undefined);
          const doctor = backendDoctors.find((item) => item.id === doctorId);
          if (doctor) setProfessional(backendDoctorDisplayName(doctor));
        }}
        doctors={backendDoctors}
      />

      <SmartSchedulingSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </Box>
  );
}
