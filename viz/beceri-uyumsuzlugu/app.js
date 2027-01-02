import { BASE, YEARS, setup, simulate } from './model.js';

const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
const LOC = LANG === 'en' ? 'en-GB' : 'tr-TR';
const num = (v, d = 1) => v.toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => (LANG === 'tr' ? `%${num(100 * v, d)}` : `${num(100 * v, d)}%`);
const short = (v) => v.toLocaleString(LOC, { maximumFractionDigits: 1 });

// Türkçe ekler, ondalık basamağın okunuşuna göre
const ending = (v, list) => `${pct(v)}’${list[Number(pct(v).at(-1))]}`;
const trFrom = (v) => ending(v, ['dan', 'den', 'den', 'ten', 'ten', 'ten', 'dan', 'den', 'den', 'dan']);
const trTo = (v) => ending(v, ['a', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a']);
const trAcc = (v) => ending(v, ['ı', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u']);
const trAt = (v) => ending(v, ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da']);

const SHIFTS = [0.1, 0.15, 0.2];
const SPEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const LEARNS = Array.from({ length: 20 }, (_, i) => (i + 1) / 2);
const LEVELS = [0.095, 0.1, 0.11, 0.12, 0.13, 0.14, 0.16, 0.18, 0.2, 0.22];

const T = {
  tr: {
    title: 'Beceriler yetişebilir mi?',
    ask: (a, b, c) => ['Yapay zekâ ', b, ' işlerin ', a, ' için gereken becerileri değiştirir, işsizler de yeni beceriyi ', c, ' edinirse,'],
    shift: ['Etkilenen işlerin payı', { 0.1: '%10’u', 0.15: '%15’i', 0.2: '%20’si' }],
    speed: ['Geçişin süresi', (v) => `${v} yılda`], learn: ['Yeni beceriyi edinme süresi', (v) => (v === 0.5 ? '6 ayda' : `${short(v)} yılda`)],
    answer: (p) => `işsizlik ${trFrom(BASE.u0)} ${trTo(p)} çıkar.`, still: () => `işsizlik ${trAt(BASE.u0)} kalır.`,
    small: (at, up) => `${at}. yılda zirveye ulaşır. Artış ${up} yüzde puanıdır.`,
    laid: (x) => (x ? `çalışanların ${trAcc(x)} işten çıkarılır.` : 'kimse işten çıkarılmaz.'),
    laidSmall: (x, low) => (x ? `Yapay zekâ yüzünden. Eski işlerin değeri, kapanma eşiği olan %${100 * BASE.b}’a iner.` : `Eski işlerin değeri en çok ${low} düzeyine iner. Kapanma eşiği %${100 * BASE.b}.`),
    limit: 'Bu çizginin solunda işten çıkarma var', noLimit: 'Bu haritada hiç işten çıkarma yok',
    presets: ['Şunları deneyin: ', [['hızlı otomasyon', [0.2, 3, 5]], ['aynı dönüşüm, daha fazla zaman', [0.2, 20, 5]], ['hızlı yeniden eğitim', [0.2, 3, 0.5]], ['yavaş uyum', [0.15, 5, 10]]]],
    mapTitle: 'Senaryoları deneyin.', mapSub: 'Yuvarlağı sürükleyin. Çizgiler işsizliğin çıkacağı en yüksek düzeyi gösterir, renk yoğunlaştıkça zirve yükselir.',
    xAxis: 'Geçişin süresi, yıl', yAxis: 'Yeni beceriyi edinme süresi, yıl', handle: 'Geçiş ve öğrenme süresi',
    pathTitle: 'Kim işsiz?', pathSub: ['İşgücüne oran, %. ', ['k-old', 'Eski beceri'], ' ve ', ['k-new', 'yeni beceri'], ' sahipleri.'],
    end: 'geçiş biter', start: 'başlangıç', years: 'yıl',
    range: (lo, hi) => [['b', 'Sonuç varsayımlara duyarlı. '], `İki beceri üretimde birbirinin yerini daha kolay ya da daha zor tutarsa, bu senaryonun zirvesi ${pct(lo)} ile ${pct(hi)} arasında değişir. `],
    edge: (a, b) => a === b && !parseFloat(a.replace('%', '').replace(',', '.')) ? 'İşler başlangıç değerinin %60’ı yerine %65’inde kapansaydı da kimse işten çıkarılmazdı.' : `İşler başlangıç değerinin %60’ı yerine %65’inde kapansaydı, işten çıkarılanların payı ${a} yerine ${b} olurdu.`,
    more: 'İktisatçılar için: Beveridge eğrisi',
    bevTitle: 'Beveridge eğrisi kayar.', bevSub: 'Yatayda işsizlik, %. Dikeyde açık işler, başlangıç = 100. Noktalı çizgi, uyumsuzluk olmasaydı geçerli eğri.',
    reading: (y, u, fa, fb) => [['b', `${y}. yıl. `], `İşsizlik ${u}. Bir ayda iş bulma olasılığı eski becerililerde ${fa}, yeni becerililerde ${fb}.`],
    bevReading: (y, v, m) => [['b', `${y}. yıl. `], `Açık işler başlangıcın ${v} katı. Uyumsuzluk yüzünden gerçekleşmeyen işe alımlar: ${m}.`],
    source: 'Bu bir tahmin değil, model deneyidir. Başlangıç Türkiye’ye ayarlandı: işsizlik %9,3 (TÜİK, Kasım 2026), aylık işsizlikten çıkış oranı %9,5 (Şengül, 2014). Görevlerinin önemli bir bölümünü yapay zekânın yapabildiği işlerin payı %31. Firmalar o günkü koşullara bakarak işçi arar, çalışma hayatı 40 yıldır. İki beceri arasındaki ikame esnekliği 1, duyarlılık aralığında 0,5 ile 2.',
  },
  en: {
    title: 'Can skills keep up?',
    ask: (a, b, c) => ['If AI changes the skills required for ', a, ' of jobs ', b, ' and it takes the unemployed ', c, ' to learn a new skill,'],
    shift: ['Share of jobs affected', { 0.1: '10%', 0.15: '15%', 0.2: '20%' }],
    speed: ['Length of the transition', (v) => (v === 1 ? 'within 1 year' : `within ${v} years`)], learn: ['Time needed to learn the new skill', (v) => (v === 0.5 ? '6 months' : v === 1 ? '1 year' : `${short(v)} years`)],
    answer: (p) => `unemployment rises from ${pct(BASE.u0)} to ${pct(p)}.`, still: () => `unemployment stays at ${pct(BASE.u0)}.`,
    small: (at, up) => `It peaks in year ${at}, ${up} percentage points above the start.`,
    laid: (x) => (x ? `${pct(x)} of workers are laid off.` : 'nobody is laid off.'),
    laidSmall: (x, low) => (x ? `Because of AI. The value of the old jobs falls to the closing threshold of ${100 * BASE.b}%.` : `The value of the old jobs falls no lower than ${low}. They close below ${100 * BASE.b}%.`),
    limit: 'Layoffs left of this line', noLimit: 'No layoffs anywhere on this map',
    presets: ['Try: ', [['fast automation', [0.2, 3, 5]], ['the same shift, more time', [0.2, 20, 5]], ['fast retraining', [0.2, 3, 0.5]], ['slow adjustment', [0.15, 5, 10]]]],
    mapTitle: 'Explore the scenarios.', mapSub: 'Drag the circle. The lines show how high unemployment gets. The stronger the mustard, the higher the peak.',
    xAxis: 'Length of the transition, years', yAxis: 'Time to learn the new skill, years', handle: 'Transition and learning time',
    pathTitle: 'Who is unemployed?', pathSub: ['% of the labour force. Workers with the ', ['k-old', 'old skill'], ' and the ', ['k-new', 'new skill'], '.'],
    end: 'transition ends', start: 'start', years: 'years',
    range: (lo, hi) => [['b', 'The result is sensitive to assumptions. '], `If the two skills are easier or harder to substitute for each other in production, the peak in this scenario lies between ${pct(lo)} and ${pct(hi)}. `],
    edge: (a, b) => a === b && !parseFloat(a) ? 'Nobody would be laid off even if jobs closed at 65% of their starting value instead of 60%.' : `If jobs closed at 65% of their starting value instead of 60%, the share of workers laid off would be ${b} instead of ${a}.`,
    more: 'For economists: the Beveridge curve',
    bevTitle: 'The Beveridge curve shifts.', bevSub: 'Horizontal: unemployment, %. Vertical: vacancies, start = 100. The dotted line is the curve without mismatch.',
    reading: (y, u, fa, fb) => [['b', `Year ${y}. `], `Unemployment is ${u}. The chance of finding a job within a month is ${fa} with the old skill and ${fb} with the new one.`],
    bevReading: (y, v, m) => [['b', `Year ${y}. `], `Vacancies are ${v} times their starting level. Hires lost to mismatch: ${m}.`],
    source: 'This is a model experiment, not a forecast. It is calibrated to Türkiye’s labour market: 9.3% unemployment (TurkStat, November 2026) and a monthly exit rate from unemployment of 9.5% (Şengül, 2014). AI can perform many of the tasks in 31% of jobs. Firms recruit on the basis of current conditions, and a working life lasts 40 years. The elasticity of substitution between the two skills is 1, and 0.5 to 2 in the sensitivity range.',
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
const rich = (parts) => parts.map((p) => (!Array.isArray(p) ? p : p[0] === 'b' ? el('b', {}, p[1]) : el('span', { class: p[0] }, p[1])));

function setTheme(t) { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }
setTheme(params.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'set-theme') setTheme(e.data.theme);
});
document.documentElement.lang = LANG;
document.title = T.title;
document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = T[n.dataset.t]; });
$('path-sub').append(...rich(T.pathSub));

const state = { shift: 0.15, speed: 5, learn: 2, month: null };
let S;

// --- Soru cümlesi -------------------------------------------------------------
const pickers = {};
for (const [id, list] of [['shift', SHIFTS], ['speed', SPEEDS], ['learn', LEARNS]]) {
  const [label, name] = T[id], s = el('select', { id, 'aria-label': label });
  for (const v of list) s.append(el('option', { value: v }, typeof name === 'function' ? name(v) : name[v]));
  s.addEventListener('change', () => set({ [id]: Number(s.value) }));
  pickers[id] = s;
}
$('ask').append(...T.ask(...Object.values(pickers).map((s) => el('span', { class: 'pick' }, s))));
$('ask').addEventListener('submit', (e) => e.preventDefault());
$('presets').append(T.presets[0], ...T.presets[1].flatMap(([t, [shift, speed, learn]], i) => {
  const b = el('button', { type: 'button', class: 'link' }, t);
  b.addEventListener('click', () => set({ shift, speed, learn }));
  return i ? [', ', b] : [b];
}));
function set(next) { Object.assign(state, next, { month: null }); render(); }

// --- 1. Harita ------------------------------------------------------------------
// Zirve, öğrenme süresiyle artar: her düzey için her sütunda tek bir sınır bulunur
const grids = {};
function grid(shift) {
  const xs = Array.from({ length: 58 }, (_, i) => 1 + i / 3), ys = Array.from({ length: 20 }, (_, i) => (i + 1) / 2);
  return (grids[shift] ??= { xs, ys, z: xs.map((speed) => ys.map((learn) => simulate({ shift, speed, learn, years: Math.ceil(speed) + 6 }).peak)) });
}
function border({ xs, ys, z }, level) {
  const line = xs.flatMap((x, i) => {
    const c = z[i], top = c.length - 1;
    if (c[top] < level) return [];
    const j = c.findIndex((v) => v >= level);
    return [[x, j === 0 ? ys[0] : ys[j - 1] + ((level - c[j - 1]) / (c[j] - c[j - 1])) * (ys[j] - ys[j - 1])]];
  });
  // Sınırın haritanın üst kenarını kestiği nokta
  const top = z.map((c) => c.at(-1)), k = top.findIndex((v) => v < level);
  if (k > 0) line.push([xs[k - 1] + ((top[k - 1] - level) / (top[k - 1] - top[k])) * (xs[k] - xs[k - 1]), ys.at(-1)]);
  return line;
}
// İşten çıkarmaların başladığı geçiş süresi, her öğrenme süresi için
const laysOff = (s) => s.laidOff >= 0.0005;
const limits = {};
function limit(shift) {
  return (limits[shift] ??= LEARNS.flatMap((learn) => {
    const hit = (speed) => laysOff(simulate({ shift, speed, learn, years: Math.ceil(speed) + 2 }));
    if (!hit(1)) return [];
    let lo = 1, hi = 20;
    for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (hit(m)) lo = m; else hi = m; }
    return [[lo, learn]];
  }));
}
let M = null; // ekran-veri dönüşümü
function drawMap() {
  const box = $('map'), W = Math.max(300, box.clientWidth), small = W < 640;
  const H = small ? 350 : 400, left = 30, right = W - 12, top = 52, bottom = H - 46;
  const X = (v) => left + ((v - 1) / 19) * (right - left), Y = (v) => bottom - ((v - 0.5) / 9.5) * (bottom - top);
  M = { x: (px) => 1 + ((px - left) / (right - left)) * 19, y: (py) => 0.5 + ((bottom - py) / (bottom - top)) * 9.5 };
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': T.mapTitle });
  s.append(svg('text', { class: 'tick', x: 0, y: 16 }, T.yAxis));
  const G = grid(state.shift), labels = [], lines = svg('g', { mask: 'url(#gaps)' }), names = svg('g');
  const mask = svg('mask', { id: 'gaps', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, svg('rect', { width: W, height: H, fill: '#fff' }));
  const edge = limit(state.shift).map(([x, y]) => [X(x), Y(y)]);
  const hx = X(state.speed), hy = Y(state.learn), side = hx > right - 80 ? -1 : 1;   // yuvarlak ve yanındaki sayı
  const free = ([x, y]) => edge.every(([a, c]) => Math.abs(a - x) > 26 || Math.abs(c - y) > 16)
    && !(Math.abs(y - hy) < 20 && Math.abs(x - hx - side * 28) < 62);
  for (const L of LEVELS) {
    const b = border(G, L);
    if (b.length < 2) continue;
    const d = b.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
    const last = X(b.at(-1)[0]).toFixed(1);
    s.append(svg('path', { class: 'band', opacity: 0.15, d: `${d}L${last} ${top}L${X(1)} ${top}Z` }));
    // Alt kenara yapışan kısım sınır değil, haritanın kenarıdır
    const inner = b.filter(([, y]) => y > 0.5);
    if (inner.length < 2) continue;
    lines.append(svg('path', { class: 'contour', d: inner.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('') }));
    const spot = inner.map(([x, y]) => [X(x), Y(y)]).filter(free).filter(([x, y]) => x > left + 26 && x < right - 26 && y > top + 12 && y < bottom - 10)
      .filter(([x, y]) => labels.every(([a, c]) => Math.hypot((a - x) / 1.9, c - y) > 24))
      .sort((p, q) => Math.abs(p[1] - (top + bottom) / 2) - Math.abs(q[1] - (top + bottom) / 2))[0];
    if (spot) {
      labels.push(spot);
      mask.append(svg('rect', { x: spot[0] - 20, y: spot[1] - 9, width: 40, height: 18, fill: '#000' }));
      names.append(svg('text', { class: 'b', x: spot[0], y: spot[1] + 5, 'text-anchor': 'middle' }, pct(L, L === 0.095 ? 1 : 0)));
    }
  }
  s.append(mask, lines);
  if (edge.length) {
    const [ex, ey] = edge.at(-1), turn = ex > W - 250;
    s.append(svg('path', { class: 'limit', d: line([...edge, [ex, ey - 16]]) }));
    names.append(svg('text', { class: 'b halo', x: ex + (turn ? -8 : 8), y: top - 7, 'text-anchor': turn ? 'end' : 'start' }, T.limit));
  } else names.append(svg('text', { class: 'b', x: left, y: top - 7 }, T.noLimit));
  s.append(svg('line', { x1: left, x2: right, y1: bottom, y2: bottom, stroke: 'var(--ink)' }));
  for (const v of [1, 5, 10, 15, 20]) s.append(svg('text', { class: 'tick', x: X(v), y: bottom + 18, 'text-anchor': 'middle' }, String(v)));
  for (const v of [0.5, 2, 4, 6, 8, 10]) s.append(svg('text', { class: 'tick', x: left - 8, y: Y(v) + 5, 'text-anchor': 'end' }, short(v)));
  s.append(svg('text', { class: 'tick', x: right, y: bottom + 38, 'text-anchor': 'end' }, T.xAxis), names);
  const x = X(state.speed), y = Y(state.learn), flip = x > right - 80;
  s.append(svg('g', { class: 'handle', tabindex: 0, role: 'slider', 'aria-label': T.handle, 'aria-valuemin': 1, 'aria-valuemax': 20, 'aria-valuenow': state.speed,
    'aria-valuetext': `${T.speed[1](state.speed)}, ${T.learn[1](state.learn)}: ${pct(S.peak)}`, transform: `translate(${x} ${y})` },
  svg('circle', { class: 'hit', r: 24 }), svg('circle', { r: 10 })));
  s.append(svg('text', { class: 'big halo', x: x + (flip ? -18 : 18), y: y + 6, 'text-anchor': flip ? 'end' : 'start' }, pct(S.peak)));
  const focused = box.contains(document.activeElement);
  box.replaceChildren(s);
  if (focused) box.querySelector('.handle').focus({ preventScroll: true });
}
const clampTo = (list, v) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
let dragging = false;
function moveTo(e) {
  const r = $('map').getBoundingClientRect();
  const speed = clampTo(SPEEDS, M.x(e.clientX - r.left)), learn = clampTo(LEARNS, M.y(e.clientY - r.top));
  if (speed !== state.speed || learn !== state.learn) set({ speed, learn });
}
$('map').addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.handle')) return;
  e.preventDefault();
  e.target.closest('.handle').focus({ preventScroll: true });
  dragging = true;
  $('map').setPointerCapture(e.pointerId);
});
$('map').addEventListener('pointermove', (e) => { if (dragging) moveTo(e); });
$('map').addEventListener('click', (e) => { if (e.target.closest('svg') && !e.target.closest('.handle')) moveTo(e); });
for (const type of ['pointerup', 'pointercancel']) $('map').addEventListener(type, () => { dragging = false; });
$('map').addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key];
  if (!step || !e.target.closest('.handle')) return;
  e.preventDefault();
  set({ speed: clampTo(SPEEDS, state.speed + step[0]), learn: clampTo(LEARNS, state.learn + step[1]) });
});

// --- 2. Kim işsiz? ----------------------------------------------------------------
const line = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
let PX = null;
function drawPath() {
  const box = $('path'), W = Math.max(280, box.clientWidth), H = 300, left = 26, right = W - 8, top = 24, bottom = H - 26;
  const max = Math.max(0.12, Math.ceil(S.peak * 50 + 0.2) / 50), X = (t) => left + (t / YEARS) * (right - left), Y = (v) => bottom - (v / max) * (bottom - top);
  PX = (px) => Math.round(Math.min(1, Math.max(0, (px - left) / (right - left))) * YEARS * 12);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${T.pathTitle} ${T.answer(S.peak)}` });
  const lower = S.t.map((t, i) => [X(t), Y(S.uB[i])]), upper = S.t.map((t, i) => [X(t), Y(S.u[i])]);
  s.append(svg('path', { d: `${line(lower)}L${right} ${bottom}L${left} ${bottom}Z`, fill: 'var(--new)' }));
  s.append(svg('path', { d: `${line(upper)}${line([...lower].reverse()).replace('M', 'L')}Z`, fill: 'var(--old)' }));
  for (let v = 0; v <= max + 1e-9; v += max > 0.13 ? 0.05 : 0.03) {
    s.append(svg('line', { x1: left, x2: right, y1: Y(v), y2: Y(v), stroke: 'var(--ink)', opacity: v ? 0.16 : 1 }), svg('text', { class: 'tick', x: 0, y: Y(v) + 5 }, num(100 * v, 0)));
  }
  s.append(svg('line', { x1: left, x2: right, y1: Y(BASE.u0), y2: Y(BASE.u0), stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '2 4' }));
  const e = X(state.speed), flip = e > right - 90;
  s.append(svg('line', { x1: e, x2: e, y1: top - 8, y2: bottom, stroke: 'var(--ink)' }), svg('text', { class: 'tick halo', x: e + (flip ? -5 : 5), y: top - 6, 'text-anchor': flip ? 'end' : 'start' }, T.end));
  for (const t of [0, 10, 20, 30]) s.append(svg('text', { class: 'tick', x: X(t), y: bottom + 19, 'text-anchor': t === 30 ? 'end' : t ? 'middle' : 'start' }, t === 30 ? `30 ${T.years}` : String(t)));
  const i = state.month;
  s.append(svg('line', { x1: X(S.t[i]), x2: X(S.t[i]), y1: Y(S.u[i]), y2: bottom, stroke: 'var(--bg)', 'stroke-width': 1.5 }), svg('circle', { cx: X(S.t[i]), cy: Y(S.u[i]), r: 5, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 }));
  box.replaceChildren(s);
}
for (const type of ['pointermove', 'pointerdown']) $('path').addEventListener(type, (e) => {
  state.month = PX(e.clientX - $('path').getBoundingClientRect().left);
  drawPath(); drawBev(); drawReading();
});

// --- 3. Beveridge eğrisi --------------------------------------------------------------
function drawBev() {
  if (!$('more').open) return;
  const box = $('bev'), W = Math.max(280, box.clientWidth), H = 300, left = 34, right = W - 10, top = 24, bottom = H - 26;
  const P = setup(), inflow = P.s + P.d, v0 = BASE.u0;
  const still = (u) => ((inflow * (1 - u)) / u / P.find) ** 2 * u / v0; // tek beceri olsaydı, durağan eğri
  const loU = Math.min(...S.u), hiU = S.peak, lo = Math.max(0.05, loU - 0.012), hi = hiU + 0.012;
  const vs = S.v.map((v) => v / v0), loV = Math.max(0, Math.min(...vs, 0.8) - 0.08), hiV = Math.max(...vs, 1.2) + 0.06;
  const X = (u) => left + ((u - lo) / (hi - lo)) * (right - left), Y = (v) => bottom - ((v - loV) / (hiV - loV)) * (bottom - top);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': T.bevTitle });
  const stepU = hi - lo > 0.09 ? 0.04 : hi - lo > 0.055 ? 0.02 : 0.01, stepV = hiV - loV > 1.4 ? 0.5 : 0.25;
  for (let v = Math.ceil(loV / stepV) * stepV; v <= hiV; v += stepV) s.append(svg('line', { x1: left, x2: right, y1: Y(v), y2: Y(v), stroke: 'var(--rule)' }), svg('text', { class: 'tick', x: 0, y: Y(v) + 5 }, num(100 * v, 0)));
  for (let u = Math.ceil(lo / stepU) * stepU; u <= hi; u += stepU) s.append(svg('text', { class: 'tick', x: X(u), y: bottom + 19, 'text-anchor': 'middle' }, num(100 * u, 0)));
  s.append(svg('line', { x1: left, x2: right, y1: bottom, y2: bottom, stroke: 'var(--ink)' }));
  const curve = Array.from({ length: 160 }, (_, i) => lo + (i / 159) * (hi - lo)).map((u) => [u, still(u)]).filter(([, v]) => v >= loV && v <= hiV);
  s.append(svg('path', { class: 'static', d: line(curve.map(([u, v]) => [X(u), Y(v)])) }));
  s.append(svg('path', { class: 'loop', d: line(S.u.map((u, i) => [X(u), Y(vs[i])])) }));
  const i = state.month, near = Math.hypot(X(S.u[i]) - X(BASE.u0), Y(vs[i]) - Y(1)) < 34;
  s.append(svg('circle', { cx: X(BASE.u0), cy: Y(1), r: 4, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 2 }), svg('text', { class: 'tick halo', x: X(BASE.u0) - 8, y: Y(1) + 17, 'text-anchor': 'end' }, T.start));
  s.append(svg('circle', { cx: X(S.u[i]), cy: Y(vs[i]), r: 5.5, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 }));
  if (!near) {
    const end = X(S.u[i]) > right - 60;
    s.append(svg('text', { class: 'b halo', x: X(S.u[i]) + (end ? -10 : 10), y: Y(vs[i]) + 5, 'text-anchor': end ? 'end' : 'start' }, `${num(S.t[i], 0)}. ${T.years}`.replace(/^(\d+)\. years$/, 'year $1')));
  }
  box.replaceChildren(s);
}
$('more').addEventListener('toggle', drawBev);
function drawReading() {
  const i = state.month;
  $('reading').replaceChildren(...rich(T.reading(num(S.t[i], 0), pct(S.u[i]), pct(S.fA[i]), pct(S.fB[i]))));
  $('bev-reading').replaceChildren(...rich(T.bevReading(num(S.t[i], 0), num(S.v[i] / BASE.u0, 2), pct(S.M[i], 0))));
}

function render() {
  S = simulate(state);
  for (const [id, s] of Object.entries(pickers)) s.value = state[id];
  const top = S.u.indexOf(S.peak);
  const calm = pct(S.peak) === pct(BASE.u0);
  state.month ??= calm ? state.speed * 6 : top;
  const laid = laysOff(S) ? S.laidOff : 0;
  const up = num(Math.round(1000 * S.peak) / 10 - 100 * BASE.u0);
  $('answer').replaceChildren(calm ? T.still() : T.answer(S.peak), calm ? '' : el('small', {}, T.small(num(S.peakAt, 0), up)));
  $('laid').replaceChildren(T.laid(laid), el('small', {}, T.laidSmall(laid, pct(Math.min(...S.pA)))));
  const other = [0.5, 2].map((eps) => simulate({ ...state, over: { eps } }).peak);
  $('range').replaceChildren(...rich(T.range(Math.min(S.peak, ...other), Math.max(S.peak, ...other))), T.edge(pct(S.laidOff), pct(simulate({ ...state, over: { b: 0.65 } }).laidOff)));
  drawMap(); drawPath(); drawBev(); drawReading();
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
