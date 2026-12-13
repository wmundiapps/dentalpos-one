import CashbacksmartButton from "../components/CashbacksmartButton";
import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import ProcedurePicker from "../components/ProcedurePicker";
import {
  createPublicBooking,
  loadPublicAvailability,
  loadPublicBookingConfig,
  type PublicBookingConfig,
} from "../services/PublicBookingApi";

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const weekdayOf = (dateISO: string) => new Date(`${dateISO}T12:00:00`).getDay();

// Próxima data (a partir de hoje) em que o profissional atende.
const nextWorkDate = (workDays: number[] | undefined, fromISO: string) => {
  if (!workDays?.length) return fromISO;
  const date = new Date(`${fromISO}T12:00:00`);
  for (let i = 0; i < 14; i++) {
    if (workDays.includes(date.getDay())) break;
    date.setDate(date.getDate() + 1);
  }
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const daysLabel = (workDays: number[]) => {
  const names = workDays.map((day) => WEEKDAYS[day]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0] || "";
};

const DEFAULT_BOOKING_CLINIC_ID = (import.meta.env.VITE_PUBLIC_BOOKING_CLINIC_ID as string | undefined) || "cmu2rt54z0001nta95jn2544c";

export default function PublicBooking() {
  // Link curto /agendar usa a clínica padrão (Clínica Ravel); o link antigo com ?clinicId= continua valendo.
  const clinicId = new URLSearchParams(window.location.search).get("clinicId") || DEFAULT_BOOKING_CLINIC_ID;
  const [config, setConfig] = useState<PublicBookingConfig | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    patientPhone: "",
    doctorId: "",
    procedure: "Consulta inicial / avaliação",
    dateISO: today(),
    time: "",
    durationMinutes: 30,
  });

  useEffect(() => {
    if (!clinicId) {
      setError("Link de agendamento inválido. Solicite um novo link à clínica.");
      setLoading(false);
      return;
    }
    loadPublicBookingConfig(clinicId)
      .then((data) => {
        setConfig(data);
        const first = data.doctors[0];
        if (first) setForm((current) => ({ ...current, doctorId: first.id, dateISO: nextWorkDate(first.workDays, current.dateISO) }));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Não foi possível abrir o agendamento."))
      .finally(() => setLoading(false));
  }, [clinicId]);

  const selectedDoctor = config?.doctors.find((doctor) => doctor.id === form.doctorId);
  const workDays = selectedDoctor?.workDays || [];
  const notWorkingDay = Boolean(form.dateISO && workDays.length && !workDays.includes(weekdayOf(form.dateISO)));

  useEffect(() => {
    if (!clinicId || !form.doctorId || !form.dateISO || notWorkingDay) {
      setSlots([]);
      setForm((current) => (current.time ? { ...current, time: "" } : current));
      return;
    }
    setLoadingSlots(true);
    setError("");
    loadPublicAvailability({
      clinicId,
      doctorId: form.doctorId,
      dateISO: form.dateISO,
      durationMinutes: form.durationMinutes,
    })
      .then((available) => {
        setSlots(available);
        setForm((current) => ({ ...current, time: available.includes(current.time) ? current.time : available[0] || "" }));
      })
      .catch((err) => {
        setSlots([]);
        setError(err instanceof Error ? err.message : "Não foi possível consultar os horários.");
      })
      .finally(() => setLoadingSlots(false));
  }, [clinicId, form.doctorId, form.dateISO, form.durationMinutes, notWorkingDay]);

  const save = async () => {
    if (
      !form.fullName.trim() ||
      form.patientPhone.replace(/\D/g, "").length < 10 ||
      !form.doctorId ||
      !form.time
    ) {
      setError("Preencha o nome, o WhatsApp com DDD, o profissional e o horário.");
      return;
    }

    setError("");
    try {
      await createPublicBooking({
        clinicId,
        ...form,
        reminderChannel: "WHATSAPP",
      });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível registrar o agendamento.");
    }
  };

  if (loading) {
    return <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  }

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f6f8fb", display: "grid", placeItems: "center", p: 2 }}>
      <Paper sx={{ maxWidth: 820, width: "100%", p: { xs: 3, md: 5 }, borderRadius: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 900 }}>
          {config?.clinic.name || "CompletoDonto"} • Agendamento online
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 1 }}>
          Escolha um dos horários disponibilizados pela clínica.
        </Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mb: 3 }}>
          Se este WhatsApp já estiver cadastrado, o agendamento será vinculado automaticamente ao cadastro existente.
        </Typography>

        {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}

        {sent ? (
          <Alert
            severity="success"
            action={<Button onClick={() => setSent(false)}>Novo agendamento</Button>}
          >
            Consulta agendada! Enviamos a confirmação para o seu WhatsApp. Se não chegar em alguns minutos, confira o número informado ou fale com a clínica.
          </Alert>
        ) : null}
        {sent && config?.clinic.whatsapp ? (
          <Box sx={{ mt: 2 }}>
            <Button
              fullWidth
              size="large"
              variant="contained"
              color="success"
              component="a"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/${config.clinic.whatsapp.length <= 11 ? `55${config.clinic.whatsapp}` : config.clinic.whatsapp}?text=${encodeURIComponent(
                `Olá! Sou ${form.fullName.trim()} e agendei pelo site: ${selectedDoctor?.name || "consulta"}, dia ${form.dateISO.split("-").reverse().join("/")} às ${form.time}. Quero confirmar minha consulta.`,
              )}`}
            >
              Confirmar pelo WhatsApp
            </Button>
          </Box>
        ) : null}
        {sent ? (
          <Box sx={{ mt: 2 }}><CashbacksmartButton audience="paciente" /></Box>
        ) : (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
            <TextField
              required
              label="Nome completo"
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
            />
            <TextField
              required
              label="WhatsApp com DDD"
              placeholder="(11) 91234-5678"
              value={form.patientPhone}
              onChange={(event) => setForm({ ...form, patientPhone: event.target.value })}
            />
            <TextField
              select
              label="Profissional"
              value={form.doctorId}
              onChange={(event) => {
                const doctor = config?.doctors.find((item) => item.id === event.target.value);
                setForm({ ...form, doctorId: event.target.value, dateISO: nextWorkDate(doctor?.workDays, form.dateISO) });
              }}
            >
              {(config?.doctors || []).map((doctor) => (
                <MenuItem key={doctor.id} value={doctor.id}>
                  {doctor.name}{doctor.specialty ? ` • ${doctor.specialty}` : ""}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              type="date"
              label="Data da consulta"
              value={form.dateISO}
              onChange={(event) => setForm({ ...form, dateISO: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
            />
            <TextField
              select
              label={loadingSlots ? "Consultando horários..." : "Horário disponível"}
              value={form.time}
              disabled={loadingSlots || slots.length === 0}
              onChange={(event) => setForm({ ...form, time: event.target.value })}
            >
              {slots.map((slot) => <MenuItem key={slot} value={slot}>{slot}</MenuItem>)}
            </TextField>
            <Box sx={{ gridColumn: { md: "1/-1" } }}>
              <ProcedurePicker
                value={form.procedure}
                onChange={(name) => setForm({ ...form, procedure: name })}
              />
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gridColumn: { md: "1/-1" } }}>
              <Button
                fullWidth
                size="large"
                variant="contained"
                startIcon={<EventAvailableIcon />}
                disabled={!form.time || loadingSlots}
                onClick={save}
              >
                Solicitar agendamento
              </Button>
            </Box>
            {notWorkingDay ? (
              <Alert severity="warning" sx={{ gridColumn: { md: "1/-1" } }}>
                {selectedDoctor?.name} não atende neste dia. Atende {daysLabel(workDays)}. Escolha outra data.
              </Alert>
            ) : !loadingSlots && slots.length === 0 && form.doctorId ? (
              <Alert severity="info" sx={{ gridColumn: { md: "1/-1" } }}>
                Não há horário online disponível nessa data. Escolha outra data.
              </Alert>
            ) : null}
            {config && config.doctors.length === 0 ? (
              <Alert severity="info" sx={{ gridColumn: { md: "1/-1" } }}>
                No momento não há horários disponíveis para agendamento online. Entre em contato com a clínica.
              </Alert>
            ) : null}
          </Box>
        )}
      </Paper>
    </Box>
  );
}
