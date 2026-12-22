// Байесовская модель: вероятность места по ответам. Без DOM, работает и в node
import { PLACES, GROUPS, QUESTIONS } from './data.js';
const groupOf = {}; for (const [g, s] of Object.entries(GROUPS)) for (const id of s.split(' ')) groupOf[id] = g;
export const POWER = .8;          // ответы не вполне независимы, чуть приглушаем
const NOISE = .03;                // переезды, родители из другого города, случайные нажатия
export const N = PLACES.length;
export const TABLE = QUESTIONS.map(q => PLACES.map(p => {
  const w = q.opts.map(([, base, by = {}]) => by[p.id] ?? by[groupOf[p.id]] ?? base), s = w.reduce((a, b) => a + b);
  return w.map(x => (1 - NOISE) * x / s + NOISE / w.length);
}));
const norm = a => { const s = a.reduce((x, y) => x + y, 0); return a.map(x => x / s); };
export const prior = () => norm(PLACES.map(p => Math.sqrt(p.pop)));
export const update = (P, q, o) => o < 0 ? P.slice() : norm(P.map((p, i) => p * TABLE[q][i][o] ** POWER));
export const entropy = P => -P.reduce((s, p) => s + (p > 0 ? p * Math.log2(p) : 0), 0);
export function nextQuestion(P, asked) {
  let best = -1, gain = -1; const h = entropy(P);
  QUESTIONS.forEach((q, k) => {
    if (asked.has(k)) return;
    let e = 0;
    q.opts.forEach((_, o) => { const po = P.reduce((s, p, i) => s + p * TABLE[k][i][o], 0); e += po * entropy(update(P, k, o)); });
    if (h - e > gain) { gain = h - e; best = k; }
  });
  return best;
}
const rad = Math.PI / 180;
export function km(a, b) {
  const s = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
}
export const top = (P, n = 3) => P.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p).slice(0, n);
export const around = (P, i, r = 400) => P.reduce((s, p, j) => s + (km(PLACES[i], PLACES[j]) <= r ? p : 0), 0);
/** Слова, которые сильнее всего указали на место i */
export function clues(answers, i, n = 3) {
  const P0 = prior();
  return answers.filter(a => a.o >= 0).map(a => {
    const avg = P0.reduce((s, p, j) => s + p * TABLE[a.q][j][a.o], 0);
    return { word: QUESTIONS[a.q].opts[a.o][0], lift: TABLE[a.q][i][a.o] / avg };
  }).filter(c => c.lift > 1.4).sort((a, b) => b.lift - a.lift).slice(0, n);
}
