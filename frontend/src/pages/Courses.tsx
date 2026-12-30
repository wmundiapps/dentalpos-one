import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardActionArea, CardContent, CircularProgress, Rating, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { brl, catalog, type Course } from "../services/CourseApi";

// Catálogo de cursos do marketplace (item 12 do playbook de reaproveitar).
export default function Courses() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    catalog().then(setCourses).catch((e) => setError(e instanceof Error ? e.message : "Não foi possível carregar os cursos."));
  }, []);

  if (error) return <Box sx={{ p: 3 }}><Alert severity="info">{error}</Alert></Box>;
  if (!courses) return <Box sx={{ p: 3, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2, flexWrap: "wrap", gap: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: 900 }}>Cursos de outros profissionais</Typography>
        <Button variant="outlined" onClick={() => navigate("/cursos/novo")}>Criar meu curso</Button>
      </Box>
      {!courses.length && <Alert severity="info">Nenhum curso publicado ainda.</Alert>}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" } }}>
        {courses.map((c) => (
          <Card key={c.id} variant="outlined">
            <CardActionArea onClick={() => navigate(`/cursos/${c.id}`)}>
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{c.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.description}</Typography>
                {c.publicRating != null && (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                    <Rating value={c.publicRating} precision={0.5} readOnly size="small" />
                    <Typography variant="caption" color="text.secondary">({c.reviewCount})</Typography>
                  </Box>
                )}
                <Typography variant="h6" sx={{ fontWeight: 900 }}>{brl(c.priceAmount)}</Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
