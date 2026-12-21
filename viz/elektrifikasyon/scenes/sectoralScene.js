import * as THREE from 'three';
import {
  THEME_CONFIG,
  SECTOR_DEFS,
  makeCssLabel,
  setGroupLabelsVisible,
  fmtPct,
  pctLabel,
} from './utils.js';
import { t } from './i18n.js';

const X_SPACING = 1.38;
const Z_SPACING = 0.88;
const Y_SCALE = 0.044; // 100% -> 4.4 units

export function createSectoralScene({ data, onSelectCountry }) {
  const group = new THREE.Group();
  const byCode = new Map(data.countries.map((c) => [c.code, c]));
  const codes = data.curated.sectoral_codes;
  const wldSectors = data.aggregates.WLD.sectors_2021;

  const nRows = codes.length;
  const nCols = SECTOR_DEFS.length;
  const xOrigin = -((nCols - 1) * X_SPACING) / 2;
  const zOrigin = -((nRows - 1) * Z_SPACING) / 2;

  // 1. Plinth Base & Horizontal Sector Tracks
  const plinthW = nCols * X_SPACING + 1.2;
  const plinthD = nRows * Z_SPACING + 0.8;
  const plinthGeo = new THREE.BoxGeometry(plinthW, 0.14, plinthD);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: THEME_CONFIG.dark.gridMinor,
    roughness: 0.9,
    metalness: 0.05,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = -0.07;
  group.add(plinthMesh);

  // Highlight strips for Türkiye and Dünya
  const highlightStrips = [];
  codes.forEach((code, rIdx) => {
    if (code !== 'TUR' && code !== 'WLD') return;
    const z = zOrigin + rIdx * Z_SPACING;
    const stripGeo = new THREE.PlaneGeometry(plinthW - 0.3, Z_SPACING * 0.84);
    stripGeo.rotateX(-Math.PI / 2);
    const stripMat = new THREE.MeshBasicMaterial({
      color: code === 'TUR' ? 0xf59e0b : 0xffffff,
      transparent: true,
      opacity: code === 'TUR' ? 0.22 : 0.14,
    });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(0, 0.004, z);
    strip.userData = { code };
    group.add(strip);
    highlightStrips.push(strip);
  });

  // Back wall reference grid (0%, 25%, 50%, 75%, 100%)
  const gridPos = [];
  const zBack = zOrigin - Z_SPACING * 0.65;
  const xLeft = xOrigin - X_SPACING * 0.65;
  const xRight = xOrigin + (nCols - 1) * X_SPACING + X_SPACING * 0.65;
  for (const pct of [0, 25, 50, 75, 100]) {
    const y = pct * Y_SCALE;
    gridPos.push(xLeft, y, zBack, xRight, y, zBack);
    const lbl = makeCssLabel(pctLabel(pct), 'css2d-label axis');
    lbl.position.set(xRight + 0.42, y, zBack);
    group.add(lbl);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPos, 3));
  const gridMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.gridMajor,
    transparent: true,
    opacity: 0.55,
  });
  group.add(new THREE.LineSegments(gridGeo, gridMat));

  // Column Labels (Sectors)
  SECTOR_DEFS.forEach((sec, cIdx) => {
    const x = xOrigin + cIdx * X_SPACING;
    const lbl = makeCssLabel(sec.short, 'css2d-label axis');
    lbl.position.set(x, 0.08, zOrigin + (nRows - 1) * Z_SPACING + 0.62);
    group.add(lbl);
  });

  // 2. Build 14 × 6 3D Towers
  const towerGeo = new THREE.BoxGeometry(0.68, 1.0, 0.44);
  towerGeo.translate(0, 0.5, 0);

  const capGeo = new THREE.BoxGeometry(0.70, 0.035, 0.46);
  const raycastMeshes = [];
  const rowLabels = [];

  codes.forEach((code, rIdx) => {
    const entity = byCode.get(code) || data.aggregates[code];
    if (!entity) return;
    const z = zOrigin + rIdx * Z_SPACING;
    const isHero = code === 'TUR' || code === 'WLD' || code === 'CHN';

    const rowLbl = makeCssLabel(
      entity.name,
      isHero ? 'css2d-label hero' : 'css2d-label axis-row'
    );
    rowLbl.position.set(xLeft - 0.62, 0.08, z);
    group.add(rowLbl);
    rowLabels.push(rowLbl);

    SECTOR_DEFS.forEach((sec, cIdx) => {
      const x = xOrigin + cIdx * X_SPACING;
      const val = entity.sectors_2021 ? entity.sectors_2021[sec.key] : null;
      const h = val !== null && val !== undefined ? Math.max(0.03, val * Y_SCALE) : 0.02;

      const mat = new THREE.MeshStandardMaterial({
        color: val === null ? 0x5c534b : sec.color,
        roughness: 0.35,
        metalness: 0.14,
        transparent: val === null,
        opacity: val === null ? 0.35 : 0.96,
      });

      const tower = new THREE.Mesh(towerGeo, mat);
      tower.position.set(x, 0, z);
      tower.scale.set(1, h, 1);
      tower.userData = { entity, sec, val };
      group.add(tower);
      raycastMeshes.push(tower);

      if (val !== null && val > 0) {
        const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(x, h + 0.018, z);
        group.add(cap);
      }
    });
  });

  let isActive = false;

  return {
    group,
    getCameraDefaults() {
      return {
        position: new THREE.Vector3(10.8, 8.8, 13.8),
        target: new THREE.Vector3(2.1, 0.8, -0.3),
      };
    },
    setState() {},
    setTheme(themeName) {
      const cfg = THEME_CONFIG[themeName];
      plinthMat.color.setHex(cfg.gridMinor);
      gridMat.color.setHex(cfg.gridMajor);
      for (const s of highlightStrips) {
        if (s.userData.code === 'WLD') {
          s.material.color.setHex(cfg.worldLine);
        } else if (s.userData.code === 'TUR') {
          s.material.color.setHex(cfg.turHighlight);
        }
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
      const { entity, sec, val } = hits[0].object.userData;
      const wldVal = wldSectors ? wldSectors[sec.key] : null;
      return {
        country: entity.iso3 ? entity : null,
        tooltip: {
          title: `${entity.name} · ${sec.label}`,
          sub: t('2021 sektörel elektrifikasyon', '2021 sectoral electrification'),
          rows: [
            [t('Sektör oranı', 'Sector rate'), val === null ? t('Veri yok', 'No data') : fmtPct(val, 1)],
            [t('Dünya ortalaması', 'World average'), wldVal === null ? '—' : fmtPct(wldVal, 1)],
            [t('Ülke genel TFC', 'Country overall TFC'), fmtPct(entity.tfc_2021, 1)],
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
