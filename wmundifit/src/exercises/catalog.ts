import type { AgeBand, Exercise, Goal, Level, MuscleId, Phase, Accessory, Point, Pose } from './types';

/* ---------- Poses-base (coordenadas 0..100; y cresce para baixo; chão em y = 92) ---------- */

const mk = (base: Pose, o: Partial<Pose>): Pose => ({ ...base, ...o });
const sx = (p: Pose, dx: number, dy = 0): Pose => {
  const r = {} as Pose;
  (Object.keys(p) as (keyof Pose)[]).forEach((k) => {
    r[k] = [p[k][0] + dx, p[k][1] + dy] as Point;
  });
  return r;
};

/** Em pé, de frente. */
const F: Pose = {
  head: [50, 14], neck: [50, 24], shL: [42, 26], shR: [58, 26], elL: [38, 40], elR: [62, 40],
  haL: [38, 54], haR: [62, 54], hip: [50, 56], knL: [45, 74], knR: [55, 74], ftL: [44, 92], ftR: [56, 92],
};
/** Em pé, de lado (olhando para a direita). */
const S: Pose = {
  head: [50, 14], neck: [50, 24], shL: [49, 26], shR: [51, 26], elL: [49, 40], elR: [51, 40],
  haL: [49, 54], haR: [51, 54], hip: [50, 56], knL: [49, 74], knR: [51, 74], ftL: [49, 92], ftR: [51, 92],
};
/** Sentado em cadeira, de lado (assento em y = 70). */
const SEATED: Pose = {
  head: [41, 28], neck: [40, 38], shL: [39, 40], shR: [41, 40], elL: [39, 54], elR: [41, 54],
  haL: [48, 64], haR: [50, 64], hip: [40, 68], knL: [62, 68], knR: [64, 68], ftL: [62, 92], ftR: [64, 92],
};
/** Sentado, de frente. */
const SEATED_F: Pose = {
  head: [50, 28], neck: [50, 38], shL: [42, 40], shR: [58, 40], elL: [40, 54], elR: [60, 54],
  haL: [44, 64], haR: [56, 64], hip: [50, 68], knL: [42, 74], knR: [58, 74], ftL: [42, 92], ftR: [58, 92],
};
/** Deitado de costas, joelhos dobrados (chão em y = 86). */
const SUP_BENT: Pose = {
  head: [10, 80], neck: [18, 82], shL: [20, 82], shR: [22, 83], elL: [32, 84], elR: [34, 85],
  haL: [44, 85], haR: [46, 86], hip: [48, 82], knL: [64, 62], knR: [66, 62], ftL: [74, 84], ftR: [76, 85],
};
/** Quatro apoios. */
const QUAD: Pose = {
  head: [80, 56], neck: [72, 58], shL: [66, 60], shR: [68, 60], elL: [66, 73], elR: [68, 73],
  haL: [66, 86], haR: [68, 86], hip: [38, 64], knL: [38, 84], knR: [40, 84], ftL: [22, 86], ftR: [24, 86],
};
const PLANK: Pose = {
  head: [84, 62], neck: [76, 65], shL: [72, 67], shR: [74, 67], elL: [72, 86], elR: [74, 86],
  haL: [86, 87], haR: [88, 87], hip: [46, 76], knL: [31, 82], knR: [33, 82], ftL: [14, 87], ftR: [16, 87],
};
const HP_UP: Pose = {
  head: [84, 52], neck: [76, 56], shL: [72, 58], shR: [74, 58], elL: [72, 72], elR: [74, 72],
  haL: [72, 86], haR: [74, 86], hip: [46, 71], knL: [32, 77], knR: [34, 77], ftL: [14, 86], ftR: [16, 86],
};
const HP_DOWN: Pose = {
  head: [86, 72], neck: [78, 74], shL: [74, 75], shR: [76, 75], elL: [64, 80], elR: [66, 80],
  haL: [72, 86], haR: [74, 86], hip: [48, 80], knL: [32, 83], knR: [34, 83], ftL: [14, 87], ftR: [16, 87],
};
const KNEE_UP: Pose = {
  head: [84, 58], neck: [76, 62], shL: [72, 64], shR: [74, 64], elL: [72, 76], elR: [74, 76],
  haL: [72, 86], haR: [74, 86], hip: [52, 78], knL: [40, 85], knR: [42, 85], ftL: [24, 80], ftR: [26, 80],
};
const KNEE_DOWN: Pose = {
  head: [86, 74], neck: [78, 76], shL: [74, 77], shR: [76, 77], elL: [66, 82], elR: [68, 82],
  haL: [72, 86], haR: [74, 86], hip: [54, 82], knL: [40, 86], knR: [42, 86], ftL: [24, 82], ftR: [26, 82],
};

/* ---------- Construtor ---------- */

const ALL: AgeBand[] = ['10-17', '18-39', '40-59', '60-80'];
const NO60: AgeBand[] = ['10-17', '18-39', '40-59'];
const ADULT: AgeBand[] = ['18-39', '40-59'];
const A3: AgeBand[] = ['18-39', '40-59', '60-80'];
const OLDER: AgeBand[] = ['40-59', '60-80'];
const ALL_GOALS: Goal[] = ['bem-estar', 'fit', 'emagrecimento', 'fortalecimento', 'osteoporose', 'sarcopenia'];
const ALL_LEVELS: Level[] = ['bem-estar', 'definir-corpo', 'competicao'];
const BE_DC: Level[] = ['bem-estar', 'definir-corpo'];
const DC_CO: Level[] = ['definir-corpo', 'competicao'];

const STOP = 'Interrompa se sentir dor, tontura, falta de ar fora do normal ou mal-estar.';

interface Def {
  id: string;
  name: string;
  description: string;
  steps: string[];
  p: MuscleId[];
  s: MuscleId[];
  bands: AgeBand[];
  goals: Goal[];
  levels: Level[];
  sets: number;
  reps?: number;
  holdSec?: number;
  workSec: number;
  restSec: number;
  safety: string[];
  a: Pose;
  b: Pose;
  phase?: Phase;
  acc?: Accessory;
}

const E = (d: Def): Exercise => ({
  id: d.id,
  name: d.name,
  description: d.description,
  steps: d.steps,
  muscles: { primary: d.p, secondary: d.s },
  ageBands: d.bands,
  goals: d.goals,
  levels: d.levels,
  sets: d.sets,
  reps: d.reps,
  holdSec: d.holdSec,
  workSec: d.workSec,
  restSec: d.restSec,
  safety: [...d.safety, STOP],
  pose: { a: d.a, b: d.b },
  phase: d.phase ?? 'principal',
  accessory: d.acc,
});

/* ---------- Catálogo ---------- */

export const EXERCISES: Exercise[] = [
  /* ===== Aquecimento ===== */
  E({
    id: 'marcha-estacionaria', name: 'Marcha no lugar',
    description: 'Elevação alternada dos joelhos, em ritmo confortável, para aquecer as articulações e preparar o corpo.',
    steps: ['Fique em pé, com a coluna alta e o olhar à frente.', 'Eleve um joelho de cada vez, balançando os braços de forma natural.', 'Mantenha um ritmo em que você consiga conversar.'],
    p: ['flexores-quadril', 'quadriceps'], s: ['abdomen', 'panturrilha', 'deltoide'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, workSec: 60, restSec: 10, phase: 'aquecimento',
    safety: ['Se precisar, apoie uma das mãos em uma parede ou cadeira firme.', 'Use calçado fechado e piso antiderrapante.'],
    a: mk(S, { knL: [58, 64], ftL: [56, 80], elR: [56, 38], haR: [62, 46], elL: [44, 40], haL: [42, 52] }),
    b: mk(S, { knR: [58, 64], ftR: [56, 80], elL: [56, 38], haL: [62, 46], elR: [44, 40], haR: [42, 52] }),
  }),
  E({
    id: 'mobilidade-ombros', name: 'Círculos com os ombros e braços',
    description: 'Movimentos circulares suaves dos ombros e braços para soltar a região do pescoço e das costas.',
    steps: ['Fique em pé ou sentado, com a coluna alta.', 'Abra os braços na altura dos ombros e faça círculos pequenos.', 'Aumente os círculos aos poucos e depois inverta o sentido.'],
    p: ['deltoide', 'trapezio'], s: ['romboides', 'antebraco'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, workSec: 45, restSec: 10, phase: 'aquecimento',
    safety: ['Faça movimentos pequenos e sem forçar, principalmente se houver dor no ombro.', 'Mantenha o pescoço relaxado.'],
    a: mk(F, { elL: [34, 28], haL: [24, 32], elR: [66, 28], haR: [76, 32] }),
    b: mk(F, { elL: [34, 16], haL: [30, 6], elR: [66, 16], haR: [70, 6] }),
  }),
  E({
    id: 'gato-camelo', name: 'Gato e camelo (mobilidade da coluna)',
    description: 'Movimento suave da coluna em quatro apoios, alternando arredondar e alongar as costas.',
    steps: ['Apoie as mãos sob os ombros e os joelhos sob o quadril.', 'Expire e arredonde as costas, olhando para o umbigo.', 'Inspire e leve o peito à frente, alongando a coluna sem forçar.'],
    p: ['lombar', 'abdomen'], s: ['core-profundo', 'trapezio'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, workSec: 45, restSec: 10, phase: 'aquecimento',
    safety: ['Faça amplitude pequena se houver osteoporose, dor nas costas ou nos punhos.', 'Use um tapete ou toalha dobrada sob os joelhos.'],
    a: mk(QUAD, { head: [82, 60], neck: [72, 62], shL: [66, 63], shR: [68, 63], hip: [38, 67] }),
    b: mk(QUAD, { head: [78, 68], neck: [72, 57], shL: [66, 57], shR: [68, 57], hip: [38, 58] }),
  }),
  E({
    id: 'rotacao-tronco-sentado', name: 'Rotação suave do tronco sentado',
    description: 'Giros lentos do tronco com o quadril firme na cadeira, para soltar a coluna e aquecer o abdômen.',
    steps: ['Sente-se com os pés no chão e as mãos cruzadas no peito.', 'Gire o tronco para um lado, olhando por cima do ombro.', 'Volte ao centro e gire para o outro lado.'],
    p: ['obliquos'], s: ['core-profundo', 'lombar'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, workSec: 45, restSec: 10, phase: 'aquecimento',
    safety: ['Gire só até onde for confortável, sem balançar.', 'Mantenha o quadril parado na cadeira.'],
    a: mk(SEATED_F, { shL: [38, 40], shR: [56, 40], elL: [40, 52], elR: [54, 50], haL: [54, 46], haR: [44, 46] }),
    b: mk(SEATED_F, { shL: [44, 40], shR: [62, 40], elL: [46, 50], elR: [60, 52], haL: [56, 46], haR: [46, 46] }),
  }),

  /* ===== Pernas, quadril e glúteos ===== */
  E({
    id: 'agachamento-livre', name: 'Agachamento com o peso do corpo',
    description: 'Flexão e extensão de joelhos e quadril, com o peso do corpo, para fortalecer pernas e glúteos.',
    steps: ['Pés na largura dos ombros, pontas levemente para fora.', 'Leve o quadril para trás e para baixo, como quem vai sentar, com o peito aberto.', 'Desça até onde conseguir manter os calcanhares no chão e suba empurrando o chão.'],
    p: ['quadriceps', 'gluteos'], s: ['posterior-coxa', 'core-profundo', 'lombar', 'panturrilha'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 3, reps: 10, workSec: 35, restSec: 45,
    safety: ['Joelhos acompanham a direção dos pés, sem cair para dentro.', 'Para quem está começando ou tem 60 anos ou mais, deixe uma cadeira atrás e agache só até tocá-la.', 'Para menores de 18 anos, o foco é a técnica, sem carga extra.'],
    a: mk(S, { elL: [58, 32], elR: [60, 32], haL: [68, 30], haR: [70, 30] }),
    b: mk(S, { head: [54, 36], neck: [52, 46], shL: [51, 48], shR: [53, 48], elL: [60, 48], elR: [62, 48], haL: [68, 46], haR: [70, 46], hip: [38, 72], knL: [58, 74], knR: [60, 74] }),
  }),
  E({
    id: 'sentar-levantar', name: 'Sentar e levantar da cadeira',
    description: 'Exercício funcional que treina a força das pernas usada no dia a dia, muito usado para manter a independência.',
    steps: ['Sente-se na beirada de uma cadeira firme, com os pés apoiados e as mãos cruzadas no peito.', 'Incline levemente o tronco e levante-se sem impulso, usando a força das pernas.', 'Sente-se devagar, controlando a descida.'],
    p: ['quadriceps', 'gluteos'], s: ['posterior-coxa', 'core-profundo', 'panturrilha'],
    bands: A3, goals: ['bem-estar', 'sarcopenia', 'osteoporose', 'fortalecimento'], levels: BE_DC,
    sets: 2, reps: 8, workSec: 32, restSec: 60, acc: 'cadeira',
    safety: ['Use cadeira firme, sem rodinhas, encostada em uma parede.', 'Se precisar, apoie as mãos nas coxas ou nos braços da cadeira.', 'Levante-se com calma para evitar tontura.'],
    a: mk(SEATED, { elL: [43, 52], elR: [45, 52], haL: [46, 42], haR: [48, 43] }),
    b: mk(sx(S, 14), { elL: [62, 42], elR: [64, 42], haL: [66, 36], haR: [68, 37] }),
  }),
  E({
    id: 'subir-degrau', name: 'Subir no degrau',
    description: 'Subir e descer de um degrau baixo, treinando força de pernas e equilíbrio.',
    steps: ['Fique diante de um degrau firme e baixo, com apoio ao lado, se precisar.', 'Suba com um pé e leve o outro para cima, ficando em pé sobre o degrau.', 'Desça devagar, um pé de cada vez, e alterne o pé que começa.'],
    p: ['quadriceps', 'gluteos'], s: ['panturrilha', 'posterior-coxa', 'core-profundo'],
    bands: ALL, goals: ['sarcopenia', 'osteoporose', 'fortalecimento', 'emagrecimento', 'fit'], levels: ALL_LEVELS,
    sets: 3, reps: 10, workSec: 40, restSec: 45, acc: 'degrau',
    safety: ['Use degrau estável e antiderrapante, com altura confortável (10 a 20 cm para começar).', 'Tenha um corrimão ou parede por perto.', 'Desça sempre com controle.'],
    a: mk(sx(S, -10), { ftR: [60, 82], knR: [54, 66] }),
    b: sx(S, 16, -10),
  }),
  E({
    id: 'afundo', name: 'Afundo (passada)',
    description: 'Passada à frente com flexão dos dois joelhos, para fortalecer pernas e glúteos.',
    steps: ['Em pé, dê um passo largo à frente.', 'Desça o quadril na vertical, até os dois joelhos ficarem próximos de 90 graus.', 'Empurre o pé da frente e volte; alterne as pernas.'],
    p: ['quadriceps', 'gluteos'], s: ['posterior-coxa', 'adutores', 'core-profundo'],
    bands: NO60, goals: ['fortalecimento', 'fit', 'emagrecimento'], levels: DC_CO, sets: 3, reps: 8, workSec: 40, restSec: 45,
    safety: ['O joelho da frente não deve passar muito da ponta do pé.', 'Segure em uma parede ou cadeira para ganhar equilíbrio.', 'Para menores de 18 anos, faça sem carga e com atenção à técnica.'],
    a: S,
    b: mk(S, { head: [46, 26], neck: [46, 36], shL: [45, 38], shR: [47, 38], elL: [42, 50], elR: [44, 50], haL: [42, 58], haR: [44, 58], hip: [46, 68], knL: [64, 70], knR: [32, 84], ftL: [62, 92], ftR: [22, 90] }),
  }),
  E({
    id: 'agachamento-sumo', name: 'Agachamento sumô',
    description: 'Agachamento com os pés afastados, que trabalha também a parte interna e lateral das coxas.',
    steps: ['Afaste os pés além da largura dos ombros, pontas para fora.', 'Junte as mãos à frente do peito e agache mantendo o tronco alto.', 'Suba empurrando o chão e apertando os glúteos.'],
    p: ['gluteos', 'adutores', 'quadriceps'], s: ['abdutores', 'core-profundo'],
    bands: A3, goals: ['fortalecimento', 'sarcopenia', 'emagrecimento'], levels: BE_DC, sets: 3, reps: 10, workSec: 35, restSec: 45,
    safety: ['Os joelhos seguem a direção das pontas dos pés.', 'Agache só até onde o tronco fique alto e sem dor.'],
    a: mk(F, { knL: [40, 74], knR: [60, 74], ftL: [34, 92], ftR: [66, 92], elL: [44, 42], elR: [56, 42], haL: [49, 40], haR: [51, 40] }),
    b: mk(F, { head: [50, 28], neck: [50, 38], shL: [42, 40], shR: [58, 40], elL: [44, 52], elR: [56, 52], haL: [49, 50], haR: [51, 50], hip: [50, 70], knL: [34, 78], knR: [66, 78], ftL: [34, 92], ftR: [66, 92] }),
  }),
  E({
    id: 'agachamento-salto', name: 'Agachamento com salto',
    description: 'Agachamento seguido de salto vertical, para potência e impacto controlado. Indicado só para quem já domina o agachamento.',
    steps: ['Faça um agachamento com o tronco alto.', 'Salte para cima estendendo o corpo todo.', 'Aterrisse de forma suave, com os joelhos flexionados, e repita.'],
    p: ['quadriceps', 'gluteos', 'panturrilha'], s: ['posterior-coxa', 'core-profundo', 'abdomen'],
    bands: ['18-39'], goals: ['fit', 'emagrecimento', 'osteoporose'], levels: ['competicao'], sets: 3, reps: 6, workSec: 25, restSec: 60,
    safety: ['Aterrisse com os joelhos dobrados e alinhados aos pés.', 'Faça em piso firme e antiderrapante.', 'Não indicado para quem tem dor nos joelhos, quadril ou coluna sem liberação profissional.'],
    a: mk(S, { head: [54, 36], neck: [52, 46], shL: [51, 48], shR: [53, 48], elL: [44, 58], elR: [46, 58], haL: [36, 66], haR: [38, 66], hip: [38, 72], knL: [58, 74], knR: [60, 74] }),
    b: mk(S, { head: [50, 8], neck: [50, 18], shL: [49, 20], shR: [51, 20], elL: [48, 6], elR: [52, 6], haL: [48, -3], haR: [52, -3], hip: [50, 50], knL: [49, 68], knR: [51, 68], ftL: [49, 86], ftR: [51, 86] }),
  }),
  E({
    id: 'agachamento-parede', name: 'Cadeirinha na parede',
    description: 'Posição isométrica de agachamento com as costas apoiadas na parede, para resistência das coxas.',
    steps: ['Encoste as costas na parede e afaste os pés à frente.', 'Deslize até os joelhos ficarem próximos de 90 graus, ou menos se for difícil.', 'Mantenha a posição respirando normalmente e suba devagar.'],
    p: ['quadriceps'], s: ['gluteos', 'panturrilha', 'core-profundo'],
    bands: ALL, goals: ['fortalecimento', 'sarcopenia', 'fit'], levels: ALL_LEVELS,
    sets: 3, holdSec: 20, workSec: 20, restSec: 45, acc: 'parede',
    safety: ['Desça menos se sentir dor nos joelhos; uma flexão leve já trabalha.', 'Não prenda a respiração.', 'Para 60 anos ou mais, mantenha uma cadeira por perto.'],
    a: mk(S, { head: [84, 14], neck: [84, 24], shL: [85, 26], shR: [86, 26], elL: [82, 40], elR: [84, 40], haL: [80, 52], haR: [82, 52], hip: [86, 56], knL: [84, 74], knR: [86, 74], ftL: [80, 92], ftR: [82, 92] }),
    b: mk(S, { head: [84, 30], neck: [84, 40], shL: [85, 42], shR: [86, 42], elL: [78, 54], elR: [80, 54], haL: [70, 62], haR: [72, 62], hip: [86, 70], knL: [66, 70], knR: [68, 70], ftL: [66, 92], ftR: [68, 92] }),
  }),
  E({
    id: 'ponte-gluteos', name: 'Ponte de glúteos',
    description: 'Elevação do quadril deitado, que fortalece glúteos e posterior da coxa com baixo estresse para as articulações.',
    steps: ['Deitado de costas, dobre os joelhos e apoie os pés no chão.', 'Empurre os pés no chão e eleve o quadril até formar uma linha do ombro ao joelho.', 'Desça devagar, vértebra por vértebra.'],
    p: ['gluteos', 'posterior-coxa'], s: ['lombar', 'core-profundo', 'quadriceps'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 3, reps: 12, workSec: 40, restSec: 40,
    safety: ['Não arqueie demais a lombar no alto; contraia os glúteos e o abdômen.', 'Suba só até onde for confortável.'],
    a: SUP_BENT,
    b: mk(SUP_BENT, { hip: [48, 66], knL: [66, 64], knR: [68, 64] }),
  }),
  E({
    id: 'ponte-unilateral', name: 'Ponte com uma perna',
    description: 'Ponte com uma perna estendida, que aumenta o trabalho de glúteos e estabilidade do quadril.',
    steps: ['Faça a posição da ponte e estenda uma perna.', 'Mantenha o quadril nivelado, sem cair para o lado.', 'Desça devagar e troque de perna.'],
    p: ['gluteos', 'posterior-coxa'], s: ['core-profundo', 'lombar', 'abdutores'],
    bands: NO60, goals: ['fortalecimento', 'fit'], levels: DC_CO,
    sets: 3, reps: 8, workSec: 40, restSec: 45,
    safety: ['Faça só depois de dominar a ponte com as duas pernas.', 'Se sentir câimbra no posterior da coxa, apoie as duas pernas e descanse.'],
    a: mk(SUP_BENT, { hip: [48, 66], knL: [66, 64], knR: [70, 58], ftR: [88, 50] }),
    b: mk(SUP_BENT, { hip: [48, 78], knL: [66, 64], knR: [70, 58], ftR: [88, 50] }),
  }),
  E({
    id: 'elevacao-panturrilha', name: 'Elevação de calcanhares',
    description: 'Subir na ponta dos pés com apoio, fortalecendo as panturrilhas e melhorando o equilíbrio.',
    steps: ['Fique em pé diante de uma parede, com as mãos apoiadas nela.', 'Suba na ponta dos pés o mais alto que conseguir.', 'Desça devagar, controlando.'],
    p: ['panturrilha'], s: ['quadriceps', 'core-profundo'],
    bands: ALL, goals: ['sarcopenia', 'osteoporose', 'fortalecimento', 'bem-estar'], levels: ALL_LEVELS,
    sets: 3, reps: 12, workSec: 36, restSec: 30, acc: 'parede',
    safety: ['Mantenha o apoio na parede ou na cadeira.', 'Sobe e desce sem balançar o corpo.'],
    a: mk(S, { elL: [62, 38], elR: [64, 38], haL: [76, 42], haR: [78, 44] }),
    b: mk(sx(S, 0, -5), { ftL: [49, 92], ftR: [51, 92], knL: [49, 71], knR: [51, 71], elL: [62, 36], elR: [64, 36], haL: [76, 42], haR: [78, 44] }),
  }),
  E({
    id: 'abducao-quadril-em-pe', name: 'Abdução do quadril em pé',
    description: 'Elevação lateral da perna, que fortalece os glúteos laterais, importantes para a estabilidade ao caminhar.',
    steps: ['Em pé, apoie uma mão em uma parede ou cadeira.', 'Leve uma perna para o lado, com o joelho e o pé para frente.', 'Volte devagar e troque de lado.'],
    p: ['abdutores', 'gluteos'], s: ['core-profundo', 'adutores'],
    bands: ALL, goals: ['bem-estar', 'sarcopenia', 'fortalecimento', 'osteoporose'], levels: BE_DC,
    sets: 2, reps: 10, workSec: 35, restSec: 35,
    safety: ['Mantenha o tronco reto, sem inclinar para o lado.', 'Faça o movimento pequeno e controlado.'],
    a: mk(F, { elL: [40, 46], haL: [44, 56], elR: [60, 46], haR: [56, 56] }),
    b: mk(F, { elL: [40, 46], haL: [44, 56], elR: [60, 46], haR: [56, 56], knR: [62, 72], ftR: [72, 88] }),
  }),
  E({
    id: 'concha-deitado', name: 'Concha (abertura de joelho deitado)',
    description: 'Abertura do joelho de cima com o corpo deitado de lado, para os glúteos laterais.',
    steps: ['Deite de lado com os joelhos dobrados e os pés juntos.', 'Mantendo os pés unidos, abra o joelho de cima sem girar o quadril para trás.', 'Volte devagar.'],
    p: ['abdutores', 'gluteos'], s: ['core-profundo'],
    bands: ALL, goals: ['fortalecimento', 'bem-estar', 'sarcopenia'], levels: BE_DC, sets: 2, reps: 12, workSec: 36, restSec: 30,
    safety: ['Mantenha o quadril firme, sem rolar para trás.', 'Use uma almofada sob a cabeça, se for mais confortável.'],
    a: { head: [10, 74], neck: [18, 76], shL: [22, 78], shR: [22, 74], elL: [14, 80], elR: [30, 70], haL: [6, 78], haR: [40, 72], hip: [46, 78], knL: [62, 74], knR: [62, 72], ftL: [46, 84], ftR: [46, 82] },
    b: { head: [10, 74], neck: [18, 76], shL: [22, 78], shR: [22, 74], elL: [14, 80], elR: [30, 70], haL: [6, 78], haR: [40, 72], hip: [46, 78], knL: [62, 74], knR: [62, 56], ftL: [46, 84], ftR: [46, 82] },
  }),
  E({
    id: 'aperto-adutores', name: 'Aperto de almofada entre os joelhos',
    description: 'Apertar uma almofada entre os joelhos sentado, para trabalhar a parte interna das coxas de forma suave.',
    steps: ['Sente-se ereto e coloque uma almofada ou bola macia entre os joelhos.', 'Aperte por 3 segundos expirando.', 'Solte devagar e repita.'],
    p: ['adutores'], s: ['core-profundo', 'quadriceps'],
    bands: A3, goals: ['sarcopenia', 'bem-estar', 'fortalecimento'], levels: ['bem-estar', 'definir-corpo'],
    sets: 2, reps: 12, workSec: 40, restSec: 30,
    safety: ['Mantenha a coluna alta e os pés firmes no chão.', 'Não prenda a respiração.'],
    a: mk(SEATED_F, { knL: [36, 74], knR: [64, 74], ftL: [38, 92], ftR: [62, 92] }),
    b: mk(SEATED_F, { knL: [46, 74], knR: [54, 74], ftL: [46, 92], ftR: [54, 92] }),
  }),
  E({
    id: 'extensao-joelho-sentado', name: 'Extensão de joelho sentado',
    description: 'Esticar uma perna de cada vez sentado, para fortalecer a frente da coxa.',
    steps: ['Sente-se ereto, com os pés no chão.', 'Estique um joelho até a perna ficar quase reta, sem travar.', 'Desça devagar e troque de perna.'],
    p: ['quadriceps'], s: ['flexores-quadril', 'core-profundo'],
    bands: A3, goals: ['sarcopenia', 'fortalecimento', 'bem-estar'], levels: BE_DC, sets: 2, reps: 12, workSec: 36, restSec: 30, acc: 'cadeira',
    safety: ['Não trave o joelho no final do movimento.', 'Use cadeira firme e mantenha as costas retas.'],
    a: SEATED,
    b: mk(SEATED, { ftR: [86, 66] }),
  }),
  E({
    id: 'flexao-joelho-em-pe', name: 'Flexão de joelho em pé',
    description: 'Levar o calcanhar em direção ao glúteo em pé, trabalhando o posterior da coxa.',
    steps: ['Em pé, apoie as mãos em uma parede ou cadeira.', 'Dobre um joelho levando o calcanhar em direção ao glúteo.', 'Desça devagar e troque de perna.'],
    p: ['posterior-coxa'], s: ['gluteos', 'panturrilha', 'core-profundo'],
    bands: ALL, goals: ['fortalecimento', 'sarcopenia', 'bem-estar'], levels: BE_DC, sets: 2, reps: 10, workSec: 36, restSec: 30, acc: 'parede',
    safety: ['Mantenha o joelho de apoio levemente flexionado e o tronco alto.', 'Não balance a perna: suba e desça com controle.'],
    a: mk(S, { elL: [62, 38], elR: [64, 38], haL: [76, 42], haR: [78, 44] }),
    b: mk(S, { elL: [62, 38], elR: [64, 38], haL: [76, 42], haR: [78, 44], knR: [49, 76], ftR: [34, 68] }),
  }),
  E({
    id: 'bom-dia', name: 'Dobradiça de quadril (bom-dia)',
    description: 'Inclinação do tronco com a coluna reta, levando o quadril para trás, para posterior da coxa, glúteos e lombar.',
    steps: ['Em pé, joelhos levemente flexionados e mãos atrás da cabeça ou cruzadas no peito.', 'Leve o quadril para trás e incline o tronco com a coluna reta.', 'Volte à posição inicial apertando os glúteos.'],
    p: ['posterior-coxa', 'gluteos'], s: ['lombar', 'core-profundo'],
    bands: ALL, goals: ['fortalecimento', 'osteoporose', 'sarcopenia', 'bem-estar'], levels: ALL_LEVELS, sets: 3, reps: 10, workSec: 35, restSec: 40,
    safety: ['Mantenha a coluna reta; não arredonde as costas.', 'Desça só até onde sentir alongar a parte de trás das coxas.', 'Sem carga extra nesta versão.'],
    a: mk(S, { elL: [47, 22], elR: [49, 22], haL: [49, 16], haR: [51, 16] }),
    b: mk(S, { head: [72, 38], neck: [64, 42], shL: [62, 44], shR: [64, 44], elL: [58, 36], elR: [60, 36], haL: [62, 28], haR: [64, 28], hip: [38, 58], knL: [46, 75], knR: [48, 75] }),
  }),
  E({
    id: 'terra-elastico', name: 'Levantamento com elástico',
    description: 'Dobradiça de quadril com um elástico leve sob os pés, para posterior da coxa, glúteos e costas.',
    steps: ['Pise no elástico leve e segure as pontas.', 'Leve o quadril para trás, inclinando o tronco com a coluna reta.', 'Estenda o quadril e volte a ficar em pé.'],
    p: ['posterior-coxa', 'gluteos', 'lombar'], s: ['dorsal', 'trapezio', 'antebraco'],
    bands: ADULT, goals: ['fortalecimento', 'fit', 'osteoporose'], levels: DC_CO, sets: 3, reps: 10, workSec: 35, restSec: 45, acc: 'elastico-pe',
    safety: ['Use elástico leve e confira se está sem rasgos.', 'Mantenha a coluna reta e o elástico perto do corpo.'],
    a: mk(S, { head: [74, 40], neck: [66, 44], shL: [64, 46], shR: [66, 46], elL: [64, 60], elR: [66, 60], haL: [62, 74], haR: [64, 74], hip: [38, 58], knL: [46, 75], knR: [48, 75] }),
    b: mk(S, { haL: [49, 54], haR: [51, 54] }),
  }),
  E({
    id: 'passada-lateral-elastico', name: 'Passos laterais com elástico',
    description: 'Caminhar de lado com elástico leve acima dos joelhos, para os glúteos laterais.',
    steps: ['Coloque o elástico leve acima dos joelhos e agache um pouco.', 'Dê um passo para o lado, mantendo a tensão.', 'Volte e repita; depois mude de lado.'],
    p: ['abdutores', 'gluteos'], s: ['quadriceps', 'adutores'],
    bands: A3, goals: ['fortalecimento', 'sarcopenia', 'osteoporose'], levels: ALL_LEVELS, sets: 2, reps: 10, workSec: 30, restSec: 40, acc: 'elastico-maos',
    safety: ['Mantenha os joelhos alinhados aos pés.', 'Use elástico leve e, se precisar, apoie uma mão em uma parede.'],
    a: mk(F, { hip: [50, 60], knL: [43, 77], knR: [57, 77], ftL: [42, 92], ftR: [58, 92], elL: [42, 54], elR: [58, 54], haL: [44, 68], haR: [56, 68] }),
    b: mk(F, { hip: [50, 60], knL: [38, 77], knR: [57, 77], ftL: [32, 92], ftR: [58, 92], elL: [42, 54], elR: [58, 54], haL: [44, 68], haR: [56, 68] }),
  }),

  /* ===== Equilíbrio e caminhada ===== */
  E({
    id: 'equilibrio-unipodal', name: 'Equilíbrio em um pé',
    description: 'Ficar sobre uma perna só, treinando equilíbrio e estabilidade do quadril, ajudando a reduzir risco de quedas.',
    steps: ['Fique em pé perto de uma parede ou cadeira.', 'Eleve um pé do chão e mantenha a posição, olhando para um ponto fixo.', 'Troque de perna.'],
    p: ['abdutores', 'core-profundo'], s: ['panturrilha', 'quadriceps', 'gluteos'],
    bands: ALL, goals: ['bem-estar', 'sarcopenia', 'osteoporose', 'fit'], levels: ALL_LEVELS, sets: 2, holdSec: 20, workSec: 20, restSec: 20,
    safety: ['Fique sempre ao lado de um apoio firme e com as mãos livres para segurar.', 'Comece com poucos segundos e aumente aos poucos.', 'Use calçado fechado ou fique descalço em piso seguro.'],
    a: mk(F, { elL: [42, 42], haL: [46, 56], elR: [58, 42], haR: [54, 56] }),
    b: mk(F, { elL: [34, 38], haL: [26, 44], elR: [66, 38], haR: [74, 44], knR: [58, 66], ftR: [60, 80] }),
  }),
  E({
    id: 'equilibrio-tandem', name: 'Equilíbrio com pés em linha',
    description: 'Ficar com um pé na frente do outro, como em uma corda bamba, para treinar o equilíbrio.',
    steps: ['Coloque um pé diretamente à frente do outro, calcanhar encostando na ponta.', 'Abra os braços e olhe à frente por alguns segundos.', 'Troque o pé da frente.'],
    p: ['core-profundo', 'abdutores'], s: ['panturrilha', 'quadriceps'],
    bands: ALL, goals: ['bem-estar', 'sarcopenia', 'osteoporose'], levels: BE_DC, sets: 2, holdSec: 20, workSec: 20, restSec: 20,
    safety: ['Fique perto de uma parede ou bancada para se segurar.', 'Se perder o equilíbrio, desfaça a posição e recomece.'],
    a: mk(F, { knL: [47, 74], knR: [53, 74], ftL: [46, 92], ftR: [54, 92] }),
    b: mk(F, { knL: [47, 74], knR: [53, 74], ftL: [48, 92], ftR: [52, 92], elL: [32, 36], haL: [22, 38], elR: [68, 36], haR: [78, 38] }),
  }),
  E({
    id: 'caminhada-acelerada', name: 'Caminhada em ritmo acelerado',
    description: 'Caminhada em ritmo em que ainda dá para conversar, boa para o coração, os ossos e o bem-estar.',
    steps: ['Caminhe com a coluna alta, olhando à frente.', 'Balance os braços de forma natural, com passadas firmes.', 'Escolha um ritmo em que você consiga conversar.'],
    p: ['quadriceps', 'gluteos', 'panturrilha'], s: ['posterior-coxa', 'flexores-quadril', 'core-profundo'],
    bands: ALL, goals: ['bem-estar', 'emagrecimento', 'osteoporose', 'fit', 'sarcopenia'], levels: BE_DC,
    sets: 1, workSec: 120, restSec: 30,
    safety: ['Use tênis confortável e caminhe em piso regular.', 'Hidrate-se e evite horas de calor intenso.', 'Se tiver doença do coração ou pressão alta, consulte o médico antes de aumentar o ritmo.'],
    a: mk(S, { knL: [57, 73], ftL: [64, 92], knR: [44, 74], ftR: [36, 88], elL: [44, 38], haL: [40, 50], elR: [58, 36], haR: [64, 44] }),
    b: mk(S, { knR: [57, 73], ftR: [64, 92], knL: [44, 74], ftL: [36, 88], elR: [44, 38], haR: [40, 50], elL: [58, 36], haL: [64, 44] }),
  }),
  E({
    id: 'passos-com-impacto', name: 'Passos firmes com impacto leve',
    description: 'Passos no lugar pisando firme no chão, gerando impacto leve e controlado que estimula os ossos.',
    steps: ['Em pé, perto de um apoio, levante um pé alguns centímetros.', 'Pise firme no chão, sem bater, e alterne os pés.', 'Mantenha o ritmo constante e a postura alta.'],
    p: ['quadriceps', 'panturrilha'], s: ['gluteos', 'core-profundo', 'flexores-quadril'],
    bands: OLDER, goals: ['osteoporose', 'sarcopenia', 'bem-estar'], levels: BE_DC, sets: 3, workSec: 40, restSec: 40,
    safety: ['Use tênis com amortecimento e piso firme e antiderrapante.', 'Impacto leve: pise firme, sem saltar. Quem tem osteoporose avançada ou fratura recente deve ter liberação profissional.'],
    a: mk(S, { knL: [56, 66], ftL: [56, 82], elR: [58, 38], haR: [62, 46], elL: [44, 40], haL: [42, 52] }),
    b: mk(S, { knL: [56, 74], ftL: [58, 92], elL: [58, 38], haL: [62, 46], elR: [44, 40], haR: [42, 52] }),
  }),
  E({
    id: 'queda-de-calcanhar', name: 'Queda de calcanhar',
    description: 'Subir na ponta dos pés e deixar os calcanhares caírem de forma controlada, um impacto leve usado para estimular os ossos.',
    steps: ['Em pé, junto a uma parede, suba na ponta dos pés.', 'Deixe os calcanhares descerem ao chão de forma controlada.', 'Repita em ritmo tranquilo.'],
    p: ['panturrilha'], s: ['quadriceps', 'gluteos'],
    bands: A3, goals: ['osteoporose', 'sarcopenia', 'bem-estar'], levels: BE_DC, sets: 2, reps: 15, workSec: 30, restSec: 30,
    safety: ['Mantenha uma das mãos em apoio firme.', 'Comece com impacto muito leve e aumente aos poucos.', 'Evite se tiver dor nos tornozelos, joelhos ou coluna.'],
    a: mk(sx(S, 0, -4), { ftL: [49, 92], ftR: [51, 92], knL: [49, 71], knR: [51, 71] }),
    b: S,
  }),
  E({
    id: 'saltos-leves', name: 'Saltos leves no lugar',
    description: 'Pequenos saltos com aterrissagem suave. O impacto leve é usado em programas para estimular os ossos em quem está apto.',
    steps: ['Em pé, com os joelhos levemente flexionados.', 'Faça pequenos saltos, descolando pouco os pés do chão.', 'Aterrisse com suavidade, dobrando os joelhos.'],
    p: ['panturrilha', 'quadriceps'], s: ['gluteos', 'core-profundo'],
    bands: NO60, goals: ['osteoporose', 'fit', 'emagrecimento', 'fortalecimento'], levels: ALL_LEVELS, sets: 3, reps: 10, workSec: 25, restSec: 40,
    safety: ['Aterrisse com os joelhos dobrados e em piso firme.', 'Não faça se tiver dor articular, osteoporose avançada ou fratura recente sem liberação profissional.', 'Para menores de 18 anos, saltos pequenos e com técnica.'],
    a: mk(F, { head: [50, 18], neck: [50, 28], shL: [42, 30], shR: [58, 30], elL: [38, 44], elR: [62, 44], haL: [38, 58], haR: [62, 58], hip: [50, 60], knL: [43, 76], knR: [57, 76] }),
    b: sx(F, 0, -6),
  }),
  E({
    id: 'pular-corda', name: 'Pular corda (sem corda)',
    description: 'Saltinhos rítmicos imitando o pulo de corda, bom para coordenação e condicionamento.',
    steps: ['Cotovelos junto ao corpo, mãos como se segurassem a corda.', 'Salte pouco, com a ponta dos pés, girando os punhos.', 'Mantenha um ritmo constante e a respiração tranquila.'],
    p: ['panturrilha', 'quadriceps'], s: ['deltoide', 'antebraco', 'core-profundo'],
    bands: NO60, goals: ['fit', 'emagrecimento', 'osteoporose'], levels: DC_CO, sets: 3, workSec: 30, restSec: 40,
    safety: ['Salte baixo e aterrisse com suavidade, sobre piso firme.', 'Pare se sentir dor nas canelas ou nos joelhos.'],
    a: mk(S, { elL: [46, 42], elR: [48, 42], haL: [58, 48], haR: [60, 48] }),
    b: mk(sx(S, 0, -6), { ftL: [49, 86], ftR: [51, 86], elL: [46, 36], elR: [48, 36], haL: [58, 42], haR: [60, 42] }),
  }),
  E({
    id: 'joelho-alto', name: 'Corrida estacionária com joelho alto',
    description: 'Elevação rápida e alternada dos joelhos, para elevar a frequência cardíaca.',
    steps: ['Em pé, eleve um joelho até a altura do quadril.', 'Troque de lado rapidamente, balançando os braços.', 'Mantenha o tronco alto e o abdômen firme.'],
    p: ['flexores-quadril', 'quadriceps'], s: ['abdomen', 'panturrilha', 'gluteos'],
    bands: NO60, goals: ['fit', 'emagrecimento'], levels: DC_CO, sets: 3, workSec: 30, restSec: 40,
    safety: ['Reduza o ritmo se perder o equilíbrio ou a respiração.', 'Use tênis com amortecimento.'],
    a: mk(S, { knL: [62, 56], ftL: [60, 72], elL: [56, 38], haL: [62, 30], elR: [44, 40], haR: [40, 48] }),
    b: mk(S, { knR: [62, 56], ftR: [60, 72], elR: [56, 38], haR: [62, 30], elL: [44, 40], haL: [40, 48] }),
  }),
  E({
    id: 'polichinelo', name: 'Polichinelo',
    description: 'Saltos abrindo e fechando pernas e braços, para condicionamento do corpo todo.',
    steps: ['Em pé, braços ao lado do corpo.', 'Salte abrindo as pernas e elevando os braços acima da cabeça.', 'Volte e repita em ritmo constante.'],
    p: ['deltoide', 'panturrilha'], s: ['abdutores', 'adutores', 'quadriceps', 'core-profundo'],
    bands: NO60, goals: ['fit', 'emagrecimento', 'osteoporose'], levels: ALL_LEVELS, sets: 3, reps: 15, workSec: 30, restSec: 40,
    safety: ['Aterrisse com suavidade, em piso firme.', 'Se houver dor nas articulações, faça a versão sem salto (passo lateral).'],
    a: F,
    b: mk(F, { elL: [36, 14], haL: [32, 2], elR: [64, 14], haR: [68, 2], knL: [40, 74], knR: [60, 74], ftL: [34, 92], ftR: [66, 92] }),
  }),
  E({
    id: 'polichinelo-baixo-impacto', name: 'Polichinelo sem salto',
    description: 'Versão com passo lateral alternado e braços para cima, sem saltar.',
    steps: ['Em pé, dê um passo para o lado enquanto eleva os braços.', 'Volte e troque de lado.', 'Mantenha o ritmo confortável.'],
    p: ['deltoide', 'abdutores'], s: ['quadriceps', 'adutores', 'core-profundo'],
    bands: ALL, goals: ['emagrecimento', 'bem-estar', 'osteoporose', 'fit'], levels: BE_DC, sets: 3, workSec: 40, restSec: 40,
    safety: ['Mantenha um dos pés sempre no chão.', 'Se precisar, mantenha uma mão próxima a um apoio.'],
    a: F,
    b: mk(F, { elL: [36, 14], haL: [32, 2], elR: [64, 14], haR: [68, 2], knL: [40, 74], ftL: [34, 92] }),
  }),
  E({
    id: 'escalador', name: 'Escalador (mountain climber)',
    description: 'Em posição de prancha alta, levar os joelhos em direção ao peito, alternando.',
    steps: ['Apoie as mãos sob os ombros, corpo em linha reta.', 'Leve um joelho em direção ao peito.', 'Troque de perna, mantendo o quadril firme.'],
    p: ['abdomen', 'flexores-quadril'], s: ['deltoide', 'peitoral', 'triceps', 'quadriceps'],
    bands: NO60, goals: ['emagrecimento', 'fit'], levels: DC_CO, sets: 3, workSec: 30, restSec: 40,
    safety: ['Mantenha o quadril alinhado, sem subir demais.', 'Reduza o ritmo se os punhos ou o ombro incomodarem.'],
    a: mk(HP_UP, { knL: [60, 72], ftL: [50, 84] }),
    b: mk(HP_UP, { knR: [60, 72], ftR: [50, 84] }),
  }),
  E({
    id: 'burpee-adaptado', name: 'Burpee adaptado (sem salto)',
    description: 'Do agachamento com as mãos no chão à prancha alta, e de volta, sem saltos.',
    steps: ['Agache e apoie as mãos no chão.', 'Leve os pés para trás, um de cada vez, até a prancha alta.', 'Volte os pés, um de cada vez, e levante-se.'],
    p: ['quadriceps', 'peitoral'], s: ['abdomen', 'deltoide', 'triceps', 'gluteos'],
    bands: ADULT, goals: ['emagrecimento', 'fit'], levels: ['competicao'], sets: 3, reps: 8, workSec: 40, restSec: 60,
    safety: ['Faça sem saltar enquanto não dominar o movimento.', 'Mantenha o abdômen firme na prancha, sem deixar a lombar cair.'],
    a: { head: [68, 56], neck: [60, 58], shL: [56, 62], shR: [58, 62], elL: [58, 76], elR: [60, 76], haL: [64, 88], haR: [66, 88], hip: [34, 70], knL: [54, 76], knR: [56, 76], ftL: [44, 92], ftR: [46, 92] },
    b: HP_UP,
  }),

  /* ===== Parte superior e costas ===== */
  E({
    id: 'flexao-parede', name: 'Flexão na parede',
    description: 'Flexão de braços em pé, apoiado na parede, ideal para iniciar o trabalho de peito, ombros e braços.',
    steps: ['Fique de frente para a parede, mãos na altura dos ombros.', 'Dobre os cotovelos levando o peito em direção à parede.', 'Empurre e volte à posição inicial, com o corpo em linha reta.'],
    p: ['peitoral', 'triceps'], s: ['deltoide', 'core-profundo'],
    bands: ALL, goals: ['bem-estar', 'sarcopenia', 'osteoporose', 'fortalecimento'], levels: BE_DC, sets: 2, reps: 10, workSec: 35, restSec: 45, acc: 'parede',
    safety: ['Mantenha o corpo alinhado, sem arquear a lombar.', 'Afaste-se mais da parede para dificultar; aproxime para facilitar.'],
    a: { head: [72, 26], neck: [68, 34], shL: [64, 38], shR: [66, 38], elL: [76, 40], elR: [76, 41], haL: [86, 40], haR: [86, 42], hip: [50, 60], knL: [40, 76], knR: [42, 76], ftL: [30, 92], ftR: [32, 92] },
    b: { head: [78, 31], neck: [74, 38], shL: [72, 42], shR: [74, 42], elL: [78, 52], elR: [80, 52], haL: [86, 40], haR: [86, 42], hip: [53, 62], knL: [42, 77], knR: [44, 77], ftL: [30, 92], ftR: [32, 92] },
  }),
  E({
    id: 'flexao-joelhos', name: 'Flexão com joelhos apoiados',
    description: 'Flexão de braços com os joelhos no chão, para ganhar força antes da flexão completa.',
    steps: ['Apoie mãos sob os ombros e joelhos no chão, corpo em linha do ombro ao joelho.', 'Dobre os cotovelos levando o peito em direção ao chão.', 'Empurre o chão e volte.'],
    p: ['peitoral', 'triceps'], s: ['deltoide', 'abdomen', 'core-profundo'],
    bands: NO60, goals: ['fortalecimento', 'fit', 'osteoporose'], levels: BE_DC, sets: 3, reps: 8, workSec: 35, restSec: 45,
    safety: ['Mantenha o pescoço alinhado à coluna.', 'Use um tapete sob os joelhos.', 'Desça só até onde mantiver a técnica.'],
    a: KNEE_UP, b: KNEE_DOWN,
  }),
  E({
    id: 'flexao-solo', name: 'Flexão de braços',
    description: 'Flexão clássica no chão, trabalhando peito, ombros e tríceps, com o abdômen firme.',
    steps: ['Prancha alta, mãos sob os ombros e corpo em linha reta.', 'Dobre os cotovelos a cerca de 45 graus do corpo e desça o peito.', 'Empurre o chão e volte.'],
    p: ['peitoral', 'triceps'], s: ['deltoide', 'abdomen', 'core-profundo'],
    bands: NO60, goals: ['fit', 'fortalecimento', 'emagrecimento'], levels: DC_CO, sets: 3, reps: 8, workSec: 35, restSec: 50,
    safety: ['Se perder a postura, passe para a flexão com joelhos apoiados.', 'Evite se tiver dor nos punhos ou ombros.', 'Para menores de 18 anos, poucas repetições com técnica correta.'],
    a: HP_UP, b: HP_DOWN,
  }),
  E({
    id: 'prancha', name: 'Prancha sobre os antebraços',
    description: 'Posição isométrica que trabalha o abdômen, os ombros e os glúteos.',
    steps: ['Apoie os antebraços no chão com os cotovelos sob os ombros.', 'Mantenha o corpo em linha reta, abdômen e glúteos contraídos.', 'Respire normalmente por todo o tempo.'],
    p: ['core-profundo', 'abdomen'], s: ['deltoide', 'gluteos', 'quadriceps'],
    bands: NO60, goals: ['fit', 'fortalecimento', 'emagrecimento'], levels: ALL_LEVELS, sets: 3, holdSec: 20, workSec: 20, restSec: 40,
    safety: ['Não deixe a lombar cair; se cair, apoie os joelhos.', 'Comece com poucos segundos.'],
    a: PLANK, b: mk(PLANK, { hip: [46, 73], knL: [31, 80], knR: [33, 80] }),
  }),
  E({
    id: 'prancha-lateral', name: 'Prancha lateral',
    description: 'Prancha de lado, que fortalece os oblíquos e os estabilizadores do quadril.',
    steps: ['Deite de lado e apoie o antebraço sob o ombro.', 'Eleve o quadril formando uma linha reta.', 'Mantenha e troque de lado.'],
    p: ['obliquos', 'core-profundo'], s: ['abdutores', 'deltoide'],
    bands: NO60, goals: ['fit', 'fortalecimento'], levels: DC_CO, sets: 2, holdSec: 15, workSec: 15, restSec: 40,
    safety: ['Faça com os joelhos apoiados se for difícil.', 'Mantenha o quadril à frente, sem girar o corpo.'],
    a: { head: [82, 52], neck: [76, 58], shL: [72, 62], shR: [74, 62], elL: [72, 84], elR: [76, 50], haL: [86, 85], haR: [78, 38], hip: [46, 72], knL: [30, 79], knR: [32, 79], ftL: [14, 86], ftR: [16, 86] },
    b: { head: [82, 56], neck: [76, 62], shL: [72, 66], shR: [74, 66], elL: [72, 85], elR: [76, 52], haL: [86, 86], haR: [78, 40], hip: [46, 78], knL: [30, 82], knR: [32, 82], ftL: [14, 86], ftR: [16, 86] },
  }),
  E({
    id: 'prancha-toque-ombro', name: 'Prancha com toque no ombro',
    description: 'Em prancha alta, tocar o ombro com a mão alternadamente, treinando estabilidade.',
    steps: ['Prancha alta com pés um pouco afastados.', 'Tire uma mão do chão e toque o ombro oposto.', 'Mantenha o quadril parado e alterne.'],
    p: ['core-profundo', 'obliquos'], s: ['deltoide', 'peitoral', 'triceps', 'abdomen'],
    bands: ADULT, goals: ['fit', 'fortalecimento'], levels: DC_CO, sets: 3, reps: 10, workSec: 30, restSec: 45,
    safety: ['Afaste mais os pés para ganhar estabilidade.', 'Evite girar o quadril; faça devagar.'],
    a: HP_UP,
    b: mk(HP_UP, { haR: [70, 50], elR: [78, 62] }),
  }),
  E({
    id: 'remada-elastico', name: 'Remada com elástico',
    description: 'Puxar um elástico leve em direção ao tronco, para costas, ombros e postura.',
    steps: ['Prenda o elástico em um ponto firme à frente, na altura do peito.', 'Puxe levando os cotovelos para trás e aproximando as escápulas.', 'Volte devagar, mantendo a tensão.'],
    p: ['dorsal', 'romboides'], s: ['biceps', 'trapezio', 'deltoide', 'antebraco'],
    bands: ALL, goals: ['fortalecimento', 'osteoporose', 'sarcopenia', 'fit', 'bem-estar'], levels: ALL_LEVELS, sets: 3, reps: 12, workSec: 36, restSec: 40, acc: 'elastico-frente',
    safety: ['Use elástico leve e confira a fixação.', 'Mantenha o pescoço relaxado e o tronco reto.', 'Para menores de 18 anos, elástico bem leve e foco na postura.'],
    a: mk(S, { elL: [58, 34], elR: [60, 34], haL: [70, 36], haR: [72, 36] }),
    b: mk(S, { elL: [42, 38], elR: [44, 38], haL: [54, 36], haR: [56, 36] }),
  }),
  E({
    id: 'puxada-elastico', name: 'Puxada alta com elástico',
    description: 'Puxar o elástico dos braços acima da cabeça até os ombros, para o grande dorsal.',
    steps: ['Segure o elástico com as mãos afastadas, braços acima da cabeça.', 'Puxe levando os cotovelos em direção às costelas.', 'Volte devagar.'],
    p: ['dorsal'], s: ['biceps', 'romboides', 'trapezio'],
    bands: ALL, goals: ['fortalecimento', 'sarcopenia', 'osteoporose'], levels: BE_DC, sets: 3, reps: 10, workSec: 35, restSec: 40, acc: 'elastico-maos',
    safety: ['Use elástico leve.', 'Não eleve os ombros em direção às orelhas.'],
    a: mk(F, { elL: [36, 14], haL: [34, 2], elR: [64, 14], haR: [66, 2] }),
    b: mk(F, { elL: [34, 40], haL: [40, 30], elR: [66, 40], haR: [60, 30] }),
  }),
  E({
    id: 'abertura-elastico', name: 'Abertura de elástico (postura)',
    description: 'Abrir um elástico leve com os braços à frente do peito, melhorando a postura dos ombros.',
    steps: ['Segure o elástico à frente do peito com os braços estendidos.', 'Abra os braços para os lados, aproximando as escápulas.', 'Volte devagar.'],
    p: ['romboides', 'trapezio'], s: ['deltoide', 'dorsal'],
    bands: ALL, goals: ['bem-estar', 'osteoporose', 'fortalecimento'], levels: ALL_LEVELS, sets: 2, reps: 12, workSec: 36, restSec: 30, acc: 'elastico-maos',
    safety: ['Use elástico leve e fixe bem nas mãos.', 'Mantenha os ombros longe das orelhas.'],
    a: mk(F, { elL: [42, 36], elR: [58, 36], haL: [48, 34], haR: [52, 34] }),
    b: mk(F, { elL: [34, 30], elR: [66, 30], haL: [24, 28], haR: [76, 28] }),
  }),
  E({
    id: 'rosca-biceps-elastico', name: 'Rosca de bíceps com elástico',
    description: 'Flexão dos cotovelos com elástico leve preso sob os pés.',
    steps: ['Pise no elástico e segure as pontas com as palmas para frente.', 'Dobre os cotovelos, levando as mãos aos ombros.', 'Desça devagar, sem balançar o tronco.'],
    p: ['biceps'], s: ['antebraco'],
    bands: ALL, goals: ['sarcopenia', 'fortalecimento', 'fit'], levels: ALL_LEVELS, sets: 3, reps: 12, workSec: 36, restSec: 35, acc: 'elastico-pe',
    safety: ['Mantenha os cotovelos junto ao corpo.', 'Escolha elástico leve, principalmente para menores de 18 anos e para 60 anos ou mais.'],
    a: mk(F, { elL: [39, 40], elR: [61, 40], haL: [38, 54], haR: [62, 54] }),
    b: mk(F, { elL: [40, 42], elR: [60, 42], haL: [40, 30], haR: [60, 30] }),
  }),
  E({
    id: 'triceps-elastico', name: 'Extensão de tríceps com elástico',
    description: 'Estender os braços acima da cabeça contra a resistência do elástico.',
    steps: ['Segure o elástico atrás da cabeça, cotovelos para cima.', 'Estenda os braços acima da cabeça.', 'Volte devagar, mantendo os cotovelos próximos da cabeça.'],
    p: ['triceps'], s: ['deltoide', 'core-profundo'],
    bands: A3, goals: ['sarcopenia', 'fortalecimento'], levels: ALL_LEVELS, sets: 2, reps: 12, workSec: 36, restSec: 35, acc: 'elastico-maos',
    safety: ['Não arqueie a lombar; mantenha o abdômen contraído.', 'Escolha elástico leve.'],
    a: mk(F, { elL: [41, 14], haL: [46, 24], elR: [59, 14], haR: [54, 24] }),
    b: mk(F, { elL: [42, 14], haL: [42, 2], elR: [58, 14], haR: [58, 2] }),
  }),
  E({
    id: 'elevacao-lateral-elastico', name: 'Elevação lateral com elástico',
    description: 'Elevar os braços para os lados até a altura dos ombros, contra um elástico leve.',
    steps: ['Pise no elástico e segure as pontas ao lado do corpo.', 'Eleve os braços para os lados até a altura dos ombros.', 'Desça devagar.'],
    p: ['deltoide'], s: ['trapezio', 'antebraco'],
    bands: ADULT, goals: ['fortalecimento', 'fit'], levels: DC_CO, sets: 3, reps: 12, workSec: 36, restSec: 35, acc: 'elastico-pe',
    safety: ['Não suba os braços acima da altura dos ombros.', 'Use elástico leve e evite balançar o tronco.'],
    a: F,
    b: mk(F, { elL: [32, 28], haL: [22, 28], elR: [68, 28], haR: [78, 28] }),
  }),
  E({
    id: 'desenvolvimento-elastico', name: 'Desenvolvimento de ombros com elástico',
    description: 'Empurrar o elástico leve acima da cabeça, trabalhando ombros e tríceps.',
    steps: ['Pise no elástico e segure as pontas na altura dos ombros.', 'Empurre as mãos para cima até estender os braços.', 'Desça devagar.'],
    p: ['deltoide', 'triceps'], s: ['trapezio', 'core-profundo'],
    bands: A3, goals: ['fortalecimento', 'sarcopenia', 'osteoporose'], levels: ALL_LEVELS, sets: 3, reps: 10, workSec: 35, restSec: 40, acc: 'elastico-pe',
    safety: ['Mantenha o abdômen firme e não arqueie a lombar.', 'Evite se houver dor ou limitação no ombro sem avaliação.'],
    a: mk(F, { elL: [34, 34], haL: [38, 22], elR: [66, 34], haR: [62, 22] }),
    b: mk(F, { elL: [40, 14], haL: [42, 2], elR: [60, 14], haR: [58, 2] }),
  }),
  E({
    id: 'empurrar-elastico', name: 'Empurrar elástico em pé (peito)',
    description: 'Empurrar um elástico leve preso atrás das costas para a frente, trabalhando o peitoral.',
    steps: ['Prenda o elástico atrás de você, na altura do peito.', 'Segure as pontas junto ao peito e empurre à frente.', 'Volte devagar, controlando.'],
    p: ['peitoral', 'triceps'], s: ['deltoide', 'core-profundo'],
    bands: ALL, goals: ['fortalecimento', 'sarcopenia', 'fit'], levels: ALL_LEVELS, sets: 3, reps: 12, workSec: 36, restSec: 40, acc: 'elastico-atras',
    safety: ['Use elástico leve e fixação segura.', 'Mantenha um pé à frente para estabilidade.'],
    a: mk(S, { elL: [44, 36], elR: [46, 36], haL: [56, 34], haR: [58, 34] }),
    b: mk(S, { elL: [62, 32], elR: [64, 32], haL: [76, 32], haR: [78, 32] }),
  }),

  /* ===== Core e postura ===== */
  E({
    id: 'bird-dog', name: 'Quatro apoios com braço e perna opostos',
    description: 'Estender braço e perna opostos em quatro apoios, trabalhando estabilidade da coluna.',
    steps: ['Em quatro apoios, mãos sob os ombros e joelhos sob o quadril.', 'Estenda um braço à frente e a perna oposta para trás, em linha com o corpo.', 'Volte e troque de lado.'],
    p: ['core-profundo', 'lombar'], s: ['gluteos', 'deltoide', 'abdomen'],
    bands: ALL, goals: ['bem-estar', 'osteoporose', 'fortalecimento', 'sarcopenia'], levels: ALL_LEVELS, sets: 2, reps: 8, workSec: 40, restSec: 30,
    safety: ['Mantenha o quadril nivelado e a coluna reta.', 'Eleve a perna só até a altura do quadril.', 'Use um tapete sob os joelhos.'],
    a: QUAD,
    b: mk(QUAD, { elR: [78, 58], haR: [90, 56], knR: [24, 66], ftR: [8, 68] }),
  }),
  E({
    id: 'dead-bug', name: 'Inseto morto (dead bug)',
    description: 'Deitado, baixar braço e perna opostos mantendo a lombar estável.',
    steps: ['Deitado de costas, braços para cima e joelhos a 90 graus.', 'Baixe um braço e a perna oposta, sem tirar a lombar do chão.', 'Volte e troque de lado.'],
    p: ['core-profundo', 'abdomen'], s: ['flexores-quadril', 'obliquos'],
    bands: NO60, goals: ['fortalecimento', 'bem-estar', 'fit'], levels: ALL_LEVELS, sets: 2, reps: 8, workSec: 40, restSec: 35,
    safety: ['Se a lombar sair do chão, diminua a amplitude.', 'Movimento lento e controlado.'],
    a: { head: [10, 80], neck: [18, 82], shL: [20, 82], shR: [22, 83], elL: [20, 68], elR: [22, 68], haL: [20, 54], haR: [22, 54], hip: [48, 82], knL: [48, 64], knR: [50, 64], ftL: [66, 64], ftR: [68, 64] },
    b: { head: [10, 80], neck: [18, 82], shL: [20, 82], shR: [22, 83], elL: [20, 68], elR: [10, 87], haL: [20, 54], haR: [2, 86], hip: [48, 82], knL: [62, 80], knR: [50, 64], ftL: [80, 84], ftR: [68, 64] },
  }),
  E({
    id: 'abdominal-curto', name: 'Abdominal curto',
    description: 'Elevação curta do tronco deitado, para o reto abdominal.',
    steps: ['Deitado, joelhos dobrados e mãos leves atrás da cabeça.', 'Expire e eleve só os ombros do chão.', 'Desça devagar.'],
    p: ['abdomen'], s: ['obliquos', 'flexores-quadril'],
    bands: NO60, goals: ['fit', 'fortalecimento', 'emagrecimento'], levels: DC_CO, sets: 3, reps: 12, workSec: 36, restSec: 35,
    safety: ['Não puxe o pescoço com as mãos.', 'Quem tem osteoporose deve evitar flexão forte da coluna; prefira outros exercícios.'],
    a: mk(SUP_BENT, { elL: [14, 74], haL: [10, 76], elR: [16, 74], haR: [12, 76] }),
    b: mk(SUP_BENT, { head: [20, 68], neck: [24, 72], shL: [28, 75], shR: [30, 76], elL: [18, 62], haL: [18, 70], elR: [20, 62], haR: [20, 70] }),
  }),
  E({
    id: 'toque-calcanhar', name: 'Toque lateral nos calcanhares',
    description: 'Deitado com joelhos dobrados, deslocar o tronco para o lado tocando cada calcanhar, para os oblíquos.',
    steps: ['Deitado, joelhos dobrados e braços ao lado do corpo.', 'Eleve levemente os ombros e leve uma mão em direção ao calcanhar do mesmo lado.', 'Volte e alterne.'],
    p: ['obliquos'], s: ['abdomen', 'core-profundo'],
    bands: NO60, goals: ['fit', 'fortalecimento'], levels: BE_DC, sets: 2, reps: 12, workSec: 36, restSec: 30,
    safety: ['Movimento pequeno e controlado; não puxe o pescoço.', 'Quem tem osteoporose deve evitar flexão forte da coluna.'],
    a: SUP_BENT,
    b: mk(SUP_BENT, { head: [18, 74], neck: [24, 77], shL: [28, 78], shR: [30, 79], elR: [44, 80], haR: [60, 80] }),
  }),
  E({
    id: 'elevacao-joelhos-sentado', name: 'Elevação de joelhos sentado',
    description: 'Sentado, elevar um joelho de cada vez, trabalhando abdômen e flexores do quadril.',
    steps: ['Sente-se ereto, segurando as laterais da cadeira.', 'Eleve um joelho em direção ao peito.', 'Desça devagar e troque de perna.'],
    p: ['flexores-quadril', 'abdomen'], s: ['core-profundo', 'quadriceps'],
    bands: OLDER, goals: ['bem-estar', 'sarcopenia', 'emagrecimento'], levels: BE_DC, sets: 2, reps: 10, workSec: 36, restSec: 30, acc: 'cadeira',
    safety: ['Mantenha as costas retas e firme na cadeira.', 'Use cadeira estável.'],
    a: SEATED,
    b: mk(SEATED, { knL: [60, 58], ftL: [62, 76], haL: [44, 66], haR: [46, 66] }),
  }),
  E({
    id: 'postura-montanha', name: 'Postura alta (montanha)',
    description: 'Ficar em pé alinhado, com o corpo alto e os braços para cima, para consciência postural.',
    steps: ['Em pé, pés paralelos, peso igual nos dois pés.', 'Alongue a coluna e eleve os braços em V.', 'Respire fundo e solte os ombros ao descer.'],
    p: ['trapezio', 'core-profundo'], s: ['romboides', 'deltoide', 'lombar'],
    bands: ALL, goals: ['bem-estar', 'fortalecimento'], levels: BE_DC, sets: 2, holdSec: 20, workSec: 20, restSec: 15,
    safety: ['Não force a lombar ao elevar os braços.', 'Ombros longe das orelhas.'],
    a: F,
    b: mk(F, { elL: [40, 12], haL: [36, 0], elR: [60, 12], haR: [64, 0] }),
  }),

  /* ===== Volta à calma ===== */
  E({
    id: 'alongamento-peitoral', name: 'Alongamento do peitoral',
    description: 'Abrir o peito com as mãos apoiadas, para soltar ombros e parte da frente do tronco.',
    steps: ['Em pé, apoie os antebraços nos batentes de uma porta.', 'Leve o peito suavemente à frente até sentir alongar.', 'Respire fundo e solte.'],
    p: ['peitoral'], s: ['deltoide'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, holdSec: 30, workSec: 30, restSec: 10, phase: 'volta-calma',
    safety: ['Alongue sem dor; sensação de leve repuxar é o máximo.', 'Não balance.'],
    a: F,
    b: mk(F, { shL: [42, 26], elL: [26, 28], haL: [24, 14], shR: [58, 26], elR: [74, 28], haR: [76, 14] }),
  }),
  E({
    id: 'alongamento-posterior', name: 'Alongamento do posterior da coxa',
    description: 'Inclinar o tronco à frente com os joelhos levemente dobrados, alongando a parte de trás das coxas.',
    steps: ['Em pé, com os joelhos levemente flexionados.', 'Incline o tronco à frente, deslizando as mãos pelas pernas.', 'Mantenha respirando e suba devagar.'],
    p: ['posterior-coxa'], s: ['lombar', 'panturrilha'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, holdSec: 30, workSec: 30, restSec: 10, phase: 'volta-calma',
    safety: ['Não force: pare quando sentir alongar.', 'Quem tem dor nas costas ou osteoporose deve manter a coluna reta e descer pouco.'],
    a: S,
    b: mk(S, { head: [72, 52], neck: [64, 46], shL: [62, 48], shR: [64, 48], elL: [60, 62], elR: [62, 62], haL: [58, 76], haR: [60, 76], hip: [40, 58], knL: [46, 76], knR: [48, 76] }),
  }),
  E({
    id: 'alongamento-quadriceps', name: 'Alongamento do quadríceps',
    description: 'Em pé, segurar o pé atrás do corpo, alongando a frente da coxa.',
    steps: ['Em pé, apoie uma mão em uma parede.', 'Dobre o joelho e segure o pé com a mão do mesmo lado.', 'Mantenha os joelhos próximos e o quadril à frente.'],
    p: ['quadriceps'], s: ['flexores-quadril'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, holdSec: 30, workSec: 30, restSec: 10, phase: 'volta-calma', acc: 'parede',
    safety: ['Mantenha apoio firme.', 'Não force o joelho; se não alcançar o pé, use uma toalha.'],
    a: mk(S, { elL: [62, 38], haL: [76, 42] }),
    b: mk(S, { elL: [62, 38], haL: [76, 42], knR: [49, 76], ftR: [36, 64], elR: [44, 56], haR: [38, 62] }),
  }),
  E({
    id: 'alongamento-panturrilha', name: 'Alongamento da panturrilha na parede',
    description: 'Com as mãos na parede, levar uma perna para trás para alongar a panturrilha.',
    steps: ['Apoie as mãos na parede e leve uma perna para trás.', 'Mantenha o calcanhar de trás no chão e dobre o joelho da frente.', 'Mantenha respirando e troque de perna.'],
    p: ['panturrilha'], s: ['posterior-coxa'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, holdSec: 30, workSec: 30, restSec: 10, phase: 'volta-calma', acc: 'parede',
    safety: ['Calcanhar de trás sempre no chão.', 'Sem dor; só sensação de leve repuxar.'],
    a: mk(S, { elL: [62, 38], elR: [64, 38], haL: [76, 42], haR: [78, 44] }),
    b: { head: [62, 20], neck: [60, 30], shL: [62, 32], shR: [64, 32], elL: [70, 38], elR: [72, 38], haL: [78, 42], haR: [80, 44], hip: [50, 56], knL: [60, 74], knR: [38, 74], ftL: [60, 92], ftR: [24, 92] },
  }),
  E({
    id: 'respiracao-diafragmatica', name: 'Respiração diafragmática',
    description: 'Respiração lenta deitado, levando o ar para a barriga, para relaxar ao final do treino.',
    steps: ['Deite de costas com os joelhos dobrados e as mãos na barriga.', 'Inspire pelo nariz, deixando a barriga subir.', 'Solte o ar lentamente pela boca, sentindo a barriga descer.'],
    p: ['core-profundo'], s: ['abdomen'],
    bands: ALL, goals: ALL_GOALS, levels: ALL_LEVELS, sets: 1, workSec: 60, restSec: 10, phase: 'volta-calma',
    safety: ['Respire de forma suave, sem forçar.', 'Se sentir tontura, volte à respiração normal.'],
    a: mk(SUP_BENT, { elL: [34, 76], haL: [40, 76], elR: [36, 77], haR: [42, 77] }),
    b: mk(SUP_BENT, { neck: [18, 81], shL: [20, 81], shR: [22, 82], elL: [34, 74], haL: [40, 74], elR: [36, 75], haR: [42, 75] }),
  }),
];

export const getExercise = (id: string): Exercise | undefined => EXERCISES.find((e) => e.id === id);

/** Alias usado pelas telas. */
export const CATALOG = EXERCISES;
