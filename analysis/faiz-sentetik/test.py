"""Tahmincileri, etkisi bilinen simüle veride sınar ve JS sürümüyle karşılaştırır."""
import json, pathlib, subprocess, tempfile
import numpy as np
from scipy.optimize import minimize
from estimators import METHODS, fit, simplex_ls

here = pathlib.Path(__file__).resolve().parent
js = here.parents[1] / "viz/faiz-sentetik/estimators.js"
rng = np.random.default_rng(1)


def panel(shift, T=100, T0=80, J=12, effect=10.0):
    F = np.cumsum(rng.normal(0, 0.5, (T, 3)), 0)
    L = rng.uniform(0, 1, (J, 3))
    Y = 5 + F @ L.T + rng.normal(0, 0.3, (T, J))
    y = shift + 5 + F @ L[:3].mean(0) + rng.normal(0, 0.3, T)
    y[T0:] += effect
    return y, Y, T0


# 1) Çözücü, genel amaçlı bir optimizasyonla aynı kayba ulaşıyor mu?
y, Y, T0 = panel(0)
A, b = Y[:T0], y[:T0]
loss = lambda w: ((A @ w - b) ** 2).sum()
ref = minimize(loss, np.full(12, 1 / 12), bounds=[(0, 1)] * 12, method="SLSQP",
               constraints={"type": "eq", "fun": lambda w: w.sum() - 1}, options={"ftol": 1e-14, "maxiter": 1000})
assert loss(simplex_ls(A, b)) <= ref.fun * (1 + 1e-6), (loss(simplex_ls(A, b)), ref.fun)

# 2) Bilinen etki (10) geri bulunuyor mu? Seviye farkı varken klasik SC yanlı olmalı.
for shift in (0, 8):
    est = {m: [] for m in METHODS}
    for _ in range(30):
        y, Y, T0 = panel(shift)
        for m in METHODS:
            est[m].append((y - fit(m, y, Y, T0)[0])[T0:].mean())
    print(f"seviye farkı {shift}:", {m: f"{np.mean(v):.2f} (ss {np.std(v):.2f})" for m, v in est.items()})
    for m in ("dsc", "sdid"):
        assert abs(np.mean(est[m]) - 10) < 0.5, m
assert np.mean(est["sc"]) > 12

# 3) Python ve JS aynı sentetik seriyi veriyor mu?
cases = [panel(s) for s in (0, 8, 3)]
with tempfile.TemporaryDirectory() as d:
    p = pathlib.Path(d)
    (p / "in.json").write_text(json.dumps([[y.tolist(), Y.tolist(), T0] for y, Y, T0 in cases]))
    (p / "run.mjs").write_text(
        f"import fs from 'fs'; import {{METHODS}} from '{js.as_uri()}';"
        "const c=JSON.parse(fs.readFileSync(process.argv[2]));"
        "console.log(JSON.stringify(c.map(a=>Object.fromEntries(Object.entries(METHODS).map(([k,f])=>[k,f(...a).synth])))))")
    out = json.loads(subprocess.check_output(["node", p / "run.mjs", p / "in.json"]))
for (y, Y, T0), o in zip(cases, out):
    for m in METHODS:
        d = np.abs(np.array(o[m]) - fit(m, y, Y, T0)[0]).max()
        assert d < 1e-3, (m, d)
print("Python ve JS aynı sonucu veriyor.")
