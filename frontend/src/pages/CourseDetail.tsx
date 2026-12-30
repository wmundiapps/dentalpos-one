import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, List, ListItem, ListItemText, MenuItem, Rating, TextField, Typography } from "@mui/material";
import { useParams } from "react-router-dom";
import { brl, buyCourse, courseDetail, type BuyResult, type CourseDetail as CourseDetailType } from "../services/CourseApi";

// Detalhe e compra de um curso (item 12 do playbook de reaproveitar).
// Depois de pagar, o acesso às aulas e a avaliação ficam disponíveis na área "Meus cursos" (via matrícula).
export default function CourseDetail() {
  const { id = "" } = useParams();
  const [course, setCourse] = useState<CourseDetailType | null>(null);
  const [error, setError] = useState("");
  const [comprando, setComprando] = useState(false);
  const [metodo, setMetodo] = useState<"PIX" | "BOLETO" | "CARTAO">("PIX");
  const [resultado, setResultado] = useState<BuyResult | null>(null);
  const [abrirCompra, setAbrirCompra] = useState(false);

  useEffect(() => {
    courseDetail(id).then(setCourse).catch((e) => setError(e instanceof Error ? e.message : "Curso não encontrado."));
  }, [id]);

  async function comprar() {
    setComprando(true);
    setError("");
    try {
      const r = await buyCourse(id, metodo);
      setResultado(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível iniciar a compra.");
    } finally {
      setComprando(false);
    }
  }

  if (error && !course) return <Box sx={{ p: 3 }}><Alert severity="error">{error}</Alert></Box>;
  if (!course) return <Box sx={{ p: 3, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 820, mx: "auto" }}>
      <Typography variant="h4" sx={{ fontWeight: 900 }}>{course.title}</Typography>
      {course.publicRating != null && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, my: 1 }}>
          <Rating value={course.publicRating} precision={0.5} readOnly />
          <Typography variant="body2" color="text.secondary">{course.publicRating} ({course.reviewCount} avaliações)</Typography>
        </Box>
      )}
      <Typography sx={{ my: 2, whiteSpace: "pre-wrap" }}>{course.description}</Typography>
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Aulas ({course.lessons.length})</Typography>
          <List dense>
            {course.lessons.map((l, i) => (
              <ListItem key={l.id}><ListItemText primary={`${i + 1}. ${l.title}`} /></ListItem>
            ))}
          </List>
          <Typography variant="caption" color="text.secondary">As aulas ficam disponíveis assim que a compra for confirmada.</Typography>
        </CardContent>
      </Card>
      <Divider sx={{ mb: 2 }} />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: 900 }}>{brl(course.priceAmount)}</Typography>
        <Button variant="contained" size="large" onClick={() => setAbrirCompra(true)}>Comprar curso</Button>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
        Você pode desistir em até 7 dias depois da compra e ser reembolsado integralmente (Código de Defesa do Consumidor, art. 49).
      </Typography>

      <Dialog open={abrirCompra} onClose={() => { setAbrirCompra(false); setResultado(null); }} fullWidth maxWidth="xs">
        <DialogTitle>Comprar "{course.title}"</DialogTitle>
        <DialogContent>
          {!resultado ? (
            <>
              <TextField select fullWidth label="Forma de pagamento" value={metodo} onChange={(e) => setMetodo(e.target.value as typeof metodo)} sx={{ mt: 1 }}>
                <MenuItem value="PIX">Pix</MenuItem>
                <MenuItem value="BOLETO">Boleto</MenuItem>
                <MenuItem value="CARTAO">Cartão de crédito</MenuItem>
              </TextField>
            </>
          ) : (
            <Box sx={{ textAlign: "center" }}>
              <Alert severity="success" sx={{ mb: 2 }}>Cobrança gerada!</Alert>
              {resultado.pixQrCode && <img src={`data:image/png;base64,${resultado.pixQrCode}`} alt="QR Code Pix" style={{ width: 200, height: 200 }} />}
              {resultado.invoiceUrl && <Button fullWidth variant="contained" sx={{ mt: 2 }} href={resultado.invoiceUrl} target="_blank" rel="noreferrer">Abrir cobrança</Button>}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setAbrirCompra(false); setResultado(null); }}>Fechar</Button>
          {!resultado && <Button variant="contained" disabled={comprando} onClick={comprar}>{comprando ? "Gerando..." : "Gerar cobrança"}</Button>}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
