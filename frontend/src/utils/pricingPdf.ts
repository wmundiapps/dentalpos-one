import type { QuoteResult, PriceSettings } from "../services/PricingApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const METHOD: Record<string, string> = { CARTAO: "Cartão de crédito", PIX: "PIX", DINHEIRO: "Dinheiro em espécie", BOLETO: "Boleto" };

// Orçamento em PDF gerado no navegador. Não mostra custo nem margem (informação interna).
export async function buildQuotePdf(q: QuoteResult, o: { patientName: string; clinicName: string; settings: PriceSettings; notes?: string; number?: string }) {
  const [{ jsPDF }, at] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = at.default;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), m = 40;
  doc.setFillColor(21, 101, 192); doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text(o.clinicName || "Clínica odontológica", m, 36);
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.text("Orçamento de tratamento odontológico", m, 54);
  doc.setFontSize(9); doc.text(`Emitido em ${new Date().toLocaleDateString("pt-BR")}${o.number ? ` • Nº ${o.number}` : ""}`, W - m, 40, { align: "right" });
  doc.setTextColor(30, 41, 59); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("Paciente", m, 100);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(o.patientName, m, 116);
  autoTable(doc, {
    startY: 135, head: [["Procedimento", "Qtd", "Valor unit.", "Total"]],
    body: q.items.map((i) => [`${i.name}\n${i.specialty} • ${i.unit}`, String(i.qty), brl(i.unitPrice), brl(i.total)]),
    styles: { fontSize: 9, cellPadding: 5 }, headStyles: { fillColor: [21, 101, 192] }, columnStyles: { 1: { halign: "center" }, 2: { halign: "right" }, 3: { halign: "right" } },
    margin: { left: m, right: m },
  });
  let y = ((doc as any).lastAutoTable?.finalY || 300) + 22;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(`Total: ${brl(q.total)}`, W - m, y, { align: "right" });
  y += 22; doc.setFontSize(10); doc.text("Forma de pagamento", m, y);
  doc.setFont("helvetica", "normal"); y += 15;
  const pay = q.method === "PIX" || q.method === "DINHEIRO" ? `${METHOD[q.method]}: ${brl(q.total)} à vista.`
    : q.installments <= 1 ? `${METHOD[q.method]}: ${brl(q.total)} à vista.`
    : q.interest ? `${METHOD[q.method]}: ${q.installments}x de ${brl(q.installment)} com juros (total ${brl(q.totalPaid)}).`
    : `${METHOD[q.method]}: ${q.installments}x de ${brl(q.installment)} sem juros.`;
  doc.text(pay, m, y);
  y += 22;
  const lines = [`Validade deste orçamento: ${o.settings.validityDays} dias.`, o.settings.notes, o.notes || ""].filter(Boolean);
  doc.setFontSize(9); doc.setTextColor(100, 116, 139);
  for (const l of lines) { const w = doc.splitTextToSize(l, W - m * 2) as string[]; doc.text(w, m, y); y += w.length * 12 + 4; }
  doc.save(`orcamento-${o.patientName.normalize("NFD").replace(/[^\w ]+/g, "").trim().replace(/\s+/g, "-") || "paciente"}.pdf`);
}
