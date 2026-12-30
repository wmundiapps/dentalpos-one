import test from 'node:test'
import assert from 'node:assert/strict'
import { hasBadWord, hasContactData } from '../src/lib/contentFilter'

test('palavra imprópria', () => {
  assert.equal(hasBadWord('Que MERDA'), true)
  assert.equal(hasBadWord('Clínica Sorriso Bom'), false)
  assert.equal(hasBadWord('Computador e Puta-vida'), false) // só palavra inteira
})
test('dados de contato', () => {
  assert.equal(hasContactData('chame no (44) 99946-6451'), true)
  assert.equal(hasContactData('veja www.site.com.br'), true)
  assert.equal(hasContactData('a@b.com'), true)
  assert.equal(hasContactData('@minhaloja'), true)
  assert.equal(hasContactData('zap'), true)
})
test('não pega CEP, preço, ano nem nome comum', () => {
  assert.equal(hasContactData('CEP 87013-230'), false)
  assert.equal(hasContactData('R$ 197,00 por mês'), false)
  assert.equal(hasContactData('Dra. Ana Maria dos Santos'), false)
  assert.equal(hasContactData('Odonto Centro 2026'), false)
  assert.equal(hasContactData('acompanhante de idosos'), false)
})
