// Fases do plano de tratamento (nome e cor). Fases antigas "1" a "5" continuam valendo.
export type PhaseDef = { id: string; title: string; color: string };

export const TREATMENT_PHASES: PhaseDef[] = [
  { id: "URGENCIA", title: "Urgência", color: "#d32f2f" },
  { id: "ADEQUACAO", title: "Adequação do meio bucal", color: "#ed6c02" },
  { id: "REABILITACAO", title: "Reabilitação", color: "#1976d2" },
  { id: "ESTETICA", title: "Estética", color: "#8e24aa" },
  { id: "MANUTENCAO", title: "Manutenção", color: "#2e7d32" },
];

const LEGACY = ["URGENCIA", "ADEQUACAO", "REABILITACAO", "ESTETICA", "MANUTENCAO"];

// Aceita o id novo, o nome ou o número antigo (1 a 5); o que não for reconhecido vira "Outras".
export function phaseOf(raw: unknown): PhaseDef {
  const v = String(raw ?? "").trim();
  const byId = TREATMENT_PHASES.find((p) => p.id === v.toUpperCase() || p.title.toLowerCase() === v.toLowerCase());
  if (byId) return byId;
  const n = Number(v);
  if (Number.isInteger(n) && n >= 1 && n <= LEGACY.length) return TREATMENT_PHASES[n - 1];
  return { id: v || "OUTRAS", title: v ? `Fase ${v}` : "Sem fase", color: "#546e7a" };
}

export type PhaseNotes = Record<string, string>;
