// Gürültülü ilçe verisi üretir ve tarayıcıdaki hesabın sonuçlarını yazar; check.R bunları R paketleriyle karşılaştırır.
import fs from 'node:fs';
import { START, T, UNITS, SIGMA, SHAPES, solve, bacon, dot, draws } from '../../viz/fark-simulatoru/model.js';
const out = new URL('./out/', import.meta.url);
fs.mkdirSync(out, { recursive: true });
let seed = 7;
const u = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const data = ['case,id,year,g,treat,y'], res = ['case,twfe,cs'], parts = ['case,weight,est'];
let k = 0;
for (const never of [true, false]) for (const drift of [true, false]) for (const shape of Object.keys(SHAPES)) {
  const s = solve({ shape, size: [2, .7, 1.1], never, drift });
  const mean = s.y.map((r) => r.map(() => 0));
  s.y.forEach((r, g) => { for (let i = 0; i < UNITS; i++) { const a = 5 * z(); r.forEach((v, j) => {
    const y = v + a + SIGMA * z(); mean[g][j] += y / UNITS;
    data.push([k, g * UNITS + i + 1, j + 1, START[g] > T ? 0 : START[g], +(j + 1 >= START[g]), y].join(','));
  }); } });
  res.push([k, dot(s.tw, mean), dot(s.cs.W, mean)].join(','));
  for (const c of bacon(mean)) parts.push([k, c.weight, c.est].join(','));
  // Tahminlerin beklenen değeri: paralel eğilimde CS kendi hedefini tam tutturmalı
  if (!drift && Math.abs(s.csEst - s.csTruth) > 1e-9) throw new Error('CS yanlı');
  const d = draws(s, 4000, 3), m = (a) => a.reduce((x, y) => x + y) / a.length;
  if (Math.abs(m(d.tw) - s.twfe) > 0.03 || Math.abs(m(d.cs) - s.csEst) > 0.04) throw new Error('örneklem ortalaması kaymış');
  k++;
}
// Etki sabit ve herkeste aynıysa TWFE de doğru
const f = solve({ shape: 'flat', size: [3, 3, 3], never: true, drift: false });
if (Math.abs(f.twfe - 3) > 1e-9) throw new Error('TWFE sabit etkide yanlı');
for (const [n, r] of [['data', data], ['results', res], ['bacon', parts]]) fs.writeFileSync(new URL(`${n}.csv`, out), r.join('\n'));
console.log(`${k} senaryo yazıldı.`);
