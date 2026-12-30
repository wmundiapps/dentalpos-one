import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Rating, TextField, Typography } from "@mui/material";
import {
  issueCertificate, markWatched, myEnrollments, refundEnrollment, reviewCourse,
  type MyEnrollment,
} from "../services/CourseApi";

// Área "Meus cursos" do aluno (item 12 do playbook de reaproveitar): assistir, avaliar e emitir certificado.
function Item({ e, onChange }: { e: MyEnrollment; onChange: () => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [rating, setRating] = useState<number | null>(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [certCode, setCertCode] = useState<string | null>(null);

  const refundable = e.status === "PAGA" && e.refundableUntil && new Date(e.refundableUntil).getTime() > Date.now();

  async function assistir(lessonId: string) {
    setPlaying(lessonId);
    if (!e.watchedAt) { try { await markWatched(e.id); } catch { /* segue mesmo assim */ } }
  }

  async function avaliar() {
    if (!rating) return;
    setBusy(true);
    setError("");
    try {
      await reviewCourse(e.id, rating, comment);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar a avaliação.");
    } finally {
      setBusy(false);
    }
  }

  async function pedirReembolso() {
    if (!confirm("Tem certeza? Você perde o acesso ao curso e o valor é estornado.")) return;
    setBusy(true);
    setError("");
    try {
      await refundEnrollment(e.id);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível estornar.");
    } finally {
      setBusy(false);
    }
  }

  async function emitirCertificado() {
    setBusy(true);
    setError("");
    try {
      const c = await issueCertificate(e.id);
      setCertCode(c.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível emitir o certificado.");
    } finally {
      setBusy(false);
    }
  }

  if (e.status === "REEMBOLSADA") {
    return <Card variant="outlined"><CardContent><Typography sx={{ fontWeight: 700 }}>{e.courseTitle}</Typography><Chip size="small" label="Reembolsado" sx={{ mt: 1 }} /></CardContent></Card>;
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>{e.courseTitle}</Typography>
        {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, my: 2 }}>
          {e.lessons.map((l, i) => (
            <Box key={l.id}>
              <Button size="small" variant="text" onClick={() => assistir(l.id)}>{i + 1}. {l.title}</Button>
              {playing === l.id && (
                <Box sx={{ aspectRatio: "16/9", mt: 1 }}>
                  <iframe
                    width="100%" height="100%" style={{ border: 0 }}
                    src={`https://www.youtube-nocookie.com/embed/${l.youtubeId}`}
                    title={l.title} allowFullScreen
                  />
                </Box>
              )}
            </Box>
          ))}
        </Box>

        {refundable && (
          <Button size="small" color="error" onClick={pedirReembolso} disabled={busy}>Desistir e pedir reembolso (até {new Date(e.refundableUntil!).toLocaleDateString("pt-BR")})</Button>
        )}

        {e.watchedAt && !e.alreadyReviewed && (
          <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Avaliar curso</Typography>
            <Rating value={rating} onChange={(_, v) => setRating(v)} />
            <TextField fullWidth multiline minRows={2} placeholder="Comentário (opcional)" value={comment} onChange={(ev) => setComment(ev.target.value)} sx={{ my: 1 }} />
            <Button size="small" variant="contained" onClick={avaliar} disabled={busy}>Enviar avaliação</Button>
          </Box>
        )}

        <Box sx={{ mt: 2 }}>
          {e.certificateIssuedAt || certCode ? (
            <Alert severity="success">Certificado emitido{certCode ? ` — código ${certCode}` : ""}.</Alert>
          ) : (
            <Button size="small" variant="outlined" onClick={emitirCertificado} disabled={busy}>Emitir certificado</Button>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

export default function MyCourses() {
  const [list, setList] = useState<MyEnrollment[] | null>(null);
  const [error, setError] = useState("");

  const load = () => myEnrollments().then(setList).catch((e) => setError(e instanceof Error ? e.message : "Não foi possível carregar seus cursos."));
  useEffect(() => { load(); }, []);

  if (error) return <Box sx={{ p: 3 }}><Alert severity="info">{error}</Alert></Box>;
  if (!list) return <Box sx={{ p: 3, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 820, mx: "auto" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 2 }}>Meus cursos</Typography>
      {!list.length && <Alert severity="info">Você ainda não comprou nenhum curso.</Alert>}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {list.map((e) => <Item key={e.id} e={e} onChange={load} />)}
      </Box>
    </Box>
  );
}
