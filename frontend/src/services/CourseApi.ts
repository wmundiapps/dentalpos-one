// Marketplace de cursos (item 12 do playbook de reaproveitar, wmundiapps/ifaco).
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

function authHeaders(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}

async function call<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const json = init.body !== undefined;
  const headers = init.auth === false ? (json ? { "Content-Type": "application/json" } : undefined) : authHeaders(json);
  const r = await fetch(`${API}${path}`, { method: init.method || "GET", headers, body: json ? JSON.stringify(init.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}

export interface Course {
  id: string; title: string; description: string; priceAmount: number | string; status: string;
  rejectionReason?: string | null; instructorUserId: string; createdAt: string;
  reviewCount?: number; publicRating?: number | null;
}
export interface CourseLesson { id: string; title: string; youtubeId: string; order: number }
export interface CourseDetail extends Course { lessons: CourseLesson[] }
export interface BuyResult { enrollmentId: string; invoiceUrl?: string; pixQrCode?: string; pixCopyPaste?: string }
export interface Certificate { code: string; studentName: string; courseTitle: string; issuedAt: string }

export const createCourse = (body: { title: string; description: string; priceAmount: number; lessons: { title: string; url: string }[] }) =>
  call<Course>("/courses", { method: "POST", body });
export const myCourses = () => call<Course[]>("/courses/mine");
export interface MyEnrollment { id: string; courseId: string; courseTitle: string; status: string; watchedAt: string | null; alreadyReviewed: boolean; certificateIssuedAt: string | null; refundableUntil: string | null; lessons: CourseLesson[] }
export const myEnrollments = () => call<MyEnrollment[]>("/courses/enrollments/mine");
export const catalog = () => call<Course[]>("/courses/catalog");
export const courseDetail = (id: string) => call<CourseDetail>(`/courses/${id}`);
export const buyCourse = (id: string, method: "PIX" | "BOLETO" | "CARTAO") => call<BuyResult>(`/courses/${id}/buy`, { method: "POST", body: { method } });
export const refundEnrollment = (enrollmentId: string) => call(`/courses/enrollments/${enrollmentId}/refund`, { method: "POST", body: {} });
export const markWatched = (enrollmentId: string) => call(`/courses/enrollments/${enrollmentId}/watched`, { method: "POST", body: {} });
export const reviewCourse = (enrollmentId: string, rating: number, comment?: string) =>
  call(`/courses/enrollments/${enrollmentId}/review`, { method: "POST", body: { rating, comment } });
export const issueCertificate = (enrollmentId: string) => call<Certificate>(`/courses/enrollments/${enrollmentId}/certificate`, { method: "POST", body: {} });
export const certificatePublic = (code: string) => call<Certificate>(`/public/certificado/${code}`, { auth: false });
export const savePayoutInfo = (pixKey: string, pixKeyType: string) => call("/courses/instructor/payout-info", { method: "PUT", body: { pixKey, pixKeyType } });

export const pendingReview = () => call<Course[]>("/staff/courses/pending");
export const decideCourse = (id: string, approve: boolean, reason?: string) => call<Course>(`/staff/courses/${id}/decision`, { method: "POST", body: { approve, reason } });

export const brl = (n: number | string) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
