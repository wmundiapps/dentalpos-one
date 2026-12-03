import { loadBrandKit } from "../services/BrandKitApi";
import { reaisPorExtenso } from "./promissory";
import type { AcademicEnrollment } from "../services/AcademicApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ext = (v: number) => `${brl(v)} (${reaisPorExtenso(v)})`;
const dmy = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const maskCpf = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : v; };

// Contrato de prestação de serviços educacionais (curso de especialização). MINUTA: revisar com a assessoria jurídica antes do uso.
export async function enrollmentContractText(e: AcademicEnrollment): Promise<string> {
  let inst = "CONTRATADA", cnpj = "", seat = "", city = e.city || "";
  try { const r = await loadBrandKit(); const c = r.clinic; inst = c.displayName || c.name || inst; cnpj = c.cnpj || ""; seat = [c.address, [c.city, c.state].filter(Boolean).join(" – ")].filter(Boolean).join(", "); city = c.city || city; } catch { /* sem identidade */ }
  const name = e.studentName.toUpperCase();
  const res = [e.address, e.city, e.state].filter(Boolean).join(", ");
  const n = e.installmentsCount;
  const pay = e.installments.slice().sort((a, b) => a.number - b.number);
  const hoje = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const balance = Math.round((e.totalAmount - e.entryAmount) * 100) / 100;
  const first = pay.find((p) => p.number >= 1);
  // Parcelas seguidas de mesmo valor viram "N parcelas de R$ X" (plano em faixas: 6 de 500 e 12 de 700).
  const runs: Array<{ count: number; amount: number }> = [];
  for (const p of pay.filter((x) => x.number >= 1)) { const last = runs[runs.length - 1]; if (last && Math.abs(last.amount - p.amount) < 0.005) last.count++; else runs.push({ count: 1, amount: p.amount }); }
  const planText = runs.length > 1 ? `, sendo ${runs.map((r) => `${r.count === 1 ? "1 parcela" : `${r.count} parcelas`} de ${brl(r.amount)}`).join(" e depois ")}` : "";
  const parcelasText = runs.length > 1 ? `${n === 1 ? "1 parcela" : `${n} parcelas`}${planText}` : `${n === 1 ? "1 parcela" : `${n} parcelas`}${first ? ` de ${brl(first.amount)}` : ""}`;
  return [
    "CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS — CURSO DE ESPECIALIZAÇÃO", "",
    `Pelo presente instrumento particular, de um lado ${name}, portador(a) do CPF nº ${maskCpf(e.cpf)}${e.rg ? `, RG nº ${e.rg}` : ""}${res ? `, residente e domiciliado(a) em ${res}` : ""}${e.phone ? `, telefone ${e.phone}` : ""}${e.email ? `, e-mail ${e.email}` : ""}, doravante denominado(a) CONTRATANTE (ALUNO); e, de outro lado, ${inst}${cnpj ? `, inscrita no CNPJ nº ${cnpj}` : ""}${seat ? `, com sede em ${seat}` : ""}, doravante denominada CONTRATADA, resolvem celebrar o presente Contrato de Prestação de Serviços Educacionais, com fundamento no Código Civil e no Código de Defesa do Consumidor, que se regerá pelas cláusulas a seguir.`, "",
    "DO OBJETO",
    `CLÁUSULA 1ª: O presente contrato tem por objeto a prestação, pela CONTRATADA, de serviços educacionais referentes ao curso de especialização "${e.courseName}"${e.workloadHours ? `, com carga horária total de ${e.workloadHours} horas` : ""}${e.cohort ? `, turma ${e.cohort}` : ""}, conforme o programa, o calendário e o regulamento do curso apresentados ao CONTRATANTE.`,
    "Parágrafo Primeiro: O CONTRATANTE declara ter recebido, lido e compreendido o programa, a carga horária, o calendário, os critérios de frequência e avaliação e o regulamento do curso.",
    "Parágrafo Segundo: A CONTRATADA poderá, por necessidade pedagógica ou de força maior, ajustar datas, horários, local e docentes, mantendo a carga horária e o conteúdo programático contratados, com aviso prévio ao CONTRATANTE.", "",
    "DO VALOR E DA FORMA DE PAGAMENTO",
    `CLÁUSULA 2ª: Pelos serviços contratados, o CONTRATANTE pagará à CONTRATADA o valor total de ${ext(e.grossAmount)}${e.discountAmount > 0 ? `. Sobre esse valor foi concedido desconto de ${brl(e.discountAmount)}, resultando no valor final de ${ext(e.totalAmount)}` : ""}.`,
    `Parágrafo Primeiro — Forma de pagamento: ${e.paymentMethod}. ${e.entryAmount > 0 ? `Entrada de ${ext(e.entryAmount)}${balance > 0 ? `; o saldo de ${brl(balance)} em ${parcelasText}` : ""}.` : `${brl(balance)} em ${parcelasText}.`}${/boleto/i.test(e.paymentMethod) ? " O pagamento será feito por meio de boletos bancários emitidos pela CONTRATADA." : ""}`,
    ...(pay.length ? ["Vencimentos:", ...pay.map((p) => `${p.number === 0 ? "Entrada" : `Parcela ${p.number}/${n}`} — vencimento em ${dmy(p.dueDate)} — ${brl(p.amount)}`)] : []),
    "Parágrafo Segundo: O atraso no pagamento de qualquer parcela sujeitará o CONTRATANTE a multa de 2% (dois por cento) sobre o valor em atraso, juros de mora de 1% (um por cento) ao mês, calculados pro rata die, e correção monetária pelo índice IPCA, até o efetivo pagamento.",
    "Parágrafo Terceiro: Persistindo o inadimplemento por mais de 30 (trinta) dias, a CONTRATADA poderá considerar vencidas as parcelas vincendas, promover a cobrança extrajudicial e judicial e, após prévia notificação, levar o débito a protesto e a cadastros de proteção ao crédito, sem prejuízo das demais medidas legais.",
    "Parágrafo Quarto — Inadimplência e conclusão do curso: O CONTRATANTE somente concluirá o curso, será considerado apto na etapa final e fará jus ao certificado de conclusão se estiver com todos os pagamentos em dia, sem nenhuma parcela vencida e não paga. Enquanto houver parcela em atraso, a CONTRATADA poderá suspender o acesso do CONTRATANTE às aulas, atividades práticas, avaliações, materiais e plataforma do curso, sem direito a reposição do período de suspensão nem a abatimento do valor contratado, ficando retidas a conclusão do curso e a emissão do certificado até a regularização integral dos débitos. A suspensão não exime o CONTRATANTE do pagamento das parcelas, nem interrompe a cobrança.",
    "Parágrafo Quinto: O valor contratado refere-se às mensalidades do curso e não inclui materiais, instrumentais, taxas de terceiros e despesas pessoais do CONTRATANTE (transporte, hospedagem e alimentação), salvo se expressamente previstos no programa.", "",
    "DAS OBRIGAÇÕES DA CONTRATADA",
    "CLÁUSULA 3ª: A CONTRATADA obriga-se a: a. ministrar o curso conforme o programa, a carga horária e o calendário divulgados; b. disponibilizar corpo docente qualificado e estrutura adequada às atividades teóricas e práticas; c. controlar a frequência e a avaliação dos alunos; d. emitir o certificado de conclusão ao aluno que cumprir a frequência mínima e os critérios de aproveitamento previstos no regulamento e estiver em dia com suas obrigações financeiras; e. tratar os dados do CONTRATANTE conforme a Lei Geral de Proteção de Dados.", "",
    "DAS OBRIGAÇÕES DO CONTRATANTE",
    "CLÁUSULA 4ª: O CONTRATANTE obriga-se a: a. pagar pontualmente os valores pactuados; b. comparecer às atividades e cumprir a frequência mínima exigida; c. observar o regulamento do curso, as normas de biossegurança e as orientações dos docentes e da coordenação; d. responder pela guarda e pelo bom uso dos equipamentos, instrumentais e instalações; e. manter seus dados cadastrais atualizados; f. não gravar, reproduzir ou divulgar o conteúdo das aulas sem autorização, respeitados os direitos autorais e de imagem.",
    "Parágrafo Único: As atividades clínicas e práticas com pacientes só poderão ser realizadas sob supervisão e conforme as regras do curso e da legislação aplicável, sendo de responsabilidade do CONTRATANTE o cumprimento das normas éticas e sanitárias.", "",
    "DA FREQUÊNCIA, DA AVALIAÇÃO E DA CERTIFICAÇÃO",
    "CLÁUSULA 5ª: A conclusão do curso e a emissão do certificado dependem da frequência mínima e dos critérios de aproveitamento definidos no regulamento do curso, da entrega das atividades exigidas e de o CONTRATANTE estar com todos os pagamentos em dia, conforme o Parágrafo Quarto da Cláusula 2ª. A ausência às aulas não dispensa o pagamento das parcelas.", "",
    "DO CANCELAMENTO, DA DESISTÊNCIA E DO TRANCAMENTO",
    "CLÁUSULA 6ª: O CONTRATANTE poderá desistir do curso mediante comunicação escrita à CONTRATADA. Os valores já vencidos e os correspondentes ao período efetivamente cursado, bem como eventuais custos já incorridos com reserva de vaga, materiais e insumos, permanecem devidos, devendo as partes observar o que dispõe a legislação do consumidor quanto à devolução de valores eventualmente pagos.",
    "Parágrafo Único: A CONTRATADA poderá cancelar ou adiar a turma caso não seja atingido o número mínimo de alunos, hipótese em que o CONTRATANTE poderá optar pela transferência para a próxima turma ou pela devolução dos valores pagos, corrigidos, sem multa para nenhuma das partes.", "",
    "DA PROPRIEDADE INTELECTUAL E DO USO DE IMAGEM",
    "CLÁUSULA 7ª: O material didático, as apostilas, vídeos e demais conteúdos são de propriedade da CONTRATADA ou de seus docentes, sendo vedada sua reprodução ou comercialização. O CONTRATANTE, em campo próprio e de forma facultativa, (   ) AUTORIZA    (   ) NÃO AUTORIZA o uso de sua imagem e voz captadas durante o curso para fins institucionais e de divulgação, sem ônus, preservada sua identidade quando houver pacientes envolvidos. A recusa não interfere na prestação dos serviços.", "",
    "DA PROTEÇÃO DE DADOS",
    "CLÁUSULA 8ª: Em cumprimento à Lei Geral de Proteção de Dados (Lei nº 13.709/2018), a CONTRATADA tratará os dados pessoais do CONTRATANTE para a execução deste contrato, o controle acadêmico, a cobrança e a emissão de certificados, armazenando-os pelo período exigido em lei.", "",
    "DO TÍTULO EXECUTIVO E DAS ASSINATURAS",
    "CLÁUSULA 9ª: As partes reconhecem como válida a assinatura física, digital ou eletrônica deste instrumento e o reconhecem, quando assinado pelo CONTRATANTE e por duas testemunhas, como título executivo extrajudicial quanto às obrigações de pagamento nele previstas (art. 784, III, do Código de Processo Civil).", "",
    "DO FORO",
    "CLÁUSULA 10ª: As partes elegem o foro da comarca do domicílio do CONTRATANTE para dirimir quaisquer questões decorrentes deste contrato.", "",
    "E, por estarem justas e contratadas, firmam o presente em 02 (duas) vias de igual teor e forma, na presença de duas testemunhas.", "",
    `${city ? `${city}, ` : ""}${hoje}.`, "",
    "________________________________________",
    `CONTRATANTE (ALUNO): ${name} — CPF ${maskCpf(e.cpf)}`, "",
    "________________________________________",
    `CONTRATADA: ${inst}${cnpj ? ` — CNPJ ${cnpj}` : ""}`, "",
    "TESTEMUNHAS", "",
    "________________________________________", "Nome: ______________________ CPF: ______________", "",
    "________________________________________", "Nome: ______________________ CPF: ______________",
  ].join("\n");
}

export async function printEnrollmentContract(e: AcademicEnrollment): Promise<boolean> {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write('<p style="font-family:Arial;padding:40px">Preparando o contrato…</p>');
  const text = await enrollmentContractText(e);
  const lines = text.split("\n");
  const isHead = (l: string) => /^(DO |DA |DAS |DOS )/.test(l) && l === l.toUpperCase();
  const parts: string[] = [];
  let rows: string[] = [];
  const flushRows = () => { if (rows.length) { parts.push(`<table class="venc"><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>${rows.join("")}</tbody></table>`); rows = []; } };
  let inSign = false;
  for (let k = 1; k < lines.length; k++) {
    const l = lines[k];
    const m = /^(Entrada|Parcela \d+\/\d+) — vencimento em (\S+) — (.+)$/.exec(l);
    if (m) { rows.push(`<tr><td>${esc(m[1])}</td><td>${esc(m[2])}</td><td class="r">${esc(m[3])}</td></tr>`); continue; }
    flushRows();
    if (!l) continue;
    if (isHead(l)) { parts.push(`<h3>${esc(l)}</h3>`); continue; }
    if (l === "Vencimentos:") { parts.push('<p class="lead">Vencimentos</p>'); continue; }
    if (l === "TESTEMUNHAS") { inSign = true; parts.push('<h3 class="center">TESTEMUNHAS</h3>'); continue; }
    if (/^_{10,}/.test(l)) { parts.push('<div class="sig"><div class="line"></div>'); inSign = true; continue; }
    if (inSign && /^(CONTRATANTE|CONTRATADA|Nome:)/.test(l)) { parts.push(`<div class="cap">${esc(l)}</div></div>`); continue; }
    const c = /^(CLÁUSULA \d+ª:|Parágrafo [^:—]+(?: — [^:]+)?:)(.*)$/.exec(l);
    if (c) { parts.push(`<p><strong>${esc(c[1])}</strong>${esc(c[2])}</p>`); continue; }
    parts.push(`<p${/^\S.*\.$/.test(l) && /\d{4}\.$/.test(l) ? ' class="date"' : ""}>${esc(l)}</p>`);
  }
  flushRows();
  const logo = `${window.location.origin}/brand/ravel-logo.png`;
  const css = "@page{size:A4;margin:16mm 18mm 18mm}*{box-sizing:border-box}body{font-family:Georgia,'Times New Roman',serif;font-size:12px;line-height:1.6;color:#1b1b1b;margin:0}"
    + ".head{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f5132;padding-bottom:10px;margin-bottom:6px}.head img{height:62px}.head .meta{text-align:right;font:11px Arial,sans-serif;color:#555;line-height:1.4}"
    + "h1{font:700 15px Arial,sans-serif;text-align:center;letter-spacing:.6px;text-transform:uppercase;color:#0f5132;margin:18px 0 4px}.sub{text-align:center;font:12px Arial,sans-serif;color:#666;margin-bottom:14px}"
    + "h3{font:700 11.5px Arial,sans-serif;letter-spacing:.8px;color:#fff;background:#0f5132;padding:4px 10px;margin:16px 0 6px;border-radius:2px;break-after:avoid}h3.center{text-align:center;background:none;color:#0f5132;border-bottom:1px solid #0f5132;border-radius:0}"
    + "p{margin:5px 0;text-align:justify;orphans:3;widows:3}p strong{color:#0f5132}p.lead{font:700 12px Arial,sans-serif;margin:10px 0 4px;break-after:avoid}p.date{text-align:right;margin-top:18px}"
    + "table.venc{width:100%;border-collapse:collapse;margin:4px 0 10px;font:11.5px Arial,sans-serif}.venc thead{display:table-header-group}.venc tr{break-inside:avoid}.venc th{background:#e8f1ec;color:#0f5132;text-align:left;padding:5px 8px;border:1px solid #c9d9d0}.venc td{padding:4px 8px;border:1px solid #dde5e0}.venc .r{text-align:right}.venc tbody tr:nth-child(even){background:#f8fbf9}"
    + ".sig{display:inline-block;width:46%;margin:34px 2% 0;vertical-align:top;break-inside:avoid;text-align:center}.sig .line{border-top:1px solid #222;margin-bottom:4px}.sig .cap{font:11px Arial,sans-serif}"
    + ".foot{margin-top:22px;border-top:1px solid #ccc;padding-top:6px;font:10px Arial,sans-serif;color:#777;text-align:center}.noprint{position:fixed;top:10px;right:14px}.noprint button{font:600 14px Arial;padding:8px 16px;border:0;border-radius:8px;background:#0f5132;color:#fff;cursor:pointer}@media print{.noprint{display:none}}";
  w.document.open();
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contrato — ${esc(e.studentName)}</title><style>${css}</style></head><body><div class="noprint"><button onclick="window.print()">Imprimir</button></div>`
    + `<div class="head"><img src="${logo}" alt="Instituto Ravel de Ensino Superior"><div class="meta">Contrato nº ${esc(String(e.id || "").slice(0, 8).toUpperCase())}<br>${esc(e.courseName)}</div></div>`
    + `<h1>Contrato de Prestação de Serviços Educacionais</h1><div class="sub">Curso de Especialização — ${esc(e.courseName)}</div>${parts.join("")}<div class="foot">Instituto Ravel de Ensino Superior — Credenciado pela portaria/MEC nº 970 de 15/10/2007</div></body></html>`);
  w.document.close();
  return true;
}
