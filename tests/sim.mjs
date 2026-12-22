// Самопроверка на придуманных людях из той же таблицы. Это потолок, а не точность на живых
import * as m from '../site/model.js'; import { PLACES, QUESTIONS } from '../site/data.js';
let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const ids = new Set(PLACES.map(p => p.id)); let bad = 0;
for (const q of QUESTIONS) for (const o of q.opts) for (const k of Object.keys(o[2] || {})) if (!ids.has(k) && !['NW','CEN','CHZ','SOUTH','KAV','VOL','URAL','WS','SIB','BAI','FE'].includes(k)) { bad++; console.log('нет региона', q.id, k); }
const draw = w => { let r = rnd() * w.reduce((a, b) => a + b); for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return i; return w.length - 1; };
const pop = PLACES.map(p => p.pop), T = 1500, marks = [8, 12, 15, 20], S = {}, by = {}; let msk = 0;
for (const k of marks) S[k] = [0, 0, 0];
for (let t = 0; t < T; t++) {                       // один проход, замеры на отметках
  const i = draw(pop); let P = m.prior(); const asked = new Set(); msk += m.km(PLACES[i], PLACES[0]) <= 400;
  for (let k = 1; k <= 20; k++) {
    const q = m.nextQuestion(P, asked); asked.add(q); P = m.update(P, q, draw(m.TABLE[q][i]));
    if (!S[k]) continue;
    const r = m.top(P), near = m.km(PLACES[i], PLACES[r[0].i]) <= 400;
    S[k][0] += r[0].i === i; S[k][1] += r.some(x => x.i === i); S[k][2] += near; if (k === 15) (by[PLACES[i].id] ??= []).push(near);
  }
}
const pc = x => Math.round(100 * x / T) + '%';
for (const k of marks) console.log(k, 'вопросов | точное место', pc(S[k][0]), '| в тройке', pc(S[k][1]), '| в 400 км', pc(S[k][2]));
console.log('если всем говорить «Москва», в 400 км', pc(msk));
console.log(['MOW','SPE','NVS','SVE','IRK','ROS','KDA','SAM','PRI','TA','NIZ','BA'].map(k => k + ' ' + Math.round(100 * by[k].filter(Boolean).length / by[k].length) + '%').join('  '));
process.exit(bad ? 1 : 0);
