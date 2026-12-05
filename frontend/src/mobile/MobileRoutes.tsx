import { Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { CircularProgress, Box } from "@mui/material";
import AppRoutes from "../routes/AppRoutes";
import MobileAgenda from "./MobileAgenda";
import MobilePatients from "./MobilePatients";
import MobileFinance from "./MobileFinance";
import MobileFlow from "./MobileFlow";
import MobileFace from "./MobileFace";

// Telas próprias do celular. As que ainda não têm versão de celular caem na tela comum (dentro do menu do celular).
export default function MobileRoutes() {
  return (
    <Suspense fallback={<Box sx={{ display: "grid", placeItems: "center", p: 6 }}><CircularProgress /></Box>}>
      <Routes>
        <Route path="/agenda" element={<MobileAgenda />} />
        <Route path="/pacientes" element={<MobilePatients />} />
        <Route path="/painel-atendimentos" element={<MobileFlow />} />
        <Route path="/chegada-por-rosto" element={<MobileFace />} />
        <Route path="/financeiro" element={<MobileFinance />} />
        <Route path="*" element={<AppRoutes />} />
      </Routes>
    </Suspense>
  );
}
