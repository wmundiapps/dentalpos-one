import test from 'node:test'
import assert from 'node:assert/strict'

import * as g from '../src/lib/signupGuard'

// O módulo lê as variáveis na hora de usar, então definir aqui basta.
process.env.JWT_SECRET = 'segredo-de-teste-123456'
process.env.SIGNUP_MAX_PER_IP = '3'

const ok = async () => true
const t0 = 1_800_000_000_000
const ticket = () => g.issueFormToken(t0)
const base = (over: Record<string, unknown> = {}) => ({ email: 'ana@clinica.com.br', website: '', formToken: ticket(), ip: '200.1.1.1', ...over })
const deps = (over = {}) => ({ now: t0 + 10_000, mx: ok, countByIp: async () => 0, ...over })
const blocked = async (p: Promise<unknown>, status?: number) => {
  await assert.rejects(p, (e: unknown) => e instanceof g.SignupBlockedError && (status === undefined || e.status === status))
}

test('e-mail descartável e domínios do sistema são recusados', () => {
  assert.equal(g.isDisposableEmail('x@mailinator.com'), true)
  assert.equal(g.isDisposableEmail('x@sub.yopmail.com'), true)
  assert.equal(g.isDisposableEmail('x@gmail.com'), false)
  assert.equal(g.isOwnDomainEmail('qualquer@dentalpos.com.br'), true)
  assert.equal(g.isOwnDomainEmail('qualquer@wmundi.com'), true)
  assert.equal(g.isOwnDomainEmail('dra@clinicadental.com.br'), false)
})

test('cadastro válido passa', async () => { await g.guardSignup(base(), deps()) })

test('campo-isca preenchido é barrado', async () => { await blocked(g.guardSignup(base({ website: 'http://spam' }), deps()), 400) })

test('bilhete: ausente, adulterado, rápido demais e vencido', async () => {
  await blocked(g.guardSignup(base({ formToken: '' }), deps()), 400)
  const adulterado = ticket().replace(/.$/, c => (c === 'a' ? 'b' : 'a'))
  await blocked(g.guardSignup(base({ formToken: adulterado }), deps()), 400)
  await blocked(g.guardSignup(base(), deps({ now: t0 + 1_000 })), 429) // menos de 3 s
  await blocked(g.guardSignup(base(), deps({ now: t0 + 3 * 3_600_000 })), 400) // mais de 2 h
  assert.equal(g.checkFormToken(ticket(), t0 + 5_000), 'ok')
})

test('domínio sem MX é barrado; falha de DNS deixa passar', async () => {
  await blocked(g.guardSignup(base(), deps({ mx: async () => false })), 400)
  assert.equal(await g.domainReceivesMail('a.invalido', async () => { throw Object.assign(new Error('x'), { code: 'ENOTFOUND' }) }), false)
  assert.equal(await g.domainReceivesMail('b.invalido', async () => []), false)
  assert.equal(await g.domainReceivesMail('c.valido', async () => [{ exchange: 'mx.c.valido', priority: 1 }]), true)
  assert.equal(await g.domainReceivesMail('d.instavel', async () => { throw Object.assign(new Error('x'), { code: 'ESERVFAIL' }) }), true)
})

test('limite de 3 contas por IP em 24 h', async () => {
  await g.guardSignup(base(), deps({ countByIp: async () => 2 }))
  await blocked(g.guardSignup(base(), deps({ countByIp: async () => 3 })), 429)
})

test('token de confirmação de e-mail: válido, vencido e adulterado', () => {
  const tk = g.issueEmailConfirmToken('clinica1', 'Ana@Clinica.com.br', t0)
  assert.deepEqual(g.readEmailConfirmToken(tk, t0 + 1000), { clinicId: 'clinica1', email: 'ana@clinica.com.br' })
  assert.equal(g.readEmailConfirmToken(tk, t0 + g.CONFIRM_TTL_MS + 1), null)
  assert.equal(g.readEmailConfirmToken(tk + 'x', t0), null)
  assert.equal(g.readEmailConfirmToken('lixo', t0), null)
})
