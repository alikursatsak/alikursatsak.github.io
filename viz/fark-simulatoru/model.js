// Kademeli uygulama simülasyonu: 4 grup, 15 yıl. Gruplar eşit büyüklükte olduğu için
// her iki tahmin de grup-yıl ortalamalarının ağırlıklı toplamıdır; ağırlıklar bir kez hesaplanır.
export const T = 15;                      // yıllar 1..15
export const START = [4, 8, 12, Infinity]; // erken, orta, geç, hiç
export const UNITS = 30;                  // grup başına ilçe
export const SIGMA = 3;                   // ilçe-yıl gürültüsünün standart sapması
const LEVEL = [51, 47, 43, 39];
const COMMON = [0, .5, .8, .6, 1.1, 1.7, 2.1, 1.9, 2.2, 2.9, 3.4, 3.3, 3.8, 4.4, 4.7]; // ortak yıllar
const DRIFT = [.3, .2, .1, 0];            // paralel eğilim bozulduğunda yıllık ek artış

// Etkinin zaman içindeki biçimi (e: başlangıçtan bu yana geçen yıl)
export const SHAPES = {
  flat: () => 1,
  grow: (e) => e + 1,
  fade: (e) => 0.75 ** e,
};
const years = Array.from({ length: T }, (_, i) => i + 1);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const zeros = (n) => Array.from({ length: n }, () => new Array(T).fill(0));

// size[g]: grubun etki ölçeği. Döndürür: untreated (program olmasaydı), effect, y
export function world({ shape, size, never, drift }) {
  const groups = never ? [0, 1, 2, 3] : [0, 1, 2];
  const untreated = groups.map((g) => years.map((t) => LEVEL[g] + COMMON[t - 1] + (drift ? DRIFT[g] * (t - 1) : 0)));
  const effect = groups.map((g) => years.map((t) => (t >= START[g] ? size[g] * SHAPES[shape](t - START[g]) : 0)));
  return { groups, untreated, effect, y: untreated.map((r, g) => r.map((v, i) => v + effect[g][i])) };
}

// TWFE katsayısının grup-yıl ağırlıkları (Frisch–Waugh: iki yönlü arındırılmış D)
export function twfeWeights(n) {
  const D = Array.from({ length: n }, (_, g) => years.map((t) => +(t >= START[g])));
  const row = D.map((r) => sum(r) / T), col = years.map((_, i) => sum(D.map((r) => r[i])) / n), all = sum(row) / n;
  const R = D.map((r, g) => r.map((d, i) => d - row[g] - col[i] + all)), ss = sum(R.map((r) => sum(r.map((v) => v * v))));
  return R.map((r) => r.map((v) => v / ss));
}

// Callaway–Sant'Anna: ATT(g,t) = grubun g-1'den t'ye değişimi eksi henüz başlamamış grupların değişimi.
// "cells": karşılaştırması olan hücreler; ortalaması eşit ağırlıklı (did paketindeki type = "simple").
export function csWeights(n) {
  const cells = [];
  for (let g = 0; g < n; g++) for (let t = START[g]; t <= T; t++) {
    const controls = [...Array(n).keys()].filter((c) => START[c] > t);
    if (controls.length) cells.push({ g, t, controls });
  }
  const W = zeros(n);
  for (const { g, t, controls } of cells) {
    const k = 1 / cells.length, b = START[g] - 1;
    W[g][t - 1] += k; W[g][b - 1] -= k;
    for (const c of controls) { W[c][t - 1] -= k / controls.length; W[c][b - 1] += k / controls.length; }
  }
  return { W, cells };
}

export const dot = (W, Y) => sum(W.map((r, g) => sum(r.map((w, i) => w * Y[g][i]))));

// Goodman-Bacon ayrıştırması. treated/control: grup, pre/post: [ilk yıl, son yıl]
export function bacon(Y) {
  const n = Y.length, out = [], share = 1 / n;
  const mean = (g, [a, b]) => sum(Y[g].slice(a - 1, b)) / (b - a + 1);
  const D = (g) => (START[g] > T ? 0 : (T - START[g] + 1) / T);
  const add = (kind, treated, control, pre, post, raw) => {
    const dt = mean(treated, post) - mean(treated, pre), dc = mean(control, post) - mean(control, pre);
    out.push({ kind, treated, control, pre, post, raw, dt, dc, est: dt - dc });
  };
  for (let k = 0; k < n; k++) {
    if (START[k] > T) continue;
    for (let l = k + 1; l < n; l++) {
      const s = share * share;
      if (START[l] > T) add('never', k, l, [1, START[k] - 1], [START[k], T], s * D(k) * (1 - D(k)));
      else {
        add('later', k, l, [1, START[k] - 1], [START[k], START[l] - 1], s * (D(k) - D(l)) * (1 - D(k)));
        add('earlier', l, k, [START[k], START[l] - 1], [START[l], T], s * D(l) * (D(k) - D(l)));
      }
    }
  }
  const total = sum(out.map((c) => c.raw));
  return out.map((c) => ({ ...c, weight: c.raw / total }));
}

export function solve(params) {
  const w = world(params), n = w.y.length, tw = twfeWeights(n), cs = csWeights(n);
  const treated = w.effect.flatMap((r, g) => r.filter((_, i) => i + 1 >= START[g]));
  return {
    ...w, tw, cs,
    truth: sum(treated) / treated.length,
    csTruth: sum(cs.cells.map((c) => w.effect[c.g][c.t - 1])) / cs.cells.length,
    treatedCells: treated.length,
    twfe: dot(tw, w.y), csEst: dot(cs.W, w.y), parts: bacon(w.y),
  };
}

// Tekrarlanabilir rastgele sayılar (mulberry32 + Box–Muller)
function normals(seed) {
  const u = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}
// Her örneklemde aynı gürültü iki yönteme de girer
export function draws(s, count, seed) {
  const z = normals(seed), sd = SIGMA / Math.sqrt(UNITS), tw = [], cs = [];
  for (let i = 0; i < count; i++) {
    const e = s.y.map((r) => r.map(() => sd * z()));
    tw.push(s.twfe + dot(s.tw, e));
    cs.push(s.csEst + dot(s.cs.W, e));
  }
  return { tw, cs };
}
