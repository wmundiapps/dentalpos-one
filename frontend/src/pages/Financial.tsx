import ExportMenu from "../components/ExportMenu";
import ChargeDialog from "../components/ChargeDialog";
import ContactNowDialog from "../components/ContactNowDialog";
import { ReceiptsApi, type ReceivableCharge } from "../services/ReceiptsApi";
import { useEffect, useMemo, useState } from "react";
import EntityForecast from "../components/EntityForecast";
import { Tabs, Tab, Alert, Autocomplete, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, MenuItem, Paper, TextField, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlinedIcon from "@mui/icons-material/Delete";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PaymentsIcon from "@mui/icons-material/Payments";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import PageHeader from "../components/PageHeader";
import { providerLabel } from "../utils/providerLabels";
import { isWmundiStaff } from "../components/WmundiStaffOnly";
import { readSessionUser } from "../services/DemoAccess";
import { enqueueCollection } from "../services/RevahQueueService";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  cancelFinancialEntry,
  createFinancialEntry,
  issuerEntityLabels,
  loadEntities,
  loadFinancialEntries,
  purgeCancelledEntries,
  settleFinancialEntry,
  updateFinancialEntry,
  type FinancialEntry,
  type FinancialEntryType,
  type IssuerEntity,
  type PaymentMethod,
  type PaymentProvider,
} from "../services/FinancialApi";
import PatientsFinanceTab from "../components/financial/PatientsFinanceTab";
import PayablesReportDialog from "../components/PayablesReportDialog";
import FinancialPlanningPanel from "../components/FinancialPlanningPanel";
import GerarFinanceiroButton from "../components/patient/GerarFinanceiroButton";
import { createRecurringBill, frequencyLabels } from "../services/FinancialPlanningApi";

const money=(v:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(v||0);
// Vencimentos antigos foram gravados à meia-noite UTC (aparecia o dia anterior no Brasil): tratados como data pura.
const ymd=(iso:string)=>{if(!iso)return "";if(/T00:00:00(\.000)?Z$/.test(iso))return iso.slice(0,10);return new Date(iso).toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})};
const todayBR=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});
const brDate=(iso:string)=>{const y=ymd(iso);return y?`${y.slice(8,10)}/${y.slice(5,7)}/${y.slice(0,4)}`:"—"};

type DisplayStatus = "Pago" | "Vencido" | "Pendente" | "Cancelado";

// Parcelas importadas de outro sistema (Clinicorp): o boleto está lá, então aqui ficam só como valor, sem cobrança e sem aparecer como vencidas.
const isImportedEntry = (e: { origin?: string | null }) => ["CLINICORP", "IMPORTACAO"].includes(String(e.origin || ""));

function displayStatus(entry: FinancialEntry): DisplayStatus {
  if (entry.status === "PAID") return "Pago";
  if (entry.status === "CANCELLED") return "Cancelado";
  if (isImportedEntry(entry)) return "Pendente";
  return ymd(entry.dueDate) < todayBR() ? "Vencido" : "Pendente";
}

const statusColor=(s:DisplayStatus):"success"|"error"|"warning"|"default"=>s==="Pago"?"success":s==="Vencido"?"error":s==="Pendente"?"warning":"default";
const typeLabel=(t:FinancialEntryType)=>t==="INCOME"?"Receita":"Despesa";

function FinancialLancamentos(){
 const navigate=useNavigate();
 const [searchParams]=useSearchParams();
 const initialType=searchParams.get("tipo");
 const initialPatient=searchParams.get("paciente")||"";
 const [entries,setEntries]=useState<FinancialEntry[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [open,setOpen]=useState(false);
 const [saving,setSaving]=useState(false);const [planKey,setPlanKey]=useState(0);
const [settleTarget,setSettleTarget]=useState<FinancialEntry|null>(null);
const [settleForm,setSettleForm]=useState({paymentMethod:"PIX",paidAt:"",paymentReceipt:"",note:"",cashDestination:"AUTO",destinationAccount:""});
const [settleBusy,setSettleBusy]=useState(false);
const [settleError,setSettleError]=useState("");
const receiptOptional=["Dinheiro","Permuta"].includes(settleForm.paymentMethod);
const settleUser=readSessionUser();
const settleUserLabel=[settleUser?.firstName,settleUser?.lastName].filter(Boolean).join(" ")||settleUser?.email||"Usuário conectado";
 const [filter,setFilter]=useState(initialType==="Receita"||initialType==="Despesa"?initialType:"Todos");
 const [search,setSearch]=useState(initialPatient);
 const [entityFilter,setEntityFilter]=useState("");
 const [entityOpts,setEntityOpts]=useState<{code:IssuerEntity;label:string}[]>([]);
 useEffect(()=>{loadEntities().then(r=>setEntityOpts(r.enabled?r.entities:[])).catch(()=>setEntityOpts([]))},[]);
 const [quick,setQuick]=useState<string>(searchParams.get("situacao")||"");
 const [form,setForm]=useState({description:"",category:"",personName:"",type:"Despesa" as "Receita"|"Despesa",value:"",dueDate:"",competenceDate:"",paymentMethod:"Transferência" as PaymentMethod,provider:"Manual" as PaymentProvider,issuerEntity:"INSTITUTO_RAVEL" as IssuerEntity,costCenter:"Clínica",notes:"",autoDebit:false,recurring:false,frequency:"MONTHLY",occurrences:"",endDate:"",amountIsVariable:false});

 const [editId,setEditId]=useState<string|null>(null);
 const [charges,setCharges]=useState<Record<string,ReceivableCharge>>({});
 const [chargeEntry,setChargeEntry]=useState<FinancialEntry|null>(null);
 const [contactId,setContactId]=useState<string|null>(null);
 const chargeOf=(id:string)=>charges[id]&&charges[id].status!=="CANCELADO"?charges[id]:undefined;
 const loadCharges=async()=>{try{const list=await ReceiptsApi.charges();setCharges(Object.fromEntries(list.map(c=>[c.financialEntryId,c])))}catch{/* sem conta Asaas ou sem permissão: segue sem cobranças */}};
 const blankForm=():typeof form=>({description:"",category:"",personName:"",type:"Despesa",value:"",dueDate:"",competenceDate:"",paymentMethod:"Transferência",provider:"Manual",issuerEntity:"INSTITUTO_RAVEL",costCenter:"Clínica",notes:"",autoDebit:false,recurring:false,frequency:"MONTHLY",occurrences:"",endDate:"",amountIsVariable:false});
 const [payRepOpen,setPayRepOpen]=useState(false);
 const expenseCategories=["Despesas Fixas","Despesas Tributárias","Despesas Operacionais","Despesas Marketing","Despesa com Pessoal","Serviços Contábeis","Despesas com Manutenção","Despesas com Compras","Despesas Gerais","Despesas Seguros","Despesas Pessoais"];
 const openNew=()=>{setEditId(null);setForm(blankForm());setError("");setOpen(true)};
 const openEdit=(e:FinancialEntry)=>{setEditId(e.id);setError("");setForm({...blankForm(),description:e.description,category:e.category||"",personName:e.personName,type:e.type==="INCOME"?"Receita":"Despesa",value:e.amount.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}),dueDate:ymd(e.dueDate),competenceDate:e.competenceDate?ymd(e.competenceDate):"",paymentMethod:(e.paymentMethod||"Transferência") as PaymentMethod,provider:(e.provider||"Manual") as PaymentProvider,issuerEntity:(e.issuerEntity||"INSTITUTO_RAVEL") as IssuerEntity,costCenter:e.costCenter||"",notes:e.notes||"",autoDebit:Boolean((e as any).autoDebit)});setOpen(true)};
 const purgeCancelled=async()=>{
   const n=visible.length;
   if(!window.confirm(`Excluir DEFINITIVAMENTE ${n} lançamento(s) cancelado(s)? Essa ação não pode ser desfeita. Lançamentos recorrentes cancelados são mantidos (apenas ocultos), para não serem gerados de novo.`))return;
   try{const r=await purgeCancelledEntries();await refresh();window.alert(`${r.deleted} lançamento(s) excluído(s).${r.keptFiscal?` ${r.keptFiscal} mantido(s) por terem nota fiscal vinculada.`:""}`)}
   catch(e){setError(e instanceof Error?e.message:"Erro ao excluir cancelados.")}
 };
 const purgeOne=async(entry:FinancialEntry)=>{
   if((entry as any).recurringBillId){window.alert("Lançamentos de contas recorrentes cancelados ficam guardados (ocultos). Para parar a recorrência, desative a conta recorrente.");return;}
   if(!window.confirm("Excluir definitivamente este lançamento cancelado? Não pode ser desfeito."))return;
   try{const r=await purgeCancelledEntries([entry.id]);await refresh();if(!r.deleted)window.alert("Este lançamento não pôde ser excluído (possui nota fiscal vinculada).")}
   catch(e){setError(e instanceof Error?e.message:"Erro ao excluir lançamento.")}
 };
 const refresh=async()=>{
   setLoading(true);setError("");setPlanKey(k=>k+1);
   try{setEntries(await loadFinancialEntries());void loadCharges()}
   catch(e){setError(e instanceof Error?e.message:"Erro ao carregar financeiro.")}
   finally{setLoading(false)}
 };
 const [scope,setScope]=useState<""|"INCOME"|"EXPENSE">("");
 const [month,setMonth]=useState("");
 const [expandedId,setExpandedId]=useState<string|null>(null);
 const shiftMonth=(d:number)=>{const base=month||todayBR().slice(0,7);const [y,m]=base.split("-").map(Number);const dt=new Date(y,m-1+d,1);setMonth(`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}`)};
 useEffect(()=>{void refresh()},[]);
 useEffect(()=>{const type=searchParams.get("tipo");const patient=searchParams.get("paciente");if(type==="Receita")setScope("INCOME");if(type==="Despesa"){setScope("EXPENSE");setMonth(todayBR().slice(0,7))}if(patient)setSearch(patient)},[searchParams]);

 const totals=useMemo(()=>{
   const valid=entries.filter(e=>e.status!=="CANCELLED");
   const paidIncome=valid.filter(e=>e.type==="INCOME"&&e.status==="PAID").reduce((a,e)=>a+e.amount,0);
   const paidExpense=valid.filter(e=>e.type==="EXPENSE"&&e.status==="PAID").reduce((a,e)=>a+e.amount,0);
   const receivable=valid.filter(e=>e.type==="INCOME"&&e.status!=="PAID").reduce((a,e)=>a+e.amount,0);
   const payable=valid.filter(e=>e.type==="EXPENSE"&&e.status!=="PAID").reduce((a,e)=>a+e.amount,0);
   const overdue=valid.filter(e=>displayStatus(e)==="Vencido").reduce((a,e)=>a+e.amount,0);
   return{receivable,payable,cash:paidIncome-paidExpense,overdue};
 },[entries]);

 const visible=useMemo(()=>entries.filter(e=>{
   const status=displayStatus(e);
   if(status==="Cancelado"&&filter!=="Cancelado")return false;
   if(scope&&e.type!==scope)return false;
   if(month&&ymd(e.dueDate).slice(0,7)!==month)return false;
   if(entityFilter&&(e.issuerEntity||"INSTITUTO_RAVEL")!==entityFilter)return false;
   const matchesFilter=filter==="Todos"||status===filter||typeLabel(e.type)===filter;
   const matchesSearch=!search||`${e.description} ${e.personName} ${e.category} ${e.origin||""}`.toLowerCase().includes(search.toLowerCase());
   const matchesQuick=!quick||(quick==="RECEBER"?(e.type==="INCOME"&&e.status!=="PAID"&&e.status!=="CANCELLED"):quick==="PAGAR"?(e.type==="EXPENSE"&&e.status!=="PAID"&&e.status!=="CANCELLED"):quick==="CAIXA"?e.status==="PAID":quick==="VENCIDO"?status==="Vencido":true);
   return matchesFilter&&matchesSearch&&matchesQuick;
 }).sort((x,y)=>{const rank=(e:FinancialEntry)=>{const st=displayStatus(e);return st==="Vencido"?0:st==="Pendente"?1:st==="Pago"?2:3};return rank(x)-rank(y)||ymd(x.dueDate).localeCompare(ymd(y.dueDate))||x.description.localeCompare(y.description)}),[entries,filter,search,quick,scope,month,entityFilter]);
 const scopeStats=useMemo(()=>{const calc=(t:"INCOME"|"EXPENSE")=>{const open=entries.filter(e=>e.type===t&&e.status!=="PAID"&&e.status!=="CANCELLED");const over=open.filter(e=>displayStatus(e)==="Vencido");return{open:open.length,overdue:over.length,overdueTotal:over.reduce((a,e)=>a+e.amount,0),openTotal:open.reduce((a,e)=>a+e.amount,0)}};return{INCOME:calc("INCOME"),EXPENSE:calc("EXPENSE")}},[entries]);

 const parseBRL=(raw:string):number=>{const s=raw.replace(/[^\d.,]/g,"");if(!s)return NaN;const sep=Math.max(s.lastIndexOf(","),s.lastIndexOf("."));const tail=sep>=0?s.slice(sep+1):"";if(sep>=0&&tail.length>0&&tail.length<=2)return Math.round(Number(`${s.slice(0,sep).replace(/[.,]/g,"")}.${tail}`)*100)/100;return Number(s.replace(/[.,]/g,""));};
const formatBRL=(raw:string)=>{const n=parseBRL(raw);return n>0?n.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):raw;};
const add=async()=>{
   if(!form.description.trim()||!(parseBRL(form.value)>0)||!form.dueDate)return;
   setSaving(true);setError("");
   try{
     if(editId){
       await updateFinancialEntry(editId,{description:form.description.trim(),category:form.category.trim()||"Geral",personName:form.personName.trim()||"Não informado",type:form.type==="Receita"?"INCOME":"EXPENSE",amount:parseBRL(form.value),dueDate:form.dueDate,competenceDate:form.competenceDate||"",paymentMethod:form.paymentMethod,provider:form.provider,issuerEntity:form.issuerEntity,costCenter:form.costCenter.trim()||undefined,notes:form.notes,...({autoDebit:form.autoDebit} as any)} as any);
       await refresh();setOpen(false);setEditId(null);setForm(blankForm());
       return;
     }
     if(form.recurring){await createRecurringBill({type:form.type==="Receita"?"INCOME":"EXPENSE",description:form.description.trim(),category:form.category.trim()||"Geral",personName:form.personName.trim()||"Não informado",amount:parseBRL(form.value),dueDay:Number(form.dueDate.slice(8,10)),startDate:form.dueDate+"T12:00:00-03:00",frequency:form.frequency,occurrences:form.occurrences?Number(form.occurrences):null,endDate:form.endDate?form.endDate+"T12:00:00-03:00":null,autoDebit:form.autoDebit,amountIsVariable:form.amountIsVariable,paymentMethod:form.paymentMethod,notes:form.notes||undefined});}else await createFinancialEntry({
       description:form.description.trim(),
       category:form.category.trim()||"Geral",
       personName:form.personName.trim()||"Não informado",
       type:form.type==="Receita"?"INCOME":"EXPENSE",
       amount:parseBRL(form.value),
       dueDate:form.dueDate,
       competenceDate:form.competenceDate||undefined,
       paymentMethod:form.paymentMethod,
       provider:form.provider,
       issuerEntity:form.issuerEntity,costCenter:form.costCenter.trim()||undefined,...({autoDebit:form.autoDebit} as any),
       notes:form.notes||undefined,
     });
     await refresh();
     setOpen(false);
     setForm({description:"",category:"",personName:"",type:"Despesa",value:"",dueDate:"",competenceDate:"",paymentMethod:"Transferência",provider:"Manual",issuerEntity:"INSTITUTO_RAVEL",costCenter:"Clínica",notes:"",autoDebit:false,recurring:false,frequency:"MONTHLY",occurrences:"",endDate:"",amountIsVariable:false});
   }catch(e){setError(e instanceof Error?e.message:"Erro ao salvar lançamento.")}
   finally{setSaving(false)}
 };
 const changeStatus=async(entry:FinancialEntry,status:"Pago"|"Cancelado")=>{
   try{
     if(status==="Pago"){openSettle(entry);return;}
     else await cancelFinancialEntry(entry.id);
     await refresh();
   }catch(e){setError(e instanceof Error?e.message:"Erro ao atualizar lançamento.")}
 };
 const openSettle=(entry:FinancialEntry)=>{setSettleTarget(entry);setSettleForm({paymentMethod:entry.paymentMethod||"PIX",paidAt:new Date().toLocaleDateString("sv-SE"),paymentReceipt:"",note:"",cashDestination:"AUTO",destinationAccount:""});setSettleError("");};
const confirmSettle=async()=>{
  if(!settleTarget)return;
  const today=new Date().toLocaleDateString("sv-SE");
  if(!settleForm.paidAt){setSettleError("Informe a data do pagamento.");return;}
  if(settleForm.paidAt>today){setSettleError("A data do pagamento não pode ser futura.");return;}
  if(!receiptOptional&&!settleForm.paymentReceipt.trim()){setSettleError("Informe o número do comprovante.");return;}
  setSettleBusy(true);setSettleError("");
  try{
    await settleFinancialEntry(settleTarget.id,{paymentMethod:settleForm.paymentMethod,paidAt:`${settleForm.paidAt}T12:00:00-03:00`,paymentReceipt:settleForm.paymentReceipt.trim()||undefined,settlementNote:settleForm.note.trim()||undefined,cashDestination:settleForm.cashDestination==="AUTO"?undefined:settleForm.cashDestination,destinationAccount:settleForm.cashDestination==="CONTA"?settleForm.destinationAccount.trim()||undefined:undefined});
    setSettleTarget(null);
    await refresh();
  }catch(e){setSettleError(e instanceof Error?e.message:"Erro ao dar baixa.")}
  finally{setSettleBusy(false)}
};
const remove=async(entry:FinancialEntry)=>{
   if(!window.confirm("Cancelar este lançamento?"))return;
   try{await cancelFinancialEntry(entry.id);await refresh()}
   catch(e){setError(e instanceof Error?e.message:"Erro ao cancelar lançamento.")}
 };
 const sendCollection=(e:FinancialEntry)=>{enqueueCollection({financeId:e.id,patientName:e.personName,amount:e.amount,dueDate:e.dueDate,paymentMethod:e.paymentMethod||undefined});alert("Cobrança adicionada à fila do REVAH. As mensagens serão interrompidas quando a parcela for baixada no fluxo de integração.")};
 const financeTable=(period?:{from:string;to:string})=>{const inPeriod=visible.filter(e=>{const d=ymd(e.dueDate);return (!period?.from||d>=period.from)&&(!period?.to||d<=period.to)});const br=(d:string)=>d.split("-").reverse().join("/");return {title:`Lançamentos financeiros${period?.from||period?.to?` - vencimento de ${period.from?br(period.from):"início"} a ${period.to?br(period.to):"hoje"}`:""}`,fileBase:"financeiro",headers:["Paciente/Pessoa","Descrição","Tipo","Status","Valor (R$)","Vencimento","Forma","Provedor","Razão social"],rows:inPeriod.map(e=>[e.personName,e.description,typeLabel(e.type),displayStatus(e),e.amount.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}),brDate(e.dueDate),e.paymentMethod||"",e.provider||"",e.issuerEntity?issuerEntityLabels[e.issuerEntity]:""])}};

 return <Box><PageHeader title="Financeiro" description="Contas a pagar/receber, caixa realizado, vencimentos e integração com orçamentos e recebimentos." actionLabel="Novo lançamento" actionIcon={<AddIcon/>} onAction={openNew}/>
 {error&&<Paper variant="outlined" sx={{p:2,mb:2,borderColor:"error.main"}}><Typography color="error">{error}</Typography></Paper>}
 <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"repeat(4,1fr)"},gap:2,mb:3}}>{[["A receber",totals.receivable,<PaymentsIcon key="i1"/>,"RECEBER"],["A pagar",totals.payable,<PaymentsIcon key="i2"/>,"PAGAR"],["Caixa realizado",totals.cash,<AccountBalanceWalletIcon key="i3"/>,"CAIXA"],["Total vencido",totals.overdue,<PaymentsIcon key="i4"/>,"VENCIDO"]].map(([t,v,i,k])=><Paper key={String(t)} onClick={()=>{const nk=quick===k?"":String(k);setQuick(nk);setFilter("Todos");if(nk==="RECEBER")setScope("INCOME");else if(nk==="PAGAR")setScope("EXPENSE");else if(nk)setScope("");if(nk)setTimeout(()=>document.getElementById("lista-lancamentos")?.scrollIntoView({behavior:"smooth",block:"start"}),60);}} sx={{p:2.5,borderRadius:3,cursor:"pointer",border:"2px solid",borderColor:quick===k?"primary.main":"transparent"}}><Box sx={{display:"flex",justifyContent:"space-between",gap:2}}><Box><Typography color="text.secondary">{t}</Typography><Typography variant="h5" sx={{fontWeight:900}}>{money(Number(v))}</Typography></Box>{i}</Box></Paper>)}</Box>
 <Paper variant="outlined" sx={{p:2,mb:2,borderRadius:3}}><Box sx={{display:"flex",gap:1,flexWrap:"wrap",alignItems:"center"}}><GerarFinanceiroButton label="Gerar financeiro / emitir cobrança" onDone={()=>void refresh()}/><Button variant="contained" onClick={()=>navigate("/pagamentos")}>Central de cobrança</Button><Button onClick={()=>navigate("/integracoes")}>Integrações</Button><Button onClick={()=>navigate("/financeiro/digitalizar")}>Digitalizar conta/nota</Button><Button onClick={()=>navigate("/revah")}>Cobranças REVAH</Button></Box></Paper><FinancialPlanningPanel reloadKey={planKey} onChanged={()=>void refresh()}/>{(()=>{const mig=entries.filter(e=>isImportedEntry(e)&&e.status==="PENDING");if(!mig.length)return null;const pac=new Set(mig.map(e=>e.patientId||e.personName)).size;return <Alert severity="info" sx={{mb:2,borderRadius:3}}><b>Carteira migrada do Clinicorp:</b>{` ${mig.length} parcela(s) em aberto \u2022 ${money(mig.reduce((t,e)=>t+e.amount,0))} \u2022 ${pac} paciente(s). A cobrança e a baixa desses boletos são feitas no Clinicorp; aqui ficam só como consulta (sem alerta de vencido e sem régua de cobrança).`}</Alert>})()}<Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"1fr 1fr"},gap:2,mb:2}}>{([["INCOME","Pacientes","Contas a receber dos pacientes (parcelas, boletos, tratamentos)"],["EXPENSE","Financeiro da clínica","Contas a pagar: despesas, fornecedores, folha, impostos"]] as const).map(([k,t,d])=><Paper key={k} onClick={()=>{setScope(scope===k?"":k);setFilter("Todos");setQuick("")}} sx={{p:2.5,borderRadius:3,cursor:"pointer",border:"2px solid",borderColor:scope===k?"primary.main":"divider"}}><Typography sx={{fontWeight:900,fontSize:18}}>{t}</Typography><Typography variant="body2" color="text.secondary" sx={{mb:1}}>{d}</Typography><Box sx={{display:"flex",gap:3,flexWrap:"wrap"}}><Box><Typography variant="caption" color="text.secondary">Em aberto</Typography><Typography sx={{fontWeight:800}}>{scopeStats[k].open} • {money(scopeStats[k].openTotal)}</Typography></Box><Box><Typography variant="caption" color="error.main">Vencidas</Typography><Typography sx={{fontWeight:800}} color="error.main">{scopeStats[k].overdue} • {money(scopeStats[k].overdueTotal)}</Typography></Box></Box></Paper>)}</Box><Box sx={{display:"flex",gap:1,mb:1.5,flexWrap:"wrap",alignItems:"center"}}><Typography sx={{fontWeight:800}}>Mês de vencimento:</Typography><IconButton size="small" onClick={()=>shiftMonth(-1)} aria-label="Mês anterior"><ChevronLeftIcon/></IconButton><TextField size="small" type="month" value={month} onChange={e=>setMonth(e.target.value)} sx={{width:170}}/><IconButton size="small" onClick={()=>shiftMonth(1)} aria-label="Próximo mês"><ChevronRightIcon/></IconButton><Chip label="Mês atual" size="small" color={month===todayBR().slice(0,7)?"primary":"default"} onClick={()=>setMonth(todayBR().slice(0,7))}/><Chip label="Todos os meses" size="small" color={month===""?"primary":"default"} onClick={()=>setMonth("")}/><Typography variant="body2" color="text.secondary">{`${visible.length} conta(s) • ${money(visible.reduce((a,e)=>a+e.amount,0))}`}</Typography></Box><Box sx={{display:"flex",gap:1,mb:2,flexWrap:"wrap",alignItems:"center"}}><TextField size="small" placeholder="Buscar lançamento..." value={search} onChange={e=>setSearch(e.target.value)} sx={{minWidth:280}}/>{["Todos","Pendente","Vencido","Pago","Cancelado"].map(x=><Chip key={x} label={x} color={filter===x?"primary":"default"} onClick={()=>setFilter(x)}/>)}<ExportMenu label="Baixar / imprimir" periodLabel="por vencimento" build={financeTable}/><Button variant="outlined" onClick={()=>setPayRepOpen(true)}>Relatório de contas a pagar</Button>{filter==="Cancelado"&&visible.length>0&&<Button size="small" color="error" onClick={()=>void purgeCancelled()}>Excluir cancelados definitivamente</Button>}</Box>
 {entityOpts.length>0&&<><EntityForecast onChanged={()=>window.location.reload()}/><TextField select size="small" label="Filtrar por empresa" value={entityFilter} onChange={e=>setEntityFilter(e.target.value)} sx={{mb:2,minWidth:260}}><MenuItem value="">Todas as empresas</MenuItem>{entityOpts.map(o=>(<MenuItem key={o.code} value={o.code}>{o.label}</MenuItem>))}</TextField></>}<Box id="lista-lancamentos" sx={{scrollMarginTop:80}}/>{quick&&<Alert severity="info" sx={{mb:1,borderRadius:3}} action={<Button color="inherit" size="small" onClick={()=>setQuick("")}>Mostrar todos</Button>}><b>{({RECEBER:"A receber",PAGAR:"A pagar",CAIXA:"Caixa realizado",VENCIDO:"Total vencido"} as Record<string,string>)[quick]||quick}</b>{` \u2014 ${visible.length} lan\u00e7amento(s) \u2022 ${money(visible.reduce((a,e)=>a+(quick==="CAIXA"&&e.type==="EXPENSE"?-e.amount:e.amount),0))}${quick==="CAIXA"?" (recebido menos pago)":""}`}</Alert>}<Paper sx={{overflow:"auto",borderRadius:3,maxHeight:"calc(100vh - 220px)"}}>{loading?<Typography sx={{p:3}} color="text.secondary">Carregando...</Typography>:visible.length===0?<Typography sx={{p:3}} color="text.secondary">Nenhum lançamento encontrado.</Typography>:visible.map(e=>{const status=displayStatus(e);return <Box key={e.id} sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"minmax(0,3fr) 110px 90px 80px auto"},gap:1,px:1.5,py:.6,borderBottom:"1px solid",borderColor:"divider",alignItems:"center"}}><Box sx={{minWidth:0,cursor:"pointer"}} onClick={()=>setExpandedId(expandedId===e.id?null:e.id)}><Tooltip arrow placement="top-start" enterDelay={300} title={<Box><b>{e.description}</b><br/>{e.personName} {"\u2022"} {e.category} {"\u2022"} {e.origin||"Manual"}{e.paymentMethod?` \u2022 ${e.paymentMethod}`:""}<br/><i>Clique para ver todos os dados</i></Box>}><Box><Typography noWrap sx={{fontWeight:800,fontSize:15,lineHeight:1.25}}>{e.personName||"Sem nome"}</Typography><Typography noWrap color="text.secondary" sx={{fontWeight:500,fontSize:12.5,lineHeight:1.25}}>{e.description}</Typography></Box></Tooltip>{expandedId===e.id&&<>{((e as any).autoDebit||(e as any).recurringBillId)&&<Box sx={{display:"flex",gap:.5,my:.2,flexWrap:"wrap"}}>{(e as any).autoDebit&&<Chip size="small" label={"D\u00e9bito autom\u00e1tico"}/>}{(e as any).recurringBillId&&<Chip size="small" variant="outlined" label="Recorrente"/>}</Box>}<Typography variant="caption" color="text.secondary" noWrap sx={{display:"block",lineHeight:1.25}}>{e.personName} • {e.category} • {e.origin||"Manual"}{e.paymentMethod?` • ${e.paymentMethod}`:""}{e.provider?` / ${providerLabel(e.provider)}`:""}{isWmundiStaff()&&e.issuerEntity?` • ${issuerEntityLabels[e.issuerEntity]}`:""}</Typography>{chargeOf(e.id)&&<Typography variant="caption" color="text.secondary" sx={{display:"block"}}>{`Cobrança online: ${({PENDENTE:"aguardando pagamento",PAGO:"paga",VENCIDO:"vencida",ESTORNADO:"estornada",CANCELADO:"cancelada"} as Record<string,string>)[chargeOf(e.id)!.status]}`}{(chargeOf(e.id)!.splits.length>0)?" • com repasse ao dentista":""}</Typography>}{e.status==="PAID"&&<Typography variant="caption" color="success.main" sx={{display:"block",fontWeight:700}}>{`Pago em ${e.paidAt?new Date(e.paidAt).toLocaleDateString("pt-BR"):"-"}${e.paymentMethod?` via ${e.paymentMethod}`:""}${e.settledByName?` por ${e.settledByName}`:""}${e.paymentReceipt?` • comprovante ${e.paymentReceipt}`:""}`}</Typography>}</>}</Box><Typography sx={{fontWeight:800}} color={e.type==="INCOME"?"success.main":"error.main"}>{e.type==="EXPENSE"?"− ":"+ "}{money(e.amount)}</Typography><Typography>{brDate(e.dueDate)}</Typography><Chip size="small" label={status} color={statusColor(status)}/><Box sx={{display:"flex",gap:.5,flexWrap:"wrap"}}>{e.type==="INCOME"&&status!=="Pago"&&status!=="Cancelado"&&<Button size="small" variant="contained" color="warning" onClick={()=>setContactId(e.id)}>Entrar em contato agora</Button>}{e.type==="INCOME"&&status!=="Pago"&&status!=="Cancelado"&&!isImportedEntry(e)&&<><Button size="small" variant="contained" onClick={()=>setChargeEntry(e)}>{chargeOf(e.id)?"Ver cobrança":"Cobrar online"}</Button><Button size="small" onClick={()=>sendCollection(e)}>REVAH</Button></>}{status!=="Pago"&&status!=="Cancelado"&&<Button size="small" onClick={()=>openEdit(e)}>Editar</Button>}{status!=="Pago"&&status!=="Cancelado"&&<Button size="small" onClick={()=>changeStatus(e,"Pago")}>Baixar</Button>}{status!=="Cancelado"&&status!=="Pago"&&<Button size="small" color="inherit" onClick={()=>changeStatus(e,"Cancelado")}>Cancelar</Button>}<Tooltip title={status==="Cancelado"?"Excluir definitivamente":"Cancelar lançamento"}><IconButton size="small" onClick={()=>status==="Cancelado"?void purgeOne(e):void remove(e)}><DeleteOutlinedIcon fontSize="small"/></IconButton></Tooltip></Box></Box>})}</Paper>
 <ContactNowDialog entryId={contactId} onClose={()=>setContactId(null)}/>
 <ChargeDialog entry={chargeEntry?{id:chargeEntry.id,description:chargeEntry.description,personName:chargeEntry.personName,amount:chargeEntry.amount,dueDate:chargeEntry.dueDate,phone:(chargeEntry as any).patient?.phone}:null} existing={chargeEntry?chargeOf(chargeEntry.id):undefined} onClose={()=>setChargeEntry(null)} onChanged={()=>void refresh()}/>
 <PayablesReportDialog open={payRepOpen} entries={entries} onClose={()=>setPayRepOpen(false)}/>
 <Dialog open={open} onClose={()=>{setOpen(false);setEditId(null)}} fullWidth maxWidth="sm"><DialogTitle>{editId?"Editar lançamento":"Novo lançamento"}</DialogTitle><DialogContent sx={{display:"grid",gap:2,pt:"12px!important"}}><TextField required label="Descrição" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/><TextField label="Pessoa / fornecedor / paciente (opcional)" value={form.personName} onChange={e=>setForm({...form,personName:e.target.value})}/><Autocomplete freeSolo options={expenseCategories} inputValue={form.category} onInputChange={(_,v)=>setForm(f=>({...f,category:v}))} renderInput={p=><TextField {...p} label="Categoria"/>}/>{form.type==="Despesa"&&<FormControlLabel control={<Checkbox checked={form.costCenter==="Aluguel"} onChange={e=>setForm(f=>({...f,costCenter:e.target.checked?"Aluguel":"Clínica"}))}/>} label="Entra no razão do aluguel"/>}<TextField select label="Tipo" value={form.type} onChange={e=>setForm({...form,type:e.target.value as "Receita"|"Despesa"})}><MenuItem value="Receita">Receita</MenuItem><MenuItem value="Despesa">Despesa</MenuItem></TextField><TextField required label="Valor (R$)" placeholder="Ex.: 1.250,90" value={form.value} onChange={e=>setForm({...form,value:e.target.value.replace(/[^\d.,]/g,"")})} onBlur={()=>setForm(f=>({...f,value:formatBRL(f.value)}))} error={form.value!==""&&!(parseBRL(form.value)>0)} helperText={form.value!==""&&!(parseBRL(form.value)>0)?"Informe um valor maior que zero":"Pode digitar com vírgula. Ex.: 1.250,90"} slotProps={{htmlInput:{inputMode:"decimal"},input:{startAdornment:<InputAdornment position="start">R$</InputAdornment>}}}/><Box sx={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:2}}><TextField required label="Vencimento" type="date" slotProps={{inputLabel:{shrink:true}}} value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/><TextField label="Competência" type="date" slotProps={{inputLabel:{shrink:true}}} value={form.competenceDate} onChange={e=>setForm({...form,competenceDate:e.target.value})}/></Box><Box sx={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:2}}><TextField select label="Forma" value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value as PaymentMethod})}>{["PIX","Cartão","Boleto","Transferência","Dinheiro","Promissória","Permuta","Cheque"].map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField><TextField select label="Recebimento via" value={form.provider} onChange={e=>setForm({...form,provider:e.target.value as PaymentProvider})}>{["Asaas","Stripe","Banco / Open Finance","Manual"].map(x=><MenuItem key={x} value={x}>{providerLabel(x)}</MenuItem>)}</TextField></Box>{isWmundiStaff()&&<TextField select label={entityOpts.length?"De qual empresa / pessoa é esta conta":"Razão social emissora"} value={form.issuerEntity} onChange={e=>setForm({...form,issuerEntity:e.target.value as IssuerEntity})} helperText="Consultas, tratamentos e assinaturas saem pelo Instituto Ravel. Venda de material (CompletoDonto Sales) sai pela Tecnoimplante.">{(entityOpts.length?entityOpts.map(o=>o.code):(["INSTITUTO_RAVEL","TECNOIMPLANTE"] as IssuerEntity[])).filter(x=>x!=="ALUGUEIS"||form.issuerEntity==="ALUGUEIS").map(x=><MenuItem key={x} value={x}>{issuerEntityLabels[x]}</MenuItem>)}</TextField>}<FormControlLabel control={<Checkbox checked={form.autoDebit} onChange={e=>setForm({...form,autoDebit:e.target.checked})}/>} label={"D\u00e9bito autom\u00e1tico: continua no relat\u00f3rio do m\u00eas e recebe baixa autom\u00e1tica no vencimento"}/>{!editId&&<FormControlLabel control={<Checkbox checked={form.recurring} onChange={e=>setForm({...form,recurring:e.target.checked})}/>} label={"Conta recorrente (repete a partir do vencimento informado)"}/>}{!editId&&form.recurring&&<Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"1fr 1fr 1fr"},gap:2}}><TextField select label="Periodicidade" value={form.frequency} onChange={e=>setForm({...form,frequency:e.target.value})}>{Object.entries(frequencyLabels).map(([v,l])=><MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField><TextField label="Quantas vezes" value={form.occurrences} onChange={e=>setForm({...form,occurrences:e.target.value.replace(/\D/g,"")})} helperText="Vazio = sem fim" slotProps={{htmlInput:{inputMode:"numeric"}}}/><TextField label={"At\u00e9 (opcional)"} type="date" slotProps={{inputLabel:{shrink:true}}} value={form.endDate} onChange={e=>setForm({...form,endDate:e.target.value})}/></Box>}{!editId&&form.recurring&&<FormControlLabel control={<Checkbox checked={form.amountIsVariable} onChange={e=>setForm({...form,amountIsVariable:e.target.checked})}/>} label={"Valor vari\u00e1vel (energia, \u00e1gua): lembrar de confirmar o valor todo m\u00eas"}/>}<TextField multiline minRows={2} label="Observações" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></DialogContent><DialogActions><Button onClick={()=>{setOpen(false);setEditId(null)}}>Cancelar</Button><Button variant="contained" disabled={saving} onClick={add}>{saving?"Salvando...":editId?"Salvar alterações":"Salvar lançamento"}</Button></DialogActions></Dialog>
<Dialog open={Boolean(settleTarget)} onClose={()=>{if(!settleBusy)setSettleTarget(null)}} fullWidth maxWidth="xs">
<DialogTitle>{"Dar baixa no lançamento"}</DialogTitle>
<DialogContent sx={{display:"grid",gap:2,pt:"12px!important"}}>
{settleTarget&&<Box sx={{p:1.5,borderRadius:2,bgcolor:"action.hover"}}><Typography sx={{fontWeight:800}}>{settleTarget.description}</Typography><Typography variant="body2" color="text.secondary">{`${settleTarget.personName} • ${money(settleTarget.amount)}`}</Typography></Box>}
<TextField label="Baixa registrada por" value={settleUserLabel} slotProps={{input:{readOnly:true}}} helperText={"Preenchido automaticamente com o usuário conectado."}/>
<TextField select label="Forma de pagamento" value={settleForm.paymentMethod} onChange={e=>setSettleForm({...settleForm,paymentMethod:e.target.value})}>{["PIX","Cartão","Boleto","Transferência","Dinheiro","Promissória","Permuta","Cheque"].map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
<TextField required label="Data do pagamento" type="date" value={settleForm.paidAt} onChange={e=>setSettleForm({...settleForm,paidAt:e.target.value})} slotProps={{inputLabel:{shrink:true},htmlInput:{max:new Date().toLocaleDateString("sv-SE")}}}/>
<TextField required={!receiptOptional} label={"Número do comprovante"} placeholder={"Ex.: ID da transação PIX, NSU do cartão"} value={settleForm.paymentReceipt} onChange={e=>setSettleForm({...settleForm,paymentReceipt:e.target.value})} helperText={receiptOptional?"Opcional para dinheiro e permuta.":"Obrigatório para conferência."}/>
<TextField select label="Para onde foi o valor?" value={settleForm.cashDestination} onChange={e=>setSettleForm({...settleForm,cashDestination:e.target.value})} helperText={"Aparece no fechamento de caixa."}><MenuItem value="AUTO">Automático (dinheiro fica no caixa; o resto vai para conta)</MenuItem><MenuItem value="CAIXA">Ficou no caixa</MenuItem><MenuItem value="CONTA">Foi enviado para uma conta</MenuItem></TextField>
{settleForm.cashDestination==="CONTA"&&<TextField label="Nome da conta" placeholder="Ex.: Banco Inter, Asaas, Caixa Econômica" value={settleForm.destinationAccount} onChange={e=>setSettleForm({...settleForm,destinationAccount:e.target.value})}/>}
<TextField multiline minRows={2} label={"Observação (opcional)"} value={settleForm.note} onChange={e=>setSettleForm({...settleForm,note:e.target.value})}/>
{settleError&&<Alert severity="error">{settleError}</Alert>}
</DialogContent>
<DialogActions><Button disabled={settleBusy} onClick={()=>setSettleTarget(null)}>Cancelar</Button><Button variant="contained" color="success" disabled={settleBusy} onClick={()=>void confirmSettle()}>{settleBusy?"Salvando...":"Confirmar baixa"}</Button></DialogActions>
</Dialog>
</Box>;
}

export default function Financial(){
 const [tab,setTab]=useState(0);
 return <Box><Tabs value={tab} onChange={(_,v)=>setTab(v)} sx={{mb:2}}><Tab label="Lançamentos"/><Tab label="Financeiro pacientes"/></Tabs>{tab===0?<FinancialLancamentos/>:<PatientsFinanceTab/>}</Box>;
}
