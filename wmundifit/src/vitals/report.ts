import { Measurement } from './stats';
import { LEGAL_FOOTER } from '../core/constants';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const label = { bpm: 'Batimentos (bpm)', spo2: 'SpO2 estimada (%)', pressao: 'Pressão (mmHg)' } as const;

export function buildReportHtml(opts: { name: string; age: number; list: Measurement[]; generatedAt?: Date }): string {
  const rows = [...opts.list].sort((a, b) => b.at - a.at).map((m) => {
    const val = m.kind === 'pressao' ? `${m.v1}/${m.v2}${m.v3 ? ` · pulso ${m.v3}` : ''}` : String(m.v1);
    return `<tr><td>${esc(new Date(m.at).toLocaleString('pt-BR'))}</td><td>${label[m.kind]}</td><td>${esc(val)}</td><td>${esc(m.context)}</td><td>${esc(m.note)}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><body style="font-family:Arial;padding:24px;color:#111">
<h1>Relatório de acompanhamento de bem-estar</h1>
<p>${esc(opts.name || 'Usuário')} · ${opts.age} anos · gerado em ${(opts.generatedAt ?? new Date()).toLocaleString('pt-BR')}</p>
<p><b>Aviso:</b> ${esc(LEGAL_FOOTER)} SpO2 e batimentos pela câmera são estimativas.</p>
<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:12px">
<tr><th>Data e hora</th><th>Medida</th><th>Valor</th><th>Situação</th><th>Observação</th></tr>${rows}</table>
<p style="font-size:11px;color:#555">WMundi Fit · documento para acompanhamento; não é laudo.</p></body></html>`;
}
