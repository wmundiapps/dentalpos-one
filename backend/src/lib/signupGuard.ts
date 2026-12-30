import { promises as dns } from 'dns'
import jwt from 'jsonwebtoken'
import { prisma } from './prisma'
import { eDominioDescartavel } from './disposableEmailDomains'

// Antirrobô no cadastro público (item 13 do playbook de reaproveitar, wmundiapps/ifaco).
// Motivo original: um robô criou várias contas do mesmo IP com e-mail descartável/falso e chegou a gerar
// cliente e cobrança no meio de pagamento. Aqui: e-mail descartável recusado, domínio precisa ter MX,
// campo-isca (honeypot), bilhete de tempo mínimo de preenchimento e limite de contas por IP em 24h.

export class SignupGuardError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const ESCOPO = 'cadastro-publico'
const IDADE_MINIMA_MS = 3_000 // ninguém preenche o formulário em menos de 3 segundos
const VALIDADE = '2h' // depois disso o bilhete expira e a tela precisa recarregar

function segredo() {
  const s = process.env.JWT_SECRET
  if (!s) throw new Error('JWT_SECRET não configurado')
  return s
}

// Emitido quando a tela de cadastro abre (dentro da resposta de GET /billing/offer).
export function emitirBilheteCadastro(): string {
  return jwt.sign({ scope: ESCOPO }, segredo(), { expiresIn: VALIDADE })
}

function validarBilhete(token: unknown): void {
  const t = String(token || '')
  if (!t) throw new SignupGuardError('Formulário expirado. Atualize a página e tente de novo.')
  let dec: any
  try {
    dec = jwt.verify(t, segredo())
  } catch {
    throw new SignupGuardError('Formulário expirado. Atualize a página e tente de novo.')
  }
  if (dec?.scope !== ESCOPO || typeof dec.iat !== 'number') throw new SignupGuardError('Formulário inválido. Atualize a página e tente de novo.')
  const idadeMs = Date.now() - dec.iat * 1000
  if (idadeMs < IDADE_MINIMA_MS) throw new SignupGuardError('Muito rápido — confira os dados e tente de novo.', 429)
}

// Verifica se o domínio do e-mail aceita correio (MX); sem MX, cai para A/AAAA (alguns domínios pequenos
// usam o próprio registro A como servidor de e-mail, prática antiga mas ainda válida).
async function temRegistroDeEmail(email: string): Promise<boolean> {
  const dominio = String(email || '').trim().toLowerCase().split('@')[1] || ''
  if (!dominio) return false
  try {
    const mx = await dns.resolveMx(dominio)
    if (mx.length) return true
  } catch { /* segue para o fallback */ }
  try {
    await dns.resolve4(dominio)
    return true
  } catch { /* segue para o fallback */ }
  try {
    await dns.resolve6(dominio)
    return true
  } catch {
    return false
  }
}

const LIMITE_CONTAS_POR_IP = 3
const JANELA_IP_MS = 24 * 60 * 60_000

async function confereLimitePorIp(ip: string): Promise<void> {
  if (!ip || ip === 'unknown') return
  const desde = new Date(Date.now() - JANELA_IP_MS)
  const contas = await prisma.platformSignupAttempt.count({ where: { ip, outcome: 'CRIADA', createdAt: { gte: desde } } }).catch(() => 0)
  if (contas >= LIMITE_CONTAS_POR_IP) throw new SignupGuardError('Limite de cadastros atingido para este endereço de internet. Fale com o suporte se precisar de mais de uma conta.', 429)
}

async function registraTentativa(ip: string, email: string, outcome: string): Promise<void> {
  await prisma.platformSignupAttempt.create({ data: { ip: ip || 'unknown', email: String(email || '').toLowerCase().slice(0, 200), outcome } }).catch(() => undefined)
}

export interface DadosCadastroParaConferir {
  email: unknown
  website?: unknown // campo-isca: some da tela para gente, robô preenche
  formToken?: unknown
  ip: string
}

// Chamar ANTES de criar qualquer coisa (clínica, usuário, cliente no Asaas). Lança SignupGuardError se barrar.
// Em caso de sucesso, já grava a tentativa como 'CRIADA' (para contar no limite por IP); em caso de bloqueio,
// grava o motivo para auditoria mas não lança para fora (quem bloqueou já lança sua própria exceção).
export async function confirmarCadastroLegitimo(dados: DadosCadastroParaConferir): Promise<void> {
  const email = String(dados.email || '').trim().toLowerCase()
  const ip = dados.ip || 'unknown'

  if (String(dados.website || '').trim()) {
    await registraTentativa(ip, email, 'ROBO_ISCA')
    throw new SignupGuardError('Não foi possível concluir o cadastro.')
  }

  try {
    validarBilhete(dados.formToken)
  } catch (e) {
    await registraTentativa(ip, email, e instanceof SignupGuardError && e.status === 429 ? 'ROBO_RAPIDO' : 'FORMULARIO_EXPIRADO')
    throw e
  }

  if (eDominioDescartavel(email)) {
    await registraTentativa(ip, email, 'EMAIL_DESCARTAVEL')
    throw new SignupGuardError('Use um e-mail que você acesse de verdade — e-mails temporários não são aceitos.')
  }

  if (!(await temRegistroDeEmail(email))) {
    await registraTentativa(ip, email, 'EMAIL_SEM_MX')
    throw new SignupGuardError('Não encontramos esse domínio de e-mail. Confira se digitou certo.')
  }

  try {
    await confereLimitePorIp(ip)
  } catch (e) {
    await registraTentativa(ip, email, 'LIMITE_IP')
    throw e
  }

  await registraTentativa(ip, email, 'CRIADA')
}
