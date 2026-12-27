import { ALL, spread, household, imported } from './model.js';

const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
const LOC = LANG === 'en' ? 'en-GB' : 'tr-TR';
const ROUNDS = 8;
const GROUPS = ['energy', 'manuf', 'trade', 'build', 'agri', 'business', 'public'];

const T = {
  tr: {
    title: 'Şok ekonomide nasıl yayılır?',
    ask: (src, prod, size) => [src, ' ', prod, ' ', size, ' pahalanırsa'],
    sources: { all: 'Yerli ve ithal', imp: 'Yalnızca ithal' }, everything: 'Bütün ithalat',
    presets: ['Şunları deneyin: ', { B: 'ham petrol, gaz ve kömür', D35: 'elektrik ve gaz', M: 'kur şoku (bütün ithalat)' }], product: 'Ürün', size: 'Artış', origin: 'Kaynak',
    answer: (v) => `hanehalkı sepeti ${v} pahalanır.`,
    split: (d, v) => [`${d} puanı `, ['k-direct', 'doğrudan'], ` o ürünü satın almaktan, ${v} puanı `, ['k-via', 'başka ürünlerin'], ' maliyeti üzerinden gelir.'],
    exports: (v) => ` İhracat fiyatlarındaki artış: ${v}.`,
    fxSplit: (d, v) => [`${d} puanı `, ['k-direct', 'doğrudan'], ` ithal mal satın almaktan, ${v} puanı `, ['k-via', 'yerli ürünlerin'], ' maliyeti üzerinden gelir.'],
    fxExports: (v) => ` İhraç ürünlerinin maliyeti lira olarak ${v} artar.`, fxLabel: 'İthalat', imp: (t) => `ithal ${t.toLocaleLowerCase('tr')}`,
    none: 'Bu üründen neredeyse hiç ithalat yok, o yüzden etki de yok denecek kadar az.',
    start: 'Şok', end: 'Son', round: (n) => `${n}. tur`, play: 'Oynat', stop: 'Durdur', roundsLabel: 'Hanehalkı sepetindeki artış, tur tur', roundsSub: 'Her turda üreticiler, bir önceki turda pahalanan girdilerini fiyatlarına yansıtır.',
    mapTitle: 'Zam kime ulaşıyor?', mapSub: { start: 'Şok anı.', end: 'Yayılma tamamlandığında fiyat artışı, %.', n: (n) => `${n}. turdan sonra fiyat artışı, %.` },
    mapNote: ' Daire büyüklüğü üretim değerini gösterir. Şoku başka bir sektörden başlatmak için dairesine tıklayın.',
    listTitle: 'En çok etkilenenler', listSub: ['Toplam fiyat artışı, %. ', ['k-direct', 'Doğrudan'], ' ve ', ['k-via', 'başka ürünler'], ' üzerinden'],
    more: '64 ürün grubunun hepsini göster', less: 'Yalnızca ilk 10’u göster',
    direct: 'doğrudan', via: 'başka ürünler üzerinden', from: 'En çok şuradan: ', shocked: 'Şokun başladığı ürün',
    source: 'Kaynak: TÜİK, Girdi-Çıktı Tabloları 2023; hesaplar bana ait. Model, maliyet artışının fiyata tam yansıdığını, ücret, kâr ve vergilerin lira olarak değişmediğini varsayar. Turlar takvim zamanı değildir. Yatay eksen karekök ölçeklidir.',
    groups: { energy: 'Enerji, maden ve su', manuf: 'İmalat', trade: 'Ticaret, ulaştırma, turizm', build: 'İnşaat ve gayrimenkul', agri: 'Tarım', business: 'İş hizmetleri ve finans', public: 'Kamu ve kişisel hizmetler' },
  },
  en: {
    title: 'How does a shock spread through the economy?',
    ask: (src, prod, size) => ['If the price of ', src, ' ', prod, ' rises ', size],
    sources: { all: 'domestic and imported', imp: 'only imported' }, everything: 'all imports',
    presets: ['Try: ', { B: 'crude oil, gas and coal', D35: 'electricity and gas', M: 'an exchange-rate shock (all imports)' }], product: 'Product', size: 'Increase', origin: 'Origin',
    answer: (v) => `the household basket costs ${v} more.`,
    split: (d, v) => [`${d} points come from buying it `, ['k-direct', 'directly'], ` and ${v} points through the cost of `, ['k-via', 'other products'], '.'],
    exports: (v) => ` Export prices rise by ${v}.`,
    fxSplit: (d, v) => [`${d} points come from buying imported goods `, ['k-direct', 'directly'], ` and ${v} points through the cost of `, ['k-via', 'domestic products'], '.'],
    fxExports: (v) => ` Exported goods cost ${v} more to make, in lira.`, fxLabel: 'Imports', imp: (t) => `imported ${t.toLowerCase()}`,
    none: 'Türkiye imports almost none of this product, so there is next to no effect.',
    start: 'Shock', end: 'End', round: (n) => `Round ${n}`, play: 'Play', stop: 'Stop', roundsLabel: 'Rise in the household basket, round by round', roundsSub: 'In each round, producers pass on the input price increases of the round before.',
    mapTitle: 'Who does the increase reach?', mapSub: { start: 'The moment of the shock.', end: 'Price increase once the shock has fully spread, %.', n: (n) => `Price increase after round ${n}, %.` },
    mapNote: ' Circle size shows the value of output. Click a circle to start the shock there instead.',
    listTitle: 'Hardest hit', listSub: ['Total price increase, %. ', ['k-direct', 'Directly'], ' and through ', ['k-via', 'other products']],
    more: 'Show all 64 product groups', less: 'Show only the top 10',
    direct: 'directly', via: 'through other products', from: 'Mostly from: ', shocked: 'Where the shock starts',
    source: 'Source: TurkStat, Input-Output Tables 2023; own calculations. The model assumes that cost increases are passed on in full and that wages, profits and taxes stay fixed in lira. Rounds are not calendar time. The horizontal axis is on a square-root scale.',
    groups: { energy: 'Energy, mining and water', manuf: 'Manufacturing', trade: 'Trade, transport, tourism', build: 'Construction and property', agri: 'Agriculture', business: 'Business services and finance', public: 'Public and personal services' },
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
// ['sınıf', 'metin'] çiftlerini renkli kelimelere çevirir
const rich = (parts) => parts.map((p) => (Array.isArray(p) ? el('span', { class: p[0] }, p[1]) : p));
const num = (v, d = 2) => v.toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const auto = (v) => num(v, v >= 9.95 ? 0 : v >= 0.995 ? 1 : 2);
const pct = (v, f = auto) => (LANG === 'tr' ? `%${f(v)}` : `${f(v)}%`);

function setTheme(t) { document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light'; }
setTheme(params.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'set-theme') setTheme(e.data.theme);
});

document.documentElement.lang = LANG;
document.title = T.title;
document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = T[n.dataset.t]; });

const D = await (await fetch('./data/io2023.json')).json();
const names = D[LANG], n = names.length;
const known = (v, list, d) => (list.includes(v) ? v : d);
const state = {
  k: params.get('k') === 'M' ? ALL : D.codes.indexOf(known(params.get('k'), D.codes, 'B')),
  size: 10, source: known(params.get('source'), ['all', 'imp'], 'all'), round: ROUNDS + 1, all: false,
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let M; // seçili şokun sonuçları
const source = () => (state.k === ALL ? 'imp' : state.source); // kur şoku yalnızca ithalatı etkiler

function solve() {
  const { k, size: s } = state, all = source() === 'all', m = imported(D.B, k);
  const path = spread(D.A, D.B, k, s, source(), ROUNDS), end = path.at(-1);
  const direct = end.map((_, j) => m[j] * s + (all ? D.A[k][j] * s : 0));
  // j'nin zammı hangi tedarikçiden geliyor? Şokun kendisi -1 ile gösterilir.
  const links = [];
  for (let j = 0; j < n; j++) {
    if (all && j === k) continue;
    if (direct[j] > 0) links.push({ i: -1, j, v: direct[j] });
    for (let i = 0; i < n; i++) if (i !== j && !(all && i === k)) links.push({ i, j, v: D.A[i][j] * end[i] });
  }
  links.sort((a, b) => b.v - a.v);
  M = { path, end, direct, links, basket: path.map((p) => household(p, k, s, D.hd, D.hi, source())),
    ranked: end.map((_, j) => j).filter((j) => !(all && j === k)).sort((a, b) => end[b] - end[a]) };
}

// --- Soru cümlesi -------------------------------------------------------------
function picker(id, label, options, value, on) {
  const s = el('select', { id, 'aria-label': label });
  for (const [v, t] of options) s.append(el('option', { value: v }, t));
  s.value = value;
  s.addEventListener('change', () => { on(s.value); start(); });
  return el('span', { class: 'pick' }, s);
}
const byName = names.map((t, i) => [i, t]).sort((a, b) => a[1].localeCompare(b[1], LANG));
$('ask').append(...T.ask(
  picker('source', T.origin, Object.entries(T.sources), state.source, (v) => { state.source = v; }),
  picker('product', T.product, [[ALL, T.everything], ...byName], state.k, (v) => { state.k = Number(v); }),
  picker('size', T.size, [5, 10, 20, 50, 100].map((v) => [v, pct(v, (x) => num(x, 0))]), state.size, (v) => { state.size = Number(v); }),
));
const [lead, presets] = T.presets;
$('presets').append(lead, ...Object.entries(presets).flatMap(([code, t], i) => {
  const b = el('button', { type: 'button', class: 'link' }, t);
  b.addEventListener('click', () => { state.k = code === 'M' ? ALL : D.codes.indexOf(code); $('product').value = state.k; start(); });
  return i ? [', ', b] : [b];
}));
$('ask').addEventListener('submit', (e) => e.preventDefault());

// --- Harita: satırlar sektör grupları, yatay konum fiyat artışı -----------------
let G; // çizim geometrisi
const isSource = (j) => source() === 'all' && j === state.k;
const color = (j) => (isSource(j) ? 'var(--ink)' : M.end[j] < 0.005 * state.size ? 'var(--idle)' : M.direct[j] >= M.end[j] / 2 ? 'var(--direct)' : 'var(--via)');

function drawMap() {
  const box = $('map'), W = Math.max(300, box.clientWidth), small = W < 640;
  const rowH = small ? 88 : 76, top = 30, H = top + GROUPS.length * rowH;
  const left = 14, right = W - (small ? 46 : 74);
  const max = Math.max(M.end[M.ranked[0]] * 1.04, state.size * 1e-4);
  const X = (v) => left + Math.sqrt(Math.max(0, v) / max) * (right - left - 20);
  const xmax = Math.max(...D.x), R = (j) => 2.6 + (small ? 9 : 12) * Math.sqrt(D.x[j] / xmax);
  const mid = (g) => top + GROUPS.indexOf(g) * rowH + 18 + (rowH - 18) / 2;

  // Dikey yer: son durumda çakışmayacak biçimde, büyükler önce
  const y = new Array(n), placed = [];
  for (const j of [...Array(n).keys()].sort((a, b) => D.x[b] - D.x[a])) {
    const x = isSource(j) ? W - 24 : X(M.end[j]), lim = (rowH - 20) / 2 - R(j);
    let best = 0, bestOver = Infinity;
    for (let step = 0; step <= 24; step++) {
      const off = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * (lim / 12);
      const over = placed.filter((q) => q.g === D.group[j]).reduce((s, q) => s + Math.max(0, R(j) + q.r + 1 - Math.hypot(q.x - x, q.off - off)), 0);
      if (over < bestOver - 1e-6) { best = off; bestOver = over; }
      if (over === 0) break;
    }
    placed.push({ x, off: best, r: R(j), g: D.group[j] });
    y[j] = mid(D.group[j]) + best;
  }

  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': T.mapTitle });
  const step = [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25, 50].filter((v) => v <= max);
  const ticks = [];
  for (const v of step.reverse()) if (ticks.every((t) => Math.abs(X(t) - X(v)) > (small ? 44 : 62)) && X(v) - left > 34) ticks.push(v);
  for (const v of [0, ...ticks]) {
    s.append(svg('line', { x1: X(v), x2: X(v), y1: top - 6, y2: H, stroke: v ? 'var(--rule)' : 'var(--ink)', 'stroke-width': v ? 1 : 2 }));
    s.append(svg('text', { class: 'tick', x: X(v), y: 15, 'text-anchor': v ? 'middle' : 'start' }, v.toLocaleString(LOC)));
  }
  GROUPS.forEach((g, i) => {
    const yy = top + i * rowH;
    if (i) s.append(svg('line', { x1: left, x2: W, y1: yy, y2: yy, stroke: 'var(--rule)' }));
    s.append(svg('text', { class: 'row name', x: left + 8, y: yy + 15 }, T.groups[g]));
  });

  const src = { x: W - 24, y: state.k === ALL ? top + 2.5 * rowH : isSource(state.k) ? y[state.k] : mid(D.group[state.k]) };
  const shown = M.links.filter((l) => l.v > 0.004 * state.size).slice(0, small ? 26 : 44)
    .map((l) => ({ ...l, el: svg('path', { fill: 'none', stroke: l.i < 0 ? 'var(--direct)' : 'var(--via)', 'stroke-width': Math.max(0.8, 9 * Math.sqrt(l.v / state.size)), 'stroke-linecap': 'round' }) }));
  s.append(svg('g', { 'pointer-events': 'none' }, ...shown.map((l) => l.el)));

  const dots = [];
  for (const j of [...Array(n).keys()].sort((a, b) => D.x[b] - D.x[a])) {
    const c = svg('circle', { class: 'dot', r: R(j), cy: y[j], fill: color(j) });
    c.addEventListener('pointerenter', () => tip(j));
    c.addEventListener('pointerleave', () => tip(null));
    c.addEventListener('click', () => { tip(null); state.k = j; $('product').value = j; start(); });
    dots[j] = c;
    s.append(c);
  }
  // Şokun kaynağı: eksenin dışında, sağ kenarda bir kare
  const q = 11;
  s.append(svg('rect', { x: src.x - q, y: src.y - q, width: 2 * q, height: 2 * q, fill: 'var(--ink)', 'pointer-events': 'none' }));
  s.append(svg('text', { class: 'name', x: W, y: src.y - q - 6, 'text-anchor': 'end', 'font-weight': 700 }, `+${pct(state.size, (v) => num(v, 0))}`));
  if (state.k === ALL) s.append(svg('text', { class: 'name', x: W, y: src.y + q + 17, 'text-anchor': 'end' }, T.fxLabel));
  if (isSource(state.k)) dots[state.k].setAttribute('visibility', 'hidden');

  // Etiketler: en çok etkilenenler, yer varsa
  const labels = svg('g');
  s.append(labels);
  const t = el('div', { class: 'tip', hidden: '' });
  box.replaceChildren(s, t);
  const taken = [...GROUPS.map((g, i) => ({ x: left, y: top + i * rowH, w: T.groups[g].length * 7.4 + 8, h: 19 })),
    { x: W - 52, y: src.y - 34, w: 52, h: 66 }];
  const names_ = [];
  for (const j of M.ranked.slice(0, small ? 9 : 16)) {
    if (M.end[j] < 0.005 * state.size || names_.length >= (small ? 6 : 11)) break;
    const e = svg('text', { class: 'name' }, names[j]);
    labels.append(e);
    const w = e.getComputedTextLength(), x = X(M.end[j]), r = R(j) + 5;
    const spot = [{ dx: r, a: 'start', dy: 5 }, { dx: -r, a: 'end', dy: 5 }, { dx: 0, a: 'middle', dy: -r - 1 }, { dx: 0, a: 'middle', dy: r + 11 }, { dx: r, a: 'end', dy: r + 11 }, { dx: r, a: 'end', dy: -r - 1 }].find((o) => {
      const b = { x: x + o.dx - (o.a === 'end' ? w : o.a === 'middle' ? w / 2 : 0), y: y[j] + o.dy - 13, w, h: 17 };
      const hit = b.x < left + 2 || b.x + w > W || taken.some((c) => b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h)
        || M.ranked.some((i) => i !== j && M.end[i] > 0.004 * state.size && X(M.end[i]) + R(i) > b.x && X(M.end[i]) - R(i) < b.x + w && y[i] + R(i) > b.y + 2 && y[i] - R(i) < b.y + b.h - 2);
      if (!hit) taken.push(b);
      return !hit;
    });
    if (!spot) { e.remove(); continue; }
    e.setAttribute('text-anchor', spot.a);
    e.setAttribute('y', y[j] + spot.dy);
    names_.push({ j, e, dx: spot.dx });
  }
  G = { W, X, y, src, dots, shown, names: names_, tip: t, R };
}

// p: o andaki fiyat artışları, prev: bir önceki turdakiler (bağlar girdinin geldiği turda belirir)
function paint(p, prev, first) {
  const { X, y, src, dots, shown } = G, pos = (j) => (isSource(j) ? src.x : X(p[j]));
  dots.forEach((c, j) => c.setAttribute('cx', pos(j)));
  for (const l of shown) {
    const from = l.i < 0 ? src : { x: pos(l.i), y: y[l.i] }, to = { x: pos(l.j), y: y[l.j] };
    const on = l.i < 0 ? first : (M.end[l.i] ? prev[l.i] / M.end[l.i] : 0);
    const bow = Math.min(60, 0.25 * Math.hypot(to.x - from.x, to.y - from.y));
    l.el.setAttribute('d', `M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${(from.y + to.y) / 2 - bow} ${to.x} ${to.y}`);
    l.el.setAttribute('opacity', 0.42 * on);
  }
  for (const { j, e, dx } of G.names) {
    e.setAttribute('x', X(p[j]) + dx);
    e.setAttribute('opacity', p[j] / M.end[j] > 0.35 ? 1 : 0);
  }
}

function tip(j) {
  const t = G.tip;
  if (j === null) { t.hidden = true; return; }
  const p = M.end[j], s = state.size;
  // Kur şokunda "ithalat" tek kalem değil: hangi ithal girdiler olduğu ayrı ayrı sayılır
  const from = (state.k === ALL
    ? names.flatMap((t, i) => [{ t: T.imp(t), v: D.B[i][j] * s }, { t, v: i === j ? 0 : D.A[i][j] * M.end[i] }]).sort((a, b) => b.v - a.v)
    : M.links.filter((l) => l.j === j).map((l) => ({ t: names[l.i < 0 ? state.k : l.i] }))).slice(0, 3).map((l) => l.t);
  t.replaceChildren(el('b', {}, names[j]), ...(isSource(j) ? [T.shocked] : [
    `+${pct(p)}: ${num(M.direct[j])} ${T.direct}, ${num(p - M.direct[j])} ${T.via}. `, `${T.from}${[...new Set(from)].join('; ')}.`]));
  t.hidden = false;
  const x = Number(G.dots[j].getAttribute('cx')), w = t.offsetWidth, h = t.offsetHeight, yy = G.y[j] - G.R(j) - h - 8;
  t.style.left = `${Math.min(Math.max(0, x - w / 2), G.W - w)}px`;
  t.style.top = `${yy < 0 ? G.y[j] + G.R(j) + 8 : yy}px`;
}

// --- Turlar ---------------------------------------------------------------------
let frame = 0, playing = false;
function show(r, from = r) {
  cancelAnimationFrame(frame);
  state.round = r;
  const a = M.path[Math.min(from, r)], b = M.path[r], before = M.path[Math.max(0, r - 1)], older = M.path[Math.max(0, r - 2)];
  const draw = (u) => paint(b.map((v, j) => a[j] + (v - a[j]) * u), before.map((v, j) => older[j] + (v - older[j]) * u), r > 1 ? 1 : r === 1 ? u : 0);
  [...$('rounds').children].forEach((x, i) => { x.className = i <= r ? 'past' : ''; x.setAttribute('aria-pressed', i === r); });
  $('map-sub').textContent = (r === 0 ? T.mapSub.start : r > ROUNDS ? T.mapSub.end : T.mapSub.n(r)) + T.mapNote;
  if (from === r || calm) { draw(1); return Promise.resolve(); }
  return new Promise((done) => {
    const t0 = performance.now(), ms = r > 4 ? 420 : 1000;
    const tick = (t) => {
      const u = Math.min(1, Math.max(0, (t - t0) / ms));
      draw(u * u * (3 - 2 * u));
      if (u < 1) frame = requestAnimationFrame(tick); else done();
    };
    frame = requestAnimationFrame(tick);
  });
}
let run = 0;
function setPlaying(v) { playing = v; $('play').textContent = v ? T.stop : T.play; }
function halt() { run++; setPlaying(false); }
async function play() {
  const id = ++run;
  setPlaying(true);
  await show(0);
  await new Promise((r) => setTimeout(r, 350));
  for (let r = 1; r <= ROUNDS + 1; r++) {
    if (id !== run) return;
    await show(r, r - 1);
  }
  if (id === run) setPlaying(false);
}
$('play').addEventListener('click', () => { if (playing) { halt(); show(state.round); } else play(); });

function drawRounds() {
  const last = M.basket.at(-1).total || 1;
  $('rounds').setAttribute('aria-label', T.roundsLabel);
  $('rounds').replaceChildren(...M.basket.map((b, r) => {
    const label = r === 0 ? T.start : r > ROUNDS ? T.end : String(r), bar = el('i');
    bar.style.height = `${Math.max(1, (40 * b.total) / last)}px`;
    const x = el('button', { type: 'button', title: `${T.roundsLabel}: ${pct(b.total, num)}`, 'aria-label': `${r && r <= ROUNDS ? T.round(r) : label}, ${pct(b.total, num)}` }, bar, el('span', {}, label));
    x.addEventListener('click', () => { halt(); show(r, Math.max(0, r - 1)); });
    return x;
  }));
}

// --- Liste ----------------------------------------------------------------------
function drawList() {
  $('list-sub').replaceChildren(...rich(T.listSub));
  const max = M.end[M.ranked[0]] || 1;
  $('ledger').replaceChildren(...M.ranked.slice(0, state.all ? n : 10).map((j) => {
    const d = Math.min(M.direct[j], M.end[j]), a = el('i'), b = el('i');
    a.style.width = `${(100 * d) / max}%`;
    b.style.width = `${(100 * (M.end[j] - d)) / max}%`;
    const bars = el('span', { class: 'b', role: 'img', 'aria-label': `${num(d)} ${T.direct}, ${num(M.end[j] - d)} ${T.via}` }, a, b);
    return el('li', {}, el('span', {}, names[j]), el('span', { class: 'v' }, num(M.end[j])), bars);
  }));
  $('more').textContent = state.all ? T.less : T.more;
}
$('more').addEventListener('click', () => { state.all = !state.all; drawList(); });

function start(animate = true) {
  halt();
  solve();
  const h = M.basket.at(-1), exp = M.end.reduce((a, v, j) => a + v * D.ex[j], 0);
  const fx = state.k === ALL, tiny = h.total < 0.001 * state.size && source() === 'imp';
  $('source').parentElement.hidden = fx;
  $('answer').replaceChildren(T.answer(pct(h.total, num)), el('small', {}, ...(tiny ? [T.none] : [...rich((fx ? T.fxSplit : T.split)(num(h.direct), num(h.total - h.direct))), (fx ? T.fxExports : T.exports)(pct(exp, num))])));
  drawRounds(); drawMap(); drawList();
  if (animate && !calm) play(); else show(ROUNDS + 1);
}

// Gömülü olduğunda sayfa yüksekliğini üst sayfaya bildirir
function reportHeight() {
  if (parent !== window) parent.postMessage({ type: 'viz-height', height: Math.ceil($('app').getBoundingClientRect().height) }, location.origin);
}
new ResizeObserver(reportHeight).observe($('app'));
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; halt(); drawMap(); show(state.round); } });
await document.fonts.ready;
start(false);
// Grafik ekrana ilk girdiğinde bir kez oynar
if (!calm) {
  const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen.disconnect(); if (!playing) play(); } }, { threshold: 0.35 });
  seen.observe($('map'));
}
