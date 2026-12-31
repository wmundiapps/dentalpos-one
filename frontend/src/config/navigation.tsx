import FaceRetouchingNaturalIcon from "@mui/icons-material/FaceRetouchingNatural";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import AssessmentIcon from "@mui/icons-material/Assessment";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import BarChartIcon from "@mui/icons-material/BarChart";
import BiotechIcon from "@mui/icons-material/Biotech";
import BugReportIcon from "@mui/icons-material/BugReport";
import ChatIcon from "@mui/icons-material/Chat";
import CleaningServicesIcon from "@mui/icons-material/CleaningServices";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DashboardIcon from "@mui/icons-material/Dashboard";
import BadgeIcon from "@mui/icons-material/Badge";
import DescriptionIcon from "@mui/icons-material/Description";
// import DesignServicesIcon from "@mui/icons-material/DesignServices"; // DPD oculto
import EventIcon from "@mui/icons-material/Event";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import FolderSharedIcon from "@mui/icons-material/FolderShared";
import ThreeDRotationIcon from "@mui/icons-material/ThreeDRotation";
import GroupsIcon from "@mui/icons-material/Groups";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import HubIcon from "@mui/icons-material/Hub";
import InsightsIcon from "@mui/icons-material/Insights";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import MonetizationOnIcon from "@mui/icons-material/MonetizationOn";
import PaymentsIcon from "@mui/icons-material/Payments";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import RateReviewIcon from "@mui/icons-material/RateReview";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import RequestQuoteIcon from "@mui/icons-material/RequestQuote";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import SettingsInputAntennaIcon from "@mui/icons-material/SettingsInputAntenna";
import SettingsIcon from "@mui/icons-material/Settings";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import SpaceDashboardIcon from "@mui/icons-material/SpaceDashboard";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import WorkIcon from "@mui/icons-material/Work";
import MedicalInformationIcon from "@mui/icons-material/MedicalInformation";
import { Box } from "@mui/material";
import { createSvgIcon } from "@mui/material/utils";
import type { ReactNode } from "react";

export interface NavigationItem { label: string; path: string; icon: ReactNode; }
export interface NavigationGroup { label: string; icon: ReactNode; color?: string; items: NavigationItem[]; }

const item = (label:string,path:string,icon:ReactNode):NavigationItem => ({label,path,icon});
const alphabetical = (items:NavigationItem[]) => [...items].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));

const ToothIcon = createSvgIcon(
  <path d="M7.5 2C5 2 3 4 3 6.8c0 1.7.6 3 1.2 4.3.5 1.1.8 2.4 1 3.9l.6 4.6c.2 1.4 1 2.4 2 2.4s1.6-.9 1.9-2.3l.6-3.2c.2-.9.9-1.5 1.7-1.5s1.5.6 1.7 1.5l.6 3.2c.3 1.4.9 2.3 1.9 2.3s1.8-1 2-2.4l.6-4.6c.2-1.5.5-2.8 1-3.9.6-1.3 1.2-2.6 1.2-4.3C21 4 19 2 16.5 2c-1.6 0-2.8.8-4.5.8S9.1 2 7.5 2z" />,
  "Tooth",
);

/** Icone do grupo: quadrado colorido com simbolo branco (legivel no menu escuro e no item selecionado). */
const tile = (icon: ReactNode, color: string): ReactNode => (
  <Box component="span" sx={{ width: 36, height: 36, borderRadius: "11px", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#fff", background: `linear-gradient(135deg, ${color}B3, ${color})`, boxShadow: `0 3px 10px ${color}66`, "& svg": { fontSize: 21 } }}>
    {icon}
  </Box>
);

/**
 * Regra 5787 (mantida):
 * - cada funcionalidade aparece UMA vez no menu;
 * - Marketing/REVAH concentra CRM e relacionamento;
 * - Financeiro e Administrativo sao grupos separados (relatorios cruzados ficam em Gestao);
 * - Laboratorio e um botao proprio no menu (visivel, sem submenu); Design fica so em Clinico;
 * - Relatorios ficam so em Gestao.
 */
export const navigationGroups:NavigationGroup[] = [
  {
    // Orçamento é o mecanismo de venda da clínica: grupo próprio, no topo, de fácil acesso (27/12/2026).
    label:"Orçamentos",
    icon:tile(<RequestQuoteIcon/>,"#16A34A"),
    color:"#16A34A",
    items:[
      item("Novo orçamento","/tabela-precos?novo=1",<RequestQuoteIcon/>),
      item("Central de orçamentos","/orcamentos-salvos",<RequestQuoteIcon/>),
      item("Tabela de preços","/tabela-precos",<RequestQuoteIcon/>),
    ]
  },
  {
    label:"Recepção",
    icon:tile(<SupportAgentIcon/>,"#3B6FE0"),
    color:"#3B6FE0",
    items:alphabetical([
      item("Agenda","/agenda",<EventIcon/>),
      item("Agendamento online","/agendamento-online",<EventIcon/>),
      item("Chegada por rosto","/chegada-por-rosto",<FaceRetouchingNaturalIcon/>),
      item("Equipe","/equipe",<GroupsIcon/>),
      item("Avaliação do Atendimento","/avaliacoes-atendimento",<RateReviewIcon/>),
      item("Clube da clínica","/clube",<MonetizationOnIcon/>),
      item("Offsmart (descontos)","/offsmart",<MonetizationOnIcon/>),
      item("Feliz 2027 (mensagem)","/feliz-2027",<EventIcon/>),
      item("Painel de Atendimentos","/painel-atendimentos",<GroupsIcon/>),
      item("Pacientes","/pacientes",<PeopleAltIcon/>),
      item("Jornada do Paciente","/jornada-paciente",<HubIcon/>),
    ])
  },
  {
    label:"Clínico",
    icon:tile(<ToothIcon/>,"#38A8E8"),
    color:"#38A8E8",
    items:alphabetical([
      item("Prontuário","/prontuario",<FolderSharedIcon/>),
      item("Documentos Clínicos","/documentos-clinicos",<DescriptionIcon/>),
      item("Escaneamentos","/escaneamentos",<ThreeDRotationIcon/>),
      item("Kit da Clínica","/kit-clinica",<BadgeIcon/>),
      item("Orçamentos e Tratamentos","/orcamentos-tratamentos",<RequestQuoteIcon/>),
      item("Orçamentos salvos","/orcamentos-salvos",<RequestQuoteIcon/>),
      item("Tabela de preços","/tabela-precos",<RequestQuoteIcon/>),
      item("Crescimento e metas","/crescimento",<MonetizationOnIcon/>),
      item("Rotina diária por setor","/rotina-diaria",<GroupsIcon/>),
      item("Equipe","/equipe",<GroupsIcon/>),
      item("CompletoDonto AI","/ceo-ia",<AutoAwesomeIcon/>),
      item("Assistente de IA","/assistente-ia",<AutoAwesomeIcon/>),
      // DPD oculto do menu em 20/09 por decisao do Robson. Rota e dados preservados.
            // item("CompletoDonto Design","/design",<DesignServicesIcon/>),
    ])
  },
  {
    label:"Laboratório",
    icon:tile(<BiotechIcon/>,"#8B5CF6"),
    color:"#8B5CF6",
    items:[
      item("Laboratório","/laboratorio",<BiotechIcon/>),
      item("Ordens do laboratório","/ordens-laboratorio",<BiotechIcon/>),
    ]
  },
  {
    label:"EMPREGOS E OPORTUNIDADES",
    icon:tile(<WorkIcon/>,"#E4572E"),
    color:"#E4572E",
    items:[
      item("Empregos e oportunidades","/mercado",<WorkIcon/>),
    ]
  },
  {
    label:"Marketing",
    icon:tile(<SendIcon/>,"#1FB894"),
    color:"#1FB894",
    items:alphabetical([
      item("CRM","/crm",<HubIcon/>),
      item("Comunicações","/comunicacoes",<ChatIcon/>),
      item("Chatbot e IA","/revah-chatbot",<ChatIcon/>),
      item("Leads","/revah-leads",<PeopleAltIcon/>),
      item("Prospecção","/prospeccao",<PeopleAltIcon/>),
      item("Parceiros de estoque","/parceiros-estoque",<PeopleAltIcon/>),
      item("Recall e Reativação","/recall",<SendIcon/>),
      item("Disparador de e-mail","/email-marketing",<SendIcon/>),
      item("Campanha de final de ano","/campanha-final-de-ano",<SendIcon/>),
      item("Central de Marketing","/marketing/central",<SendIcon/>),
      item("Disparos locais","/revah",<SendIcon/>),
      item("Canais de Envio","/canais-envio",<SettingsInputAntennaIcon/>),
    ])
  },
  {
    label:"Financeiro",
    icon:tile(<AccountBalanceWalletIcon/>,"#F0A020"),
    color:"#F0A020",
    items:[
      item("Visão geral","/financeiro",<PaymentsIcon/>),
      item("Recebíveis (a vencer)","/recebiveis",<PaymentsIcon/>),
      item("Atrasados","/recebiveis?situacao=atrasados",<PaymentsIcon/>),
      item("Baixas a autorizar","/baixas-pendentes",<PaymentsIcon/>),
      item("Contas a Receber","/financeiro?tipo=Receita",<PaymentsIcon/>),
      item("Contas a Pagar","/financeiro?tipo=Despesa",<ReceiptLongIcon/>),
      item("Cobranças","/pagamentos",<CreditCardIcon/>),
      item("Gerar financeiro","/pacientes?acao=financeiro",<PaymentsIcon/>),
      item("Recebimentos online","/recebimentos-online",<PaymentsIcon/>),
      item("Assinatura do paciente","/assinaturas",<CreditCardIcon/>),
      item("Digitalizar Financeiro","/financeiro/digitalizar",<ReceiptLongIcon/>),
      item("Contas por e-mail","/contas-por-email",<ReceiptLongIcon/>),
      item("Fechamento de caixa","/fechamento-caixa",<PaymentsIcon/>),
      item("Cofre (resgate Asaas)","/cofre",<AccountBalanceIcon/>),
      item("Rateio do condomínio","/rateio-condominio",<AccountBalanceIcon/>),
    ]
  },
  {
    label:"Administrativo",
    icon:tile(<AssignmentIcon/>,"#0E7C86"),
    color:"#0E7C86",
    items:alphabetical([
      item("Backoffice","/backoffice",<AccountBalanceIcon/>),
      item("Contábil e Fiscal","/contabil-fiscal",<AccountBalanceIcon/>),
      item("Automação Fiscal","/automacao-fiscal",<ReceiptLongIcon/>),
      item("Comprovantes fiscais","/comprovantes-fiscais",<ReceiptLongIcon/>),
      item("Evidências Operacionais","/evidencias-operacionais",<DescriptionIcon/>),
      item("Gestão Operacional","/operacional",<CleaningServicesIcon/>),
      item("Corpo Clínico","/corpo-clinico",<MedicalInformationIcon/>),
      item("RH e Gestão de Pessoas","/rh",<WorkIcon/>),
      item("Ponto por rosto (aparelho da clínica)","/ponto-facial",<FingerprintIcon/>),
    ])
  },
  {
    label:"Gestão",
    icon:tile(<BarChartIcon/>,"#8B5CF6"),
    color:"#8B5CF6",
    items:alphabetical([
      item("Dashboard","/",<DashboardIcon/>),
      item("Painel Executivo","/painel-executivo",<SpaceDashboardIcon/>),
      item("Centro de Comando","/centro-de-comando",<HubIcon/>),
      item("Centro de Inteligência","/centro-de-inteligencia",<InsightsIcon/>),
      item("Inteligência Financeira","/inteligencia-financeira",<MonetizationOnIcon/>),
      item("Índice de Saúde da Clínica","/indice-saude-clinica",<HealthAndSafetyIcon/>),
      item("Benchmark","/benchmark",<AssessmentIcon/>),
      item("Relatórios","/relatorios",<AssessmentIcon/>),
    ])
  },
  {
    label:"CompletoDonto Sales",
    icon:tile(<ShoppingBagIcon/>,"#E0457B"),
    color:"#E0457B",
    items:alphabetical([
      item("Loja e Vendas","/sales",<PointOfSaleIcon/>),
      item("Estoque","/estoque",<Inventory2Icon/>),
    ])
  },
  {
    label:"Acadêmico",
    icon:tile(<SchoolIcon/>,"#6366F1"),
    color:"#6366F1",
    items:alphabetical([
      item("Visão geral","/academico",<SpaceDashboardIcon/>),
      item("Rede acadêmica","/rede",<GroupsIcon/>),
      item("Alunos","/academico?secao=alunos",<PeopleAltIcon/>),
      item("Cursos","/academico?secao=cursos",<SchoolIcon/>),
      item("Cursos à venda","/cursos",<SchoolIcon/>),
      item("Professores","/academico?secao=professores",<GroupsIcon/>),
      item("Turmas","/academico?secao=turmas",<EventIcon/>),
      item("Financeiro acadêmico","/academico?secao=financeiro",<PaymentsIcon/>),
      item("Frequência e documentos","/academico?secao=documentos",<DescriptionIcon/>),
    ])
  },
  {
    label:"Configurações",
    icon:tile(<SettingsIcon/>,"#64748B"),
    color:"#64748B",
    items:alphabetical([
      item("Configurações","/configuracoes",<SettingsIcon/>),
      item("Clínicas e unidades","/clinicas",<LocalHospitalIcon/>),
      item("Integrações","/integracoes",<HubIcon/>),
      item("Importar dados","/importar-dados",<UploadFileIcon/>),
      item("Permissões","/permissoes",<AdminPanelSettingsIcon/>),
      item("CompletoDonto Split","/modo-split",<HubIcon/>),
      item("Agendamento automático","/agendamento-automatico",<HubIcon/>),
      item("Campanhas automáticas","/campanhas-automaticas",<HubIcon/>),
      item("Sugestões e Problemas","/sugestoes-problemas",<BugReportIcon/>),
    ])
  }
];

export const navigationItems = navigationGroups.flatMap(g=>g.items);
