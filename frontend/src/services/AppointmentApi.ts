const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export interface BackendDoctor {
  id: string;
  specialty?: string;
  consultationValue?: number | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
  };
}

export type ReminderChannel = "WHATSAPP" | "SMS" | "TELEGRAM" | "EMAIL" | "VOICE" | "MANUAL" | "TODOS";

export type ReminderSelection = {
  onBooking: boolean;
  oneDayBefore: boolean;
  onDay: boolean;
};

export interface BackendAppointmentReminder {
  id: string;
  type: string;
  channel: ReminderChannel;
  scheduledFor: string;
  status: string;
  sentAt?: string | null;
}

export interface BackendAppointmentHistory {
  id: string;
  action: string;
  requestedBy?: string | null;
  reason?: string | null;
  previousScheduledAt?: string | null;
  newScheduledAt?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  createdAt: string;
}

export interface BackendAppointment {
  id: string;
  patientId: string;
  doctorId: string;
  procedure: string;
  nextProcedure?: string | null;
  room?: string | null;
  assistantId?: string | null;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  confirmation?: string | null;
  confirmChannel?: string | null;
  history?: BackendAppointmentHistory[];
  reminders?: BackendAppointmentReminder[];
  patient?: {
    id: string;
    fullName: string;
    phone: string;
  };
  doctor?: BackendDoctor;
}

function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return {
    Authorization: `Bearer ${token}`,
    ...(clinicId ? { "X-Clinic-ID": clinicId } : {}),
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

export async function loadBackendDoctors(): Promise<BackendDoctor[]> {
  const response = await fetch(`${API}/doctors`, { headers: headers() });
  if (!response.ok) throw new Error(`Erro HTTP ${response.status}`);
  return response.json();
}

export async function updateDoctorConsultationValue(
  doctorId: string,
  consultationValue: number | null,
): Promise<BackendDoctor> {
  const response = await fetch(`${API}/doctor/${encodeURIComponent(doctorId)}`, {
    method: "PUT",
    headers: headers(true),
    body: JSON.stringify({ consultationValue }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
  return response.json();
}

export async function loadBackendAppointments(): Promise<BackendAppointment[]> {
  const response = await fetch(`${API}/appointments`, { headers: headers() });
  if (!response.ok) throw new Error(`Erro HTTP ${response.status}`);
  return response.json();
}

export async function loadBackendAvailability(input: {
  doctorId: string;
  dateISO: string;
  durationMinutes?: number;
  excludeAppointmentId?: string;
}): Promise<string[]> {
  const params = new URLSearchParams({
    doctorId: input.doctorId,
    date: input.dateISO,
    durationMinutes: String(input.durationMinutes || 30),
  });
  if (input.excludeAppointmentId) params.set("excludeAppointmentId", input.excludeAppointmentId);

  const response = await fetch(`${API}/appointments/availability?${params.toString()}`, {
    headers: headers(),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
  const body = await response.json();
  return body.slots || [];
}

export interface NextProcedureHint { evolutionId: string; nextProcedure: string; fromProcedure: string; professionalName: string; teeth: string[]; createdAt: string }
export async function loadNextProcedureHint(patientId: string): Promise<NextProcedureHint | null> {
  const response = await fetch(`${API}/patients/${encodeURIComponent(patientId)}/next-procedure`, { headers: headers() });
  if (!response.ok) return null;
  return ((await response.json()) as { hint: NextProcedureHint | null }).hint;
}

export async function createBackendAppointment(input: {
  evolutionId?: string;
  patientId: string;
  doctorId: string;
  procedure: string;
  nextProcedure?: string;
  room?: string;
  assistantId?: string;
  scheduledAt: string;
  durationMinutes?: number;
  reminderChannel?: ReminderChannel;
  reminders?: ReminderSelection;
  // Pendência financeira: "Agendar mesmo assim" e aviso de que a pendência foi mostrada e regularizada antes de agendar.
  scheduleAnyway?: boolean;
  holdWasShown?: boolean;
}) {
  const response = await fetch(`${API}/appointments`, {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.error || `Erro HTTP ${response.status}`), { code: body?.code as string | undefined });
  }

  return response.json() as Promise<BackendAppointment>;
}
export const isFinancialHold = (e: unknown) => (e as { code?: string } | null)?.code === "FINANCIAL_HOLD";
export async function updateBackendAppointment(id: string, input: {
  doctorId?: string;
  scheduledAt?: string;
  durationMinutes?: number;
  status?: string;
  procedure?: string;
  nextProcedure?: string;
  room?: string;
  reason: string;
  requestedBy?: string;
  reminderChannel?: ReminderChannel;
  reminders?: ReminderSelection;
}) {
  const response = await fetch(`${API}/appointment/${id}`, {
    method: "PUT",
    headers: headers(true),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }

  return response.json() as Promise<BackendAppointment>;
}

export type FlowAction = "ARRIVED" | "UNDO_ARRIVAL" | "PREPARE_ROOM" | "START" | "FINISH" | "ATTENDED" | "NO_SHOW";

export async function appointmentFlowAction(id: string, action: FlowAction) {
  const response = await fetch(`${API}/appointment/${id}/flow`, {
    method: "PUT",
    headers: headers(true),
    body: JSON.stringify({ action }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
  const done = await (response.json() as Promise<BackendAppointment>);
  // Atendimento finalizado ou comparecimento confirmado: pede para conferir se há financeiro lançado (ver UnbilledCheckHost).
  if (action === "FINISH" || action === "ATTENDED") {
    try { window.dispatchEvent(new CustomEvent("dentalpos-unbilled-check", { detail: { appointmentId: done.id, patientId: done.patientId, scheduledAt: done.scheduledAt } })); } catch { /* sem navegador */ }
  }
  return done;
}

export async function cancelBackendAppointment(id: string, reason: string, requestedBy = "PATIENT", unscheduled = false) {
  const response = await fetch(`${API}/appointment/${id}`, {
    method: "DELETE",
    headers: headers(true),
    body: JSON.stringify({ reason, requestedBy, unscheduled }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Erro HTTP ${response.status}`);
  }
}
