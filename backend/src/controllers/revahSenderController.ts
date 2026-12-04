import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { decryptSecret, encryptSecret } from '../services/secretVault'
import { dispatchRevah, providerFor, type RevahChannel, type WhatsappPurpose } from '../services/revahProviderService'
const ctx=(req:AuthRequest)=>({clinicId:req.user!.clinicId,tenantId:req.user!.tenantId})
export async function index(req:AuthRequest,res:Response){res.json(await prisma.revahSender.findMany({where:ctx(req),select:{id:true,unitId:true,channel:true,provider:true,label:true,address:true,isDefault:true,isActive:true,settings:true,createdAt:true,updatedAt:true},orderBy:[{channel:'asc'},{label:'asc'}]}))}
export async function upsert(req:AuthRequest,res:Response){
 try{
  const c=ctx(req);const b=req.body||{}
  const channel=String(b.channel||'').toUpperCase(),address=String(b.address||'').trim()
  if(!['WHATSAPP','SMS','EMAIL','TELEGRAM','VOICE'].includes(channel))return res.status(400).json({error:'Canal inválido.'})
  if(!address)return res.status(400).json({error:'Informe o número ou endereço do canal.'})
  // O provedor sai do canal (a tela não envia): evita gravar "undefined".
  const provider=String(b.provider&&b.provider!=='undefined'?b.provider:providerFor(channel as RevahChannel))
  const label=String(b.label||'').trim()||`${channel} da clínica`
  const old=await prisma.revahSender.findUnique({where:{clinicId_channel_address:{clinicId:c.clinicId,channel,address}}})
  if(b.isDefault)await prisma.revahSender.updateMany({where:{...c,channel},data:{isDefault:false}})
  // Atualização parcial (ex.: só o nome dos modelos) mantém as chaves já salvas.
 let merged=b.credentials
 if(merged&&old?.encryptedCredentials){try{merged={...(decryptSecret<Record<string,unknown>>(old.encryptedCredentials)||{}),...b.credentials}}catch{/* chave antiga ilegível: usa só o que veio */}}
 const encryptedCredentials=merged?encryptSecret(merged):undefined
  const row=old
   ?await prisma.revahSender.update({where:{id:old.id},data:{unitId:b.unitId||null,provider,label,isDefault:Boolean(b.isDefault),isActive:b.isActive!==false,settings:b.settings,...(encryptedCredentials?{encryptedCredentials}:{})}})
   :await prisma.revahSender.create({data:{...c,unitId:b.unitId||null,channel,provider,label,address,isDefault:Boolean(b.isDefault),isActive:b.isActive!==false,settings:b.settings,encryptedCredentials}})
  return res.json({...row,encryptedCredentials:undefined})
 }catch(error){
  console.error('Erro ao salvar canal de envio:',error)
  const message=error instanceof Error&&/TENANT_SECRET_MASTER_KEY/.test(error.message)?'A chave de segurança do servidor não está configurada.':'Não foi possível salvar o canal. Tente de novo em instantes.'
  return res.status(500).json({error:message})
 }
}

// Envio de teste do WhatsApp: mostra o erro real da Meta (código e detalhe) em vez de "erro desconhecido".
export async function testSend(req:AuthRequest,res:Response){
 try{
  const c=ctx(req);const b=req.body||{}
  const to=String(b.to||'').replace(/\D/g,'')
  if(to.length<10)return res.status(400).json({error:'Informe o número com DDD (ex.: 44999999999).'})
  const purpose=['CONFIRMACAO','LEMBRETE','COBRANCA'].includes(String(b.purpose))?String(b.purpose) as WhatsappPurpose:undefined
  const sender=await prisma.revahSender.findFirst({where:{...c,channel:'WHATSAPP',isActive:true,isDefault:true}})
  if(!sender)return res.status(400).json({error:'Nenhum WhatsApp ativo e padrão cadastrado.'})
  const credentials=decryptSecret<Record<string,unknown>>(sender.encryptedCredentials)||{}
  if(!Object.keys(credentials).length||credentials.simulated===true)return res.status(400).json({error:'Credenciais reais do WhatsApp ainda não configuradas.'})
  const samples:Record<string,string[]>={CONFIRMACAO:['Maria','10/12/2026','14:30','Dr. Fulano'],LEMBRETE:['Maria','10/12/2026','14:30','Dr. Fulano'],COBRANCA:['Maria','R$ 350,00','03/12/2026','https://exemplo.com/pagar']}
  const text='Teste do CompletoDonto: se você recebeu esta mensagem, o WhatsApp está funcionando.'
  const r=await dispatchRevah('WHATSAPP',to,text,credentials,sender.address,purpose?{purpose,vars:samples[purpose]}:{})
  const used=purpose&&credentials[`template${purpose.charAt(0)}${purpose.slice(1).toLowerCase()}`]?'modelo da finalidade':credentials.templateName?'modelo geral':'texto livre (só chega se o paciente falou com a clínica nas últimas 24 horas)'
  return res.json({ok:true,provider:r.provider,messageId:r.providerMessageId,usado:used})
 }catch(error){
  return res.status(400).json({error:error instanceof Error?error.message:'Falha no envio de teste.'})
 }
}
