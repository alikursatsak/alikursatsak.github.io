# Elektrifikasyon grafiğinin verisini üretir: shared/viz/electrification/data.json
# Kullanım: python3 tools/electrification_data.py API_EG.ELC.ACCS.ZS_DS2_en_csv_v2_*.csv ne_110m_admin_0_countries.geojson shared/viz/electrification/data.json
# CSV: Dünya Bankası toplu indirme (data.worldbank.org/indicator/EG.ELC.ACCS.ZS). GeoJSON: Natural Earth 1:110m ülkeler.
import csv, json, sys
wdi, geo, out = sys.argv[1:4]
rows = list(csv.reader(open(wdi, encoding='utf-8-sig')))
updated = rows[2][1]
h = rows[4]; data = {r[1]: r for r in rows[5:] if len(r) > 4}
years = list(range(2000, 2025))
def series(code):
    r = data[code]
    return [round(float(r[h.index(str(y))]), 1) if r[h.index(str(y))] else None for y in years]
g = json.load(open(geo))
fix = {'KOS': 'XKX'}
countries, missing = [], []
for f in g['features']:
    p = f['properties']
    iso = p['ISO_A3'] if p['ISO_A3'] != '-99' else p['ADM0_A3']
    iso = fix.get(iso, iso)
    geom = f['geometry']
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    rings = [[[round(x, 2), round(y, 2)] for x, y in poly[0]] for poly in polys]
    vals = series(iso) if iso in data else None
    if vals is None or all(v is None for v in vals):
        missing.append((iso, p['NAME'])); vals = None
    countries.append({'iso': iso, 'en': p['NAME'], 'tr': p.get('NAME_TR') or p['NAME'],
                      'lon': p['LABEL_X'], 'lat': p['LABEL_Y'],
                      'pop': p['POP_EST'], 'rings': rings, 'v': vals})
json.dump({'source': 'World Bank, World Development Indicators (EG.ELC.ACCS.ZS)',
           'updated': updated, 'years': years, 'world': series('WLD'),
           'countries': countries}, open(out, 'w'), separators=(',', ':'), ensure_ascii=False)
print('missing:', missing, file=sys.stderr)
