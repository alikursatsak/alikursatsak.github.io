import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const DEG2RAD = Math.PI / 180;

export const THEME_CONFIG = {
  dark: {
    bg: 0x12100e,
    fog: 0x12100e,
    globeSurface: 0x1c1815,
    globeRim: 0x4ea3e8,
    coastline: 0x9b8e82,
    graticule: 0x2e2823,
    gridMajor: 0x463e37,
    gridMinor: 0x2a241f,
    planeTint: 0xfff1e5,
    worldLine: 0xfff1e5,
    turHighlight: 0xf59e0b,
    ambientIntensity: 0.95,
    dirIntensity: 1.1,
  },
  light: {
    bg: 0xfff1e5,
    fog: 0xfff1e5,
    globeSurface: 0xf1dfd0,
    globeRim: 0x0f5499,
    coastline: 0x736960,
    graticule: 0xdccbb9,
    gridMajor: 0xbcae9f,
    gridMinor: 0xe3d3c4,
    planeTint: 0x1a1816,
    worldLine: 0x1a1816,
    turHighlight: 0xd96b00,
    ambientIntensity: 1.15,
    dirIntensity: 0.95,
  },
};

export const MACRO_GROUP_COLORS = {
  OECD: '#0F5499',
  'Çin Bölgesi': '#990F3D',
  'Gelişen Asya': '#0D7680',
  'Orta Doğu ve Avrasya': '#6A4C93',
  'Latin Amerika': '#4F772D',
  Afrika: '#D96B00',
};

export const MACRO_GROUP_ORDER = [
  'OECD',
  'Çin Bölgesi',
  'Gelişen Asya',
  'Orta Doğu ve Avrasya',
  'Latin Amerika',
  'Afrika',
];

export const SECTOR_DEFS = [
  { key: 'comm', label: 'Ticari ve Kamu', short: 'Ticari', color: '#0D7680' },
  { key: 'buildings', label: 'Binalar (Konut+Tic.)', short: 'Binalar', color: '#0F5499' },
  { key: 'ind', label: 'Sanayi', short: 'Sanayi', color: '#593380' },
  { key: 'res', label: 'Konut', short: 'Konut', color: '#D96B00' },
  { key: 'agri', label: 'Tarım', short: 'Tarım', color: '#4F772D' },
  { key: 'trans', label: 'Ulaştırma', short: 'Ulaştırma', color: '#990F3D' },
];

export function fmtTr(val, digits = 1) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Number(val).toFixed(digits).replace('.', ',');
}

export function fmtPct(val, digits = 1) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `%${fmtTr(val, digits)}`;
}

export function fmtSigned(val, digits = 1) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '−' : '';
  return `${sign}${fmtTr(Math.abs(val), digits)}`;
}

export function latLonToVec3(lat, lon, radius) {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

// Editorial electrification color ramp: bronze -> mandarin -> claret -> bright teal
const RAMP_STOPS = [
  { t: 0.0, color: new THREE.Color('#9e5a38') },
  { t: 0.25, color: new THREE.Color('#e07a24') },
  { t: 0.55, color: new THREE.Color('#b81d4a') },
  { t: 0.85, color: new THREE.Color('#138a96') },
  { t: 1.0, color: new THREE.Color('#38d9e8') },
];

export function rateToColor(pct, targetColor = new THREE.Color()) {
  const norm = Math.max(0, Math.min(1, (pct ?? 0) / 52));
  for (let i = 0; i < RAMP_STOPS.length - 1; i++) {
    const a = RAMP_STOPS[i];
    const b = RAMP_STOPS[i + 1];
    if (norm >= a.t && norm <= b.t) {
      const localT = (norm - a.t) / (b.t - a.t);
      return targetColor.copy(a.color).lerp(b.color, localT);
    }
  }
  return targetColor.copy(RAMP_STOPS[RAMP_STOPS.length - 1].color);
}

export function makeCssLabel(text, className = 'css2d-label') {
  const div = document.createElement('div');
  div.className = className;
  div.textContent = text;
  const obj = new CSS2DObject(div);
  return obj;
}

export function setGroupLabelsVisible(group, visible) {
  group.traverse((child) => {
    if (child.isCSS2DObject) {
      child.visible = visible;
      if (child.element) {
        child.element.style.display = visible ? '' : 'none';
      }
    }
  });
}

export function getCountryMetricAtYear(country, yearIdx, metric) {
  const arr = metric === 'tfec' ? country.tfec_series : country.tfc_series;
  return arr ? arr[yearIdx] : null;
}
