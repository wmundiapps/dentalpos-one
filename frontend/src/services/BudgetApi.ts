const API_BASE=(import.meta.env.VITE_API_URL||"http://localhost:3000/api").replace(/\/$/,"");
function headers(){const token=localStorage.getItem("accessToken")||localStorage.getItem("token")||localStorage.getItem("dentalpos.accessToken")||localStorage.getItem("dentalpos.token");const clinicId=localStorage.getItem("dentalpos.clinicId");return {"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{ }),...(clinicId?{"X-Clinic-ID":clinicId}:{})}}
async function req<T>(p:string,i?:RequestInit):Promise<T>{const r=await fetch(`${API_BASE}${p}`,{...i,headers:{...headers(),...(i?.headers||{})}});if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.error||`Erro HTTP ${r.status}`)}return r.status===204?undefined as T:r.json()}
export type BudgetRow={id:string;patientId:string;description:string;totalAmount:number;installments:number;installmentValue:number;status:string;discountPercent:number;entryAmount:number;monthlyRatePercent:number;paymentMethod:string;paymentProvider:string;validUntil:string;patient?:{fullName:string}};
export const listBudgets=()=>req<BudgetRow[]>('/budgets');
export const createBudget=(data:any)=>req<BudgetRow>('/budgets',{method:'POST',body:JSON.stringify(data)});
export const approveBudget=(id:string,dues?:{firstDueDate?:string;entryDueDate?:string;issuerEntity?:string})=>req<BudgetRow>(`/budget/${id}/approve`,{method:'POST',body:JSON.stringify(dues||{})});
export const sendBudgetEmail=(id:string,body:{pdfBase64:string;fileName:string;to?:string})=>req<{ok:boolean;to:string}>(`/budget/${id}/send-email`,{method:'POST',body:JSON.stringify(body)});
export const cancelBudget=(id:string)=>req<BudgetRow>(`/budget/${id}`,{method:'DELETE'});

export const deleteBudget=(id:string)=>req<{ok:boolean}>(`/budget/${id}/permanent`,{method:'DELETE'});

export const updateBudgetDueDates=(id:string,dues:Array<{installment:number;dueDate:string}>)=>req<BudgetRow>(`/budget/${id}/due-dates`,{method:'PUT',body:JSON.stringify({dues})});

export type BoletoIssue={boletos:Array<{installment:number;amount:number;dueDate:string;bankSlipUrl:string|null;digitableLine:string|null;error?:string}>;pdfBase64:string|null;patientName:string};
export const issueBudgetBoletos=(id:string)=>req<BoletoIssue>(`/budget/${id}/boletos`,{method:'POST',body:'{}'});
