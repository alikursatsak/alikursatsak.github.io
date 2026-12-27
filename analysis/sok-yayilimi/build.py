"""TÜİK 2023 girdi-çıktı tablolarını okur, grafiğin verisini ve yazıdaki sayıları üretir."""
import json, pathlib
import numpy as np
import xlrd
from model import ALL, shock, rounds, household
from names import NAMES

here = pathlib.Path(__file__).resolve().parent
N = 64
FIRST = 9  # ilk ürün satırı


def read(prefix):
    path = next(p for p in (here / "raw").glob("*.xls") if p.name.startswith(prefix) and "2023" in p.name)
    s = xlrd.open_workbook(path).sheet_by_index(0)
    codes = [s.cell_value(r, 1) for r in range(FIRST, FIRST + N)]
    assert codes == [s.cell_value(7, c) for c in range(3, 3 + N)] == [n[0] for n in NAMES]
    M = np.array([[s.cell_value(r, c) or 0 for c in range(3, 77)] for r in range(FIRST, FIRST + N)], float)
    total = {str(s.cell_value(r, 1)).strip(): np.array([s.cell_value(r, c) or 0 for c in range(3, 77)], float)
             for r in range(FIRST + N, s.nrows) if s.cell_value(r, 3) != ""}
    return M, total


dom, dtot = read("Yurtiçi")
imp, _ = read("İthalat")
x = dtot["P.1"][:N]                      # üretim, temel fiyatlarla
HH, EXP = 65, 72                         # hanehalkı tüketimi ve ihracat sütunları
A = dom[:, :N] / x
B = np.where(np.abs(imp[:, :N]) < 1e-3, 0, imp[:, :N]) / x   # yuvarlama kaynaklı -1e-8'ler
spend = dtot["P.2"][HH]                  # hanehalkı harcaması, alıcı fiyatlarıyla (vergiler dahil)
hd, hi = dom[:, HH] / spend, imp[:, HH] / spend
ex = dom[:, EXP] / dom[:, EXP].sum()

# Muhasebe kontrolleri: satırlar üretime, sütunlar 1'e eşit
assert np.allclose(dom[:, -1], x)
rest = (dtot["D.21 - D.31"][:N] + dtot["B1.g"][:N]) / x
assert np.allclose(A.sum(0) + B.sum(0) + rest, 1)

sig = lambda M: [[float(f"{v:.4g}") if v > 1e-6 else 0 for v in r] for r in M]
data = {
    "codes": [n[0] for n in NAMES], "group": [n[1] for n in NAMES],
    "tr": [n[2] for n in NAMES], "en": [n[3] for n in NAMES],
    "A": sig(A), "B": sig(B), "x": [round(v / 1e6, 1) for v in x],  # milyar TL
    "hd": sig([hd])[0], "hi": sig([hi])[0], "ex": sig([ex])[0],
}
out = here.parents[1] / "viz/sok-yayilimi/data/io2023.json"
out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))

codes = data["codes"]
res = {"use_of_imported_B": {c: imp[codes.index("B"), codes.index(c)] / imp[codes.index("B"), :N].sum() for c in ("D35", "C19")},
       "imported_share_of_B_supply": imp[codes.index("B"), -1] / (imp[codes.index("B"), -1] + x[codes.index("B")]),
       "shocks": {}, "ranking": []}
for src in ("all", "imp"):
    for k, c in enumerate(codes):
        p, d = shock(A, B, k, 10, src)
        h, own = household(p, k, 10, hd, hi, src)
        if src == "all":
            res["ranking"].append([c, round(h, 3), round(own, 3), round(1 - own / h, 3) if h > 0 else 0])
        if c in ("B", "C19", "D35", "C24", "C10-C12", "A01"):
            R = rounds(A, B, k, 10, src)
            top = [j for j in np.argsort(-p) if not (src == "all" and j == k)][:8]
            res["shocks"][f"{c}/{src}"] = {
                "household": h, "direct": own, "export": ex @ p,
                "by_round": [household(r, k, 10, hd, hi, src)[0] for r in R],
                "top": {codes[j]: [round(p[j], 3), round(d[j], 3)] for j in top}}
p, d = shock(A, B, ALL, 10, "imp")
h, own = household(p, ALL, 10, hd, hi, "imp")
by_import = [household(shock(A, B, k, 10, "imp")[0], k, 10, hd, hi, "imp")[0] for k in range(N)]
res["all_imports"] = {
    "household": h, "direct": own, "export": ex @ p,
    "by_round": [household(r, ALL, 10, hd, hi, "imp")[0] for r in rounds(A, B, ALL, 10, "imp")],
    "top": {codes[j]: [round(p[j], 3), round(d[j], 3)] for j in np.argsort(-p)[:10]},
    "household_by_imported_product": {codes[k]: round(by_import[k], 3) for k in np.argsort(by_import)[::-1][:10]}}
res["ranking"].sort(key=lambda r: -r[1])
(here / "results.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(out.stat().st_size // 1024, "KB")
