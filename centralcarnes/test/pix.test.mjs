import test from 'node:test';
import assert from 'node:assert/strict';
import { crc16, buildPixPayload, parsePixPayload } from '../server/pix.mjs';
import { isValidCpf, normalizePhone, samePhone } from '../server/util.mjs';

test('CRC16 padrão do Pix (vetor 123456789 = 29B1)', () => assert.equal(crc16('123456789'), '29B1'));
test('BR Code válido, com chave, valor e identificador', () => {
  const p = buildPixPayload({ key: '56993342000104', name: 'EMPORIO CENTRAL CONVENIENCIA LTDA', city: 'Paraná', amountCents: 12345, txid: 'CC4821' });
  const { fields, crcOk } = parsePixPayload(p);
  assert.ok(crcOk);
  assert.equal(fields['54'], '123.45');
  assert.equal(fields['58'], 'BR');
  assert.equal(fields['59'].length, 25); // nome cortado em 25
  assert.ok(fields['26'].includes('56993342000104'));
  assert.equal(fields['01'], '12'); // uso único
});
test('CPF', () => { assert.ok(isValidCpf('529.982.247-25')); assert.ok(!isValidCpf('111.111.111-11')); assert.ok(!isValidCpf('529.982.247-24')); });
test('telefone com e sem 9º dígito', () => {
  assert.equal(normalizePhone('(44) 99757-9061'), '5544997579061');
  assert.ok(samePhone('5544997579061', '554497579061'));
  assert.ok(!samePhone('5544997579061', '5544997579062'));
});
