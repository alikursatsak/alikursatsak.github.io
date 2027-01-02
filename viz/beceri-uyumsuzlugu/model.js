// İki becerili arama-eşleşme modeli, aylık adım.
// A: yapay zekânın üstlendiği işler, B: öbür işler. İşsizler yalnızca kendi becerilerinin piyasasında iş arar.
export const BASE = {
  share: 0.31,      // A işlerinin başlangıç payı
  u0: 0.093,        // başlangıç işsizlik oranı
  find: 0.095,      // başlangıçta aylık iş bulma oranı
  career: 40,       // çalışma hayatı, yıl
  b: 0.6,           // işsizken elde edilenin üretime oranı
  beta: 0.5,        // işçinin pazarlık gücü
  r: 0.05 / 12,     // aylık faiz
  eps: 1,           // iki beceri arasındaki ikame esnekliği
};
export const YEARS = 30;

export function setup(over = {}) {
  const P = { ...BASE, ...over };
  P.d = 1 / (12 * P.career);                                // her ay emekli olan ve yerine gelen
  P.s = (P.find * P.u0) / (1 - P.u0) - P.d * (1 - P.u0) / (1 - P.u0); // iş kaybı, başlangıç dengesi u0 olacak biçimde
  P.R = P.r + P.s + P.d;
  P.c = ((1 - P.beta) * (1 - P.b)) / (P.beta + P.R / P.find); // açık iş maliyeti, başlangıçta sıkılık 1
  return P;
}
// Eşleşme esnekliği 0,5 olduğunda iş yaratma koşulu √θ'da ikinci derecedendir
export function tightness(p, P) {
  const gain = (1 - P.beta) * (p - P.b);
  if (gain <= 0) return 0;
  const A = P.beta * P.c, B = (P.R * P.c) / P.find;
  return ((-B + Math.sqrt(B * B + 4 * A * gain)) / (2 * A)) ** 2;
}
export function prices(w, nA, nB, eps) {
  if (eps === 1) {
    const Y = (nA / w) ** w * (nB / (1 - w)) ** (1 - w);
    return [(w * Y) / nA, ((1 - w) * Y) / nB];
  }
  const k = (eps - 1) / eps;
  const Y = (w ** (1 / eps) * nA ** k + (1 - w) ** (1 / eps) * nB ** k) ** (1 / k);
  return [((w * Y) / nA) ** (1 / eps), (((1 - w) * Y) / nB) ** (1 / eps)];
}
// Geçişin S biçimli yolu: 0. yılda 0, T. yılda 1
export const adoption = (t, T) => { const x = Math.min(1, Math.max(0, t / T)); return x * x * (3 - 2 * x); };

// shift: el değiştiren işlerin payı; speed: geçişin süresi, yıl; learn: yeni beceriyi edinme süresi, yıl (Infinity: hiç)
export function simulate({ shift, speed, learn, years = YEARS, over }) {
  const P = setup(over), w0 = P.share;
  let nA = w0 * (1 - P.u0), nB = (1 - w0) * (1 - P.u0), uA = w0 * P.u0, uB = (1 - w0) * P.u0;
  const out = { t: [], u: [], uA: [], uB: [], v: [], vA: [], vB: [], fA: [], fB: [], lA: [], pA: [], M: [], w: [], fired: [], learned: [] };
  for (let i = 0; i <= 12 * years; i++) {
    const w = w0 - shift * adoption(i / 12, speed);
    // Üretimi işsizlikteki gelirin altına düşen işler kapanır
    let fired = 0;
    if (prices(w, nA, nB, P.eps)[0] < P.b) {
      let lo = 0, hi = nA;
      for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (prices(w, m, nB, P.eps)[0] < P.b) hi = m; else lo = m; }
      fired = nA - lo; nA = lo; uA += fired;
    }
    const [pA, pB] = prices(w, nA, nB, P.eps);
    const tA = tightness(pA, P), tB = tightness(pB, P);
    const fA = P.find * Math.sqrt(tA), fB = P.find * Math.sqrt(tB);
    const vA = tA * uA, vB = tB * uB, u = uA + uB, v = vA + vB;
    const gap = Math.max(0, 1 - fA / fB);                    // beceri değiştirme isteği, iş bulma farkı kadar
    const learned = Number.isFinite(learn) ? (uA * gap) / (12 * learn) : 0;
    const row = { t: i / 12, u, uA, uB, v, vA, vB, fA, fB, lA: uA + nA, pA, M: 1 - (Math.sqrt(uA * vA) + Math.sqrt(uB * vB)) / Math.sqrt(u * v), w, fired, learned };
    for (const k in row) out[k].push(row[k]);
    const enterA = P.d * (nA + uA) * Math.min(1, fA / fB);   // işgücüne yeni katılanlar
    const hA = fA * uA, hB = fB * uB;
    const dA = P.s * nA + enterA - hA - P.d * uA - learned, dB = P.s * nB + (P.d - enterA) - hB - P.d * uB + learned;
    nA += hA - (P.s + P.d) * nA; nB += hB - (P.s + P.d) * nB;
    uA += dA; uB += dB;
  }
  out.laidOff = out.fired.reduce((a, x) => a + x, 0) / (1 - P.u0); // çalışanlara oran
  out.peak = Math.max(...out.u);
  out.peakAt = out.t[out.u.indexOf(out.peak)];
  out.extra = out.u.reduce((a, x) => a + x - P.u0, 0) / 12;  // fazladan işsizlik, kişi-yıl / işgücü
  return out;
}
