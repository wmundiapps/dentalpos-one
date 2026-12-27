import { Alert, Box } from "@mui/material";
import { useLocation } from "react-router-dom";
import { pathAllowed, useMenuAccess } from "../config/menuAccess";
import { useEffect, type ReactNode } from "react";
import { syncProcedureDurations } from "../services/ProcedureDurations";

import DemoBanner from "./DemoBanner";
import SubscriptionBanner from "./SubscriptionBanner";
import FeatureTrialBanner from "./FeatureTrialBanner";
import AccountSetupDialog from "./AccountSetupDialog";
import EvaluationWidget from "./EvaluationWidget";
import Footer from "./Footer";
import Header from "./Header";
import PendingLockGate from "./PendingLockGate";
import ToastHost from "./ToastHost";
import UnbilledCheckHost from "./UnbilledCheckHost";
import PrintHeader from "./PrintHeader";
import Sidebar from "./Sidebar";
import { AlertsDrawerHost } from "./alerts/AlertsMenu";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({
  children,
}: LayoutProps) {
  useEffect(() => { void syncProcedureDurations(); }, []);
  const location = useLocation();
  const menuAccess = useMenuAccess();
  const blocked = !pathAllowed(location.pathname, menuAccess);

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
        backgroundImage: "radial-gradient(circle at 85% 0%, rgba(21,101,192,.08), transparent 28%), radial-gradient(circle at 15% 100%, rgba(0,172,193,.06), transparent 24%)",
      }}
    >
      <Sidebar />

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Header />
        <Box className="no-print"><DemoBanner /></Box>
        <Box className="no-print"><SubscriptionBanner /><FeatureTrialBanner /></Box>
        <ToastHost />
        <AccountSetupDialog />

        <Box
          component="main"
          sx={{
            flex: 1,
            // A agenda usa a tela toda (margens pequenas) para mostrar mais horários e pacientes.
            p: location.pathname.startsWith("/agenda") && !location.pathname.startsWith("/agendamento")
              ? { xs: 1, md: 1.5 }
              : { xs: 2, md: 4 },
          }}
        >
          <PrintHeader />
          {blocked ? <Alert severity="warning" sx={{ maxWidth: 640 }}>Seu departamento não tem acesso a esta tela. Peça ao administrador ou ao gestor para liberar em Configurações &gt; Permissões.</Alert> : <PendingLockGate>{children}</PendingLockGate>}
        </Box>

        <Footer />
      </Box>

      <Box className="no-print"><EvaluationWidget /></Box>
      <Box className="no-print"><AlertsDrawerHost /></Box>
      <UnbilledCheckHost />
    </Box>
  );
}
