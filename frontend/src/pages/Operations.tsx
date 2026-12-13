import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField,
  Paper,
  Typography,
} from "@mui/material";

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CleaningServicesIcon from "@mui/icons-material/CleaningServices";
import EngineeringIcon from "@mui/icons-material/Engineering";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import InventoryIcon from "@mui/icons-material/Inventory";
import MenuBookIcon from "@mui/icons-material/MenuBook";

interface OpRow { title: string; detail: string; path?: string; daysLeft?: number }
interface OpData { hoje: OpRow[]; manutencoes: OpRow[]; compras: OpRow[]; validade: OpRow[]; proximos: OpRow[] }
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
async function loadOperations(): Promise<OpData> {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  const r = await fetch(`${API}/operations/summary`, { headers: { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as OpData;
}

const documentos = [
  {
    codigo: "POP-001",
    titulo: "Preparação do café",
    categoria: "Copa",
  },
  {
    codigo: "IT-002",
    titulo: "Limpeza dos banheiros",
    categoria: "Limpeza",
  },
  {
    codigo: "POP-003",
    titulo: "Acondicionamento de resíduos hospitalares",
    categoria: "Biossegurança",
  },
  {
    codigo: "IT-004",
    titulo: "Teste diário da autoclave",
    categoria: "Esterilização",
  },
];

export default function Operations() {
  const [docOpen,setDocOpen]=useState(false);
  const navigate = useNavigate();
  const [lista,setLista]=useState<{titulo:string;itens:OpRow[]}|null>(null);
  const [op,setOp]=useState<OpData>({hoje:[],manutencoes:[],compras:[],validade:[],proximos:[]});
  const [erro,setErro]=useState("");
  useEffect(()=>{loadOperations().then(setOp).catch(e=>setErro(e instanceof Error?e.message:"Erro ao carregar."))},[]);
  const abrir=(titulo:string,itens:OpRow[])=>setLista({titulo,itens});
  const [docs,setDocs]=useState(documentos);
  const [doc,setDoc]=useState({tipo:"POP",codigo:"",titulo:"",categoria:"",responsavel:"",versao:"1.0",revisao:"",conteudo:""});
  const saveDoc=()=>{if(!doc.codigo.trim()||!doc.titulo.trim())return;setDocs([{codigo:doc.codigo.trim(),titulo:doc.titulo.trim(),categoria:doc.categoria.trim()||"Geral"},...docs]);setDocOpen(false)};
  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Gestão Operacional
      </Typography>

      <Typography color="text.secondary" sx={{ mt: 1, mb: 4 }}>
        Limpeza, manutenção, biossegurança, POPs, ITs e materiais de consumo.
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(2, 1fr)",
            xl: "repeat(4, 1fr)",
          },
          gap: 3,
        }}
      >
        <PainelResumo onClick={() => abrir("Rotinas de hoje e atrasadas", op.hoje)} titulo="Rotinas de hoje e atrasadas" valor={String(op.hoje.length)} icone={<AssignmentTurnedInIcon />} />
        <PainelResumo onClick={() => abrir("Autoclave e manutenções", op.manutencoes)} titulo="Autoclave e manutenções" valor={String(op.manutencoes.length)} icone={<EngineeringIcon />} />
        <PainelResumo onClick={() => abrir("Itens para compra (estoque no mínimo)", op.compras)} titulo="Itens para compra" valor={String(op.compras.length)} icone={<InventoryIcon />} />
        <PainelResumo onClick={() => abrir("Produtos vencendo em 30 dias", op.validade)} titulo="Produtos vencendo (30 dias)" valor={String(op.validade.length)} icone={<CleaningServicesIcon />} />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            lg: "1.4fr 1fr",
          },
          gap: 3,
          mt: 4,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 3,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Próximos vencimentos (10 dias)</Typography>
          {erro && <Typography color="error">{erro}</Typography>}
          {!erro && op.proximos.length === 0 && <Typography color="text.secondary">Nada vencendo nos próximos 10 dias. Cadastre alvará, teste da autoclave e outros em Configurações &gt; Lembretes de vencimento.</Typography>}
          {op.proximos.map((r, i) => (
            <Box key={i} onClick={() => r.path && navigate(r.path)} sx={{ py: 1.2, borderBottom: "1px solid", borderColor: "divider", cursor: r.path ? "pointer" : "default" }}>
              <Typography sx={{ fontWeight: 600 }}>{r.title}</Typography>
              <Typography variant="body2" color="text.secondary">{r.detail}</Typography>
            </Box>
          ))}
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 3,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Alertas operacionais</Typography>
          {[...op.hoje.map(r => ({ ...r, cor: "error" as const, tag: "Atrasado / hoje" })), ...op.validade.map(r => ({ ...r, cor: "warning" as const, tag: "Validade" })), ...op.compras.map(r => ({ ...r, cor: "info" as const, tag: "Comprar" }))].slice(0, 30).map((a, i) => (
            <Box key={i} onClick={() => a.path && navigate(a.path)} sx={{ p: 2, mb: 1.5, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid", borderColor: "divider", cursor: a.path ? "pointer" : "default" }}>
              <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{a.title}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{a.detail}</Typography>
              <Chip size="small" label={a.tag} color={a.cor} />
            </Box>
          ))}
          {!erro && op.hoje.length + op.validade.length + op.compras.length === 0 && <Typography color="text.secondary">Nenhum alerta no momento.</Typography>}
        </Paper>
      </Box>

      <Dialog open={Boolean(lista)} onClose={()=>setLista(null)} fullWidth maxWidth="sm"><DialogTitle>{lista?.titulo}</DialogTitle><DialogContent>{lista && lista.itens.length===0 && <Typography color="text.secondary">Nada nesta lista.</Typography>}{lista?.itens.map((t,i)=><Box key={i} onClick={()=>{if(t.path){setLista(null);navigate(t.path)}}} sx={{py:1,borderBottom:"1px solid",borderColor:"divider",cursor:t.path?"pointer":"default"}}><Typography sx={{fontWeight:600}}>{t.title}</Typography><Typography variant="body2" color="text.secondary">{t.detail}</Typography></Box>)}</DialogContent><DialogActions><Button onClick={()=>setLista(null)}>Fechar</Button></DialogActions></Dialog>
      <Dialog open={docOpen} onClose={()=>setDocOpen(false)} fullWidth maxWidth="md"><DialogTitle>Novo POP / IT</DialogTitle><DialogContent sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"1fr 1fr"},gap:2,pt:"12px!important"}}><TextField select label="Tipo" value={doc.tipo} onChange={e=>setDoc({...doc,tipo:e.target.value})}>{["POP","IT"].map(v=><MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField><TextField required label="Código" placeholder="POP-005" value={doc.codigo} onChange={e=>setDoc({...doc,codigo:e.target.value})}/><TextField required label="Título" value={doc.titulo} onChange={e=>setDoc({...doc,titulo:e.target.value})}/><TextField label="Categoria / setor" value={doc.categoria} onChange={e=>setDoc({...doc,categoria:e.target.value})}/><TextField label="Responsável" value={doc.responsavel} onChange={e=>setDoc({...doc,responsavel:e.target.value})}/><TextField label="Versão" value={doc.versao} onChange={e=>setDoc({...doc,versao:e.target.value})}/><TextField type="date" label="Revisão" value={doc.revisao} onChange={e=>setDoc({...doc,revisao:e.target.value})} slotProps={{inputLabel:{shrink:true}}}/><TextField multiline rows={5} label="Conteúdo / instruções" value={doc.conteudo} onChange={e=>setDoc({...doc,conteudo:e.target.value})} sx={{gridColumn:{md:"1/-1"}}}/></DialogContent><DialogActions><Button onClick={()=>setDocOpen(false)}>Cancelar</Button><Button variant="contained" onClick={saveDoc}>Salvar documento</Button></DialogActions></Dialog>

      <Paper
        elevation={0}
        sx={{
          mt: 3,
          p: 3,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            mb: 3,
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Biblioteca de POPs e ITs
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Procedimentos e instruções de trabalho da clínica.
            </Typography>
          </Box>

          <Button variant="contained" startIcon={<MenuBookIcon />} onClick={()=>setDocOpen(true)}>Novo documento</Button>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(2, 1fr)",
              xl: "repeat(4, 1fr)",
            },
            gap: 2,
          }}
        >
          {docs.map((documento) => (
            <Paper
              key={documento.codigo}
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 2,
              }}
            >
              <Chip
                size="small"
                label={documento.codigo}
                color="primary"
                sx={{ mb: 2 }}
              />

              <Typography sx={{ fontWeight: 700 }}>
                {documento.titulo}
              </Typography>

              <Typography variant="body2" color="text.secondary">
                {documento.categoria}
              </Typography>
            </Paper>
          ))}
        </Box>
      </Paper>

      <Paper
        elevation={0}
        sx={{
          mt: 3,
          p: 3,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          display: "flex",
          alignItems: "center",
          gap: 2,
        }}
      >
        <HealthAndSafetyIcon color="primary" fontSize="large" />

        <Box>
          <Typography sx={{ fontWeight: 700 }}>
            Manual de Biossegurança
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Treinamentos, resíduos, esterilização, EPIs e prevenção de riscos.
          </Typography>
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Button variant="outlined">Abrir manual</Button>
      </Paper>
    </Box>
  );
}

interface PainelResumoProps {
  titulo: string;
  valor: string;
  icone: React.ReactNode;
  onClick?: () => void;
}

function PainelResumo({
  titulo,
  valor,
  icone,
  onClick,
}: PainelResumoProps) {
  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        cursor: onClick ? "pointer" : "default",
        "&:hover": onClick ? { borderColor: "primary.main" } : {},
        p: 3,
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Box
        sx={{
          width: 46,
          height: 46,
          borderRadius: 2,
          bgcolor: "primary.main",
          color: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mb: 2,
        }}
      >
        {icone}
      </Box>

      <Typography color="text.secondary">{titulo}</Typography>

      <Typography variant="h4" sx={{ fontWeight: 700, mt: 1 }}>
        {valor}
      </Typography>
    </Paper>
  );
}