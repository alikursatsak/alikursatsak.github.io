import * as THREE from 'three';
import {
  THEME_CONFIG,
  makeCssLabel,
  setGroupLabelsVisible,
  fmtPct,
  fmtPoints,
  pctLabel,
} from './utils.js';
import { t } from './i18n.js';

const RIBBON_COLORS = {
  NOR: '#28b8c5',
  ISL: '#38bdf8',
  SWE: '#2e8b99',
  JPN: '#7c52a8',
  CHN: '#e04f6d',
  VNM: '#14b8a6',
  KOR: '#4ea3e8',
  USA: '#0F5499',
  TUR: '#f59e0b',
  EU27_2020: '#5b8fb9',
  WLD: '#ffffff',
  DEU: '#9a8f85',
  BRA: '#60993e',
  SAU: '#b7794d',
  IND: '#4F772D',
  AFRIC: '#a86b43',
};

const X_SPAN = 9.4; // 1971..2021 mapped to [-4.7, +4.7]
const Y_SCALE = 0.080; // 55% -> ~4.4 units high
const Z_SPACING = 0.68;
const LABELED_RIBBONS = new Set([
  'NOR', 'JPN', 'CHN', 'VNM', 'USA', 'TUR', 'WLD', 'BRA', 'IND', 'AFRIC',
]);

export function createRibbonScene({ data, onSelectCountry }) {
  const group = new THREE.Group();
  const years = data.meta.years; // 51 years
  const byCode = new Map(data.countries.map((c) => [c.code, c]));
  const ribbonCodes = data.curated.ribbon_codes;
  const nRibbons = ribbonCodes.length;

  const xForIdx = (i) => -X_SPAN / 2 + (i / (years.length - 1)) * X_SPAN;
  const zOffset = -((nRibbons - 1) * Z_SPACING) / 2;

  // 1. Architectural Floor & Back Grid
  const gridGroup = new THREE.Group();
  group.add(gridGroup);

  const floorWidth = X_SPAN + 1.2;
  const floorDepth = nRibbons * Z_SPACING + 1.0;
  const floorGeo = new THREE.PlaneGeometry(floorWidth, floorDepth);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({
    color: THEME_CONFIG.dark.gridMinor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.005;
  gridGroup.add(floorMesh);

  // Decade lines across floor + Y-axis horizontal lines on back wall
  const gridLinePos = [];
  const zMin = -floorDepth / 2;
  const zMax = floorDepth / 2;
  const xMin = -X_SPAN / 2;
  const xMax = X_SPAN / 2;

  const decadeYears = [1971, 1980, 1990, 2000, 2010, 2021];
  for (const yr of decadeYears) {
    const idx = yr - 1971;
    const x = xForIdx(idx);
    gridLinePos.push(x, 0, zMin, x, 0, zMax);
    gridLinePos.push(x, 0, zMin, x, 55 * Y_SCALE, zMin);

    const lbl = makeCssLabel(String(yr), 'css2d-label axis');
    lbl.position.set(x, 0.04, zMax + 0.16);
    gridGroup.add(lbl);
  }

  for (const pct of [0, 20, 40]) {
    const y = pct * Y_SCALE;
    gridLinePos.push(xMin, y, zMin, xMax, y, zMin);
    const lbl = makeCssLabel(pctLabel(pct), 'css2d-label axis');
    lbl.position.set(xMin - 0.55, y, zMin);
    gridGroup.add(lbl);
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLinePos, 3));
  const gridMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.gridMajor,
    transparent: true,
    opacity: 0.55,
  });
  gridGroup.add(new THREE.LineSegments(gridGeo, gridMat));

  // 2. Year Cursor Plane (slides along X with active year)
  const cursorPlaneGeo = new THREE.PlaneGeometry(floorDepth, 56 * Y_SCALE);
  cursorPlaneGeo.rotateY(Math.PI / 2);
  const cursorPlaneMat = new THREE.MeshBasicMaterial({
    color: 0xe04f6d,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cursorPlane = new THREE.Mesh(cursorPlaneGeo, cursorPlaneMat);
  cursorPlane.position.y = (56 * Y_SCALE) / 2;
  group.add(cursorPlane);

  const cursorBorderPos = new Float32Array([
    0, 0, zMin, 0, 56 * Y_SCALE, zMin,
    0, 56 * Y_SCALE, zMin, 0, 56 * Y_SCALE, zMax,
    0, 56 * Y_SCALE, zMax, 0, 0, zMax,
  ]);
  const cursorBorderGeo = new THREE.BufferGeometry();
  cursorBorderGeo.setAttribute('position', new THREE.BufferAttribute(cursorBorderPos, 3));
  const cursorBorderMat = new THREE.LineBasicMaterial({ color: 0xe04f6d, transparent: true, opacity: 0.7 });
  const cursorBorder = new THREE.LineSegments(cursorBorderGeo, cursorBorderMat);
  cursorPlane.add(cursorBorder);
  // Adjust border local space because cursorPlane was rotated Y by 90 deg
  cursorBorder.rotation.y = -Math.PI / 2;
  cursorBorder.position.y = -(56 * Y_SCALE) / 2;

  // 3. Build 16 Ribbons (extruded translucent wall + ridge line + cursor node + label)
  const ribbonEntries = [];
  const raycastMeshes = [];
  const dotGeo = new THREE.SphereGeometry(0.085, 16, 12);

  ribbonCodes.forEach((code, idx) => {
    const entity = byCode.get(code) || data.aggregates[code];
    if (!entity) return;

    const z = zOffset + idx * Z_SPACING;
    const isHero = code === 'CHN' || code === 'TUR' || code === 'WLD' || code === 'NOR';
    const baseHex = RIBBON_COLORS[code] || '#4ea3e8';

    // Wall BufferGeometry (pairs of vertices: bottom y=0, top y=val)
    const nPts = years.length;
    const positions = new Float32Array(nPts * 2 * 3);
    const indices = [];
    for (let i = 0; i < nPts - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    wallGeo.setIndex(indices);

    const wallMat = new THREE.MeshBasicMaterial({
      color: baseHex,
      transparent: true,
      opacity: isHero ? 0.44 : 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.userData = { ribbonIdx: idx };
    group.add(wallMesh);
    raycastMeshes.push(wallMesh);

    // Top ridge line
    const linePositions = new Float32Array(nPts * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: baseHex,
      transparent: true,
      opacity: isHero ? 1.0 : 0.85,
    });
    const ridgeLine = new THREE.Line(lineGeo, lineMat);
    group.add(ridgeLine);

    // Cursor intersection sphere
    const dotMat = new THREE.MeshBasicMaterial({ color: baseHex });
    const dotMesh = new THREE.Mesh(dotGeo, dotMat);
    group.add(dotMesh);

    // End label at 2021 side (shown for well-spaced key ribbons to prevent overlap)
    let endLabel = null;
    if (LABELED_RIBBONS.has(code)) {
      const lblClass = isHero ? 'css2d-label hero' : 'css2d-label axis-row';
      endLabel = makeCssLabel(entity.name, lblClass);
      group.add(endLabel);
    }

    ribbonEntries.push({
      code,
      entity,
      z,
      isHero,
      baseHex,
      wallGeo,
      wallMat,
      lineGeo,
      lineMat,
      dotMesh,
      dotMat,
      endLabel,
    });
  });

  let activeYearIdx = 50;
  let activeMetric = 'tfc';
  let currentTheme = 'dark';
  let isActive = false;

  function rebuildGeometries() {
    for (const entry of ribbonEntries) {
      const series = activeMetric === 'tfec' ? entry.entity.tfec_series : entry.entity.tfc_series;
      const wallPos = entry.wallGeo.attributes.position.array;
      const linePos = entry.lineGeo.attributes.position.array;

      let lastValidY = 0;
      let startIdx = 0;
      for (let i = 0; i < years.length; i++) {
        if (series[i] !== null && series[i] !== undefined) {
          startIdx = i;
          lastValidY = series[i] * Y_SCALE;
          break;
        }
      }

      for (let i = 0; i < years.length; i++) {
        const x = xForIdx(i);
        const raw = series[i];
        const y = raw !== null && raw !== undefined ? raw * Y_SCALE : (i < startIdx ? lastValidY : 0);
        if (raw !== null && raw !== undefined) lastValidY = y;

        // Bottom vertex
        wallPos[i * 6 + 0] = x;
        wallPos[i * 6 + 1] = 0;
        wallPos[i * 6 + 2] = entry.z;
        // Top vertex
        wallPos[i * 6 + 3] = x;
        wallPos[i * 6 + 4] = y;
        wallPos[i * 6 + 5] = entry.z;

        linePos[i * 3 + 0] = x;
        linePos[i * 3 + 1] = y + 0.012;
        linePos[i * 3 + 2] = entry.z;
      }

      entry.wallGeo.attributes.position.needsUpdate = true;
      entry.wallGeo.computeBoundingSphere();
      entry.lineGeo.attributes.position.needsUpdate = true;
      entry.lineGeo.computeBoundingSphere();

      // Ensure World line stands out sharply in both dark and light modes
      if (entry.code === 'WLD') {
        const wc = THEME_CONFIG[currentTheme].worldLine;
        entry.wallMat.color.setHex(wc);
        entry.lineMat.color.setHex(wc);
        entry.dotMat.color.setHex(wc);
      }
    }
    updateYearCursor();
  }

  function updateYearCursor() {
    const x = xForIdx(activeYearIdx);
    cursorPlane.position.x = x;

    for (const entry of ribbonEntries) {
      const series = activeMetric === 'tfec' ? entry.entity.tfec_series : entry.entity.tfc_series;
      const val = series[activeYearIdx];
      if (val === null || val === undefined) {
        entry.dotMesh.visible = false;
        if (entry.endLabel) entry.endLabel.element.textContent = `${entry.entity.name} —`;
      } else {
        entry.dotMesh.visible = true;
        const y = val * Y_SCALE;
        entry.dotMesh.position.set(x, y + 0.015, entry.z);
        if (entry.endLabel) entry.endLabel.element.textContent = `${entry.entity.name} ${fmtPct(val, 1)}`;
      }
      if (entry.endLabel) {
        const valEnd = series[years.length - 1] ?? 0;
        entry.endLabel.position.set(X_SPAN / 2 + 0.35, valEnd * Y_SCALE + 0.06, entry.z);
      }
    }
  }

  rebuildGeometries();

  return {
    group,
    getCameraDefaults() {
      return {
        position: new THREE.Vector3(1.9, 7.0, 16.2),
        target: new THREE.Vector3(1.5, 1.1, 0.4),
      };
    },
    setState({ yearIdx, metric }) {
      let needRebuild = false;
      let needCursor = false;
      if (metric !== undefined && metric !== activeMetric) {
        activeMetric = metric;
        needRebuild = true;
      }
      if (yearIdx !== undefined && yearIdx !== activeYearIdx) {
        activeYearIdx = yearIdx;
        needCursor = true;
      }
      if (needRebuild) rebuildGeometries();
      else if (needCursor) updateYearCursor();
    },
    setTheme(themeName) {
      currentTheme = themeName;
      const cfg = THEME_CONFIG[themeName];
      floorMat.color.setHex(cfg.gridMinor);
      gridMat.color.setHex(cfg.gridMajor);
      const wld = ribbonEntries.find((r) => r.code === 'WLD');
      if (wld) {
        wld.wallMat.color.setHex(cfg.worldLine);
        wld.lineMat.color.setHex(cfg.worldLine);
        wld.dotMat.color.setHex(cfg.worldLine);
      }
    },
    mount() {
      isActive = true;
      group.visible = true;
      setGroupLabelsVisible(group, true);
    },
    unmount() {
      isActive = false;
      group.visible = false;
      setGroupLabelsVisible(group, false);
    },
    update() {
      if (!isActive) return;
    },
    raycast(raycaster) {
      const hits = raycaster.intersectObjects(raycastMeshes, false);
      if (!hits.length) return null;
      const rIdx = hits[0].object.userData.ribbonIdx;
      const entry = ribbonEntries[rIdx];
      if (!entry) return null;
      const series = activeMetric === 'tfec' ? entry.entity.tfec_series : entry.entity.tfc_series;
      const val = series[activeYearIdx];
      return {
        country: entry.entity.iso3 ? entry.entity : null,
        tooltip: {
          title: entry.entity.name,
          sub: `${1971 + activeYearIdx} · ${t('50 yıllık seri', '50-year series')}`,
          rows: [
            [activeMetric === 'tfec' ? t('TFEC Oranı', 'TFEC rate') : t('TFC Oranı', 'TFC rate'), val === null ? t('Veri yok', 'No data') : fmtPct(val, 1)],
            [t('2021 değeri', '2021 value'), fmtPct(activeMetric === 'tfec' ? entry.entity.tfec_2021 : entry.entity.tfc_2021, 1)],
            [t('2000–21 Değişim', '2000–21 change'), fmtPoints(entry.entity.chg_2000_2021, 1)],
          ],
        },
      };
    },
    handleClick(hit) {
      if (hit?.country && onSelectCountry) {
        onSelectCountry(hit.country.iso3);
      }
    },
  };
}
