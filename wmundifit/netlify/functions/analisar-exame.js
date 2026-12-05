// Lê a foto ou o PDF de um exame e devolve valores e restrições de exercício. Não guarda nada.
const FLAGS = ['suspender-ate-liberacao', 'liberacao-medica', 'baixa-intensidade', 'sem-impacto', 'sem-isometria-intensa', 'sem-carga-alta', 'sem-flexao-tronco'];
const HEAD = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Cache-Control': 'no-store' };
const MAX_B64 = 5_500_000;
const MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const SYSTEM = `Você lê exames de saúde para um aplicativo de exercícios físicos de bem-estar. Você NÃO diagnostica nem prescreve.
Tarefa: (1) extraia apenas os valores que aparecem claramente no documento; (2) escolha restrições de exercício, somente da lista fechada.
Lista de restrições: ${FLAGS.join(', ')}.
Use "suspender-ate-liberacao" apenas para achados que exijam liberação médica antes de qualquer treino (ex.: eletrocardiograma, teste ergométrico ou ecocardiograma descritos como alterados, pressão muito alta, glicemia muito alta ou muito baixa, anemia importante).
Responda SOMENTE com JSON válido, sem texto fora dele, neste formato:
{"legivel":true|false,"titulo":"nome curto do exame","valores":{"glicemiaJejum":n,"hba1c":n,"colesterolTotal":n,"ldl":n,"hdl":n,"triglicerides":n,"creatinina":n,"tsh":n,"hemoglobina":n,"vitaminaD":n,"pressaoSist":n,"pressaoDia":n,"tScore":n,"ecg":"normal|alterado","ergometrico":"normal|alterado","ecocardiograma":"normal|alterado"},"restricoes":[...],"orientacoes":["frases curtas em português, sem diagnóstico, sempre recomendando conversar com o médico quando houver alteração"],"resumo":"uma frase neutra"}
Omita campos que não aparecem. Nunca invente valores. Se o documento não for um exame legível, devolva {"legivel":false}.`;

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEAD, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: HEAD, body: JSON.stringify({ error: 'metodo' }) };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { statusCode: 503, headers: HEAD, body: JSON.stringify({ error: 'nao-configurado' }) };
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, headers: HEAD, body: JSON.stringify({ error: 'json' }) }; }
  if (body.consent !== true) return { statusCode: 400, headers: HEAD, body: JSON.stringify({ error: 'sem-consentimento' }) };
  if (!MEDIA.includes(body.mediaType) || typeof body.data !== 'string' || body.data.length < 100 || body.data.length > MAX_B64)
    return { statusCode: 400, headers: HEAD, body: JSON.stringify({ error: 'arquivo' }) };
  const block = body.mediaType === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: body.mediaType, data: body.data } }
    : { type: 'image', source: { type: 'base64', media_type: body.mediaType, data: body.data } };
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.EXAM_MODEL || 'claude-sonnet-5-5', max_tokens: 1500, system: SYSTEM, messages: [{ role: 'user', content: [block, { type: 'text', text: 'Leia este exame e responda só com o JSON.' }] }] }),
    });
    if (!r.ok) return { statusCode: 502, headers: HEAD, body: JSON.stringify({ error: 'servico', status: r.status }) };
    const j = await r.json();
    const text = (j.content || []).map((c) => c.text || '').join('');
    const m = text.match(/\{[\s\S]*\}/);
    const out = m ? JSON.parse(m[0]) : { legivel: false };
    const restricoes = Array.isArray(out.restricoes) ? out.restricoes.filter((f) => FLAGS.includes(f)) : [];
    const num = (v) => (typeof v === 'number' && isFinite(v) ? v : undefined);
    const v = out.valores || {};
    const valores = {};
    for (const k of ['glicemiaJejum', 'hba1c', 'colesterolTotal', 'ldl', 'hdl', 'triglicerides', 'creatinina', 'tsh', 'hemoglobina', 'vitaminaD', 'pressaoSist', 'pressaoDia', 'tScore']) if (num(v[k]) !== undefined) valores[k] = v[k];
    for (const k of ['ecg', 'ergometrico', 'ecocardiograma']) if (v[k] === 'normal' || v[k] === 'alterado') valores[k] = v[k];
    return { statusCode: 200, headers: HEAD, body: JSON.stringify({
      legivel: out.legivel !== false, titulo: String(out.titulo || 'Exame').slice(0, 80), valores, restricoes,
      orientacoes: (Array.isArray(out.orientacoes) ? out.orientacoes : []).slice(0, 6).map((s) => String(s).slice(0, 300)), resumo: String(out.resumo || '').slice(0, 300),
    }) };
  } catch {
    return { statusCode: 502, headers: HEAD, body: JSON.stringify({ error: 'servico' }) };
  }
};
