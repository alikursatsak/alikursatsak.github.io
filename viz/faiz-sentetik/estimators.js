// analysis/faiz-sentetik/estimators.py ile aynı tahminciler, tarayıcıda çalışır.
// y: T uzunluğunda dizi; Y: T satır, J sütun; T0: işlem öncesi dönem sayısı.

const zeros = (n) => new Array(n).fill(0);
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const transpose = (A) => A[0].map((_, j) => A.map((r) => r[j]));
const colMeans = (A) => transpose(A).map(mean);
const matVec = (A, v) => A.map((r) => dot(r, v));

function projectSimplex(v) {
  const u = [...v].sort((a, b) => b - a);
  let css = 0, theta = 0;
  for (let i = 0; i < u.length; i++) {
    css += u[i];
    const t = (css - 1) / (i + 1);
    if (u[i] - t > 0) theta = t;
  }
  return v.map((x) => Math.max(x - theta, 0));
}

function maxEig(G) {
  let v = G.map((_, i) => 1 + i / G.length), l = 0;
  for (let k = 0; k < 500; k++) {
    const u = matVec(G, v), n = Math.sqrt(dot(u, u));
    if (n === 0) return 0;
    v = u.map((x) => x / n);
    if (Math.abs(n - l) < 1e-13 * n) return n;
    l = n;
  }
  return l;
}

function gram(X) { return X.map((a) => X.map((b) => dot(a, b))); }

export function simplexLS(A, b, ridge = 0, iters = 20000, tol = 1e-12) {
  const At = transpose(A), J = At.length, G = gram(At), c = matVec(At, b);
  for (let j = 0; j < J; j++) G[j][j] += ridge;
  const L = Math.max(maxEig(G) * 1.0001, 1e-12);
  let w = new Array(J).fill(1 / J), z = w, t = 1;
  for (let k = 0; k < iters; k++) {
    const g = matVec(G, z);
    const wn = projectSimplex(z.map((x, j) => x - (g[j] - c[j]) / L));
    let r = 0, d = 0;
    for (let j = 0; j < J; j++) { r += (z[j] - wn[j]) * (wn[j] - w[j]); d = Math.max(d, Math.abs(wn[j] - w[j])); }
    if (r > 0) t = 1;
    const tn = (1 + Math.sqrt(1 + 4 * t * t)) / 2, m = (t - 1) / tn, prev = w;
    z = wn.map((x, j) => x + m * (x - prev[j]));
    w = wn; t = tn;
    if (d < tol) break;
  }
  return w;
}

// Simetrik pozitif tanımlı G için G x = b (Gauss eleme)
function solve(G, b) {
  const n = b.length, M = G.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = i + 1; k < n; k++) {
      const f = M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
    }
  }
  const x = zeros(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}

export function sc(y, Y, T0) {
  const w = simplexLS(Y.slice(0, T0), y.slice(0, T0));
  return { synth: matVec(Y, w), w };
}

export function dsc(y, Y, T0) {
  const my = mean(y.slice(0, T0)), mY = colMeans(Y.slice(0, T0));
  const D = Y.map((r) => r.map((v, j) => v - mY[j]));
  const w = simplexLS(D.slice(0, T0), y.slice(0, T0).map((v) => v - my));
  return { synth: matVec(D, w).map((v) => v + my), w };
}

const LAMBDA_GRID = Array.from({ length: 13 }, (_, i) => 10 ** (-i / 3));

export function ascm(y, Y, T0) {
  const m = Y.map(mean);
  const Xt = Y.slice(0, T0).map((r, t) => r.map((v) => v - m[t])); // T0 x J
  const x1 = y.slice(0, T0).map((v, t) => v - m[t]);
  const s2 = maxEig(gram(transpose(Xt)));
  const w = simplexLS(Xt, x1);
  const adjust = (rows, lam) => {
    const X = transpose(rows.map((t) => Xt[t]));
    const G = gram(X);
    for (let j = 0; j < G.length; j++) G[j][j] += lam;
    const r = rows.map((t) => x1[t] - dot(Xt[t], w));
    const a = solve(G, matVec(X, r));
    return w.map((v, j) => v + a[j]);
  };
  const all = Array.from({ length: T0 }, (_, t) => t);
  const step = Math.max(1, Math.floor(T0 / 20));
  let best = Infinity, lam = LAMBDA_GRID[0];
  for (const l of LAMBDA_GRID) {
    let e = 0;
    for (let k = 0; k <= Math.floor((T0 - 1) / step); k++) {
      const wa = adjust(all.filter((t) => Math.floor(t / step) !== k), l * s2);
      for (const t of all) if (Math.floor(t / step) === k) e += (x1[t] - dot(Xt[t], wa)) ** 2;
    }
    if (e < best) { best = e; lam = l; }
  }
  const wa = adjust(all, lam * s2), sum = wa.reduce((s, v) => s + v, 0);
  return { synth: Y.map((r, t) => dot(r, wa) + m[t] * (1 - sum)), w: wa };
}

export function sdid(y, Y, T0) {
  const T = Y.length, J = Y[0].length, pre = Y.slice(0, T0);
  const d = [];
  for (let t = 1; t < T0; t++) for (let j = 0; j < J; j++) d.push(pre[t][j] - pre[t - 1][j]);
  const md = mean(d), sigma2 = d.reduce((s, v) => s + (v - md) ** 2, 0) / (d.length - 1);
  const mY = colMeans(pre), my = mean(y.slice(0, T0));
  const w = simplexLS(pre.map((r) => r.map((v, j) => v - mY[j])), y.slice(0, T0).map((v) => v - my),
    Math.sqrt(T - T0) * sigma2 * T0);
  const mt = pre.map(mean), B = transpose(pre.map((r, t) => r.map((v) => v - mt[t])));
  const post = colMeans(Y.slice(T0)), mp = mean(post);
  const lam = simplexLS(B, post.map((v) => v - mp), 1e-4 * sigma2 * J);
  const syn = matVec(Y, w);
  let shift = 0;
  for (let t = 0; t < T0; t++) shift += lam[t] * (y[t] - syn[t]);
  return { synth: syn.map((v) => v + shift), w, lam };
}

export const METHODS = { sc, dsc, ascm, sdid };
