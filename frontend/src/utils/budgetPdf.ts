import type { BackendPatient } from "../services/PatientApi";
import type { TreatmentPlanItem } from "../services/TreatmentPlanApi";
import type { BudgetRow } from "../services/BudgetApi";
import type { DentalChartEntry } from "../types/dentalChart";
import { money } from "./money";
import { TREATMENT_PHASES, phaseOf, type PhaseNotes } from "./treatmentPhases";
import { RECOMMENDATION_NOTICE, scopeTitle, type BudgetOptionsMeta } from "./budgetScope";

export interface BudgetPdfInput {
  budget: BudgetRow & { entryAmount?: number; paymentMethod?: string; discountPercent?: number; validUntil?: string; optionsJson?: unknown };
  patient?: BackendPatient;
  items: TreatmentPlanItem[];
  clinicName: string;
  professionalName: string;
  // Odontograma do paciente desenhado no PDF (cada dente colorido pela condição).
  odontogram?: { entries: DentalChartEntry[]; colors: Record<string, string> };
}

type Planning = Record<string, unknown>;
const txt = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

const safeName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "paciente";

// Gera o PDF do orçamento no navegador (sem enviar dados do paciente para fora).
export async function buildBudgetPdf(input: BudgetPdfInput): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = autoTableModule.default;
  const { budget: b, patient, items, clinicName, professionalName } = input;

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const brand: [number, number, number] = [21, 101, 192];

  // Cabeçalho
  doc.setFillColor(...brand);
  doc.rect(0, 0, pageW, 70, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(clinicName || "Clínica odontológica", margin, 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Orçamento de tratamento odontológico", margin, 54);
  doc.setFontSize(9);
  doc.text(`Nº ${b.id.slice(-6).toUpperCase()}`, pageW - margin, 36, { align: "right" });
  doc.text(`Emitido em ${new Date().toLocaleDateString("pt-BR")}`, pageW - margin, 52, { align: "right" });

  // Paciente
  doc.setTextColor(30, 41, 59);
  let y = 100;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Paciente", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  y += 16;
  doc.text(patient?.fullName || b.patient?.fullName || "Paciente", margin, y);
  const contact = [patient?.cpf ? `CPF ${patient.cpf}` : "", patient?.phone ? `Tel. ${patient.phone}` : ""].filter(Boolean).join("   ");
  if (contact) { y += 14; doc.setTextColor(100, 116, 139); doc.text(contact, margin, y); doc.setTextColor(30, 41, 59); }

  // Odontograma desenhado (vetorial, adulto): 5 faces por dente, cor pela condição do achado.
  if (input.odontogram) {
    const { entries, colors } = input.odontogram;
    const active = entries.filter((e) => e.status === "ACTIVE" && e.dentition === "ADULT");
    const upperT = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
    const lowerT = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
    const pitch = (pageW - margin * 2) / 16;
    const box = 18;
    const colorOf = (list: DentalChartEntry[], s: string | null) => {
      const hit = list.find((e) => (s ? e.surface === s : !e.surface) && colors[e.findingCode]) || (s ? list.find((e) => !e.surface && colors[e.findingCode]) : undefined);
      return hit ? colors[hit.findingCode] : undefined;
    };
    y += 28;
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(30, 41, 59);
    doc.text("Odontograma", margin, y);
    const used = new Map<string, string>();
    const drawRow = (teeth: number[], top: number) => {
      teeth.forEach((t, i) => {
        const list = active.filter((e) => e.tooth === t);
        const x = margin + i * pitch + (pitch - box) / 2;
        const u = box / 3;
        const faces: Array<[string, number, number]> = [["V", 1, 0], ["M", 0, 1], ["O", 1, 1], ["D", 2, 1], ["L", 1, 2]];
        faces.forEach(([s, cx, cy]) => {
          const c = colorOf(list, s);
          if (c) { const [r, g, b2] = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; doc.setFillColor(r, g, b2); used.set(c, "") ; } else doc.setFillColor(255, 255, 255);
          doc.setDrawColor(100, 116, 139); doc.setLineWidth(0.4);
          doc.rect(x + cx * u, top + cy * u, u, u, "FD");
        });
        doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(71, 85, 105);
        doc.text(String(t), x + box / 2, top + box + 8, { align: "center" });
      });
    };
    drawRow(upperT, y + 10);
    drawRow(lowerT, y + 10 + box + 18);
    // Legenda: só as condições que aparecem neste paciente.
    const legendItems = new Map<string, string>();
    active.forEach((e) => { if (colors[e.findingCode]) legendItems.set(e.findingCode, e.findingLabel); });
    let lx = margin; const ly = y + 10 + (box + 18) * 2 + 4;
    doc.setFontSize(8);
    legendItems.forEach((label, code) => {
      const c = colors[code];
      const w = doc.getTextWidth(label) + 20;
      if (lx + w > pageW - margin) return;
      doc.setFillColor(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));
      doc.rect(lx, ly - 6, 8, 8, "F");
      doc.setTextColor(71, 85, 105); doc.text(label, lx + 11, ly + 1);
      lx += w + 6;
    });
    y = ly + 8 - 22;
    doc.setTextColor(30, 41, 59);
  }

  // Procedimentos agrupados por fase do tratamento (cada fase com cor, observação e subtotal).
  const metaPhase = ((b.optionsJson || {}) as { phaseNotes?: PhaseNotes }).phaseNotes || {};
  const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const valueOf = (i: TreatmentPlanItem) => Number(((i.planningData || {}) as Planning).unitValue || 0);
  const gross = items.reduce((s, i) => s + valueOf(i), 0);
  const order = [...TREATMENT_PHASES.map((p) => p.id)];
  const groups = new Map<string, { phase: ReturnType<typeof phaseOf>; list: TreatmentPlanItem[] }>();
  items.forEach((i) => {
    const ph = phaseOf(((i.planningData || {}) as Planning).phase);
    if (!groups.has(ph.id)) groups.set(ph.id, { phase: ph, list: [] });
    groups.get(ph.id)!.list.push(i);
  });
  const sorted = [...groups.values()].sort((a, c) => (order.indexOf(a.phase.id) + 99) % 99 - (order.indexOf(c.phase.id) + 99) % 99);
  const body: Array<Array<unknown>> = [];
  const phaseRows: Record<number, [number, number, number]> = {};
  sorted.forEach((g, idx) => {
    phaseRows[body.length] = hex(g.phase.color);
    body.push([{ content: `${idx + 1}. ${g.phase.title}`, colSpan: 2, styles: { fontStyle: "bold", textColor: 255 } }, { content: money(g.list.reduce((s, i) => s + valueOf(i), 0)), styles: { fontStyle: "bold", halign: "right", textColor: 255 } }]);
    const note = metaPhase[g.phase.id];
    if (note) body.push([{ content: note, colSpan: 3, styles: { fontStyle: "italic", textColor: [71, 85, 105], fillColor: [248, 250, 252] } }]);
    g.list.forEach((i) => {
      const pd = (i.planningData || {}) as Planning;
      const where = [i.tooth ? `Dente ${i.tooth}` : "", txt(pd.region)].filter(Boolean).join(" - ");
      body.push([i.procedure, where, money(valueOf(i))]);
    });
  });
  autoTable(doc, {
    startY: y + 22,
    head: [["Procedimento", "Dente / região", "Valor"]],
    body: (body.length ? body : [[b.description, "", money(b.totalAmount)]]) as never,
    theme: "striped",
    headStyles: { fillColor: brand, textColor: 255 },
    styles: { fontSize: 10, cellPadding: 6 },
    columnStyles: { 2: { halign: "right", cellWidth: 90 } },
    margin: { left: margin, right: margin },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 2) data.cell.styles.halign = "right";
      const c = data.section === "body" ? phaseRows[data.row.index] : undefined;
      if (c) data.cell.styles.fillColor = c;
    },
  });
  const rows = body;

  // Condições de pagamento
  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 60;
  const discount = Number(b.discountPercent || 0);
  const entry = Number(b.entryAmount || 0);
  const summary: Array<[string, string]> = [];
  if (rows.length && gross > 0 && Math.abs(gross - b.totalAmount) > 0.009) summary.push(["Subtotal", money(gross)]);
  if (discount > 0) summary.push([`Desconto (${discount.toLocaleString("pt-BR")}%)`, `- ${money(Math.max(0, gross - b.totalAmount))}`]);
  summary.push(["Total do orçamento", money(b.totalAmount)]);
  if (entry > 0) summary.push(["Entrada", money(entry)]);
  summary.push([entry > 0 ? "Saldo" : "Pagamento", `${b.installments}x de ${money(b.installmentValue)}${b.paymentMethod ? ` - ${b.paymentMethod}` : ""}`]);

  autoTable(doc, {
    startY: lastY + 16,
    body: summary,
    theme: "plain",
    styles: { fontSize: 10.5, cellPadding: 4 },
    columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" } },
    tableWidth: 300,
    margin: { left: pageW - margin - 300, right: margin },
    didParseCell: (data) => {
      if (data.row.index === summary.findIndex((s) => s[0] === "Total do orçamento")) {
        data.cell.styles.fontSize = 13;
        data.cell.styles.textColor = brand;
      }
    },
  });

  // Opções apresentadas ao paciente e ciência de plano diferente do recomendado.
  const meta = (b.optionsJson || {}) as BudgetOptionsMeta;
  let after = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? lastY + 80;
  if (meta.alternatives && meta.alternatives.length > 1) {
    autoTable(doc, {
      startY: after + 18,
      head: [["Opções de tratamento apresentadas", "Procedimentos", "Valor"]],
      body: meta.alternatives.map((a) => [`${a.title}${a.scope === "FULL" ? " (recomendado)" : ""}${a.scope === meta.scope ? "  < escolhido" : ""}`, String(a.count), money(a.total)]),
      theme: "grid",
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      styles: { fontSize: 9.5, cellPadding: 5 },
      columnStyles: { 1: { halign: "center", cellWidth: 80 }, 2: { halign: "right", cellWidth: 90 } },
      margin: { left: margin, right: margin },
    });
    after = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? after + 60;
  }
  if (meta.scope && meta.scope !== "FULL") {
    if (after > pageH - 220) { doc.addPage(); after = 40; }
    doc.setFontSize(9.5);
    doc.setTextColor(146, 64, 14);
    doc.setFont("helvetica", "bold");
    doc.text(`Plano escolhido: ${scopeTitle(meta.scope)}`, margin, after + 22);
    doc.setFont("helvetica", "normal");
    const warn = doc.splitTextToSize(RECOMMENDATION_NOTICE, pageW - margin * 2);
    doc.text(warn, margin, after + 36);
    after += 36 + warn.length * 12;
    doc.setTextColor(71, 85, 105);
  }

  // Rodapé: validade, observações e assinatura
  let fy = after + 28;
  if (fy > pageH - 150) { doc.addPage(); fy = 60; }
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const notes = [
    b.validUntil ? `Orçamento válido até ${date(b.validUntil)}.` : "",
    "Os valores e prazos podem ser revistos caso o plano de tratamento seja alterado após a avaliação clínica.",
    "A aprovação deste orçamento não substitui o contrato de prestação de serviços odontológicos.",
  ].filter(Boolean);
  doc.text(doc.splitTextToSize(notes.join("\n"), pageW - margin * 2), margin, fy);
  fy += notes.length * 14 + 50;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, fy, margin + 220, fy);
  doc.line(pageW - margin - 220, fy, pageW - margin, fy);
  doc.setTextColor(30, 41, 59);
  doc.text(professionalName || "Profissional responsável", margin, fy + 14);
  doc.text("De acordo (paciente)", pageW - margin - 220, fy + 14);

  const fileName = `orcamento-${safeName(patient?.fullName || b.patient?.fullName || "paciente")}-${b.id.slice(-6)}.pdf`;
  return { blob: doc.output("blob"), fileName };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Celular: abre a folha de compartilhamento (WhatsApp etc.) com o arquivo. Computador: baixa o PDF.
export async function sharePdf(blob: Blob, fileName: string, title: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], fileName, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return "shared";
    }
  }
  downloadBlob(blob, fileName);
  return "downloaded";
}

export function printPdf(blob: Blob, preOpened: Window | null) {
  const url = URL.createObjectURL(blob);
  if (preOpened) {
    preOpened.location.href = url;
    // O visualizador de PDF do navegador já oferece o botão de imprimir; tenta abrir direto.
    preOpened.addEventListener("load", () => { try { preOpened.print(); } catch { /* usa o botão do visualizador */ } });
  } else {
    window.open(url, "_blank");
  }
  setTimeout(() => URL.revokeObjectURL(url), 300000);
}
