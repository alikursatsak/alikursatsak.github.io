// Arayüz dili: ?lang=en ile İngilizce, aksi halde Türkçe.
const params = new URLSearchParams(window.location.search);
export const LANG = params.get('lang') === 'en' ? 'en' : 'tr';
export const IS_EN = LANG === 'en';

/** Kısa çeviri yardımcısı: t('Türkçe', 'English') */
export function t(tr, en) {
  return IS_EN ? en : tr;
}

const SHORT_EN = {
  HKG: 'Hong Kong', VEN: 'Venezuela', CHN: 'China', MKD: 'North Macedonia', LAO: 'Laos',
  TUR: 'Türkiye', SYR: 'Syria', SVK: 'Slovakia', CZE: 'Czechia', MDA: 'Moldova', RUS: 'Russia',
  PRK: 'North Korea', KOR: 'South Korea', IRN: 'Iran', BOL: 'Bolivia', SWZ: 'Eswatini',
  CUW: 'Curaçao', COG: 'Congo', COD: 'DR Congo', TZA: 'Tanzania', BRN: 'Brunei',
  PSE: 'Palestine', USA: 'United States', GBR: 'United Kingdom', VNM: 'Vietnam',
};

const AGG_EN = {
  WLD: 'World', OTO: 'OECD total', NOC: 'Non-OECD total', EU27_2020: 'EU-27', AFRIC: 'Africa',
  ASME: 'Middle East', ASIA: 'Developing Asia (excl. China)', CHINAREG: 'China region',
  LATAMER: 'Latin America', OENN: 'OECD Americas', OEU: 'OECD Europe', OEPN: 'OECD Asia Oceania',
  'NON-OECDEUROPEANDEURASIA': 'Non-OECD Europe & Eurasia',
};

const GROUP_EN = {
  OECD: 'OECD',
  'Çin Bölgesi': 'China region',
  'Gelişen Asya': 'Developing Asia',
  'Orta Doğu ve Avrasya': 'Middle East & Eurasia',
  'Latin Amerika': 'Latin America',
  Afrika: 'Africa',
};

const REGION_EN = {
  'Non-OECD Asia': 'Developing Asia',
  'Non-OECD Americas': 'Latin America',
  China: 'China region',
};

/** Makro grup anahtarının (renk eşlemesinde kullanılan Türkçe ad) ekrandaki karşılığı */
export function groupLabel(key) {
  return IS_EN ? GROUP_EN[key] || key : key;
}

/**
 * Veriye dile göre görünen adları ekler: name (ülke/bölge adı), region_name (bölge).
 * Sahneler yalnızca bu alanları gösterir.
 */
export function localizeData(data) {
  for (const c of data.countries) {
    const iso = c.iso3 || c.code;
    c.name = IS_EN ? SHORT_EN[iso] || c.name_en : c.name_tr;
    c.region_name = IS_EN ? REGION_EN[c.region] || c.region : c.region_tr;
  }
  for (const [code, a] of Object.entries(data.aggregates)) {
    a.name = IS_EN ? AGG_EN[code] || a.name_en || code : a.name_tr;
  }
  return data;
}
