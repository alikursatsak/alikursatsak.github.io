import { T as YEARS, START, SHAPES, solve, draws } from './model.js';

const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
const LOC = LANG === 'en' ? 'en-GB' : 'tr-TR';
const NDRAWS = 200;
const BASE = { flat: 3, grow: 0.5, fade: 4 };              // dalgalarda aynı etkinin ölçeği
const PATTERN = { same: [1, 1, 1], early: [1.6, 1, 0.4], late: [0.4, 1, 1.6] };

const num = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v + Math.sign(v) * 1e-9).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const signed = (v, d = 1) => (v >= 0.5 * 10 ** -d ? '+' : '') + num(v, d);
const pct = (v) => (LANG === 'tr' ? `%${num(100 * v, 0)}` : `${num(100 * v, 0)}%`);

const trTo = ['1. dalgaya', '2. dalgaya', '3. dalgaya', 'programsızlara'];
const T = {
  tr: {
    title: 'Fark-içinde-farklar nerede yanılır?',
    ask: (a, b, c, d) => ['Etki ', a, ' ', b, ' ', c, ' ve ', d],
    shape: ['Etkinin zaman içindeki biçimi', { grow: 'her yıl büyürse,', flat: 'hep aynı kalırsa,', fade: 'zamanla sönerse,' }],
    pattern: ['Etkinin dalgalar arasındaki farkı', { same: 'her dalgada aynıysa,', early: 'ilk dalgada güçlüyse,', late: 'son dalgada güçlüyse,', own: 'sizin çizdiğiniz gibiyse,' }],
    never: ['Programa hiç girmeyen ilçeler', { yes: 'programsız ilçeler varsa', no: 'programsız ilçe yoksa' }],
    drift: ['Eğilimler', { no: 'eğilimler paralelse', yes: 'eğilimler paralel değilse' }],
    answer: (e, t) => `TWFE ${e} puan bulur, gerçek etki ${t} puandır.`,
    cs: (v) => `Callaway–Sant’Anna ortalamada ${v} puan bulur.`,
    csPart: (v, n, m, t) => `Callaway–Sant’Anna ${m} dalga-yılın yalnızca ${n} tanesini hesaplayabilir. Onlar için ortalamada ${v} puan bulur, gerçek değer ${t}.`,
    presets: ['Şunları deneyin: ', [['işaretin ters döndüğü durum', 'flip'], ['TWFE’nin haklı olduğu durum', 'fine'], ['iki yöntemin de yanıldığı durum', 'both']]],
    pathsTitle: 'Etkileri siz çizin.', pathsSub: 'İlçelerin ortalama istihdam oranı, %. Yuvarlakları yukarı ya da aşağı sürükleyin. Noktalı çizgi, program olmasaydı görülecek yol.',
    wave: ['1. dalga', '2. dalga', '3. dalga', 'Programsız'], year: (y) => `${y}. yıl`, handle: (w) => `${w}, etki`, points: 'puan',
    before: 'önce', after: 'sonra',
    pair: (c) => `${T.wave[c.treated]}, ${trTo[c.control]} karşı`,
    reading: (c) => {
      const lead = [['b', `${T.wave[c.treated]}, ${trTo[c.control]} karşı. `], `Başlayan dalganın ortalaması ${num(c.dt)} puan değişiyor, karşılaştırma grubununki ${num(c.dc)} puan. Fark: `, ['b', `${num(c.est)} puan`], '. '];
      const tail = c.kind === 'earlier'
        ? ['Bu ', ['k-bad', 'yasak'], ' bir karşılaştırma: karşılaştırma grubu zaten programda, onun etkisindeki değişim de sonuca karışıyor.']
        : ['Bu ', ['k-clean', 'temiz'], c.kind === 'never' ? ' bir karşılaştırma: karşılaştırma grubu programa hiç girmiyor.' : ' bir karşılaştırma: karşılaştırma grubu bu yıllarda henüz programda değil.'];
      return [...lead, ...tail];
    },
    partsTitle: 'TWFE’nin içinde ne var?', partsSub: ['Tahmin, bu ikili karşılaştırmaların ağırlıklı ortalaması. Kalınlık ağırlığı, uzunluk her karşılaştırmanın bulduğu etkiyi gösterir. Yukarıda görmek için birini seçin.'],
    clean: (w) => [['k-clean', 'Temiz'], ` karşılaştırmalar, toplam ağırlık ${w}`], bad: (w) => [['k-bad', 'Yasak'], ` karşılaştırmalar, toplam ağırlık ${w}`],
    truth: 'gerçek', twfe: 'TWFE',
    drawsTitle: 'Aynı araştırma 200 kez yapılsa', drawsSub: 'Her nokta bir örneklemin tahmini, puan. Etkiler aynı, yalnızca şans değişiyor.',
    twfeRow: (v) => `TWFE, ortalama ${v}`, csRow: (v) => `Callaway–Sant’Anna, ortalama ${v}`, csTruth: 'kendi hedefi', again: 'Yeni 200 örneklem çek',
    source: 'Veri uydurmadır: 4 grup, grup başına 30 ilçe, 15 yıl. İlçe-yıl gürültüsünün standart sapması 3 puan. Gerçek etki, programdaki bütün ilçe-yıllardaki etkinin ortalamasıdır. İlk iki grafik gürültüsüz beklenen değerleri gösterir. Ayrıştırma: Goodman-Bacon (2021).',
  },
  en: {
    title: 'Where does difference-in-differences go wrong?',
    ask: (a, b, c, d) => ['If the effect ', a, ' and ', b, ' ', c, ' and ', d],
    shape: ['How the effect moves over time', { grow: 'grows every year', flat: 'stays constant', fade: 'fades over time' }],
    pattern: ['How the effect differs between waves', { same: 'is the same in every wave,', early: 'is stronger in the first wave,', late: 'is stronger in the last wave,', own: 'looks the way you drew it,' }],
    never: ['Districts that never join', { yes: 'some districts never join', no: 'every district joins' }],
    drift: ['Trends', { no: 'trends are parallel,', yes: 'trends are not parallel,' }],
    answer: (e, t) => `TWFE finds ${e} points. The true effect is ${t}.`,
    cs: (v) => `Callaway–Sant’Anna finds ${v} points on average.`,
    csPart: (v, n, m, t) => `Callaway–Sant’Anna can estimate only ${n} of the ${m} wave-years. For those it finds ${v} points on average, and the true value is ${t}.`,
    presets: ['Try: ', [['a case where the sign flips', 'flip'], ['a case where TWFE is right', 'fine'], ['a case where both are wrong', 'both']]],
    pathsTitle: 'Draw the effects yourself.', pathsSub: 'Average employment rate of the districts, %. Drag the circles up or down. The dotted line is the path without the programme.',
    wave: ['Wave 1', 'Wave 2', 'Wave 3', 'Never joined'], year: (y) => `Year ${y}`, handle: (w) => `${w}, effect`, points: 'points',
    before: 'before', after: 'after',
    pair: (c) => `${T.wave[c.treated]} vs ${c.control === 3 ? 'never joined' : T.wave[c.control].toLowerCase()}`,
    reading: (c) => {
      const lead = [['b', `${T.pair(c)}. `], `The average of the joining wave changes by ${num(c.dt)} points, that of the comparison group by ${num(c.dc)}. The difference is `, ['b', `${num(c.est)} points`], '. '];
      const tail = c.kind === 'earlier'
        ? ['This is a ', ['k-bad', 'forbidden'], ' comparison: the comparison group is already in the programme, so changes in its own effect leak into the result.']
        : ['This is a ', ['k-clean', 'clean'], c.kind === 'never' ? ' comparison: the comparison group never joins the programme.' : ' comparison: the comparison group has not joined yet in these years.'];
      return [...lead, ...tail];
    },
    partsTitle: 'What is inside TWFE?', partsSub: ['The estimate is a weighted average of these two-group comparisons. Thickness shows the weight, length the effect each comparison finds. Pick one to see it in the chart above.'],
    clean: (w) => [['k-clean', 'Clean'], ` comparisons, total weight ${w}`], bad: (w) => [['k-bad', 'Forbidden'], ` comparisons, total weight ${w}`],
    truth: 'truth', twfe: 'TWFE',
    drawsTitle: 'The same study, run 200 times', drawsSub: 'Each dot is the estimate from one sample, in points. The effects are the same, only chance differs.',
    twfeRow: (v) => `TWFE, average ${v}`, csRow: (v) => `Callaway–Sant’Anna, average ${v}`, csTruth: 'its own target', again: 'Draw 200 new samples',
    source: 'The data are made up: 4 groups, 30 districts per group, 15 years. The district-year noise has a standard deviation of 3 points. The true effect is the average effect over all district-years in the programme. The first two charts show expected values, without noise. Decomposition: Goodman-Bacon (2021).',
  },
}[LANG];

const $ = (id) => document.getElementById(id);
const make = (ns) => (tag, attrs = {}, ...kids) => {
  const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const el = make(null), svg = make('http://www.w3.org/2000/svg');
// ['b', 'metin'] kalın, ['k-…', 'metin'] renk anahtarı
const rich = (parts) => parts.map((p) => (!Array.isArray(p) ? p : p[0] === 'b' ? el('b', {}, p[1]) : el('span', { class: p[0] }, p[1])));

function setTheme(t) { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }
setTheme(params.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'set-theme') setTheme(e.data.theme);
});
document.documentElement.lang = LANG;
document.title = T.title;
document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = T[n.dataset.t]; });
$('parts-sub').append(...rich(T.partsSub));

// --- Durum ----------------------------------------------------------------------
const PRESETS = {
  start: { shape: 'grow', pattern: 'same', never: 'yes', drift: 'no' },
  flip: { shape: 'grow', pattern: 'early', never: 'no', drift: 'no' },
  fine: { shape: 'flat', pattern: 'same', never: 'yes', drift: 'no' },
  both: { shape: 'flat', pattern: 'same', never: 'yes', drift: 'yes' },
};
const state = { ...(PRESETS[params.get('case')] || PRESETS.start), size: null, pick: 'earlier-2-0', seed: 11 };
const reset = () => { state.size = PATTERN[state.pattern].map((m) => m * BASE[state.shape]); };
reset();
const key = (c) => `${c.kind}-${c.treated}-${c.control}`;
let S;

// --- Soru cümlesi ---------------------------------------------------------------
const pickers = {};
for (const id of ['shape', 'pattern', 'never', 'drift']) {
  const [label, options] = T[id], s = el('select', { id, 'aria-label': label });
  for (const [v, t] of Object.entries(options)) s.append(el('option', v === 'own' ? { value: v, hidden: '' } : { value: v }, t));
  s.addEventListener('change', () => {
    state[id] = s.value;
    if (id === 'shape' && state.pattern === 'own') state.pattern = 'same';
    if (id === 'shape' || id === 'pattern') reset();
    render();
  });
  pickers[id] = s;
}
$('ask').append(...T.ask(...Object.values(pickers).map((s) => el('span', { class: 'pick' }, s))));
$('ask').addEventListener('submit', (e) => e.preventDefault());
$('presets').append(T.presets[0], ...T.presets[1].flatMap(([t, k], i) => {
  const b = el('button', { type: 'button', class: 'link' }, t);
  b.addEventListener('click', () => { Object.assign(state, PRESETS[k]); reset(); render(); });
  return i ? [', ', b] : [b];
}));

// --- 1. Grupların yolu ------------------------------------------------------------
const handleYear = (g) => (state.shape === 'fade' ? START[g] : YEARS); // etkinin en büyük olduğu yıl
const handleUnit = (g) => SHAPES[state.shape](handleYear(g) - START[g]);
let domain = null, drag = null, pathY = null;

function drawPaths() {
  const box = $('paths'), W = Math.max(300, box.clientWidth), small = W < 640;
  const H = small ? 420 : 440, left = small ? 28 : 34, right = W - (small ? 88 : 112), top = 14, bottom = H - 48;
  const all = [...S.y.flat(), ...S.untreated.flat()];
  const need = [Math.min(38, Math.floor(Math.min(...all)) - 1), Math.max(60, Math.ceil(Math.max(...all)) + 1)];
  domain = drag && domain ? [Math.min(domain[0], need[0]), Math.max(domain[1], need[1])] : need;
  const X = (t) => left + ((t - 1) / (YEARS - 1)) * (right - left), Y = (v) => bottom - ((v - domain[0]) / (domain[1] - domain[0])) * (bottom - top);
  pathY = { perPx: (domain[1] - domain[0]) / (bottom - top) };
  const line = (r, from = 1) => r.slice(from - 1).map((v, i) => `${i ? 'L' : 'M'}${X(from + i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': T.pathsTitle });
  for (let v = Math.ceil(domain[0] / 5) * 5; v <= domain[1]; v += 5) {
    s.append(svg('line', { x1: left, x2: right, y1: Y(v), y2: Y(v), stroke: 'var(--rule)' }), svg('text', { class: 'tick', x: 0, y: Y(v) + 5 }, String(v)));
  }
  const c = S.parts.find((p) => key(p) === state.pick);
  s.append(svg('line', { x1: left, x2: right, y1: bottom, y2: bottom, stroke: 'var(--ink)' }));
  for (const t of small ? [1, 4, 8, 12, 15] : Array.from({ length: YEARS }, (_, i) => i + 1)) {
    s.append(svg('text', { class: 'tick', x: X(t), y: bottom + 18, 'text-anchor': 'middle' }, t === 1 ? T.year(1) : String(t)));
  }
  S.groups.forEach((g) => {
    const from = START[g] - 1;
    if (from < YEARS) {
      s.append(svg('path', { class: 'gap', d: `${line(S.y[g], from)}${[...S.untreated[g].slice(from - 1)].reverse().map((v, i) => `L${X(YEARS - i)} ${Y(v)}`).join('')}Z` }));
      s.append(svg('path', { class: 'ghost', d: line(S.untreated[g], from) }));
    }
    s.append(svg('path', { class: g === c.treated || g === c.control ? 'path on' : 'path', d: line(S.y[g]) }));
  });
  // Seçili karşılaştırma: iki grubun önceki ve sonraki ortalamaları
  const color = c.kind === 'earlier' ? 'var(--bad)' : 'var(--clean)';
  const mean = (g, [a, b]) => S.y[g].slice(a - 1, b).reduce((x, y) => x + y, 0) / (b - a + 1);
  const half = (right - left) / (YEARS - 1) / 2 - 2;
  for (const [w, label] of [[c.pre, T.before], [c.post, T.after]]) {
    const a = Math.max(left, X(w[0]) - half), b = Math.min(right, X(w[1]) + half);
    s.append(svg('rect', { x: a, y: bottom + 25, width: b - a, height: 4, fill: color }));
    s.append(svg('text', { class: 'tick', x: (a + b) / 2, y: bottom + 44, 'text-anchor': 'middle' }, label));
    for (const g of [c.treated, c.control]) s.append(svg('line', { x1: a, x2: b, y1: Y(mean(g, w)), y2: Y(mean(g, w)), stroke: color, 'stroke-width': 5 }));
  }
  // Sağdaki adlar, çakışmadan
  const tags = S.groups.map((g) => ({ g, y: Y(S.y[g][YEARS - 1]), h: START[g] <= YEARS && handleYear(g) === YEARS ? 34 : 18 })).sort((a, b) => a.y - b.y);
  for (let k = 0; k < 60; k++) for (let i = 1; i < tags.length; i++) {
    const over = (tags[i - 1].h + tags[i].h) / 2 - (tags[i].y - tags[i - 1].y);
    if (over > 0) { tags[i - 1].y -= over / 2; tags[i].y += over / 2; }
  }
  const value = (g) => signed(state.size[g] * handleUnit(g));
  for (const { g, y, h } of tags) {
    const on = g === c.treated || g === c.control;
    s.append(svg('text', { class: on ? 'b halo' : 'halo', x: right + 18, y: h > 20 ? y - 3 : y + 5 }, T.wave[g]));
    if (h > 20) s.append(svg('text', { class: 'tick halo', x: right + 18, y: y + 14 }, value(g)));
  }
  for (const g of S.groups) {
    if (START[g] > YEARS) continue;
    const t = handleYear(g), x = X(t), y = Y(S.y[g][t - 1]), v = state.size[g] * handleUnit(g);
    if (t < YEARS) s.append(svg('text', { class: 'b halo', x: x, y: y - 16, 'text-anchor': 'middle' }, value(g)));
    s.append(svg('g', { class: 'handle', 'data-g': g, tabindex: 0, role: 'slider', transform: `translate(${x} ${y})`, 'aria-orientation': 'vertical',
      'aria-label': `${T.handle(T.wave[g])}, ${T.year(t)}`, 'aria-valuemin': -6, 'aria-valuemax': 14, 'aria-valuenow': v.toFixed(2), 'aria-valuetext': `${num(v)} ${T.points}` },
      svg('circle', { class: 'hit', r: 22 }), svg('circle', { r: 10 }), svg('path', { d: 'M0-6.5 3.5-2h-7zM0 6.5 3.5 2h-7z' })));
  }
  const focus = document.activeElement?.closest?.('.handle')?.dataset.g;
  box.replaceChildren(s);
  if (focus !== undefined) box.querySelector(`.handle[data-g="${focus}"]`)?.focus({ preventScroll: true });
  $('reading').replaceChildren(...rich(T.reading(c)));
}
function setEffect(g, v) {
  state.size[g] = Math.min(14, Math.max(-6, v)) / handleUnit(g);
  state.pattern = 'own';
}
$('paths').addEventListener('pointerdown', (e) => {
  const h = e.target.closest('.handle');
  if (!h) return;
  const g = Number(h.dataset.g);
  e.preventDefault();
  h.focus({ preventScroll: true });
  drag = { g, y: e.clientY, v: state.size[g] * handleUnit(g) };
  $('paths').setPointerCapture(e.pointerId);
});
$('paths').addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.v -= (e.clientY - drag.y) * pathY.perPx;
  drag.y = e.clientY;
  setEffect(drag.g, Math.round(drag.v * 10) / 10);
  render();
});
for (const type of ['pointerup', 'pointercancel']) $('paths').addEventListener(type, () => { if (drag) { drag = null; render(); } });
$('paths').addEventListener('keydown', (e) => {
  const h = e.target.closest('.handle'), step = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[e.key];
  if (!h || !step) return;
  e.preventDefault();
  const g = Number(h.dataset.g);
  setEffect(g, state.size[g] * handleUnit(g) + step);
  render();
});

// --- 2. TWFE'nin parçaları ----------------------------------------------------------
// Adım seçimi: eksende yaklaşık n aralık
const niceStep = (span, n) => { const p = 10 ** Math.floor(Math.log10(span / n)), r = span / n / p; return (r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1) * p; };
function axis(s, X, lo, hi, y1, y2, n) {
  const step = niceStep(hi - lo, n);
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
    const z = Math.abs(v) < 1e-9;
    s.append(svg('line', { x1: X(v), x2: X(v), y1, y2, stroke: z ? 'var(--muted)' : 'var(--rule)' }));
    s.append(svg('text', { class: 'tick', x: X(v), y: y2 + 17, 'text-anchor': 'middle' }, num(v, step < 1 ? 1 : 0)));
  }
}
// Yan yana iki dikey çizginin adları: soldaki sola, sağdaki sağa yaslanır
function markers(s, list, X, y, W) {
  const sorted = [...list].sort((a, b) => a.v - b.v);
  sorted.forEach((m, i) => {
    let side = sorted.length > 1 ? (i ? 'start' : 'end') : 'start';
    const width = m.t.length * 7.4;
    if (side === 'start' && X(m.v) + width > W) side = 'end';
    s.append(svg('text', { class: 'b halo', x: X(m.v) + (side === 'start' ? 5 : -5), y, 'text-anchor': side }, m.t));
  });
}

function drawParts() {
  const box = $('parts'), W = Math.max(300, box.clientWidth), small = W < 640;
  const left = small ? 0 : 250, unit = small ? 480 : 430, gap = 4, headH = 32, top = 26;
  const byWeight = (a, b) => b.weight - a.weight;
  const clean = S.parts.filter((c) => c.kind !== 'earlier').sort(byWeight), bad = S.parts.filter((c) => c.kind === 'earlier').sort(byWeight);
  const vals = [0, S.truth, S.twfe, ...S.parts.map((c) => c.est)];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(0.5, 0.1 * (hi - lo)); lo -= pad; hi += pad;
  const X = (v) => left + 6 + ((v - lo) / (hi - lo)) * (W - left - 12);
  const nameH = small ? 20 : 0;
  const H = top + 2 * headH + S.parts.length * (gap + nameH) + unit + 6;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H + 24}`, height: H + 24, role: 'group', 'aria-label': T.partsTitle });
  axis(s, X, lo, hi, top, H, small ? 5 : 8);
  const rows = svg('g'), over = svg('g', { 'pointer-events': 'none' });
  s.append(rows, over);
  let y = top;
  const heads = [];
  for (const [list, head, color] of [[clean, T.clean, 'var(--clean)'], [bad, T.bad, 'var(--bad)']]) {
    heads.push({ y, parts: head(pct(list.reduce((a, c) => a + c.weight, 0))) });
    y += headH;
    for (const c of list) {
      const h = unit * c.weight, mid = y + nameH + h / 2, on = key(c) === state.pick;
      const row = svg('g', { class: 'part', role: 'button', tabindex: 0, 'data-k': key(c), 'aria-pressed': on, 'aria-label': `${T.pair(c)}: ${num(c.est)} ${T.points}, ${pct(c.weight)}` });
      row.append(svg('rect', { class: 'back', x: 0, y: y - gap / 2, width: W, height: h + gap + nameH }));
      row.append(svg('rect', { x: Math.min(X(0), X(c.est)), y: y + nameH, width: Math.max(1.5, Math.abs(X(c.est) - X(0))), height: h, fill: color }));
      const name = `${T.pair(c)}`;
      row.append(small ? svg('text', { class: 'halo', x: 2, y: y + 14 }, `${name}: ${num(c.est)}`) : svg('text', { x: 6, y: mid + 5 }, name));
      if (!small) row.append(svg('text', { class: 'halo', x: X(c.est) + (c.est < 0 ? -6 : 6), y: mid + 5, 'text-anchor': c.est < 0 ? 'end' : 'start' }, num(c.est)));
      row.addEventListener('click', () => choose(key(c)));
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(key(c)); } });
      rows.append(row);
      y += h + gap + nameH;
    }
  }
  over.append(svg('line', { x1: X(S.twfe), x2: X(S.twfe), y1: 6, y2: H, stroke: 'var(--ink)', 'stroke-width': 2 }));
  over.append(svg('line', { x1: X(S.truth), x2: X(S.truth), y1: 6, y2: H, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '2 4' }));
  markers(over, [{ v: S.twfe, t: `${T.twfe} ${num(S.twfe)}` }, { v: S.truth, t: `${T.truth} ${num(S.truth)}` }], X, 15, W);
  // Başlıklar HTML olarak: renk anahtarının altı çizili kelimesi için
  const focus = document.activeElement?.closest?.('.part')?.dataset.k;
  box.replaceChildren(s, ...heads.map((h) => { const d = el('div', { class: 'head' }, ...rich(h.parts)); d.style.top = `${h.y + 4}px`; return d; }));
  if (focus) box.querySelector(`.part[data-k="${focus}"]`)?.focus({ preventScroll: true });
}
function choose(k) { state.pick = k; drawPaths(); drawParts(); }

// --- 3. Örneklemler -------------------------------------------------------------------
function drawDraws() {
  const box = $('draws'), W = Math.max(300, box.clientWidth), small = W < 640;
  const d = draws(S, NDRAWS, state.seed), vals = [0, S.truth, S.csTruth, ...d.tw, ...d.cs];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = 0.06 * (hi - lo); lo -= pad; hi += pad;
  const X = (v) => 6 + ((v - lo) / (hi - lo)) * (W - 12);
  const size = small ? 5 : 8, stack = (list) => {
    const n = {};
    return list.map((v) => { const b = Math.round(X(v) / size); n[b] = (n[b] || 0) + 1; return { x: b * size, k: n[b] }; });
  };
  const rows = [[T.twfeRow(num(S.twfe)), stack(d.tw), 'var(--ink)', S.truth, T.truth], [T.csRow(num(S.csEst)), stack(d.cs), 'var(--clean)', S.csTruth, Math.abs(S.csTruth - S.truth) > 0.005 || S.cs.cells.length < S.treatedCells ? T.csTruth : T.truth]];
  let y = 0;
  const body = svg('g'), marks = svg('g');
  for (const [label, dots, color, truth, name] of rows) {
    const h = Math.max(...dots.map((p) => p.k)) * size, base = y + 48 + h;
    body.append(svg('text', { class: 'b halo', x: 0, y: y + 18 }, label));
    marks.append(svg('line', { x1: X(truth), x2: X(truth), y1: y + 28, y2: base, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '2 4' }));
    const w = name.length * 7 + 40, end = X(truth) + w > W;
    marks.append(svg('text', { class: 'tick halo', x: X(truth) + (end ? -5 : 5), y: y + 38, 'text-anchor': end ? 'end' : 'start' }, `${name} ${num(truth)}`));
    for (const p of dots) body.append(svg('circle', { cx: p.x, cy: base - (p.k - 0.5) * size, r: size / 2 - 0.6, fill: color }));
    body.append(svg('line', { x1: 0, x2: W, y1: base, y2: base, stroke: 'var(--ink)' }));
    y = base + 14;
  }
  const H = y - 14, s = svg('svg', { viewBox: `0 0 ${W} ${H + 24}`, height: H + 24, role: 'img', 'aria-label': `${rows[0][0]}; ${rows[1][0]}; ${T.truth} ${num(S.truth)}` });
  axis(s, X, lo, hi, 28, H, small ? 5 : 9);
  s.append(body, marks);
  box.replaceChildren(s);
}
$('again').addEventListener('click', () => { state.seed += 1; drawDraws(); });

function render() {
  S = solve({ shape: state.shape, size: state.size, never: state.never === 'yes', drift: state.drift === 'yes' });
  if (!S.parts.some((c) => key(c) === state.pick)) state.pick = 'earlier-2-0';
  for (const [id, s] of Object.entries(pickers)) s.value = state[id];
  const whole = S.cs.cells.length === S.treatedCells;
  $('answer').replaceChildren(T.answer(num(S.twfe), num(S.truth)), el('small', {}, whole ? T.cs(num(S.csEst)) : T.csPart(num(S.csEst), S.cs.cells.length, S.treatedCells, num(S.csTruth))));
  drawPaths(); drawParts(); drawDraws();
}

// Gömülü olduğunda sayfa yüksekliğini üst sayfaya bildirir
function reportHeight() {
  if (parent !== window) parent.postMessage({ type: 'viz-height', height: Math.ceil($('app').getBoundingClientRect().height) }, location.origin);
}
new ResizeObserver(reportHeight).observe($('app'));
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; render(); } });
await document.fonts.ready;
render();
