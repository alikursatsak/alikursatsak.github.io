"""Modeli elle çözülebilen bir örnekte ve gerçek tabloda sınar, JS sürümüyle karşılaştırır."""
import json, pathlib, subprocess, tempfile
import numpy as np
from model import ALL, shock, rounds, household

here = pathlib.Path(__file__).resolve().parent
viz = here.parents[1] / "viz/sok-yayilimi"

# 1) Zincir: enerji -> çelik (%40) -> otomobil (%50). 10'luk şok çelikte 4, otomobilde 2 olmalı.
A = np.array([[0, .4, 0], [0, 0, .5], [0, 0, 0]])
Z = np.zeros((3, 3))
p, d = shock(A, Z, 0, 10)
assert np.allclose(p, [10, 4, 2]) and np.allclose(d, [10, 4, 0])
assert np.allclose(rounds(A, Z, 0, 10)[:3], [[10, 0, 0], [10, 4, 0], [10, 4, 2]])

D = json.loads((viz / "data/io2023.json").read_text())
A, B, hd, hi = (np.array(D[k]) for k in ("A", "B", "hd", "hi"))
n = len(A)
L = np.linalg.inv(np.eye(n) - A)
for k in range(n):
    # 2) Sabitlenmiş fiyat, Leontief tersinden de bulunabilir: yerli kısımda L[k, j] / L[k, k]
    assert np.allclose(shock(A, 0 * B, k, 1)[0], L[k] / L[k, k])
    for src in ("all", "imp"):
        # 3) Turlar aynı noktaya yakınsıyor ve hiçbir fiyat şoktan fazla artmıyor
        p = shock(A, B, k, 10, src)[0]
        assert np.allclose(rounds(A, B, k, 10, src, 300)[-1], p)
        assert p.min() >= -1e-12 and p.max() <= 10 + 1e-9
# 4) Bütün maliyetler (katma değer, vergi, ithalat) %10 artarsa bütün fiyatlar %10 artmalı
assert np.allclose(L.T @ (10 * (1 - A.sum(0))), 10)

# 5) Bütün ithalatın pahalanması, tek tek ithalat şoklarının toplamına eşit olmalı
total = shock(A, B, ALL, 10, "imp")[0]
parts = [shock(A, B, k, 10, "imp")[0] for k in range(n)]
assert np.allclose(total, sum(parts))
assert np.isclose(household(total, ALL, 10, hd, hi, "imp")[0], sum(household(p, k, 10, hd, hi, "imp")[0] for k, p in enumerate(parts)))

# 6) Python ve JS aynı sonucu veriyor mu?
with tempfile.TemporaryDirectory() as t:
    f = pathlib.Path(t) / "run.mjs"
    f.write_text(
        f"import fs from 'fs'; import {{spread, household}} from '{(viz / 'model.js').as_uri()}';"
        f"const d=JSON.parse(fs.readFileSync('{viz / 'data/io2023.json'}')), o=[];"
        "for (const s of ['all','imp']) for (let k=0;k<d.A.length;k++) { const p=spread(d.A,d.B,k,10,s);"
        "o.push([p, household(p.at(-1),k,10,d.hd,d.hi,s)]); }"
        "const p=spread(d.A,d.B,-1,10,'imp'); o.push([p, household(p.at(-1),-1,10,d.hd,d.hi,'imp')]); console.log(JSON.stringify(o));")
    out = json.loads(subprocess.check_output(["node", f], text=True))
for i, (path, h) in enumerate(out):
    src, k = ("all", "imp")[i // n] if i < 2 * n else "imp", i % n if i < 2 * n else ALL
    p = shock(A, B, k, 10, src)[0]
    assert np.allclose(path[:-1], rounds(A, B, k, 10, src)) and np.allclose(path[-1], p)
    assert np.allclose([h["total"], h["direct"]], household(p, k, 10, hd, hi, src))
print("Bütün sınamalar geçti.")
