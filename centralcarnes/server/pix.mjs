// Pix "copia e cola" (BR Code EMV) — gerador e leitor mínimo.
// Referência: Manual de Padrões para Iniciação do Pix (Banco Central).

export function crc16(str) {
  let crc = 0xffff;
  for (const b of Buffer.from(str, 'utf8')) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (id, value) => id + String(value.length).padStart(2, '0') + value;
export const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Monta o BR Code. amountCents opcional. Com valor, usa "uso único" (12): um QR não vale para outro pedido. */
export function buildPixPayload({ key, name, city, amountCents, txid, description }) {
  if (!key) throw new Error('Chave Pix não configurada');
  const nome = semAcento(name).toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 25) || 'RECEBEDOR';
  const cidade = semAcento(city || 'BRASIL').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 15) || 'BRASIL';
  const id = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  let mai = tlv('00', 'br.gov.bcb.pix') + tlv('01', String(key).trim());
  if (description) mai += tlv('02', semAcento(description).replace(/[^A-Za-z0-9 .\-]/g, '').slice(0, 40));
  let p = tlv('00', '01') + tlv('01', amountCents ? '12' : '11') + tlv('26', mai) + tlv('52', '0000') + tlv('53', '986');
  if (amountCents) p += tlv('54', (amountCents / 100).toFixed(2));
  p += tlv('58', 'BR') + tlv('59', nome) + tlv('60', cidade) + tlv('62', tlv('05', id));
  p += '6304';
  return p + crc16(p);
}

/** Lê um BR Code (para testes e para conferir o que foi gerado). */
export function parsePixPayload(payload) {
  const out = {};
  let i = 0;
  while (i < payload.length) {
    const id = payload.slice(i, i + 2);
    const len = Number(payload.slice(i + 2, i + 4));
    out[id] = payload.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  const crcOk = payload.slice(-4) === crc16(payload.slice(0, -4));
  return { fields: out, crcOk };
}
