// Abre a conversa do WhatsApp do paciente com um toque (número brasileiro, com ou sem DDI).
export function whatsappUrl(phone?: string | null, text?: string): string {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length < 10) return "";
  if (!(d.startsWith("55") && d.length >= 12)) d = `55${d}`;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
