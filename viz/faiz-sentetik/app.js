import { METHODS } from './estimators.js';

const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
const LOC = LANG === 'en' ? 'en-GB' : 'tr-TR';
const REAL = '2021-08';                       // son müdahale öncesi ay
const IDS = ['sc', 'dsc', 'sdid', 'ascm'];
const DASH = { sdid: '7 5' };                 // iki yakın yöntem aynı rengi paylaşır, çizgi türüyle ayrılır

const T = {
  tr: {
    title: 'Hiç yaşanmamış bir Türkiye',
    ask: (m, o, d) => [m, ' göre Türkiye’nin ', o, ' ', d, ' sonra sentetik ikizinden ne kadar uzaklaştı?'],
    method: ['Yöntem', { all: 'dört yöntemin hepsine', sc: 'klasik sentetik kontrole', dsc: 'ortalamadan arındırılmış SC’ye', sdid: 'sentetik DiD’ye', ascm: 'genişletilmiş SC’ye' }],
    outcome: ['Sonuç', { inflation: 'enflasyonu', fx: 'dolar kuru' }],
    date: ['Müdahale tarihi', { '2021-08': 'Ağustos 2021’den', '2018-06': 'Haziran 2018’den (sahte tarih)', '2017-08': 'Ağustos 2017’den (sahte tarih)', '2020-08': 'Ağustos 2020’den (sahte tarih)' }],
    names: { sc: 'Klasik SC', dsc: 'Ortalamadan arındırılmış SC', sdid: 'Sentetik DiD', ascm: 'Genişletilmiş SC' },
    short: { sc: 'Klasik SC', dsc: 'Arındırılmış SC', sdid: 'Sentetik DiD', ascm: 'Genişletilmiş SC' },
    infl: (r) => `Dört ayda ${r} puan.`, fx: (r) => `Dört ayda dolar, sentetiğe göre ${r} daha pahalı hâle geldi.`, to: (a, b) => `${a} ile ${b}`,
    inflSmall: (tr, syn, when, later) => `Aynı dört ayda Türkiye’nin kendi enflasyonu ${tr} puan, sentetiğinki ${syn} puan değişti. ${when} itibarıyla uzaklaşma ${later} puan.`,
    fxSmall: (when, later) => `${when} itibarıyla ${later}.`,
    fake: ' Bu tarihte faiz indirimi yok. Çıkan fark, yöntemin kendi başına ne kadar yanılabildiğini gösterir.',
    presets: ['Şunları deneyin: ', [['Arjantin’i ekleyin', ' (daha iyi uyumun bedeli ne?)', 'ar'], ['2018 krizini deneyin', ' (kur, bu faiz indirimleri olmadan da kopabilir miydi?)', 'crisis'], ['dört yöntemi karşılaştırın', '', 'compare']]],
    actual: 'Türkiye', synth: 'Sentetik Türkiye',
    levelTitle: { inflation: 'Gerçek Türkiye ve sentetik ikizleri.', fx: 'Doların fiyatı.' }, levelTitle1: 'Gerçek Türkiye ve sentetik ikizi.',
    levelSub: { inflation: 'Yıllık tüketici enflasyonu, %', fx: (m) => `Bir doların yerel para fiyatı, ${m} = 100` },
    views: (m) => ({ change: `${m} sonrası değişim`, gap: 'Farkın kendisi' }), ghosts: 'Plasebo ülkeleri göster',
    gapTitle: 'Aradaki mesafe.',
    gapSub: { change: 'Yüzde puan. Başlangıçtaki fark çıkarıldı.', gap: 'Gerçekleşen eksi sentetik, yüzde puan.', fx: 'Dolar sentetiğe göre yüzde kaç daha pahalı.' },
    cut: 'ilk indirim', kkm: 'KKM', fakeMark: 'sahte tarih', four: '4. ay',
    donorTitle: (n) => `${n} ülkeden bir Türkiye.`,
    donorSub: (m) => (m ? `Ülkeye tıklayarak çıkarın ya da ekleyin. Sayı ve çizgi, ${m} yönteminin verdiği ağırlık. Noktalı çizgi eksi ağırlık.` : 'Ülkeye tıklayarak çıkarın ya da ekleyin. Ağırlıkları görmek için yukarıda tek bir yöntem seçin.'),
    all: 'Başlangıç havuzuna dön', random: 'Rastgele seç',
    rankTitle: 'Bu ne kadar sıra dışı?', rankSub: 'Aynı hesabı her donör için de yapınca, Türkiye’nin farkın önceki hataya oranındaki sırası.',
    rankHead: (n) => ['Yöntem', 'İlk 4 ay', `Bütün dönem (${n} ay)`], rankOf: (r, n) => `${r} / ${n}`,
    rankNote: 'İlk dört ayın sırası yalnızca o dört ayın verisiyle hesaplanır. 17 donörle olası en küçük plasebo p-değeri 1/18 ≈ 0,056. Sıra, ülkeler birbirinin yerine geçebilir sayıldığında anlam taşır, tek başına güçlü kanıt değildir.',
    table: 'Verileri tablo olarak göster', month: 'Ay', pp: ' puan',
    source: 'Kaynak: BIS (tüketici fiyatları ve ABD doları kurları). Tahminler her seçimde tarayıcınızda yeniden yapılır.',
  },
  en: {
    title: 'The Türkiye that never was',
    ask: (m, o, d) => ['According to ', m, ', how far did Türkiye’s ', o, ' pull away from its synthetic twin after ', d, '?'],
    method: ['Method', { all: 'all four methods', sc: 'classic synthetic control', dsc: 'demeaned SC', sdid: 'synthetic DiD', ascm: 'augmented SC' }],
    outcome: ['Outcome', { inflation: 'inflation', fx: 'dollar rate' }],
    date: ['Intervention date', { '2021-08': 'August 2021', '2018-06': 'June 2018 (fake date)', '2017-08': 'August 2017 (fake date)', '2020-08': 'August 2020 (fake date)' }],
    names: { sc: 'Classic SC', dsc: 'Demeaned SC', sdid: 'Synthetic DiD', ascm: 'Augmented SC' },
    short: { sc: 'Classic SC', dsc: 'Demeaned SC', sdid: 'Synthetic DiD', ascm: 'Augmented SC' },
    infl: (r) => `By ${r} points in four months.`, fx: (r) => `In four months the dollar became ${r} dearer than in the synthetic.`, to: (a, b) => `${a} to ${b}`,
    inflSmall: (tr, syn, when, later) => `Over the same four months Türkiye’s own inflation changed by ${tr} points, the synthetic’s by ${syn}. By ${when} the distance was ${later} points.`,
    fxSmall: (when, later) => `By ${when}: ${later}.`,
    fake: ' There was no rate cut on this date. The gap shows how far the method can go wrong by itself.',
    presets: ['Try: ', [['add Argentina', ' (what does a better fit cost?)', 'ar'], ['the 2018 crisis', ' (could the lira break away without these rate cuts?)', 'crisis'], ['compare all four methods', '', 'compare']]],
    actual: 'Türkiye', synth: 'Synthetic Türkiye',
    levelTitle: { inflation: 'The real Türkiye and its synthetic twins.', fx: 'The price of a dollar.' }, levelTitle1: 'The real Türkiye and its synthetic twin.',
    levelSub: { inflation: 'Annual consumer price inflation, %', fx: (m) => `Local-currency price of one US dollar, ${m} = 100` },
    views: (m) => ({ change: `Change in the gap since ${m}`, gap: 'The gap itself' }), ghosts: 'Show placebo countries',
    gapTitle: 'The distance between them.',
    gapSub: { change: 'Percentage points, with the starting gap subtracted.', gap: 'Actual minus synthetic, percentage points.', fx: 'How much dearer the dollar is than in the synthetic, %.' },
    cut: 'first cut', kkm: 'KKM', fakeMark: 'fake date', four: 'month 4',
    donorTitle: (n) => `One Türkiye, made from ${n} countries.`,
    donorSub: (m) => (m ? `Click a country to remove it or add it back. The number and the line show its weight in ${m}. A dotted line is a negative weight.` : 'Click a country to remove it or add it back. To see the weights, pick a single method above.'),
    all: 'Back to the starting pool', random: 'Pick at random',
    rankTitle: 'How unusual is this?', rankSub: 'Türkiye’s rank by gap relative to prior error, when the same calculation is run for every donor.',
    rankHead: (n) => ['Method', 'First 4 months', `Whole period (${n} months)`], rankOf: (r, n) => `${r} of ${n}`,
    rankNote: 'The rank for the first four months uses only the data up to that point. With 17 donors the smallest possible placebo p-value is 1/18 ≈ 0.056. A rank means something only if the countries are interchangeable, and is not strong evidence on its own.',
    table: 'Show the data as a table', month: 'Month', pp: ' pp',
    source: 'Source: BIS (consumer prices and US dollar exchange rates). Every selection is re-estimated in your browser.',
  },
}[LANG];

// --- Yardımcılar ----------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const make = (ns) => (tag, attrs = {}, ...kids) => {
  const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const el = make(null), svg = make('http://www.w3.org/2000/svg');
const num = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const pct = (v, d = 0) => (LANG === 'tr' ? `${Math.round(v) < 0 ? '−' : ''}%${num(Math.abs(v), d)}` : `${num(v, d)}%`);
function range(vs, f) {
  const a = f(Math.min(...vs)), b = f(Math.max(...vs));
  return a === b ? a : T.to(a, b);
}
const monthName = (m, style = 'long') => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(LOC, { month: style, year: 'numeric', timeZone: 'UTC' });
const regions = new Intl.DisplayNames([LANG], { type: 'region' });
const country = (c) => (c === 'TR' ? 'Türkiye' : regions.of(c));

function setTheme(t) { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }
setTheme(params.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'set-theme') setTheme(e.data.theme);
});
document.documentElement.lang = LANG;
document.title = T.title;
document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = T[n.dataset.t]; });

const data = await (await fetch('./data/panel.json')).json();
const ALL = data.countries.slice(1);
const START = () => ({ outcome: 'inflation', method: 'all', date: REAL, view: 'change', ghosts: false, donors: new Set(data.defaults) });
const state = START();

// --- Soru cümlesi ve hazır deneyler -----------------------------------------------
const pickers = {};
for (const id of ['method', 'outcome', 'date']) {
  const [label, names] = T[id], s = el('select', { id, 'aria-label': label });
  for (const [v, name] of Object.entries(names)) s.append(el('option', { value: v }, name));
  s.addEventListener('change', () => set({ [id]: s.value }));
  pickers[id] = s;
}
$('ask').append(...T.ask(...Object.values(pickers).map((s) => el('span', { class: 'pick' }, s))));
// Türkçede cümle seçimle başlar: ilk harf büyük olmalı
if (LANG === 'tr') for (const o of pickers.method.options) o.textContent = o.textContent[0].toLocaleUpperCase('tr') + o.textContent.slice(1);
$('ask').addEventListener('submit', (e) => e.preventDefault());
const PRESETS = {
  ar: () => ({ ...START(), donors: new Set([...data.defaults, 'AR']) }),
  crisis: () => ({ ...START(), outcome: 'fx', date: '2018-06' }),
  compare: START,
};
$('presets').append(T.presets[0], ...T.presets[1].flatMap(([t, why, id], i) => {
  const b = el('button', { type: 'button', class: 'link' }, t);
  b.addEventListener('click', () => set(PRESETS[id]()));
  return [i ? ', ' : '', b, why];
}), '.');
$('all').addEventListener('click', () => set({ donors: new Set(data.defaults) }));
$('random').addEventListener('click', () => {
  const n = 5 + Math.floor(Math.random() * (data.defaults.length - 5));
  set({ donors: new Set(data.defaults.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1])) });
});

// --- Tahmin -------------------------------------------------------------------------
// Kurda model aylık log değişimle çalışır; burada seviyeye çevrilir (son müdahale öncesi ay = 100)
function toLevel(d, T0) {
  let c = 0;
  const cum = d.map((v) => (c += v)), base = cum[T0 - 1];
  return cum.map((v) => 100 * Math.exp((v - base) / 100));
}
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function estimate(method, treated, donors, after) {
  const T0 = data.months.indexOf(state.date) + 1;
  const T1 = T0 + (after ?? (state.date === REAL ? data.months.length - T0 : 12));
  const ix = [treated, ...donors].map((c) => data.countries.indexOf(c));
  const rows = data[state.outcome].slice(0, T1);
  const y = rows.map((r) => r[ix[0]]), Y = rows.map((r) => ix.slice(1).map((i) => r[i]));
  const { synth, w } = METHODS[method](y, Y, T0);
  const err = y.map((v, t) => v - synth[t]), fx = state.outcome === 'fx';
  const actual = fx ? toLevel(y, T0) : y, syn = fx ? toLevel(synth, T0) : synth;
  const gap = actual.map((v, t) => (fx ? 100 * (v / syn[t] - 1) : v - syn[t]));
  return { method, T0, T1, w, ratio: rms(err.slice(T0)) / rms(err.slice(0, T0)), actual, synth: syn, gap, change: gap.map((g) => g - gap[T0 - 1]) };
}

// --- Çizim --------------------------------------------------------------------------
function niceTicks(lo, hi, n = 5) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}
const stroke = (l) => ({ stroke: l.color, ...(l.dash ? { 'stroke-dasharray': l.dash } : {}) });
function key(l) {
  const i = el('i');
  i.style.borderColor = l.color;
  if (l.dash) i.style.borderTopStyle = 'dashed';
  return i;
}

// from: çizilen ilk ayın sırası. Yakın plan görünümünde eksende aylar yazar.
function drawChart(box, { from = 0, fit, lines, ghosts = [], height, fmt, label }) {
  const W = Math.max(300, box.clientWidth), H = height, wide = W >= 640;
  const m = { l: 34, r: wide ? 128 : 10, t: 26, b: 26 };
  const months = data.months.slice(from, fit.T1), n = months.length;
  const cut = (v) => v.slice(from, fit.T1);
  const vals = [...lines, ...ghosts].flatMap((l) => cut(l.v));
  let lo = Math.min(0, ...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.05; hi += pad; if (lo < 0) lo -= pad;
  const X = (i) => m.l + (i / (n - 1)) * (W - m.l - m.r), Y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': label, tabindex: 0 });
  for (const v of niceTicks(lo, hi)) s.append(
    svg('line', { class: v === 0 ? 'axis' : 'grid', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }),
    svg('text', { class: 'tick', x: m.l - 7, y: Y(v) + 5, 'text-anchor': 'end' }, num(v, 0)));
  const near = from > 0;
  const every = near ? (wide ? 3 : 6) : 12 * (wide ? 1 : 2);
  months.forEach((mo, i) => {
    const k = (Number(mo.slice(0, 4)) - 2015) * 12 + Number(mo.slice(5)) - 1;
    if (k % every === 0 && (wide || i || !near)) s.append(svg('text', { class: 'tick', x: X(i), y: H - 5, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, near ? monthName(mo, 'short') : mo.slice(0, 4)));
  });
  const event = (i, text, after) => s.append(
    svg('line', { class: 'event', x1: X(i), x2: X(i), y1: m.t - 6, y2: H - m.b }),
    svg('text', { class: 'tick', x: X(i) + (after ? -3 : 3), y: 13, 'text-anchor': after ? 'start' : 'end' }, text));
  const real = state.date === REAL;
  event(fit.T0 - from - 0.5, real ? T.cut : T.fakeMark);
  event(fit.T0 - from + (real ? 3.15 : 3), real ? T.kkm : T.four, true);
  const path = (v) => cut(v).map((a, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(a).toFixed(1)}`).join('');
  for (const g of ghosts) s.append(svg('path', { class: 'ghost', d: path(g.v) }));
  for (const l of lines) s.append(svg('path', { class: 'line', d: path(l.v), ...stroke(l) }));
  if (wide) { // çizgi sonu etiketleri, üst üste binmeden
    const ends = lines.filter((l) => l.tag).map((l) => ({ t: l.tag, y: Y(l.v[fit.T1 - 1]) })).sort((a, b) => a.y - b.y);
    ends.forEach((e, i) => { e.at = Math.max(e.y, i ? ends[i - 1].at + 17 : 0); });
    const over = ends.length ? ends.at(-1).at - (H - m.b) : 0;
    if (over > 0) for (let i = ends.length - 1, max = H - m.b; i >= 0 && ends[i].at > max; i--, max -= 17) ends[i].at = max;
    for (const e of ends) s.append(svg('text', { x: W - m.r + 7, y: e.at + 5 }, e.t));
  }
  const cross = svg('g', { visibility: 'hidden' }), hair = svg('line', { class: 'axis', y1: m.t, y2: H - m.b });
  const dots = lines.map((l) => svg('circle', { r: 4, fill: l.color, stroke: 'var(--bg)', 'stroke-width': 2 }));
  cross.append(hair, ...dots);
  s.append(cross);
  const tip = el('div', { class: 'tip', hidden: '' });
  const show = (i) => {
    cross.setAttribute('visibility', 'visible');
    hair.setAttribute('x1', X(i)); hair.setAttribute('x2', X(i));
    lines.forEach((l, k) => { dots[k].setAttribute('cx', X(i)); dots[k].setAttribute('cy', Y(l.v[i + from])); });
    tip.replaceChildren(el('div', {}, monthName(months[i])), ...lines.map((l) => el('div', {}, key(l), el('b', {}, fmt(l.v[i + from])), ` ${l.name}`)));
    tip.hidden = false;
    const x = X(i), w = tip.offsetWidth;
    tip.style.left = `${Math.max(0, x + 12 + w > box.clientWidth ? x - w - 12 : x + 12)}px`;
    tip.style.top = `${m.t}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  const clamp = (i) => Math.min(n - 1, Math.max(0, i));
  let cur = clamp(fit.T0 - from + 3);
  for (const type of ['pointermove', 'pointerdown']) s.addEventListener(type, (e) => {
    cur = clamp(Math.round(((e.clientX - s.getBoundingClientRect().left - m.l) / (W - m.l - m.r)) * (n - 1)));
    show(cur);
  });
  s.addEventListener('pointerleave', hide);
  s.addEventListener('blur', hide);
  s.addEventListener('focus', () => { if (s.matches(':focus-visible')) show(cur); });
  s.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    show(cur = clamp(cur + d));
  });
  box.replaceChildren(s, tip);
}

let fits = [], placebos = {};
const single = () => state.method !== 'all';
const color = (m) => `var(--${m})`;
function draw() {
  const fx = state.outcome === 'fx', view = fx ? 'gap' : state.view, f = fits[0], base = monthName(state.date);
  const title = fx ? T.levelTitle.fx : single() ? T.levelTitle1 : T.levelTitle.inflation;
  $('level-title').textContent = title;
  $('level-sub').textContent = fx ? T.levelSub.fx(base) : T.levelSub.inflation;
  const synths = fits.map((g) => ({ name: single() ? T.synth : T.names[g.method], tag: single() ? T.synth : T.short[g.method], v: g.synth, color: color(g.method), dash: DASH[g.method] }));
  const actual = { name: T.actual, tag: T.actual, v: f.actual, color: 'var(--ink)' };
  $('legend').replaceChildren(...[actual, ...synths].map((l) => el('span', {}, key(l), l.name)));
  drawChart($('level'), { fit: f, lines: [...synths, actual], height: 310, fmt: (v) => num(v), label: title });

  $('gap-title').textContent = T.gapTitle;
  $('gap-sub').textContent = fx ? T.gapSub.fx : T.gapSub[view];
  $('views').replaceChildren(
    ...(fx ? [] : Object.entries(T.views(base)).map(([v, t]) => toggle(t, state.view === v, () => { state.view = v; draw(); }, `view-${v}`))),
    ...(single() ? [toggle(T.ghosts, state.ghosts, () => { state.ghosts = !state.ghosts; draw(); }, 'ghosts')] : []));
  const ghosts = single() && state.ghosts ? placeboFits(state.method).map((p) => ({ v: p[view] })) : [];
  drawChart($('gap'), { from: view === 'change' ? f.T0 - 8 : 0, fit: f, ghosts, height: 310, label: $('gap-title').textContent,
    fmt: (v) => (fx ? pct(v, 1) : num(v) + T.pp),
    lines: fits.map((g) => ({ name: T.names[g.method], tag: single() ? null : T.short[g.method], v: g[view], color: color(g.method), dash: DASH[g.method] })) });
}
function toggle(text, on, act, id) {
  const b = el('button', { type: 'button', class: 'link', id, 'aria-pressed': on }, text);
  b.addEventListener('click', () => { act(); $(id)?.focus({ preventScroll: true }); });
  return b;
}

// --- Plasebo sıralaması ----------------------------------------------------------------
const pool = () => ALL.filter((c) => state.donors.has(c));
function placeboFits(method, after) {
  const donors = pool();
  return (placebos[`${method}/${after ?? 'all'}`] ??= donors.length > 2 ? donors.map((c) => estimate(method, c, donors.filter((d) => d !== c), after)) : []);
}
let job = 0;
function drawRanks() {
  const mine = ++job, n = fits[0].T1 - fits[0].T0;
  const cells = {};
  $('rank').replaceChildren(el('thead', {}, el('tr', {}, ...T.rankHead(n).map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...fits.map(({ method }) => {
      cells[method] = [el('td', {}, '…'), el('td', {}, '…')];
      return el('tr', {}, el('th', { scope: 'row' }, T.names[method]), ...cells[method]);
    })));
  // Her donör için yeniden tahmin gerekir: ekranı kilitlememek için parça parça
  const queue = fits.flatMap((f) => [[f, 4, 0], [f, undefined, 1]]);
  const step = () => {
    if (mine !== job || !queue.length) return;
    const [f, after, col] = queue.shift();
    const own = after ? estimate(f.method, 'TR', pool(), after) : f, others = placeboFits(f.method, after);
    cells[f.method][col].textContent = others.length ? T.rankOf(1 + others.filter((p) => p.ratio > own.ratio).length, others.length + 1) : '–';
    setTimeout(step);
  };
  setTimeout(step, 60);
}

// --- Güncelleme ---------------------------------------------------------------------------
function set(next) { Object.assign(state, next); update(); }
function update() {
  const donors = pool(), fx = state.outcome === 'fx';
  placebos = {};
  for (const [id, s] of Object.entries(pickers)) s.value = state[id];
  fits = (single() ? [state.method] : IDS).map((m) => estimate(m, 'TR', donors));
  const f = fits[0], four = f.T0 + 3, late = state.date === REAL ? data.months.indexOf('2022-10') : f.T1 - 1;
  const at = (i, k = 'change') => fits.map((g) => g[k][i]);
  const when = monthName(data.months[late]), shift = (v) => v[four] - v[f.T0 - 1];
  $('answer').replaceChildren(fx ? T.fx(range(at(four, 'gap'), pct)) : T.infl(range(at(four), num)),
    el('small', {}, fx ? T.fxSmall(when, range(at(late, 'gap'), pct))
      : T.inflSmall(num(shift(f.actual)), range(fits.map((g) => shift(g.synth)), num), when, range(at(late), num)),
    state.date === REAL ? '' : T.fake));

  $('donor-title').textContent = T.donorTitle(donors.length);
  $('donor-sub').textContent = T.donorSub(single() ? T.names[state.method] : null);
  const wmax = Math.max(...f.w.map(Math.abs));
  $('donors').replaceChildren(...[...ALL].sort((a, b) => country(a).localeCompare(country(b), LANG)).map((c) => {
    const on = state.donors.has(c), w = on ? f.w[donors.indexOf(c)] : 0;
    const b = el('button', { type: 'button', class: 'donor', 'aria-pressed': on, 'data-c': c }, country(c));
    if (single() && on) {
      const bar = el('i', w < 0 ? { class: 'neg' } : {});
      bar.style.cssText = `--c:${color(state.method)};width:${(100 * Math.abs(w)) / wmax}%`;
      b.append(el('span', { class: 'val' }, num(w, 2)), bar);
    }
    b.addEventListener('click', () => {
      if (on && state.donors.size <= 2) return;
      on ? state.donors.delete(c) : state.donors.add(c);
      update();
      document.querySelector(`[data-c="${c}"]`).focus({ preventScroll: true });
    });
    return b;
  }));

  const head = [T.month, T.actual, ...fits.map((g) => (single() ? T.synth : T.short[g.method]))];
  $('table').replaceChildren(el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...Array.from({ length: f.T1 }, (_, k) => f.T1 - 1 - k).map((t) => el('tr', {},
      ...[monthName(data.months[t], 'short'), num(f.actual[t]), ...fits.map((g) => num(g.synth[t]))].map((v) => el('td', {}, v))))));
  draw();
  drawRanks();
}

// Gömülü olduğunda sayfa yüksekliğini üst sayfaya bildirir
function reportHeight() {
  if (parent !== window) parent.postMessage({ type: 'viz-height', height: Math.ceil($('app').getBoundingClientRect().height) }, location.origin);
}
new ResizeObserver(reportHeight).observe($('app'));
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
await document.fonts.ready;
update();
