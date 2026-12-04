export type RevahChannel = 'WHATSAPP'|'SMS'|'EMAIL'|'TELEGRAM'|'VOICE'
export type ProviderResult = { provider:string; providerMessageId?:string; simulated:boolean; raw?:unknown }
export type SenderCredentials = Record<string,any>

export function providerFor(channel:RevahChannel){if(channel==='WHATSAPP')return'META_CLOUD';if(channel==='SMS')return'COMTELE';if(channel==='EMAIL')return'RESEND';if(channel==='TELEGRAM')return'TELEGRAM';return'TWILIO'}
async function parse(r:Response){const t=await r.text();let d:any;try{d=t?JSON.parse(t):{}}catch{d={raw:t}}
 if(!r.ok){
  // Erro da Meta vem com código e detalhe ("(#132001) Template name does not exist..."): mostra tudo para o gestor conseguir corrigir.
  const e=d?.error; const msg=d?.message||e?.message||`HTTP ${r.status}`
  const det=e?.error_data?.details?` — ${e.error_data.details}`:''
  throw new Error(`${msg}${e?.code?` (código ${e.code}${e.error_subcode?`/${e.error_subcode}`:''})`:''}${det}`)
 }
 return d}
function digits(v:string){return v.replace(/\D/g,'')}
// Modelos do WhatsApp por finalidade: cada um é aprovado na Meta com variáveis ({{1}}, {{2}}...). A Meta recusa variável com quebra de linha.
export type WhatsappPurpose='CONFIRMACAO'|'LEMBRETE'|'COBRANCA'
export type DispatchOpts={purpose?:WhatsappPurpose;vars?:string[]}
const TEMPLATE_KEY:Record<WhatsappPurpose,string>={CONFIRMACAO:'templateConfirmacao',LEMBRETE:'templateLembrete',COBRANCA:'templateCobranca'}
const oneLine=(v:string)=>String(v||'').replace(/[\r\n\t]+/g,' • ').replace(/ {4,}/g,'   ').trim().slice(0,900)||'-'
export async function dispatchRevah(channel:RevahChannel,destination:string,content:string,credentials:SenderCredentials={},senderAddress?:string,opts:DispatchOpts={}):Promise<ProviderResult>{
 const provider=providerFor(channel); const simulate=credentials.simulated===true || Object.keys(credentials).length===0
 if(simulate)return{provider,simulated:true,providerMessageId:`sim-${Date.now()}`}
 if(channel==='WHATSAPP'){
  // API oficial da Meta (WhatsApp Cloud API). Escolhida em 20/09/2026 no lugar da Z-API:
  // ponte nao oficial coloca o numero da clinica em risco de banimento pela Meta.
  const {phoneNumberId,accessToken,templateLanguage}=credentials
  const specific=opts.purpose?String(credentials[TEMPLATE_KEY[opts.purpose]]||'').trim():''
  const templateName=specific||credentials.templateName
  if(!phoneNumberId||!accessToken)throw new Error('Credenciais da Meta incompletas: informe o ID do numero e o token de acesso.')
  const version=String(credentials.apiVersion||process.env.META_GRAPH_VERSION||'v21.0')
  // Fora da janela de 24h a Meta so aceita modelo aprovado. Com templateName, envia como modelo.
  const params:string[]=specific&&opts.vars?.length?opts.vars.map(oneLine):[oneLine(content)]
  const body:any=templateName
   ? {messaging_product:'whatsapp',to:digits(destination),type:'template',template:{name:String(templateName),language:{code:String(templateLanguage||'pt_BR')},components:[{type:'body',parameters:params.map(text=>({type:'text',text}))}]}}
   : {messaging_product:'whatsapp',to:digits(destination),type:'text',text:{preview_url:false,body:content}}
  const d=await parse(await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`,{method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},body:JSON.stringify(body)}))
  return{provider,simulated:false,providerMessageId:d?.messages?.[0]?.id,raw:d}
 }
 if(channel==='SMS'){
  const apiKey=credentials.apiKey; if(!apiKey)throw new Error('API Key Comtele não configurada.')
  const d=await parse(await fetch('https://api.comtele.com.br/messages/sms/send',{method:'POST',headers:{'x-api-key':String(apiKey),'Content-Type':'application/json'},body:JSON.stringify({receivers:[Number(digits(destination))],contactGroups:[],message:content,route:Number(credentials.route||17),tag:credentials.tag||'DentalPos-REVAH',custom:'CompletoDonto'})}))
  return{provider,simulated:false,providerMessageId:String(d?.object?.id||d?.id||Date.now()),raw:d}
 }
 if(channel==='EMAIL'){
  const apiKey=credentials.apiKey; if(!apiKey)throw new Error('API Key Resend não configurada.')
  const d=await parse(await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json','Idempotency-Key':String(credentials.idempotencyKey||`dentalpos-${Date.now()}`)},body:JSON.stringify({from:senderAddress||credentials.from,to:[destination],subject:credentials.subject||'CompletoDonto',html:content.replace(/\n/g,'<br/>'),text:content})}))
  return{provider,simulated:false,providerMessageId:d.id,raw:d}
 }
 if(channel==='TELEGRAM'){
  const botToken=credentials.botToken; if(!botToken)throw new Error('Bot Token Telegram não configurado.')
  const d=await parse(await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:destination,text:content})}))
  return{provider,simulated:false,providerMessageId:String(d?.result?.message_id||Date.now()),raw:d}
 }
 const {accountSid,authToken,from}=credentials; if(!accountSid||!authToken||!(from||senderAddress))throw new Error('Credenciais Twilio incompletas.')
 const params=new URLSearchParams({To:destination,From:String(from||senderAddress),Twiml:`<Response><Say language="pt-BR">${content.replace(/[<>&]/g,' ')}</Say></Response>`})
 const d=await parse(await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`,{method:'POST',headers:{Authorization:`Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,'Content-Type':'application/x-www-form-urlencoded'},body:params}))
 return{provider,simulated:false,providerMessageId:d.sid,raw:d}
}
