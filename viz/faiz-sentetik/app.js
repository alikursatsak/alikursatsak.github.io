import { METHODS } from './estimators.js';

const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
const LOC = LANG === 'en' ? 'en-GB' : 'tr-TR';

const T = {
  tr: {
    title: 'Sentetik Türkiye', outcome: 'Sonuç', method: 'Yöntem', date: 'Müdahale tarihi', placebo: 'Plasebo ülkeleri göster',
    outcomes: { inflation: 'Yıllık enflasyon', fx: 'Dolar kuru' },
    methods: { sc: 'Klasik sentetik kontrol', dsc: 'Ortalamadan arındırılmış SC', ascm: 'Genişletilmiş SC (ridge)', sdid: 'Sentetik DiD' },
    hints: {
      sc: 'Ağırlıklar sıfır ile bir arasında ve toplamı bir. Sentetik seri, donörlerin en yükseğini aşamaz.',
      dsc: 'Seviye farkına izin verir, yalnızca öncesindeki dalgalanmayı eşleştirir.',
      ascm: 'Kalan uyumsuzluğu ridge regresyonuyla düzeltir. Ağırlıklar eksiye düşebilir, yani model donörlerin dışına taşar.',
      sdid: 'Seviye farkına izin verir ve öncesindeki aylara da ağırlık verir.',
    },
    dates: { '2021-08': 'Eylül 2021 (gerçek)', '2017-08': 'Eylül 2017 (sahte)', '2020-08': 'Eylül 2020 (sahte)' },
    all: 'Varsayılan havuz', random: 'Rastgele seç', donors: (n) => `Donör ülkeler (${n} seçili)`,
    donorHint: 'Ülkeye tıklayarak havuzdan çıkarın ya da geri ekleyin. Sayı ve çubuk ağırlığı, kesikli çubuk eksi ağırlığı gösterir. Arjantin kendi krizi nedeniyle başta seçili değil; ekleyip farkı görebilirsiniz.',
    table: 'Verileri tablo olarak göster', month: 'Ay', actual: 'Türkiye', synth: 'Sentetik Türkiye', gap: 'Fark', ghosts: 'Plasebo ülkeler',
    level: { inflation: 'Yıllık tüketici enflasyonu, %', fx: (m) => `Bir doların yerel para fiyatı, ${m} = 100` },
    gapCap: { inflation: 'Fark: gerçekleşen eksi sentetik, yüzde puan', fx: 'Fark: dolar sentetiğe göre yüzde kaç daha pahalı' },
    statGap: (m) => `${m} farkı`, pp: ' puan',
    rmspe: { inflation: 'müdahale öncesi ortalama hata (RMSPE)', fx: 'öncesinde aylık değişimdeki ortalama hata (RMSPE)' },
    rank: 'farkın önceki hataya oranında Türkiye’nin sırası', cut: 'İlk indirim', kkm: 'KKM', fake: 'Sahte tarih',
    source: 'Kaynak: BIS (tüketici fiyatları ve ABD doları kurları). Tahminler her seçimde tarayıcınızda yeniden hesaplanır.',
  },
  en: {
    title: 'Synthetic Türkiye', outcome: 'Outcome', method: 'Method', date: 'Intervention date', placebo: 'Show placebo countries',
    outcomes: { inflation: 'Annual inflation', fx: 'US dollar rate' },
    methods: { sc: 'Classic synthetic control', dsc: 'Demeaned SC', ascm: 'Augmented SC (ridge)', sdid: 'Synthetic DiD' },
    hints: {
      sc: 'Weights lie between zero and one and sum to one. The synthetic series cannot exceed the highest donor.',
      dsc: 'Allows a level difference and matches only the movements before the intervention.',
      ascm: 'Corrects the remaining misfit with a ridge regression. Weights can turn negative, so the model extrapolates beyond the donors.',
      sdid: 'Allows a level difference and also weights the months before the intervention.',
    },
    dates: { '2021-08': 'September 2021 (real)', '2017-08': 'September 2017 (fake)', '2020-08': 'September 2020 (fake)' },
    all: 'Default pool', random: 'Pick at random', donors: (n) => `Donor countries (${n} selected)`,
    donorHint: 'Click a country to remove it from the pool or add it back. The number and bar show its weight; a dashed bar is a negative weight. Argentina starts unselected because of its own crisis; add it to see the difference.',
    table: 'Show the data as a table', month: 'Month', actual: 'Türkiye', synth: 'Synthetic Türkiye', gap: 'Gap', ghosts: 'Placebo countries',
    level: { inflation: 'Annual consumer price inflation, %', fx: (m) => `Local-currency price of one US dollar, ${m} = 100` },
    gapCap: { inflation: 'Gap: actual minus synthetic, percentage points', fx: 'Gap: how much more expensive the dollar is than in the synthetic, %' },
    statGap: (m) => `gap in ${m}`, pp: ' pp',
    rmspe: { inflation: 'average error before the intervention (RMSPE)', fx: 'average error in monthly changes before the intervention (RMSPE)' },
    rank: 'Türkiye’s rank by gap relative to prior error', cut: 'First cut', kkm: 'KKM', fake: 'Fake date',
    source: 'Source: BIS (consumer prices and US dollar exchange rates). Every selection is re-estimated in your browser.',
  },
}[LANG];

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, text) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const svg = (tag, attrs = {}, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const num = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const signed = (v, d = 1) => (v > 0 && Number(v.toFixed(d)) !== 0 ? '+' : '') + num(v, d);
const pct = (v, d = 0) => (LANG === 'tr' ? `${v < 0 ? '−' : '+'}%${num(Math.abs(v), d)}` : `${signed(v, d)}%`);
const monthName = (m, style = 'long') => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(LOC, { month: style, year: 'numeric', timeZone: 'UTC' });
const regions = new Intl.DisplayNames([LANG], { type: 'region' });
const country = (c) => (c === 'TR' ? 'Türkiye' : regions.of(c));

function setTheme(t) { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }
const wanted = params.get('theme') || 'auto';
setTheme(wanted === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : wanted);
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'set-theme') setTheme(e.data.theme);
});

document.documentElement.lang = LANG;
document.title = T.title;
document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = T[n.dataset.t]; });

const data = await (await fetch('./data/panel.json')).json();
const ALL = data.countries.slice(1);
const state = { outcome: 'inflation', method: 'dsc', date: '2021-08', placebo: false, donors: new Set(data.defaults) };

function fill(id, options) {
  for (const [v, label] of Object.entries(options)) $(id).append(el('option', { value: v }, label));
  $(id).value = state[id];
  $(id).addEventListener('change', () => { state[id] = $(id).value; update(); });
}
fill('outcome', T.outcomes); fill('method', T.methods); fill('date', T.dates);
$('controls').addEventListener('submit', (e) => e.preventDefault());
$('placebo').addEventListener('change', () => { state.placebo = $('placebo').checked; update(); });
$('all').addEventListener('click', () => { state.donors = new Set(data.defaults); update(); });
$('random').addEventListener('click', () => {
  const n = 5 + Math.floor(Math.random() * (data.defaults.length - 5));
  state.donors = new Set(data.defaults.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]));
  update();
});

// Kurda model aylık log değişimle çalışır; burada seviyeye çevrilir (son işlem öncesi ay = 100)
function toLevel(d, T0) {
  let c = 0;
  const cum = d.map((v) => (c += v)), base = cum[T0 - 1];
  return cum.map((v) => 100 * Math.exp((v - base) / 100));
}

function estimate(treated, donors) {
  const T0 = data.months.indexOf(state.date) + 1;
  const T1 = state.date === '2021-08' ? data.months.length : T0 + 12;
  const ix = [treated, ...donors].map((c) => data.countries.indexOf(c));
  const rows = data[state.outcome].slice(0, T1);
  const y = rows.map((r) => r[ix[0]]), Y = rows.map((r) => ix.slice(1).map((i) => r[i]));
  const { synth, w } = METHODS[state.method](y, Y, T0);
  const err = y.map((v, t) => v - synth[t]);
  const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
  const rmspe = rms(err.slice(0, T0));
  const fx = state.outcome === 'fx';
  const actual = fx ? toLevel(y, T0) : y, syn = fx ? toLevel(synth, T0) : synth;
  return { T0, T1, w, rmspe, ratio: rms(err.slice(T0)) / rmspe, actual, synth: syn,
    gap: actual.map((v, t) => (fx ? 100 * (v / syn[t] - 1) : v - syn[t])) };
}

function niceTicks(lo, hi, n = 5) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}

function drawChart(box, { months, T0, lines, ghosts = [], zero, height, fmt }) {
  const W = Math.max(300, box.clientWidth), H = height, m = { l: 44, r: 12, t: 26, b: 24 };
  const vals = [...lines, ...ghosts].flatMap((l) => l.v);
  let lo = Math.min(0, ...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.04; hi += pad; if (lo < 0) lo -= pad;
  const X = (i) => m.l + (i / (months.length - 1)) * (W - m.l - m.r);
  const Y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': box.dataset.label });
  for (const v of niceTicks(lo, hi)) {
    s.append(svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: zero && v === 0 ? 'var(--muted)' : 'var(--grid)' }));
    s.append(svg('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, num(v, 0)));
  }
  const every = W < 560 ? 2 : 1;
  months.forEach((mo, i) => {
    if (mo.endsWith('-01') && (Number(mo.slice(0, 4)) - 2015) % every === 0) s.append(svg('text', { x: X(i), y: H - 5, 'text-anchor': i === 0 ? 'start' : 'middle' }, mo.slice(0, 4)));
  });
  const real = state.date === '2021-08';
  const event = (i, label, anchor) => {
    s.append(svg('line', { x1: X(i), x2: X(i), y1: m.t - 6, y2: H - m.b, stroke: 'var(--muted)', 'stroke-dasharray': '3 3' }));
    s.append(svg('text', { class: 'event', x: X(i) + (anchor === 'end' ? 3 : -3), y: 13, 'text-anchor': anchor }, label));
  };
  event(T0 - 0.5, real ? T.cut : T.fake, 'end');
  if (real) event(months.indexOf('2021-12') + 0.15, T.kkm, 'start');
  const path = (v) => v.map((a, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(a).toFixed(1)}`).join('');
  for (const g of ghosts) s.append(svg('path', { d: path(g.v), fill: 'none', stroke: 'var(--ghost)', 'stroke-width': 1, opacity: 0.6 }));
  for (const l of lines) s.append(svg('path', { d: path(l.v), fill: 'none', stroke: l.color, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
  const cross = svg('g', { visibility: 'hidden' });
  const hair = svg('line', { y1: m.t, y2: H - m.b, stroke: 'var(--ink)', 'stroke-width': 1, opacity: 0.5 });
  cross.append(hair);
  const dots = lines.map((l) => { const c = svg('circle', { r: 4, fill: l.color, stroke: 'var(--bg)', 'stroke-width': 2 }); cross.append(c); return c; });
  s.append(cross);
  const tip = el('div', { class: 'tip', hidden: '' });
  const show = (i) => {
    cross.setAttribute('visibility', 'visible');
    hair.setAttribute('x1', X(i)); hair.setAttribute('x2', X(i));
    tip.replaceChildren(el('div', {}, monthName(months[i])));
    lines.forEach((l, k) => {
      dots[k].setAttribute('cx', X(i)); dots[k].setAttribute('cy', Y(l.v[i]));
      const row = el('div'), key = el('i'); key.style.borderColor = l.color;
      row.append(key, el('b', {}, fmt(l.v[i])), ` ${l.name}`);
      tip.append(row);
    });
    tip.hidden = false;
    const x = X(i) * (box.clientWidth / W), w = tip.offsetWidth;
    tip.style.left = `${Math.max(0, x + 12 + w > box.clientWidth ? x - w - 12 : x + 12)}px`;
    tip.style.top = `${m.t}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  let cur = months.length - 1;
  s.setAttribute('tabindex', '0');
  s.addEventListener('pointermove', (e) => {
    const r = s.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width);
    cur = Math.min(months.length - 1, Math.max(0, Math.round(((x - m.l) / (W - m.l - m.r)) * (months.length - 1))));
    show(cur);
  });
  s.addEventListener('pointerleave', hide);
  s.addEventListener('blur', hide);
  s.addEventListener('focus', () => { if (s.matches(':focus-visible')) show(cur); });
  s.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    cur = Math.min(months.length - 1, Math.max(0, cur + d));
    show(cur);
  });
  box.replaceChildren(s, tip);
}

let last = null;
function draw() {
  if (!last) return;
  const { fit, ghosts } = last, months = data.months.slice(0, fit.T1), fx = state.outcome === 'fx';
  const base = monthName(state.date);
  $('cap-level').textContent = fx ? T.level.fx(base) : T.level.inflation;
  $('cap-gap').textContent = T.gapCap[state.outcome];
  $('chart-level').dataset.label = $('cap-level').textContent;
  $('chart-gap').dataset.label = $('cap-gap').textContent;
  const fmtGap = (v) => (fx ? pct(v, 1) : signed(v) + T.pp);
  drawChart($('chart-level'), { months, T0: fit.T0, height: 300, fmt: (v) => num(v), lines: [
    { name: T.synth, v: fit.synth, color: 'var(--synth)' }, { name: T.actual, v: fit.actual, color: 'var(--actual)' }] });
  drawChart($('chart-gap'), { months, T0: fit.T0, height: 230, zero: true, fmt: fmtGap,
    ghosts: state.placebo ? ghosts : [], lines: [{ name: T.actual, v: fit.gap, color: 'var(--actual)' }] });
  $('legend').replaceChildren(...[[T.actual, '--actual'], [T.synth, '--synth']].map(([n, c]) => {
    const s = el('span'), i = el('i'); i.style.borderColor = `var(${c})`; s.append(i, n); return s;
  }));
  reportHeight();
}

function update() {
  const donors = ALL.filter((c) => state.donors.has(c));
  const fit = estimate('TR', donors), fx = state.outcome === 'fx';
  const placebos = donors.length > 2 ? donors.map((c) => estimate(c, donors.filter((d) => d !== c))) : [];
  last = { fit, ghosts: placebos.map((p) => ({ v: p.gap })) };
  const rank = 1 + placebos.filter((p) => p.ratio > fit.ratio).length;
  const marks = [fit.T0 + 3, state.date === '2021-08' ? data.months.indexOf('2022-10') : fit.T1 - 1];
  $('method-hint').textContent = T.hints[state.method];
  $('stats').replaceChildren(...[
    ...marks.map((i) => [fx ? pct(fit.gap[i]) : signed(fit.gap[i]) + T.pp, T.statGap(monthName(data.months[i]))]),
    [num(fit.rmspe) + (fx ? (LANG === 'tr' ? ' log puan' : ' log pts') : T.pp), T.rmspe[state.outcome]],
    [placebos.length ? `${rank} / ${placebos.length + 1}` : '–', T.rank],
  ].map(([v, k]) => { const d = el('div'); d.append(el('dt', {}, k), el('dd', {}, v)); return d; }));

  $('donor-title').textContent = T.donors(donors.length);
  const wmax = Math.max(...fit.w.map(Math.abs));
  $('chips').replaceChildren(...[...ALL].sort((a, b) => country(a).localeCompare(country(b), LANG)).map((c) => {
    const on = state.donors.has(c), w = on ? fit.w[donors.indexOf(c)] : 0;
    const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': on, 'data-c': c });
    const bar = el('span', { class: 'bar' }), i = el('i', w < 0 ? { class: 'neg' } : {});
    i.style.width = `${(100 * Math.abs(w)) / wmax}%`;
    bar.append(i);
    b.append(el('span', { class: 'name' }, country(c)), el('span', { class: 'val' }, on ? num(w, 2) : '–'), bar);
    b.addEventListener('click', () => {
      if (on && state.donors.size <= 2) return;
      on ? state.donors.delete(c) : state.donors.add(c);
      update();
      document.querySelector(`[data-c="${c}"]`).focus();
    });
    return b;
  }));

  const head = el('tr');
  [T.month, T.actual, T.synth, T.gap].forEach((h) => head.append(el('th', { scope: 'col' }, h)));
  const thead = el('thead'), tbody = el('tbody');
  thead.append(head);
  for (let t = fit.T1 - 1; t >= 0; t--) {
    const tr = el('tr');
    [monthName(data.months[t], 'short'), num(fit.actual[t]), num(fit.synth[t]), signed(fit.gap[t])].forEach((v) => tr.append(el('td', {}, v)));
    tbody.append(tr);
  }
  $('table').replaceChildren(thead, tbody);
  draw();
}

// Gömülü olduğunda sayfa yüksekliğini üst sayfaya bildirir
function reportHeight() {
  if (parent !== window) parent.postMessage({ type: 'viz-height', height: Math.ceil($('app').getBoundingClientRect().height) }, location.origin);
}
new ResizeObserver(reportHeight).observe($('app'));
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
update();
