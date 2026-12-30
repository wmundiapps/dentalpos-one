import { useEffect, useState } from "react";
import { Alert, Box, Paper, Typography } from "@mui/material";
import { certificatePublic, type Certificate } from "../services/CourseApi";

// Página pública de verificação de certificado (item 12 do playbook de reaproveitar): sem login.
export default function CertificatePublic({ code }: { code: string }) {
  const [cert, setCert] = useState<Certificate | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    certificatePublic(code).then(setCert).catch((e) => setError(e instanceof Error ? e.message : "Certificado não encontrado."));
  }, [code]);

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, width: "min(560px,100%)", textAlign: "center" }}>
        {error && <Alert severity="error">{error}</Alert>}
        {cert && (
          <>
            <Typography variant="overline" color="text.secondary">Certificado válido</Typography>
            <Typography variant="h5" sx={{ fontWeight: 900, my: 1 }}>{cert.studentName}</Typography>
            <Typography sx={{ mb: 2 }}>concluiu o curso</Typography>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>"{cert.courseTitle}"</Typography>
            <Typography variant="body2" color="text.secondary">Emitido em {new Date(cert.issuedAt).toLocaleDateString("pt-BR")} · Código {cert.code}</Typography>
          </>
        )}
      </Paper>
    </Box>
  );
}
