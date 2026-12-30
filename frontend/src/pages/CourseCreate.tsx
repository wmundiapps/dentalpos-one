import { useState } from "react";
import { Alert, Box, Button, IconButton, Paper, TextField, Typography } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import { useNavigate } from "react-router-dom";
import { createCourse } from "../services/CourseApi";

// Instrutor cria o curso (item 12 do playbook de reaproveitar): fica "aguardando revisão" até a equipe aprovar.
export default function CourseCreate() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceAmount, setPriceAmount] = useState("");
  const [lessons, setLessons] = useState([{ title: "", url: "" }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  async function submit() {
    setError("");
    setBusy(true);
    try {
      await createCourse({ title, description, priceAmount: Number(priceAmount), lessons });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar o curso.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Box sx={{ p: 3, maxWidth: 560, mx: "auto" }}>
        <Alert severity="success">Curso enviado! A equipe vai revisar antes de publicar — avisamos quando estiver no ar.</Alert>
        <Button sx={{ mt: 2 }} variant="contained" onClick={() => navigate("/cursos")}>Voltar ao catálogo</Button>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 640, mx: "auto" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 2 }}>Criar curso</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <TextField fullWidth label="Título" value={title} onChange={(e) => setTitle(e.target.value)} sx={{ mb: 2 }} />
        <TextField fullWidth multiline minRows={4} label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} sx={{ mb: 2 }} />
        <TextField fullWidth label="Preço (R$)" value={priceAmount} onChange={(e) => setPriceAmount(e.target.value)} slotProps={{ htmlInput: { inputMode: "decimal" } }} sx={{ mb: 2 }} />
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Aulas (link do YouTube — recomendado "não listado")</Typography>
        {lessons.map((l, i) => (
          <Box key={i} sx={{ display: "flex", gap: 1, mb: 1 }}>
            <TextField size="small" label={`Título da aula ${i + 1}`} value={l.title} onChange={(e) => setLessons((ls) => ls.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} sx={{ flex: 1 }} />
            <TextField size="small" label="Link do YouTube" value={l.url} onChange={(e) => setLessons((ls) => ls.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} sx={{ flex: 1 }} />
            <IconButton onClick={() => setLessons((ls) => ls.filter((_, j) => j !== i))} disabled={lessons.length === 1}><DeleteIcon /></IconButton>
          </Box>
        ))}
        <Button startIcon={<AddIcon />} onClick={() => setLessons((ls) => [...ls, { title: "", url: "" }])}>Adicionar aula</Button>
        <Button fullWidth variant="contained" size="large" sx={{ mt: 3 }} disabled={busy} onClick={submit}>{busy ? "Enviando..." : "Enviar para revisão"}</Button>
      </Paper>
    </Box>
  );
}
