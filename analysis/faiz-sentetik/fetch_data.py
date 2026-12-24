"""BIS toplu indirme dosyalarından aylık ülke panelini (panel.csv) kurar.

Seriler: politika faizi (ay sonu), TÜFE (yıllık değişim, endeks), ABD doları kuru (aylık ortalama).
Kaynak: https://data.bis.org/bulkdownload
"""
import pathlib, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
RAW = HERE / "raw"
COUNTRIES = "TR BR MX ZA CO CL PE HU PL CZ RO IN ID TH PH MY KR IL RU AR".split()
START = "2013-01"


def load(name, cols):
    RAW.mkdir(exist_ok=True)
    path = RAW / f"{name}.zip"
    if not path.exists():
        urllib.request.urlretrieve(f"https://data.bis.org/static/bulk/{name}_csv_flat.zip", path)
    keep = ["FREQ", "REF_AREA", "TIME_PERIOD", "OBS_VALUE", *cols]
    parts = []
    with zipfile.ZipFile(path) as z, z.open(z.namelist()[0]) as f:
        for c in pd.read_csv(f, usecols=lambda c: c.split(":")[0] in keep, dtype=str, chunksize=500_000):
            c.columns = [k.split(":")[0] for k in c.columns]
            c = c[c["FREQ"].str.startswith("M") & (c["TIME_PERIOD"] >= START)].copy()
            for k in ["REF_AREA", *cols]:
                c[k] = c[k].str.split(":").str[0]
            parts.append(c[c["REF_AREA"].isin(COUNTRIES)])
    d = pd.concat(parts).rename(columns={"REF_AREA": "country", "TIME_PERIOD": "month"})
    d["value"] = pd.to_numeric(d["OBS_VALUE"], errors="coerce")
    return d


def main():
    with ThreadPoolExecutor(3) as ex:
        pol, cpi, fx = ex.map(lambda a: load(*a), [
            ("WS_CBPOL", []), ("WS_LONG_CPI", ["UNIT_MEASURE"]), ("WS_XRU", ["CURRENCY", "COLLECTION"])])
    key = ["country", "month"]
    fx = fx[fx["COLLECTION"] == "A"]
    out = pol.set_index(key)["value"].rename("policy_rate").to_frame()
    out = out.join(cpi[cpi["UNIT_MEASURE"] == "771"].set_index(key)["value"].rename("inflation"), how="outer")
    out = out.join(cpi[cpi["UNIT_MEASURE"] == "628"].set_index(key)["value"].rename("cpi"), how="outer")
    out = out.join(fx.set_index(key)["value"].rename("usd"), how="outer")
    assert not out.index.duplicated().any()
    out.sort_index().round(6).to_csv(HERE / "panel.csv")
    return out


if __name__ == "__main__":
    out = main()
    print(out.notna().groupby("country").sum())
