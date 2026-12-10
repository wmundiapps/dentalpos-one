import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib'
import { asaasCall, type AsaasConn } from './asaasService'

// Folha compacta de boletos: só a ficha de compensação (com código de barras) e o QR Code do Pix dentro da própria ficha,
// três por folha A4, um embaixo do outro.

export type BoletoCard = {
  paymentId: string
  label?: string
  bankSlipUrl?: string | null
}
export type BoletoParty = { name: string; doc?: string | null }
export type BoletoFetched = {
  nossoNumero: string
  value: number
  dueDate: string // YYYY-MM-DD
  description: string
  linha: string
  barCode: string
  pixPayload: string | null
  pixImage: string | null // base64 PNG
}

const onlyDigits = (s: unknown) => String(s ?? '').replace(/\D/g, '')

// Código de barras (44) a partir da linha digitável (47).
export function barCodeFromLinha(linha: string): string {
  const l = onlyDigits(linha)
  if (l.length !== 47) return ''
  return l.slice(0, 4) + l[32] + l.slice(33, 47) + l.slice(4, 9) + l.slice(10, 20) + l.slice(21, 31)
}

export function formatLinha(linha: string): string {
  const l = onlyDigits(linha)
  if (l.length !== 47) return linha
  return `${l.slice(0, 5)}.${l.slice(5, 10)} ${l.slice(10, 15)}.${l.slice(15, 21)} ${l.slice(21, 26)}.${l.slice(26, 32)} ${l[32]} ${l.slice(33)}`
}

export async function fetchBoletoData(conn: AsaasConn, paymentId: string): Promise<BoletoFetched> {
  const pay = await asaasCall(conn, `/payments/${encodeURIComponent(paymentId)}`)
  const id = await asaasCall(conn, `/payments/${encodeURIComponent(paymentId)}/identificationField`)
  const linha = onlyDigits(id?.identificationField)
  const barCode = onlyDigits(id?.barCode) || barCodeFromLinha(linha)
  if (barCode.length !== 44) throw new Error('Código de barras indisponível.')
  let pixPayload: string | null = null
  let pixImage: string | null = null
  try {
    const q = await asaasCall(conn, `/payments/${encodeURIComponent(paymentId)}/pixQrCode`)
    pixPayload = q?.payload || null
    pixImage = q?.encodedImage || null
  } catch { /* sem Pix ativo na conta: a ficha sai só com o código de barras */ }
  return { nossoNumero: String(pay?.nossoNumero || ''), value: Number(pay?.value || 0), dueDate: String(pay?.dueDate || ''), description: String(pay?.description || ''), linha, barCode, pixPayload, pixImage }
}

export async function fetchBeneficiary(conn: AsaasConn): Promise<BoletoParty | null> {
  try {
    const c = await asaasCall(conn, '/myAccount/commercialInfo')
    const name = c?.companyName || c?.name
    if (name) return { name: String(name), doc: c?.cpfCnpj || null }
  } catch { /* usa os dados da clínica */ }
  return null
}

// ITF-25 (padrão dos boletos): 44 dígitos, barra fina ≈ 0,254 mm.
const ITF = ['00110', '10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010']
export function itfBars(code: string): number[] {
  // devolve larguras alternadas: barra, espaço, barra, espaço… (em módulos; fino=1, largo=3)
  const w = (c: string) => (c === '1' ? 3 : 1)
  const out: number[] = [1, 1, 1, 1]
  for (let i = 0; i < code.length; i += 2) {
    const a = ITF[Number(code[i])]
    const b = ITF[Number(code[i + 1])]
    for (let k = 0; k < 5; k++) { out.push(w(a[k])); out.push(w(b[k])) }
  }
  out.push(3, 1, 1)
  return out
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const brDate = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d)
const maskDoc = (v?: string | null) => { const d = onlyDigits(v); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d }
const fit = (font: PDFFont, text: string, size: number, max: number) => { let t = text; while (t.length > 1 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -1); return t }

const PAGE_W = 595.28
const PAGE_H = 841.89
const M = 28
const SLOT_H = (PAGE_H - 2 * M) / 3
const BOX_H = SLOT_H - 14

function drawBoleto(page: PDFPage, font: PDFFont, bold: PDFFont, top: number, d: BoletoFetched, benef: BoletoParty, payer: BoletoParty, qr: Awaited<ReturnType<PDFDocument['embedPng']>> | null) {
  const x = M
  const w = PAGE_W - 2 * M
  const y0 = top - BOX_H // base da ficha
  const line = rgb(0.25, 0.25, 0.25)
  const lbl = (t: string, px: number, py: number) => page.drawText(t, { x: px, y: py, size: 6.5, font, color: rgb(0.35, 0.35, 0.35) })
  const val = (t: string, px: number, py: number, size = 9, f = font, max = 300) => page.drawText(fit(f, t, size, max), { x: px, y: py, size, font: f, color: rgb(0, 0, 0) })
  const hline = (yy: number, x1 = x, x2 = x + w) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: 0.6, color: line })
  const vline = (xx: number, y1: number, y2: number) => page.drawLine({ start: { x: xx, y: y1 }, end: { x: xx, y: y2 }, thickness: 0.6, color: line })
  page.drawRectangle({ x, y: y0, width: w, height: BOX_H, borderColor: line, borderWidth: 0.8 })

  const bank = d.linha.slice(0, 3) || '000'
  // Cabeçalho: banco + linha digitável
  const hH = 24
  hline(top - hH)
  val(bank, x + 8, top - 17, 15, bold)
  vline(x + 44, top, top - hH)
  val(formatLinha(d.linha), x + 52, top - 17, 11.5, bold, w - 60)

  // Linhas de campos
  const r1 = top - hH - 28
  hline(r1)
  lbl('Beneficiário', x + 4, top - hH - 9)
  val(`${benef.name}${benef.doc ? ` — CNPJ/CPF ${maskDoc(benef.doc)}` : ''}`, x + 4, r1 + 6, 8.5, font, w - 150)
  vline(x + w - 130, top - hH, r1)
  lbl('Vencimento', x + w - 126, top - hH - 9)
  val(brDate(d.dueDate), x + w - 126, r1 + 6, 11, bold)

  const r2 = r1 - 28
  hline(r2)
  lbl('Nosso número', x + 4, r1 - 9)
  val(d.nossoNumero, x + 4, r2 + 6, 9)
  vline(x + 200, r1, r2)
  lbl('Pagador', x + 204, r1 - 9)
  val(`${payer.name}${payer.doc ? ` — ${maskDoc(payer.doc)}` : ''}`, x + 204, r2 + 6, 8.5, font, w - 340)
  vline(x + w - 130, r1, r2)
  lbl('Valor do documento', x + w - 126, r1 - 9)
  val(brl(d.value), x + w - 126, r2 + 6, 11, bold)

  // Instruções (esquerda) e Pix (direita, dentro da ficha)
  const pixW = 128
  const bodyTop = r2
  const barH = 40
  const barY = y0 + 16
  vline(x + w - pixW, bodyTop, y0)
  lbl('Instruções', x + 4, bodyTop - 9)
  const instr = ['Não receber cheque.', d.description].filter(Boolean)
  instr.forEach((t, i) => val(t, x + 4, bodyTop - 21 - i * 11, 8.5, font, w - pixW - 14))
  if (qr) {
    const q = 92
    page.drawImage(qr, { x: x + w - pixW + (pixW - q) / 2, y: y0 + 22, width: q, height: q })
    const t = 'Pague com Pix'
    page.drawText(t, { x: x + w - pixW + (pixW - bold.widthOfTextAtSize(t, 8)) / 2, y: y0 + 11, size: 8, font: bold })
    const t2 = 'Escaneie o QR Code'
    page.drawText(t2, { x: x + w - pixW + (pixW - font.widthOfTextAtSize(t2, 6.5)) / 2, y: y0 + 3.5, size: 6.5, font })
  } else {
    lbl('Pix indisponível neste boleto', x + w - pixW + 6, y0 + BOX_H / 2 - 20)
  }

  // Código de barras ITF (103 mm de largura)
  const bars = itfBars(d.barCode)
  const modules = bars.reduce((a, b) => a + b, 0)
  const mw = (103 * 72 / 25.4) / modules
  let cx = x + 6
  bars.forEach((n, i) => { if (i % 2 === 0) page.drawRectangle({ x: cx, y: barY, width: n * mw, height: barH, color: rgb(0, 0, 0) }); cx += n * mw })
  lbl('Autenticação mecânica — FICHA DE COMPENSAÇÃO', x + 6, barY - 9)
}

export async function buildBoletoSheet(
  items: Array<{ data: BoletoFetched; original?: Uint8Array | null }>,
  benef: BoletoParty,
  payer: BoletoParty
): Promise<{ bytes: Uint8Array; pages: number }> {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  let page: PDFPage | null = null
  let slot = 0
  for (const it of items) {
    if (!page || slot === 3) { page = pdf.addPage([PAGE_W, PAGE_H]); slot = 0 }
    const top = PAGE_H - M - slot * SLOT_H
    let qr = null as Awaited<ReturnType<PDFDocument['embedPng']>> | null
    if (it.data.pixImage) { try { qr = await pdf.embedPng(Buffer.from(it.data.pixImage, 'base64')) } catch { qr = null } }
    drawBoleto(page, font, bold, top, it.data, benef, payer, qr)
    if (slot < 2) page.drawLine({ start: { x: M, y: top - SLOT_H + 3 }, end: { x: PAGE_W - M, y: top - SLOT_H + 3 }, thickness: 0.4, color: rgb(0.6, 0.6, 0.6), dashArray: [3, 3] })
    slot++
  }
  return { bytes: await pdf.save(), pages: pdf.getPageCount() }
}
