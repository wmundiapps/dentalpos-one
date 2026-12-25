const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, { method, headers: headers(body !== undefined), body: body !== undefined ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}

export interface AcademicCourse { id: string; name: string; category: string; workloadHours: number | null; price: number; maxInstallments: number; description: string | null; isActive: boolean; publicSale?: boolean; headline?: string | null; bannerUrl?: string | null; checkoutUrl?: string | null; accessUrl?: string | null }
export interface AcademicInstallment { id: string; number: number; amount: number; dueDate: string; status: "PENDING" | "PAID" | "CANCELLED"; paidAt?: string | null; hasBoleto: boolean; bankSlipUrl?: string | null }
export interface AcademicEnrollment {
  id: string; courseId: string; courseName: string; workloadHours: number | null; cohort: string | null; studentName: string; cpf: string; rg: string | null; email: string | null; phone: string | null;
  birthDate: string | null; address: string | null; city: string | null; state: string | null; grossAmount: number; discountAmount: number; totalAmount: number; entryAmount: number;
  installmentsCount: number; paymentMethod: string; status: string; notes: string | null; createdAt: string; installments: AcademicInstallment[];
}
export interface BoletoIssue { boletos: Array<{ number: number; amount: number; dueDate: string; bankSlipUrl: string | null; error?: string }>; pdfBase64: string | null; studentName: string }

export interface AcademicDoc { id: string; kind: string; name: string; mime: string; createdAt: string }

export const AcademicApi = {
  courses: () => call<AcademicCourse[]>("/academic/courses"),
  courseSeller: () => call<{ own: boolean; percent: number; walletId: string; approved: boolean }>("/academic/course-seller"),
  saveCourseSeller: (walletId: string) => call<{ own: boolean; percent: number; walletId: string; approved: boolean }>("/academic/course-seller", "PUT", { walletId, ack: true }),
  saveCourse: (id: string | null, data: Partial<AcademicCourse>) => call<AcademicCourse>(id ? `/academic/courses/${id}` : "/academic/courses", id ? "PUT" : "POST", data),
  enrollments: () => call<AcademicEnrollment[]>("/academic/enrollments"),
  enroll: (data: Record<string, unknown>) => call<AcademicEnrollment>("/academic/enrollments", "POST", data),
  updateStudent: (id: string, data: Record<string, unknown>) => call<{ ok: boolean }>(`/academic/enrollments/${id}`, "PUT", data),
  docs: (id: string) => call<AcademicDoc[]>(`/academic/enrollments/${id}/docs`),
  addDoc: (id: string, name: string, dataUrl: string) => call<AcademicDoc>(`/academic/enrollments/${id}/docs`, "POST", { name, dataUrl }),
  getDoc: (id: string, docId: string) => call<{ name: string; mime: string; dataUrl: string }>(`/academic/enrollments/${id}/docs/${docId}`),
  deleteDoc: (id: string, docId: string) => call<{ ok: boolean }>(`/academic/enrollments/${id}/docs/${docId}`, "DELETE"),
  cancel: (id: string, reason: string) => call<{ ok: boolean }>(`/academic/enrollments/${id}/cancel`, "POST", { reason }),
  settleInstallment: (id: string, instId: string, data: { paymentMethod: string; paidAt: string; paymentReceipt?: string; note?: string; name?: string; dataUrl?: string }) => call<{ ok: boolean }>(`/academic/enrollments/${id}/installments/${instId}/settle`, "POST", data),
  boletos: (id: string) => call<BoletoIssue>(`/academic/enrollments/${id}/boletos`, "POST", {}),
};
