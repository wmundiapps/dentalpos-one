import { Box, Typography } from '@mui/material'
import type { ClinicalState, DentalChartEntry, ToothSurface } from '../types/dentalChart'
import { useOdontogramColors, type OdontogramColors } from '../config/odontogramColors'

// Valores padrão (as cores escolhidas pelo usuário vêm de useOdontogramColors).
export const TODO_COLOR = '#f48fb1'
export const TODO_TEXT = '#ad1457'
export const DONE_COLOR = '#111111'
const EMPTY_COLOR = '#ffffff'

export const isDone = (s: ClinicalState) => s === 'COMPLETED'

const UPPER = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28]
const LOWER = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]
const UPPER_CHILD = [55,54,53,52,51,61,62,63,64,65]
const LOWER_CHILD = [85,84,83,82,81,71,72,73,74,75]

// rosa (planejado / a fazer) tem prioridade sobre preto (concluído) na mesma face
function faceColor(list: DentalChartEntry[], surface: ToothSurface, c: OdontogramColors, fc?: Record<string, string>) {
  const own = list.filter(e => e.surface === surface)
  const whole = list.filter(e => !e.surface)
  const all = [...own, ...whole]
  if (!all.length) return EMPTY_COLOR
  // Modo "por condição": cada achado usa a própria cor (a face tem prioridade sobre o dente inteiro).
  const byCond = fc && [...own, ...whole].find(e => fc[e.findingCode])
  if (byCond) return fc![byCond.findingCode]
  return all.some(e => !isDone(e.clinicalState)) ? c.todo : c.done
}

export function summarize(entries: DentalChartEntry[]) {
  return {
    todo: entries.filter(e => !isDone(e.clinicalState)).length,
    done: entries.filter(e => isDone(e.clinicalState)).length
  }
}

export function OdontogramLegend({ entries }: { entries: DentalChartEntry[] }) {
  const c = useOdontogramColors()
  const s = summarize(entries)
  const item = (color: string, label: string, n: number, border?: boolean) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
      <Box sx={{ width: 26, height: 26, borderRadius: 1, bgcolor: color, border: border ? '2px solid #777' : '2px solid transparent', flexShrink: 0 }} />
      <Box><Typography sx={{ fontWeight: 800, lineHeight: 1.1 }}>{label}</Typography><Typography variant="caption" color="text.secondary">{n} marcação(ões)</Typography></Box>
    </Box>
  )
  return (
    <Box sx={{ display: 'grid', gap: 1.8, minWidth: 190 }}>
      <Typography sx={{ fontWeight: 900 }}>Legenda</Typography>
      {item(c.todo, 'Cor clara: planejado / a fazer', s.todo)}
      {item(c.done, 'Cor escura: concluído', s.done)}
      {item(EMPTY_COLOR, 'Branco: sem marcação', 0, true)}
      <Typography variant="caption" color="text.secondary">Clique no dente para ver o que falta, concluir ou adicionar um procedimento.</Typography>
    </Box>
  )
}

// Raiz desenhada ao lado da coroa (para cima nos superiores, para baixo nos inferiores).
function Root({ size, up, fill }: { size: number; up?: boolean; fill?: string }) {
  const h = size * 0.8
  return (
    <svg width={size} height={h} viewBox="0 0 30 24" style={{ display: 'block', margin: '0 auto', transform: up ? undefined : 'scaleY(-1)' }} aria-hidden>
      <path d="M4 24 C5 12 7 3 10 1 C13 -1 14 12 15 14 C16 12 17 -1 20 1 C23 3 25 12 26 24 Z" fill={fill || '#fff'} fillOpacity={fill ? 0.55 : 1} stroke="#555" strokeWidth="1" />
    </svg>
  )
}

function Tooth({ tooth, list, size, onClick, c, fc, upper }: { tooth: number; list: DentalChartEntry[]; size: number; onClick: (t: number) => void; c: OdontogramColors; fc?: Record<string, string>; upper: boolean }) {
  const cell = size / 3
  const faces: [ToothSurface, number, number][] = [['V', 2, 1], ['M', 1, 2], ['O', 2, 2], ['D', 3, 2], ['L', 2, 3]]
  const whole = list.filter(e => !e.surface)
  const wholeFc = fc && whole.find(e => fc[e.findingCode])
  const wholeColor = wholeFc ? fc![wholeFc.findingCode] : whole.length ? (whole.some(e => !isDone(e.clinicalState)) ? c.todo : c.done) : undefined
  const todo = list.filter(e => !isDone(e.clinicalState))
  return (
    <Box onClick={() => onClick(tooth)} sx={{ textAlign: 'center', cursor: 'pointer', p: 0.5, borderRadius: 1.5, '&:hover': { bgcolor: 'action.hover' } }}>
      <Typography sx={{ fontWeight: 900, fontSize: 14, color: todo.length ? c.todoText : 'text.primary' }}>{tooth}</Typography>
      {upper && <Root size={size} up fill={wholeColor} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(3,${cell}px)`, gridTemplateRows: `repeat(3,${cell}px)`, justifyContent: 'center', my: 0.4, outline: wholeColor ? `3px solid ${wholeColor}` : 'none', outlineOffset: 2, borderRadius: 1 }}>
        {faces.map(([s, col, r]) => (
          <Box key={s} sx={{ gridColumn: col, gridRow: r, bgcolor: faceColor(list, s, c, fc), border: '1px solid #555' }} />
        ))}
      </Box>
      {!upper && <Root size={size} fill={wholeColor} />}
      {whole.slice(0, 2).map(e => (
        <Typography key={e.id} sx={{ fontSize: 10, fontWeight: 800, lineHeight: 1.15, color: isDone(e.clinicalState) ? c.done : c.todoText }}>{e.findingLabel}</Typography>
      ))}
    </Box>
  )
}

export default function OdontogramBoard({ entries, dentition, onToothClick, big, findingColors }: {
  entries: DentalChartEntry[]; dentition: 'ADULT' | 'CHILD'; onToothClick: (tooth: number) => void; big?: boolean; findingColors?: Record<string, string>
}) {
  const c = useOdontogramColors()
  const upper = dentition === 'CHILD' ? UPPER_CHILD : UPPER
  const lower = dentition === 'CHILD' ? LOWER_CHILD : LOWER
  const size = big ? 54 : 36
  const byTooth = (t: number) => entries.filter(e => e.tooth === t && e.dentition === dentition && e.status === 'ACTIVE')
  const row = (teeth: number[], upper: boolean) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${teeth.length}, minmax(0,1fr))`, gap: big ? 1 : 0.5 }}>
      {teeth.map(t => <Tooth key={t} tooth={t} list={byTooth(t)} size={size} onClick={onToothClick} c={c} fc={findingColors} upper={upper} />)}
    </Box>
  )
  return (
    <Box sx={{ display: 'grid', gap: big ? 4 : 2, overflowX: 'auto' }}>
      <Box sx={{ minWidth: 640 }}>{row(upper, true)}</Box>
      <Box sx={{ minWidth: 640 }}>{row(lower, false)}</Box>
    </Box>
  )
}
