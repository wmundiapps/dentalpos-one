import { APP_NAME } from "./config/appMode";
import { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import Layout from "./components/Layout";
import AppRoutes from "./routes/AppRoutes";
import Login from "./pages/Login";
import PublicBooking from "./pages/PublicBooking";
import SignupTrial from "./pages/SignupTrial";
import ProfessionalFinder from "./pages/ProfessionalFinder";
import TalkToUs from "./pages/TalkToUs";
import Privacy from "./pages/Privacy";
import PasswordReset from "./pages/PasswordReset";
import CookieBanner from "./lgpd/CookieBanner";
import { capturarGclid, observarConsentimentoAds } from "./lgpd/googleAds";
import PoliticaPrivacidade from "./lgpd/PoliticaPrivacidade";
import TermosDeUso from "./lgpd/TermosDeUso";
import PortalTitular from "./lgpd/PortalTitular";
import RastreioPublico from "./pages/edu/RastreioPublico";
import SitePublico from "./pages/public/SitePublico";
import Descadastro from "./pages/public/Descadastro";
import CertificatePublic from "./pages/CertificatePublic";
import EmployeePortal from "./pages/EmployeePortal";
import PoloPunch from "./pages/PoloPunch";
import PatientSurveyPublic from "./pages/PatientSurveyPublic";
import {
  clearClientSession,
  demoSalesUrl,
  formatDemoDate,
  type DemoAccessSnapshot,
  writeDemoAccess,
  writeSessionUser,
} from "./services/DemoAccess";

import Apresentacao from "./edu/apresentacao/Apresentacao";
import { EDU_ONLY } from "./config/appMode";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const PUBLIC_LGPD = ["/privacidade", "/termos", "/portal-titular", "/rastreio"];
// Marketing: site institucional/landing pages e descadastro em 1 clique (sem login).
const isPublicMkt = (p: string) => p.startsWith("/site/") || p.startsWith("/descadastro/");

type SessionState = "checking" | "valid" | "invalid" | "unavailable" | "expired";

function currentAppPath() {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const pathname = window.location.pathname;
  if (base && pathname.startsWith(base)) {
    return pathname.slice(base.length) || "/";
  }
  return pathname;
}

function clearSession() {
  clearClientSession();
}

function AppShell() {
  const appPath = currentAppPath().replace(/\/$/, "") || "/";
  const [session, setSession] = useState<SessionState>(() =>
    localStorage.getItem("dentalpos.token") ? "checking" : "invalid",
  );
  const [expiredDemo, setExpiredDemo] = useState<DemoAccessSnapshot | null>(null);

  // Google Ads com consentimento (item 9 do playbook): guarda o gclid da chegada e só carrega o
  // Google depois que o visitante aceitar cookies de campanha (ver lgpd/googleAds.ts e CookieBanner).
  useEffect(() => {
    capturarGclid();
    return observarConsentimentoAds();
  }, []);

  const validateSession = async () => {
    const token = localStorage.getItem("dentalpos.token");
    if (!token) {
      setSession("invalid");
      return;
    }

    setSession("checking");
    const clinicId = localStorage.getItem("dentalpos.clinicId") || "";

    try {
      const response = await fetch(`${API}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(clinicId ? { "X-Clinic-ID": clinicId } : {}),
        },
      });

      if (response.status === 401 || response.status === 403) {
        clearSession();
        setSession("invalid");
        return;
      }

      if (!response.ok) {
        setSession("unavailable");
        return;
      }

      const data = await response.json();
      writeSessionUser(data);
      writeDemoAccess(data.demo);
      if (data.clinicId) localStorage.setItem("dentalpos.clinicId", data.clinicId);

      if (data.demo?.isDemo && data.demo?.phase === "ENDED") {
        setExpiredDemo(data.demo);
        setSession("expired");
        return;
      }

      setExpiredDemo(null);
      setSession("valid");
    } catch {
      setSession("unavailable");
    }
  };

  useEffect(() => {
    if (
      appPath !== "/agendamento-online" &&
      appPath !== "/demo" &&
      appPath !== "/experience" &&
      appPath !== "/cadastro" &&
      appPath !== "/profissionais" &&
      appPath !== "/falar" &&
      appPath !== "/privacidade" &&
      appPath !== "/redefinir-senha" &&
      appPath !== "/colaborador" &&
      !appPath.startsWith("/ponto/") &&
      !appPath.startsWith("/avaliar/") &&
      !PUBLIC_LGPD.includes(appPath) &&
      !isPublicMkt(appPath)
    ) void validateSession();
  }, [appPath]);

  if (appPath.startsWith("/avaliar/")) {
    return <PatientSurveyPublic token={decodeURIComponent(appPath.slice("/avaliar/".length))} />;
  }

  if (appPath.startsWith("/ponto/")) {
    return <PoloPunch slug={decodeURIComponent(appPath.slice("/ponto/".length)).toLowerCase()} />;
  }

  if (appPath === "/colaborador") {
    return <EmployeePortal />;
  }

  if (appPath === "/agendamento-online") {
    return <PublicBooking />;
  }

  if (appPath === "/demo" || appPath === "/experience" || appPath === "/cadastro") {
    return <SignupTrial />;
  }

  if (appPath === "/privacidade") {
    return <Privacy />;
  }

  if (appPath === "/falar") {
    return <TalkToUs />;
  }

  if (appPath === "/profissionais") {
    return <ProfessionalFinder />;
  }

  if (appPath === "/redefinir-senha") {
    return <PasswordReset />;
  }

  // Apresentação pública do EduMaster (modo EduMaster): sem login.
  if (EDU_ONLY && appPath === "/apresentacao") return <Apresentacao />;

  // Páginas públicas de privacidade (LGPD): sem login.
  // Rastreio público de protocolos (Central de Atendimento): sem login.
  if (appPath === "/rastreio") return <RastreioPublico />;
  if (appPath === "/privacidade") return <PoliticaPrivacidade />;
  if (appPath === "/termos") return <TermosDeUso />;
  if (appPath === "/portal-titular") return <PortalTitular />;
  if (appPath.startsWith("/site/")) return <SitePublico />;
  if (appPath.startsWith("/descadastro/")) return <Descadastro />;
  // Verificação pública de certificado de curso (item 12 do playbook de reaproveitar): sem login.
  if (appPath.startsWith("/certificado/")) return <CertificatePublic code={decodeURIComponent(appPath.slice("/certificado/".length))} />;

  if (session === "invalid") return <Login />;

  if (session === "checking") {
    return (
      <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
        <Box sx={{ textAlign: "center" }}>
          <CircularProgress size={36} />
          <Typography color="text.secondary" sx={{ mt: 2 }}>Validando sessão...</Typography>
        </Box>
      </Box>
    );
  }

  if (session === "expired") {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          p: 2,
          bgcolor: "background.default",
        }}
      >
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, width: "min(620px,100%)" }}>
          <Alert severity="warning" sx={{ mb: 2 }}>
            O EXPERIENCE gratuito foi encerrado.
          </Alert>
          <Typography variant="h4" sx={{ fontWeight: 950 }}>Seus dados continuam preservados</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 1 }}>
            O período gratuito terminou em {formatDemoDate(expiredDemo?.endAt)}.
            Pacientes, agenda e histórico não são apagados automaticamente pelo vencimento do EXPERIENCE.
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Para reativar o acesso e continuar utilizando o {APP_NAME}, solicite uma proposta comercial.
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              onClick={() => {
                window.location.href = demoSalesUrl();
              }}
            >
              Solicitar proposta
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                clearSession();
                setSession("invalid");
              }}
            >
              Sair
            </Button>
          </Box>
        </Paper>
      </Box>
    );
  }

  if (session === "unavailable") {
    return (
      <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, width: "min(520px,100%)" }}>
          <Alert severity="warning" sx={{ mb: 2 }}>A API do {APP_NAME} não respondeu. Nenhum dado foi alterado.</Alert>
          <Typography variant="h6" sx={{ fontWeight: 900 }}>Ambiente indisponível</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
            Verifique o backend e tente novamente. Em homologação pública, esta tela evita operar com uma sessão não validada.
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button variant="contained" onClick={() => void validateSession()}>Tentar novamente</Button>
            <Button
              variant="outlined"
              onClick={() => {
                clearSession();
                setSession("invalid");
              }}
            >
              Voltar ao login
            </Button>
          </Box>
        </Paper>
      </Box>
    );
  }

  return (
    <Layout>
      <AppRoutes />
    </Layout>
  );
}

/** Aviso de cookies (LGPD) em todas as telas: nada pré-marcado; cookies opcionais só com escolha do visitante. */
export default function App() {
  return (
    <>
      <AppShell />
      <CookieBanner />
    </>
  );
}
