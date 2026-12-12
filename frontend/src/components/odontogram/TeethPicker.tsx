import { Box, Button, Chip, Typography } from '@mui/material'

interface Props {
  /** Dentes da dentição atual, na ordem do odontograma (arcada superior, depois a inferior). */
  teeth: number[]
  value: number[]
  onChange: (next: number[]) => void
  label?: string
}

// Escolha de vários dentes de uma vez (boca toda, arcada superior ou inferior) ou um a um.
export default function TeethPicker({ teeth, value, onChange, label = 'Dentes' }: Props) {
  const half = Math.ceil(teeth.length / 2)
  const upper = teeth.slice(0, half), lower = teeth.slice(half)
  const set = new Set(value)
  const order = (list: number[]) => teeth.filter((t) => list.includes(t))
  const toggle = (t: number) => onChange(order(set.has(t) ? value.filter((x) => x !== t) : [...value, t]))
  const addAll = (list: number[]) => onChange(order([...value, ...list]))
  // Regiões: quadrantes (pelo 1º algarismo do dente) e sextantes da periodontia (só dentição permanente).
  const quadrants = [...new Set(teeth.map((t) => Math.floor(t / 10)))].sort()
  const quadrantName = (q: number) => (q <= 4 ? `Quadrante ${q}` : `Quadrante ${q} (decíduos)`)
  const sextants: Array<{ name: string; list: number[] }> = [
    { name: 'Sextante 1 (sup. dir.)', list: [18, 17, 16, 15, 14] },
    { name: 'Sextante 2 (sup. anterior)', list: [13, 12, 11, 21, 22, 23] },
    { name: 'Sextante 3 (sup. esq.)', list: [24, 25, 26, 27, 28] },
    { name: 'Sextante 4 (inf. esq.)', list: [34, 35, 36, 37, 38] },
    { name: 'Sextante 5 (inf. anterior)', list: [33, 32, 31, 41, 42, 43] },
    { name: 'Sextante 6 (inf. dir.)', list: [44, 45, 46, 47, 48] },
  ]
  const toggleRegion = (list: number[]) => {
    const inList = list.filter((t) => teeth.includes(t))
    if (!inList.length) return
    onChange(order(inList.every((t) => set.has(t)) ? value.filter((x) => !inList.includes(x)) : [...value, ...inList]))
  }
  const regionButton = (name: string, list: number[]) => {
    const inList = list.filter((t) => teeth.includes(t))
    if (!inList.length) return null
    const on = inList.every((t) => set.has(t))
    return <Button key={name} size="small" variant={on ? 'contained' : 'outlined'} onClick={() => toggleRegion(list)}>{name}</Button>
  }
  const row = (list: number[]) => (
    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
      {list.map((t) => (
        <Chip key={t} size="small" label={t} clickable color={set.has(t) ? 'primary' : 'default'} variant={set.has(t) ? 'filled' : 'outlined'} onClick={() => toggle(t)} sx={{ fontWeight: 700, minWidth: 40 }} />
      ))}
    </Box>
  )
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography sx={{ fontWeight: 800 }}>{label}</Typography>
        <Typography variant="body2" color="text.secondary">{value.length ? `${value.length} selecionado(s): ${value.join(', ')}` : 'Toque nos dentes ou use os atalhos.'}</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
        <Button size="small" variant="outlined" onClick={() => onChange(teeth)}>Boca toda</Button>
        <Button size="small" variant="outlined" onClick={() => addAll(upper)}>Arcada superior</Button>
        <Button size="small" variant="outlined" onClick={() => addAll(lower)}>Arcada inferior</Button>
        <Button size="small" disabled={!value.length} onClick={() => onChange([])}>Limpar</Button>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>Por região:</Typography>
        {quadrants.map((q) => regionButton(quadrantName(q), teeth.filter((t) => Math.floor(t / 10) === q)))}
        {sextants.map((x) => regionButton(x.name, x.list))}
      </Box>
      {row(upper)}
      {row(lower)}
    </Box>
  )
}
