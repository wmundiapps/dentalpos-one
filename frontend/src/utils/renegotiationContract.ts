import { loadBrandKit } from "../services/BrandKitApi";
import { KIT_CSS, footer, letterhead } from "./brandKit/templates";
import type { BackendPatient } from "../services/PatientApi";

export interface DebtLine { id: string; description: string; installment?: number | null; installments?: number | null; amount: number; dueDate: string }
export interface Terms {
  contractDate: string; // data-base do contrato (encargos são calculados até ela)
  chargesDate: string; // multa e juros dos atrasados são calculados até esta data (calendário)
  withCharges: boolean; finePercent: number; monthlyInterestPercent: number; // encargos dos débitos vencidos, até a data do contrato
  discount: number; // desconto em R$ (condicionado ao cumprimento do acordo)
  entry: number; entryDate: string; // entrada (0 = sem entrada)
  installments: number; firstDue: string; paymentMethod: string;
  lateFinePercent: number; lateInterestPercent: number; accelerateDays: number; // mora do acordo e vencimento antecipado
}
export interface Plan { principal: number; charges: number; discount: number; total: number; lines: Array<{ label: string; dueDate: string; amount: number }> }

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const cents = (v: number) => Math.round(v * 100) / 100;
export const todayKey = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const dmy = (ymd: string) => (ymd ? ymd.slice(0, 10).split("-").reverse().join("/") : "");
const dayOf = (iso: string) => (/T00:00:00(\.000)?Z$/.test(iso) ? iso.slice(0, 10) : new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }));
const maskCpf = (v?: string | null) => { const d = String(v || "").replace(/\D/g, ""); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : d; };
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const extenso = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${y}`; };

// Mesmo dia do mês nos meses seguintes (dia 31 vira o último dia do mês quando preciso).
export const dayOnly = dayOf;
export function addMonthsKeepDay(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return new Date(y, m - 1 + n, Math.min(d, last)).toLocaleDateString("sv-SE");
}

export function debtCharges(d: DebtLine, t: Terms): { days: number; fine: number; interest: number } {
  if (!t.withCharges) return { days: 0, fine: 0, interest: 0 };
  const due = new Date(`${dayOf(d.dueDate)}T12:00:00`).getTime();
  const days = Math.max(0, Math.floor((new Date(`${t.chargesDate || t.contractDate || todayKey()}T12:00:00`).getTime() - due) / 86400000));
  if (days <= 0) return { days: 0, fine: 0, interest: 0 };
  return { days, fine: cents(d.amount * t.finePercent / 100), interest: cents(d.amount * (t.monthlyInterestPercent / 100) * (days / 30)) };
}

export function buildPlan(debts: DebtLine[], t: Terms): Plan {
  const principal = cents(debts.reduce((s, d) => s + d.amount, 0));
  const charges = cents(debts.reduce((s, d) => { const c = debtCharges(d, t); return s + c.fine + c.interest; }, 0));
  const discount = Math.min(cents(Math.max(0, t.discount)), cents(principal + charges));
  const total = cents(principal + charges - discount);
  const entry = Math.min(cents(Math.max(0, t.entry)), total);
  const n = Math.max(1, Math.round(t.installments));
  const rest = cents(total - entry);
  const base = Math.floor((rest / n) * 100) / 100;
  const lines: Plan["lines"] = [];
  if (entry > 0) lines.push({ label: "Entrada", dueDate: t.entryDate, amount: entry });
  let acc = 0;
  for (let i = 1; i <= n && rest > 0; i++) {
    const amount = i === n ? cents(rest - acc) : base;
    acc = cents(acc + amount);
    lines.push({ label: `Parcela ${i}/${n}`, dueDate: addMonthsKeepDay(t.firstDue, i - 1), amount });
  }
  return { principal, charges, discount, total, lines };
}

// Contrato de confissão, renegociação e reparcelamento de débitos (modelo; recomenda-se revisão jurídica).
export async function printRenegotiationContract(patient: BackendPatient, debts: DebtLine[], t: Terms, plan: Plan, preOpened?: Window | null): Promise<boolean> {
  const w = preOpened || window.open("", "_blank", "width=900,height=1000");
  if (!w) return false;
  w.document.write('<p style="font-family:Arial;padding:40px">Preparando contrato…</p>');
  let head = "", foot = "", clinicName = "CREDORA", clinicCnpj = "", clinicAddr = "", clinicCity = "", rt = "";
  try {
    const r = await loadBrandKit();
    const c = r.clinic; const k = r.kit || {};
    const kc = { name: c.displayName || c.name, tagline: k.tagline || "", logo: c.logo || "", color: c.primaryColor || "#1565C0", rtName: k.rtName || "", rtCro: k.rtCro || "", cnpj: c.cnpj || "", phone: c.phone || "", whatsapp: k.whatsapp || "", email: c.email || "", address: c.address || "", city: [c.city, c.state].filter(Boolean).join(" – "), site: k.site || "", instagram: k.instagram || "", logoMm: k.logoWidthMm };
    clinicName = kc.name; clinicCnpj = kc.cnpj; clinicAddr = [kc.address, kc.city].filter(Boolean).join(" – "); clinicCity = c.city || ""; rt = kc.rtName;
    head = `<div class="bkit"><div style="--b:${esc(kc.color)}">${letterhead(kc)}</div></div>`;
    foot = `<div class="bkit rodape"><div style="--b:${esc(kc.color)}">${footer(kc)}</div></div>`;
  } catch { /* sem identidade: imprime sem timbre */ }

  const hoje = t.contractDate || todayKey();
  const addr = [patient.address, patient.city, patient.state, patient.zipCode ? `CEP ${patient.zipCode}` : ""].filter(Boolean).join(", ");
  const sorted = [...debts].sort((a, b) => dayOf(a.dueDate).localeCompare(dayOf(b.dueDate)));
  const debtRows = sorted.map((d) => { const c = debtCharges(d, t); return `<tr><td>${esc(d.description)}${d.installments && d.installments > 1 ? ` — parcela ${d.installment || 1}/${d.installments}` : ""}</td><td>${dmy(dayOf(d.dueDate))}</td><td class="n">${brl(d.amount)}</td>${t.withCharges ? `<td class="n">${c.days}</td><td class="n">${brl(c.fine + c.interest)}</td>` : ""}</tr>`; }).join("");
  const planRows = plan.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${dmy(l.dueDate)}</td><td class="n">${brl(l.amount)}</td></tr>`).join("");
  const nParc = plan.lines.filter((l) => l.label !== "Entrada").length;
  const temEntrada = plan.lines.some((l) => l.label === "Entrada");
  const place = clinicCity || "______________";
  const hasFuture = debts.some((d) => dayOf(d.dueDate) >= hoje);
  const hasPast = debts.some((d) => dayOf(d.dueDate) < hoje);
  const which = hasFuture && hasPast ? "em aberto (vencidas e vincendas)" : hasFuture ? "vincendas e ainda não pagas" : "vencidas e não pagas";

  const clauses: string[] = [];
  clauses.push(`<b>CLÁUSULA 1ª – DA CONFISSÃO DA DÍVIDA.</b> O(A) DEVEDOR(A) reconhece e confessa dever à CREDORA a importância principal de <b>${brl(plan.principal)}</b>, referente aos serviços odontológicos prestados e às parcelas ${which} relacionadas na tabela acima, cuja origem, existência e liquidez reconhece sem qualquer ressalva.`);
  clauses.push(`<b>CLÁUSULA 2ª – DO VALOR RENEGOCIADO.</b> ${t.withCharges ? `Sobre o valor principal foram apurados encargos moratórios de <b>${brl(plan.charges)}</b> (multa de ${t.finePercent}% e juros de ${t.monthlyInterestPercent}% ao mês, calculados até ${dmy(t.chargesDate || hoje)}). ` : "Não foram acrescidos encargos moratórios ao valor principal. "}${plan.discount > 0 ? `A CREDORA concede, a título de liberalidade e condicionado ao pontual cumprimento deste acordo, desconto de <b>${brl(plan.discount)}</b>. ` : ""}O valor total renegociado é de <b>${brl(plan.total)}</b>.`);
  clauses.push(`<b>CLÁUSULA 3ª – DA FORMA DE PAGAMENTO.</b> O valor renegociado será pago por meio de <b>${esc(t.paymentMethod)}</b>, ${temEntrada ? `com entrada de <b>${brl(plan.lines[0].amount)}</b> em <b>${dmy(t.entryDate)}</b> e ` : ""}${nParc > 0 ? `<b>${nParc}</b> parcela${nParc > 1 ? "s" : ""} mensais e consecutivas, com a primeira vencendo em <b>${dmy(t.firstDue)}</b>, conforme o cronograma abaixo` : "conforme o cronograma abaixo"}.`);
  clauses.push(`<b>CLÁUSULA 4ª – DO ATRASO.</b> O atraso no pagamento de qualquer parcela sujeitará o(a) DEVEDOR(A) a multa moratória de ${t.lateFinePercent}% sobre o valor em atraso e juros de mora de ${t.lateInterestPercent}% ao mês, calculados <i>pro rata die</i> até o efetivo pagamento.`);
  clauses.push(`<b>CLÁUSULA 5ª – DO VENCIMENTO ANTECIPADO.</b> O atraso superior a <b>${t.accelerateDays} dias</b> no pagamento de qualquer parcela tornará exigível a totalidade do saldo devedor${plan.discount > 0 ? ", com perda do desconto concedido, restabelecendo-se o valor original da dívida, deduzidos os valores já pagos" : ""}, independentemente de notificação.`);
  clauses.push(`<b>CLÁUSULA 6ª – DA AUSÊNCIA DE NOVAÇÃO.</b> O presente acordo não implica novação. A dívida original, suas garantias e acessórios permanecem íntegros até o pagamento integral, e o inadimplemento deste instrumento restabelece a exigibilidade do valor original, deduzidos os pagamentos efetuados. A quitação somente ocorrerá após o pagamento da última parcela e a compensação do respectivo valor.`);
  clauses.push(`<b>CLÁUSULA 7ª – DA COBRANÇA.</b> Em caso de inadimplemento, a CREDORA poderá adotar as medidas de cobrança admitidas em lei, inclusive o protesto e a inclusão em cadastros de proteção ao crédito, observada a legislação aplicável e a prévia comunicação ao(à) DEVEDOR(A), respondendo este(a) pelas custas e honorários advocatícios, nos limites legais.`);
  clauses.push(`<b>CLÁUSULA 8ª – DOS COMPROVANTES.</b> Os pagamentos serão comprovados por recibo ou documento fiscal emitido pela CREDORA, conforme a natureza do serviço, e o(a) DEVEDOR(A) deverá guardar os comprovantes das parcelas pagas.`);
  clauses.push(`<b>CLÁUSULA 9ª – DA PROTEÇÃO DE DADOS.</b> O(A) DEVEDOR(A) autoriza o tratamento dos seus dados pessoais pela CREDORA para fins de execução, cobrança e controle deste contrato, nos termos da Lei nº 13.709/2018 (LGPD).`);
  clauses.push(`<b>CLÁUSULA 10ª – DO FORO.</b> As partes elegem o foro da comarca de <b>${esc(place)}</b> para dirimir quaisquer controvérsias oriundas deste contrato, com renúncia a qualquer outro, por mais privilegiado que seja.`);

  w.document.open();
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contrato de renegociação — ${esc(patient.fullName)}</title><style>${KIT_CSS}
.rodape{position:fixed;left:0;right:0;bottom:0;background:#fff;padding:6px 40px 10px}.rodape .df{margin-top:0}
body{font-family:"Times New Roman",serif;margin:40px;color:#111;line-height:1.5;padding-bottom:36mm;font-size:12.5pt}
h1{font-size:15pt;text-align:center;margin:16px 0 14px;text-transform:uppercase}p{text-align:justify;margin:0 0 9px}
table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:11pt}th,td{border:1px solid #888;padding:3px 6px;text-align:left}th{background:#eee}td.n,th.n{text-align:right;white-space:nowrap}
.tot td{font-weight:700;background:#f6f6f6}.sig{display:flex;gap:40px;margin-top:46px;break-inside:avoid}.sig div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px;font-size:11pt}
.noprint{position:fixed;top:10px;right:14px}.noprint button{font:600 14px Arial;padding:8px 16px;border:0;border-radius:8px;background:#1565c0;color:#fff;cursor:pointer}@media print{.noprint{display:none}}
</style></head><body><div class="noprint"><button onclick="window.print()">Imprimir</button></div>${foot}${head}
<h1>Contrato de confissão, renegociação e reparcelamento de débitos</h1>
<p>Pelo presente instrumento particular, de um lado <b>${esc(clinicName)}</b>${clinicCnpj ? `, inscrita no CNPJ nº ${esc(clinicCnpj)}` : ""}${clinicAddr ? `, com sede em ${esc(clinicAddr)}` : ""}${rt ? `, tendo como responsável técnico(a) ${esc(rt)}` : ""}, doravante denominada <b>CREDORA</b>; e, de outro lado, <b>${esc(patient.fullName)}</b>, portador(a) do CPF nº ${esc(maskCpf(patient.cpf))}${patient.rg ? `, RG nº ${esc(patient.rg)}` : ""}${addr ? `, residente e domiciliado(a) em ${esc(addr)}` : ""}${patient.phone ? `, telefone ${esc(patient.phone)}` : ""}, doravante denominado(a) <b>DEVEDOR(A)</b>, têm entre si justo e acordado o seguinte:</p>
<table><thead><tr><th>Débito original</th><th>Vencimento</th><th class="n">Valor</th>${t.withCharges ? '<th class="n">Dias em atraso</th><th class="n">Encargos</th>' : ""}</tr></thead><tbody>${debtRows}<tr class="tot"><td colspan="2">Total do principal</td><td class="n">${brl(plan.principal)}</td>${t.withCharges ? `<td></td><td class="n">${brl(plan.charges)}</td>` : ""}</tr></tbody></table>
${clauses.map((c) => `<p>${c}</p>`).join("")}
<table><thead><tr><th>Pagamento</th><th>Vencimento</th><th class="n">Valor</th></tr></thead><tbody>${planRows}<tr class="tot"><td colspan="2">Total renegociado</td><td class="n">${brl(plan.total)}</td></tr></tbody></table>
<p>E, por estarem justas e acordadas, as partes assinam o presente instrumento em 2 (duas) vias de igual teor, na presença de 2 (duas) testemunhas.</p>
<p style="text-align:right">${esc(place)}, ${extenso(hoje)}.</p>
<div class="sig"><div>${esc(clinicName)}<br>CREDORA</div><div>${esc(patient.fullName)}<br>CPF ${esc(maskCpf(patient.cpf))}<br>DEVEDOR(A)</div></div>
<div class="sig"><div>Testemunha 1<br>Nome / CPF</div><div>Testemunha 2<br>Nome / CPF</div></div>
</body></html>`);
  w.document.close();
  const imgs = Array.from(w.document.images);
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.onload = () => r(); i.onerror = () => r(); }))));
  w.focus();
  return true;
}
