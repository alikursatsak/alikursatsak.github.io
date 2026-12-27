// Leontief fiyat modeli. analysis/sok-yayilimi/model.py ile aynı hesap (test.py karşılaştırır).
// A[i][j], B[i][j]: j'nin bir liralık üretimindeki yurt içi ve ithal i girdisi.

// k = -1: bütün ithal ürünler birlikte pahalanır (kur şoku), yalnızca source = 'imp' ile.
export const ALL = -1;
const sum = (v) => v.reduce((a, b) => a + b, 0);

// Şoka uğrayan ithal girdilerin her ürünün maliyetindeki payı.
export function imported(B, k) {
  return k === ALL ? B.map((_, j) => sum(B.map((row) => row[j]))) : B[k];
}

// Bir tur: üreticiler bir önceki turun girdi zamlarını fiyata yansıtır.
function step(A, m, k, s, all, p) {
  const n = A.length, q = new Array(n).fill(0);
  for (let i = 0; i < n; i++) if (p[i]) for (let j = 0; j < n; j++) q[j] += A[i][j] * p[i];
  for (let j = 0; j < n; j++) q[j] += m[j] * s;
  if (all) q[k] = s;
  return q;
}

// İlk n tur ve sonunda yayılmanın tamamlandığı nokta (tur sayısı sonsuza giderken).
export function spread(A, B, k, s, source = 'all', n = 8) {
  const m = imported(B, k), all = source === 'all', path = [A.map((_, j) => (all && j === k ? s : 0))];
  for (let t = 0; t < n; t++) path.push(step(A, m, k, s, all, path[t]));
  let p = path[n], gap = 1;
  for (let t = 0; t < 1000 && gap > 1e-12 * s; t++) {
    const q = step(A, m, k, s, all, p);
    gap = Math.max(...q.map((v, j) => Math.abs(v - p[j])));
    p = q;
  }
  path.push(p);
  return path;
}

// Hanehalkı sepetindeki artış ve bunun k'yi doğrudan satın almaktan gelen kısmı.
export function household(p, k, s, hd, hi, source = 'all') {
  const own = (k === ALL ? sum(hi) : hi[k]) * s;
  return { total: own + p.reduce((a, v, j) => a + hd[j] * v, 0), direct: own + (source === 'all' ? hd[k] * p[k] : 0) };
}
