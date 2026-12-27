import { Suspense, lazy } from "react";
import { Route, Routes, useSearchParams } from "react-router-dom";
import { CircularProgress, Box } from "@mui/material";
import AppRoutes from "../routes/AppRoutes";
import MobileAgenda from "./MobileAgenda";
import MobilePatients from "./MobilePatients";
import MobileFinance from "./MobileFinance";
import MobileFlow from "./MobileFlow";
import MobileFace from "./MobileFace";
import MobilePatientFile from "./MobilePatientFile";
import MobileTeam from "./MobileTeam";
import MobileAlerts from "./MobileAlerts";
import Team from "../pages/Team";

const Financial = lazy(() => import("../pages/Financial"));

// Com "?tipo=" (Contas a pagar / a receber) abre a tela completa do financeiro; sem isso, o resumo do celular.
function FinanceSwitch() {
  const [params] = useSearchParams();
  return params.get("tipo") || params.get("paciente") ? <Financial /> : <MobileFinance />;
}

// Equipe: lista do celular; com "?editar=1" abre a tela completa para cadastrar e alterar.
function TeamSwitch() {
  const [params] = useSearchParams();
  return params.get("editar") ? <Team /> : <MobileTeam />;
}

// Telas próprias do celular. As que ainda não têm versão de celular caem na tela comum (dentro do menu do celular).
export default function MobileRoutes() {
  return (
    <Suspense fallback={<Box sx={{ display: "grid", placeItems: "center", p: 6 }}><CircularProgress /></Box>}>
      <Routes>
        <Route path="/agenda" element={<MobileAgenda />} />
        <Route path="/pacientes" element={<MobilePatients />} />
        <Route path="/ficha-paciente" element={<MobilePatientFile />} />
        <Route path="/equipe" element={<TeamSwitch />} />
        <Route path="/avisos" element={<MobileAlerts />} />
        <Route path="/painel-atendimentos" element={<MobileFlow />} />
        <Route path="/chegada-por-rosto" element={<MobileFace />} />
        <Route path="/financeiro" element={<FinanceSwitch />} />
        <Route path="*" element={<AppRoutes />} />
      </Routes>
    </Suspense>
  );
}
