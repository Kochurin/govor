import { PLACES, QUESTIONS } from './data.js';
import { LAND } from './land.js';
import * as M from './model.js';
const $ = s => document.querySelector(s), card = $('#card'), cv = $('#map'), TOTAL = 15, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let P, shown, asked, answers, history, raf;

// Коническая равновеликая проекция, центр 100° в. д.
const rad = Math.PI / 180, n = (Math.sin(50 * rad) + Math.sin(66 * rad)) / 2, C = Math.cos(50 * rad) ** 2 + 2 * n * Math.sin(50 * rad);
const proj = (lon, lat) => { const L = ((lon < -20 ? lon + 360 : lon) - 97) * rad * n, r = Math.sqrt(C - 2 * n * Math.sin(lat * rad)) / n; return [r * Math.sin(L), r * Math.cos(L)]; };
const PTS = PLACES.map(p => proj(p.lon, p.lat));
const RINGS = LAND.map(f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push(proj(f[i], f[i + 1])); return r; });
const box = [[19, 54.5], [170, 60], [38, 43], [105, 77], [132, 42.5], [180, 66], [60, 70]].map(a => proj(...a)).reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [9, 9, -9, -9]);

function paint(c, w, h, V) {
  const pad = w * .035, k = Math.min((w - 2 * pad) / (box[2] - box[0]), (h - 2 * pad) / (box[3] - box[1]));
  const ox = (w - k * (box[2] - box[0])) / 2 - k * box[0], oy = (h - k * (box[3] - box[1])) / 2 - k * box[1], X = ([x, y]) => [x * k + ox, y * k + oy];
  const land = new Path2D(); for (const r of RINGS) { r.forEach((p, i) => { const [x, y] = X(p); i ? land.lineTo(x, y) : land.moveTo(x, y); }); land.closePath(); }
  c.fillStyle = '#0d2b2e'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#1c4a4c'; c.fill(land, 'evenodd');
  const mx = Math.max(...V), order = V.map((v, i) => [v / mx, i]).sort((a, b) => a[0] - b[0]);
  c.save(); c.clip(land, 'evenodd'); c.globalCompositeOperation = 'lighter';
  for (const [v, i] of order) {
    if (v < .02) continue;
    const [x, y] = X(PTS[i]), R = w * (.04 + .075 * v), g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(255,150,30,${.62 * v})`); g.addColorStop(.45, `rgba(225,85,25,${.3 * v})`); g.addColorStop(1, 'rgba(160,40,20,0)');
    c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  c.restore();
  for (const [v, i] of order) { const [x, y] = X(PTS[i]); c.fillStyle = v > .35 ? '#fff3d0' : `rgba(246,239,223,${.16 + .6 * v})`; c.beginPath(); c.arc(x, y, w * (.0022 + .0042 * v), 0, 7); c.fill(); }
  // мягкие края, чтобы суша не обрывалась по линейке
  const edge = (x0, y0, x1, y1, a, b, d, e) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#0d2b2e'); g.addColorStop(1, 'rgba(13,43,46,0)'); c.fillStyle = g; c.fillRect(a, b, d, e); };
  const m = w * .06; edge(0, 0, m, 0, 0, 0, m, h); edge(w, 0, w - m, 0, w - m, 0, m, h); edge(0, h, 0, h - m * 1.6, 0, h - m * 1.6, w, m * 1.6);
}
function draw(V) { const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } paint(cv.getContext('2d'), cv.width, cv.height, V); }
function move() {
  cancelAnimationFrame(raf); if (calm) { shown = P.slice(); return draw(shown); }
  const from = shown.slice(), t0 = performance.now();
  const f = t => { const a = Math.min(1, (t - t0) / 650), e = 1 - (1 - a) ** 3; shown = from.map((v, i) => v + (P[i] - v) * e); draw(shown); if (a < 1) raf = requestAnimationFrame(f); };
  raf = requestAnimationFrame(f);
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const show = (...k) => { card.replaceChildren(...k); };
const list = names => names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + ' или ' + names.at(-1);

function reset() { P = M.prior(); shown ??= P.slice(); asked = new Set(); answers = []; history = []; $('#where').textContent = ''; move(); }
function start() {
  reset(); const o = el('div', 'opts'); o.append(btn('Начать', 'go', ask));
  show(el('h1', '', 'Скажи, как говоришь, и я покажу, где ты вырос'), el('p', '', '15 вопросов о простых вещах. Отвечайте так, как говорили дома в детстве'), o);
}
function ask() {
  if (answers.length >= TOTAL) return result();
  const k = M.nextQuestion(P, asked), q = QUESTIONS[k], o = el('div', 'opts');
  // порядок вариантов случайный, чтобы первый не выбирали чаще
  q.opts.map((x, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).forEach(([, i]) => o.append(btn(q.opts[i][0], '', () => pick(k, i))));
  const tail = el('div', 'opts'); tail.append(btn('Говорю иначе или не знаю', 'quiet', () => pick(k, -1)));
  if (history.length) tail.append(btn('Назад', 'quiet', back));
  show(el('p', 'step', `${answers.length + 1} из ${TOTAL}`), el('h2', '', q.text), o, tail);
}
function pick(k, o) {
  history.push(P); asked.add(k); answers.push({ q: k, o }); P = M.update(P, k, o); move();
  const t = M.top(P, 2); $('#where').textContent = answers.length > 2 ? (M.around(P, t[0].i) > .5 ? 'Теплее всего около ' + PLACES[t[0].i].near : 'Пока сомневаюсь: ' + list(t.map(x => PLACES[x.i].city))) : '';
  ask();
}
function back() { P = history.pop(); asked.delete(answers.pop().q); move(); $('#where').textContent = ''; ask(); }
function result() {
  const t = M.top(P, 3), i = t[0].i, sure = M.around(P, i), c = M.clues(answers, i), weak = sure < .4 || !c.length;
  $('#where').textContent = '';
  const h = el('h1', '', weak ? 'Речь вас почти не выдаёт' : `Похоже, вы выросли около ${PLACES[i].near}`);
  const p = el('p', '', weak ? `Чуть больше похоже на места: ${list(t.map(x => PLACES[x.i].city))}` : `Ещё похоже: ${t.slice(1).map(x => PLACES[x.i].city).join(', ')}`);
  const ul = el('p', 'clues', c.length ? 'Выдали слова: ' + c.map(x => x.word).join(', ') : '');
  const o = el('div', 'opts'); o.append(btn('Поделиться картой', 'go', () => share(weak, i, c)), btn('Пройти ещё раз', '', start));
  const a = el('div', 'ask'), s = el('select', 'sel'); s.setAttribute('aria-label', 'Город, где вы выросли');
  s.append(new Option('Выберите ближайший город', '')); [...PLACES].sort((x, y) => x.city.localeCompare(y.city, 'ru')).forEach(x => s.append(new Option(x.city, x.id)));
  a.append(el('h2', '', 'Где вы выросли на самом деле?'), s, btn('Сохранить', '', () => {
    if (!s.value) return s.focus();
    const all = JSON.parse(localStorage.getItem('govor') || '[]'); all.push({ home: s.value, guess: PLACES[i].id, a: answers.map(x => [QUESTIONS[x.q].id, x.o]) }); localStorage.setItem('govor', JSON.stringify(all));
    const real = PLACES.find(x => x.id === s.value), d = Math.round(M.km(real, PLACES[i]));
    a.replaceChildren(el('h2', '', d < 5 ? 'Угадал' : `Промахнулся на ${d.toLocaleString('ru')} км`), el('p', '', 'Ответ сохранён только на этом устройстве'));
  }));
  show(h, p, ul, o, a);
}
async function share(weak, i, c) {
  await document.fonts.ready;
  const k = document.createElement('canvas'); k.width = 1080; k.height = 1350; const x = k.getContext('2d'); x.fillStyle = '#0d2b2e'; x.fillRect(0, 0, 1080, 1350);
  const m = document.createElement('canvas'); m.width = 1080; m.height = 640; paint(m.getContext('2d'), 1080, 640, P); x.drawImage(m, 0, 70);
  const wrap = (t, y, size, color, w = 800) => { x.font = `${w} ${size}px Golos`; x.fillStyle = color; let line = ''; for (const s of t.split(' ')) { if (x.measureText(line + s).width > 960) { x.fillText(line, 60, y); y += size * 1.1; line = ''; } line += s + ' '; } x.fillText(line, 60, y); return y + size * 1.1; };
  let y = wrap(weak ? 'Речь меня почти не выдаёт' : `По речи я из ${PLACES[i].near}`, 830, 84, '#f6efdf');
  if (c.length) y = wrap('Выдали слова: ' + c.map(z => z.word).join(', '), y + 14, 46, '#ffb52e', 600);
  wrap('А тебя угадает?', y + 30, 46, '#a9c2bd', 500);
  const logo = $('.ad img'); if (logo.complete && logo.naturalWidth) x.drawImage(logo, 60, 1222, 72, 72);
  x.font = '700 34px Golos'; x.fillStyle = '#f6efdf'; x.fillText('SkyrimVPN', 152, 1254); x.font = '400 28px Golos'; x.fillStyle = '#a9c2bd'; x.fillText('@SkyrimVPN_bot, 3 дня бесплатно. Реклама', 152, 1290);
  const blob = await new Promise(r => k.toBlob(r, 'image/png')), file = new File([blob], 'moya-rech.png', { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
addEventListener('resize', () => draw(shown)); start();
