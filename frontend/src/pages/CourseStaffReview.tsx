import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, CircularProgress, TextField, Typography } from "@mui/material";
import { brl, decideCourse, pendingReview, type Course } from "../services/CourseApi";

// Revisão da equipe antes de publicar (item 12 do playbook de reaproveitar): só a equipe WMundi acessa.
export default function CourseStaffReview() {
  const [list, setList] = useState<Course[] | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = () => pendingReview().then(setList).catch((e) => setError(e instanceof Error ? e.message : "Não foi possível carregar."));
  useEffect(() => { load(); }, []);

  async function decidir(id: string, approve: boolean) {
    try {
      await decideCourse(id, approve, reasons[id]);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível registrar a decisão.");
    }
  }

  if (error) return <Box sx={{ p: 3 }}><Alert severity="error">{error}</Alert></Box>;
  if (!list) return <Box sx={{ p: 3, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 720, mx: "auto" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 2 }}>Cursos aguardando revisão</Typography>
      {!list.length && <Alert severity="success">Nenhum curso pendente.</Alert>}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {list.map((c) => (
          <Card key={c.id} variant="outlined">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>{c.title}</Typography>
              <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{c.description}</Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{brl(c.priceAmount)}</Typography>
              <TextField fullWidth size="small" label="Motivo da recusa (se recusar)" sx={{ my: 2 }} value={reasons[c.id] || ""} onChange={(e) => setReasons((r) => ({ ...r, [c.id]: e.target.value }))} />
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button variant="contained" color="success" onClick={() => decidir(c.id, true)}>Aprovar</Button>
                <Button variant="outlined" color="error" onClick={() => decidir(c.id, false)}>Recusar</Button>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
