"""Bütün tahminleri ve sınamaları çalıştırır.

Çıktılar: results.json (yazıdaki sayılar), viz/faiz-sentetik/data/panel.json (etkileşimli grafiğin verisi).
"""
import json, pathlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import pandas as pd
from estimators import METHODS, fit

HERE = pathlib.Path(__file__).resolve().parent
START, LAST_PRE, END = "2015-01", "2021-08", "2023-05"
EXCLUDED = {"TR", "RU", "AR"}  # Rusya: 2022 savaşı ve yaptırımlar; Arjantin: kendi enflasyon ve kur krizi (ayrıca sınanır)
REPORT = ["2021-08", "2021-11", "2021-12", "2022-06", "2022-10", "2023-05"]

raw = pd.read_csv(HERE / "panel.csv")
wide = {k: raw.pivot(index="month", columns="country", values=k) for k in ("policy_rate", "inflation", "usd")}
# Kur: aylık log değişim tahmin edilir, sonra seviyeye çevrilir (son işlem öncesi ay = 100)
wide["fx"] = 100 * np.log(wide["usd"]).diff()
DONORS = [c for c in wide["usd"] if c not in EXCLUDED]


def gap(outcome, method, treated="TR", donors=None, start=START, last_pre=LAST_PRE, end=END):
    donors = [c for c in (donors or DONORS) if c != treated]
    X = wide[outcome].loc[start:end, [treated, *donors]]
    assert X.notna().all().all()
    T0 = int((X.index <= last_pre).sum())
    y = X[treated].to_numpy()
    s, w = fit(method, y, X[donors].to_numpy(), T0)
    g = pd.Series(y - s, X.index)
    rmspe = float(np.sqrt((g[:T0] ** 2).mean()))
    if outcome == "fx":  # log puan cinsinden birikimli fark
        c = g.cumsum()
        g = c - c.iloc[T0 - 1]
    return g, rmspe, dict(zip(donors, w)), T0


def ratio(outcome, method, treated, months):
    """İşlem sonrası / öncesi RMSPE. Kurda aylık değişim üzerinden hesaplanır."""
    g, rmspe, _, T0 = gap(outcome, method, treated)
    if outcome == "fx":
        g = g.diff()
    return float(np.sqrt((g.iloc[T0:T0 + months] ** 2).mean()) / rmspe)


def draw(args):
    outcome, method, donors = args
    g = gap(outcome, method, donors=donors)[0]
    return [outcome, method, *g[["2021-12", "2022-06", "2022-10"]]]


def main():
    r = {"donors": DONORS, "main": {}, "start2018": {}, "placebo": {}, "loo": {}, "fake": {}, "with_argentina": {}, "march2021": {}}
    for o in ("inflation", "fx"):
        for m in METHODS:
            k = f"{o}/{m}"
            g, rm, w, _ = gap(o, m)
            r["main"][k] = {"rmspe": rm, "gap": g[REPORT].to_dict(),
                            "w": {c: round(v, 3) for c, v in sorted(w.items(), key=lambda t: -abs(t[1])) if abs(v) > .005}}
            r["start2018"][k] = gap(o, m, start="2018-01")[0][REPORT].to_dict()
            ga, rma, wa, _ = gap(o, m, donors=[*DONORS, "AR"])
            r["with_argentina"][k] = {"rmspe": rma, "gap": ga[REPORT].to_dict(), "w_AR": wa["AR"]}
            # Merkez Bankası başkanı Mart 2021'de görevden alındı: müdahaleyi oradan başlat
            r["march2021"][k] = gap(o, m, last_pre="2021-02")[0][REPORT].to_dict()
            pl = {}
            for months in (4, 21):
                q = {c: ratio(o, m, c, months) for c in ["TR", *DONORS]}
                pl[f"rank_{months}m"] = sorted(q, key=q.get, reverse=True).index("TR") + 1
                pl[f"ratio_{months}m"] = q["TR"]
            pg = {c: gap(o, m, c)[0] for c in DONORS}
            pl["max_abs_placebo"] = {t: max((abs(pg[c][t]), c) for c in DONORS) for t in REPORT[1:]}
            r["placebo"][k] = pl
            loo = pd.DataFrame({c: gap(o, m, donors=[x for x in DONORS if x != c])[0] for c in DONORS})
            r["loo"][k] = {t: [loo.loc[t].min(), loo.loc[t].max()] for t in REPORT[1:]}
            r["fake"][k] = {}
            for lp in pd.period_range("2017-02", "2020-08", freq="M").astype(str):
                lpP = pd.Period(lp)
                g, _, _, T0 = gap(o, m, last_pre=lp, end=str(lpP + 12))
                r["fake"][k][lp] = [g.iloc[T0:T0 + 4].mean(), g.iloc[-1]]
            g = gap(o, m)[0]
            r["fake"][k][LAST_PRE] = [g["2021-09":"2021-12"].mean(), g["2022-08"]]
    rng = np.random.default_rng(2021)
    sets = [sorted(rng.choice(DONORS, rng.integers(5, len(DONORS)), replace=False)) for _ in range(500)]
    jobs = [(o, m, s) for o in ("inflation", "fx") for m in METHODS for s in sets]
    with ProcessPoolExecutor(4) as ex:
        d = pd.DataFrame(ex.map(draw, jobs, chunksize=50), columns=["o", "m", "2021-12", "2022-06", "2022-10"])
    d.to_csv(HERE / "donor_sets.csv", index=False, float_format="%.2f")
    r["sets"] = {f"{o}/{m}": q.drop(columns=["o", "m"]).quantile([0, .05, .5, .95, 1]).to_dict()
                 for (o, m), q in d.groupby(["o", "m"])}
    (HERE / "results.json").write_text(json.dumps(r, indent=1, default=float))
    months = [t for t in wide["fx"].index if START <= t <= END]
    cols = ["TR", *DONORS, "AR"]
    out = {"months": months, "countries": cols, "defaults": DONORS,
           **{o: np.round(wide[o].loc[months, cols].to_numpy(), 4).tolist() for o in ("inflation", "fx")}}
    (HERE.parents[1] / "viz/faiz-sentetik/data/panel.json").write_text(json.dumps(out, separators=(",", ":")))
    return r


if __name__ == "__main__":
    main()
