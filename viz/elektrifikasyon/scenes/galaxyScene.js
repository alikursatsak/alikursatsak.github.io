import * as THREE from 'three';
import {
  THEME_CONFIG,
  MACRO_GROUP_COLORS,
  makeCssLabel,
  setGroupLabelsVisible,
  fmtPct,
  fmtSigned,
  fmtTr,
  fmtPoints,
  pctLabel,
} from './utils.js';
import { t, groupLabel } from './i18n.js';

const X_MIN = -5.5;
const X_MAX = 5.5;
const Y_MIN = -3.1;
const Y_MAX = 3.1;
const Z_MIN = -3.8;
const Z_MAX = 3.8;

const LANDMARK_ISOS = new Set([
  'CHN', 'USA', 'NOR', 'ISL', 'TUR', 'JPN', 'DEU', 'NGA', 'TTO', 'BHR', 'TJK', 'VEN',
]);

export function createGalaxyScene({ data, onSelectCountry }) {
  const group = new THREE.Group();
  const countries = data.countries.filter((c) => c.chg_2000_2021 !== null);
  const wld = data.aggregates.WLD;

  const mapX = (pct) => X_MIN + (Math.max(0, Math.min(56, pct ?? 0)) / 56) * (X_MAX - X_MIN);
  const mapY = (chg) => (Math.max(-26, Math.min(26, chg ?? 0)) / 26) * Y_MAX;
  const mapZ = (c, zMode) => {
    if (zMode === 'ind') {
      const v = c.sectors_2021?.ind ?? 0;
      return Z_MIN + (Math.max(0, Math.min(100, v)) / 100) * (Z_MAX - Z_MIN);
    }
    if (zMode === 'buildings') {
      const v = c.sectors_2021?.buildings ?? 0;
      return Z_MIN + (Math.max(0, Math.min(100, v)) / 100) * (Z_MAX - Z_MIN);
    }
    // Default: TFEC - TFC denominator gap (0..25 pp)
    const v = c.tfec_gap_2021 ?? 0;
    return Z_MIN + (Math.max(0, Math.min(25, v)) / 25) * (Z_MAX - Z_MIN);
  };

  // 1. Horizontal y=0 Plane & Coordinate Box Grid
  const planeGeo = new THREE.PlaneGeometry(X_MAX - X_MIN, Z_MAX - Z_MIN);
  planeGeo.rotateX(-Math.PI / 2);
  const planeMat = new THREE.MeshBasicMaterial({
    color: THEME_CONFIG.dark.gridMinor,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zeroPlane = new THREE.Mesh(planeGeo, planeMat);
  group.add(zeroPlane);

  const boxPos = [];
  for (let pct = 0; pct <= 50; pct += 10) {
    const x = mapX(pct);
    boxPos.push(x, 0, Z_MIN, x, 0, Z_MAX);
    const lbl = makeCssLabel(pctLabel(pct), 'css2d-label axis');
    lbl.position.set(x, -0.22, Z_MAX + 0.35);
    group.add(lbl);
  }
  for (let i = 0; i <= 4; i++) {
    const z = Z_MIN + (i / 4) * (Z_MAX - Z_MIN);
    boxPos.push(X_MIN, 0, z, X_MAX, 0, z);
  }
  // Vertical Y frame posts
  for (const [cx, cz] of [[X_MIN, Z_MIN], [X_MAX, Z_MIN], [X_MIN, Z_MAX]]) {
    boxPos.push(cx, Y_MIN, cz, cx, Y_MAX, cz);
  }
  for (const chg of [-20, 0, 20]) {
    const y = mapY(chg);
    boxPos.push(X_MIN, y, Z_MIN, X_MAX, y, Z_MIN);
    const lbl = makeCssLabel(`${chg > 0 ? '+' : chg < 0 ? '−' : ''}${Math.abs(chg)} ${t('p', 'pts')}`, 'css2d-label axis');
    lbl.position.set(X_MIN - 0.58, y, Z_MIN);
    group.add(lbl);
  }

  const boxGeo = new THREE.BufferGeometry();
  boxGeo.setAttribute('position', new THREE.Float32BufferAttribute(boxPos, 3));
  const boxMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.gridMajor,
    transparent: true,
    opacity: 0.55,
  });
  group.add(new THREE.LineSegments(boxGeo, boxMat));

  // Axis Title Labels
  const xAxisLbl = makeCssLabel(t('2021 Oranı (%) →', '2021 rate (%) →'), 'css2d-label axis');
  xAxisLbl.position.set(0, -0.48, Z_MAX + 0.55);
  group.add(xAxisLbl);

  const zAxisLbl = makeCssLabel(t('Payda Farkı (TFEC−TFC) →', 'Denominator gap (TFEC−TFC) →'), 'css2d-label axis');
  zAxisLbl.position.set(X_MAX + 0.2, -0.35, 1.2);
  group.add(zAxisLbl);

  const yAxisLbl = makeCssLabel(t('2000–21 Değişim (puan)', '2000–21 change (pts)'), 'css2d-label axis');
  yAxisLbl.position.set(X_MIN - 0.35, Y_MAX + 0.08, Z_MIN);
  group.add(yAxisLbl);

  // 2. World Benchmark Translucent Planes
  const wldXPlaneGeo = new THREE.PlaneGeometry(Z_MAX - Z_MIN, Y_MAX - Y_MIN);
  wldXPlaneGeo.rotateY(Math.PI / 2);
  const wldPlaneMat = new THREE.MeshBasicMaterial({
    color: 0xe04f6d,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wldXPlane = new THREE.Mesh(wldXPlaneGeo, wldPlaneMat);
  wldXPlane.position.set(mapX(wld.tfc_2021), 0, 0);
  group.add(wldXPlane);

  const wldYPlaneGeo = new THREE.PlaneGeometry(X_MAX - X_MIN, Z_MAX - Z_MIN);
  wldYPlaneGeo.rotateX(-Math.PI / 2);
  const wldYPlaneMat = new THREE.MeshBasicMaterial({
    color: 0x4ea3e8,
    transparent: true,
    opacity: 0.07,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wldYPlane = new THREE.Mesh(wldYPlaneGeo, wldYPlaneMat);
  wldYPlane.position.set(0, mapY(wld.chg_2000_2021), 0);
  group.add(wldYPlane);

  // 3. Spheres + Vertical Drop-Stems + Landmark Labels
  const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
  const raycastMeshes = [];
  const entries = [];
  const stemPositions = new Float32Array(countries.length * 2 * 3);

  countries.forEach((c, idx) => {
    const colorHex = MACRO_GROUP_COLORS[c.macro_group] || '#9e958d';
    const radius = 0.085 + 0.095 * Math.cbrt(Math.max(0.02, c.tfc_ej_2021 || 0.05));
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.14,
    });
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.scale.setScalar(radius);
    mesh.userData = { idx };
    group.add(mesh);
    raycastMeshes.push(mesh);

    let labelObj = null;
    if (LANDMARK_ISOS.has(c.iso3)) {
      const txt = c.iso3 === 'VEN' ? 'Venezuela*' : c.name;
      labelObj = makeCssLabel(txt, c.iso3 === 'TUR' ? 'css2d-label hero' : 'css2d-label');
      group.add(labelObj);
    }

    entries.push({
      country: c,
      radius,
      mesh,
      mat,
      labelObj,
      currentPos: new THREE.Vector3(),
      targetPos: new THREE.Vector3(),
    });
  });

  const stemsGeo = new THREE.BufferGeometry();
  stemsGeo.setAttribute('position', new THREE.BufferAttribute(stemPositions, 3));
  const stemsMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.gridMajor,
    transparent: true,
    opacity: 0.42,
  });
  const stemsLine = new THREE.LineSegments(stemsGeo, stemsMat);
  group.add(stemsLine);

  // Selected Country Halo Ring
  const haloMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.11, 12, 32),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  group.add(haloMesh);

  let activeMetric = 'tfc';
  let activeZMode = 'gap';
  let activeSelectedIso = 'TUR';
  let isActive = false;

  function recomputeTargets(instant = false) {
    wldXPlane.position.x = mapX(activeMetric === 'tfec' ? wld.tfec_2021 : wld.tfc_2021);
    if (activeZMode === 'ind') zAxisLbl.element.textContent = t('Sanayi Elektrifikasyonu (%) →', 'Industry electrification (%) →');
    else if (activeZMode === 'buildings') zAxisLbl.element.textContent = t('Binalar Elektrifikasyonu (%) →', 'Buildings electrification (%) →');
    else zAxisLbl.element.textContent = t('Payda Farkı (TFEC−TFC) →', 'Denominator gap (TFEC−TFC) →');

    entries.forEach((e) => {
      const xVal = activeMetric === 'tfec' ? e.country.tfec_2021 : e.country.tfc_2021;
      const x = mapX(xVal);
      const y = mapY(e.country.chg_2000_2021);
      const z = mapZ(e.country, activeZMode);
      e.targetPos.set(x, y, z);
      if (instant) e.currentPos.copy(e.targetPos);
    });
  }

  function applyPositions() {
    let selEntry = null;
    entries.forEach((e, idx) => {
      e.currentPos.lerp(e.targetPos, 0.16);
      e.mesh.position.copy(e.currentPos);

      stemPositions[idx * 6 + 0] = e.currentPos.x;
      stemPositions[idx * 6 + 1] = 0;
      stemPositions[idx * 6 + 2] = e.currentPos.z;
      stemPositions[idx * 6 + 3] = e.currentPos.x;
      stemPositions[idx * 6 + 4] = e.currentPos.y;
      stemPositions[idx * 6 + 5] = e.currentPos.z;

      if (e.labelObj) {
        e.labelObj.position.set(
          e.currentPos.x,
          e.currentPos.y + e.radius + 0.18,
          e.currentPos.z
        );
      }
      if (e.country.iso3 === activeSelectedIso) {
        selEntry = e;
      }
    });
    stemsGeo.attributes.position.needsUpdate = true;

    if (selEntry) {
      haloMesh.visible = true;
      haloMesh.position.copy(selEntry.currentPos);
      haloMesh.scale.setScalar(selEntry.radius);
    } else {
      haloMesh.visible = false;
    }
  }

  recomputeTargets(true);
  applyPositions();

  return {
    group,
    getCameraDefaults() {
      return {
        position: new THREE.Vector3(6.8, 5.4, 12.2),
        target: new THREE.Vector3(2.2, 0.0, 0.0),
      };
    },
    setState({ metric, zMode, selectedIso }) {
      let dirty = false;
      if (metric !== undefined && metric !== activeMetric) {
        activeMetric = metric;
        dirty = true;
      }
      if (zMode !== undefined && zMode !== activeZMode) {
        activeZMode = zMode;
        dirty = true;
      }
      if (selectedIso !== undefined) {
        activeSelectedIso = selectedIso;
      }
      if (dirty) recomputeTargets(false);
    },
    setTheme(themeName) {
      const cfg = THEME_CONFIG[themeName];
      planeMat.color.setHex(cfg.gridMinor);
      boxMat.color.setHex(cfg.gridMajor);
      stemsMat.color.setHex(cfg.gridMajor);
      haloMesh.material.color.setHex(cfg.turHighlight);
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
    update(dt, elapsed) {
      if (!isActive) return;
      applyPositions();
      haloMesh.rotation.x = elapsed * 1.4;
      haloMesh.rotation.y = elapsed * 1.1;
    },
    raycast(raycaster) {
      const hits = raycaster.intersectObjects(raycastMeshes, false);
      if (!hits.length) return null;
      const e = entries[hits[0].object.userData.idx];
      if (!e) return null;
      const c = e.country;
      const zLabel =
        activeZMode === 'ind'
          ? [t('2021 Sanayi', '2021 industry'), fmtPct(c.sectors_2021?.ind, 1)]
          : activeZMode === 'buildings'
            ? [t('2021 Binalar', '2021 buildings'), fmtPct(c.sectors_2021?.buildings, 1)]
            : [t('Payda farkı', 'Denominator gap'), fmtPoints(c.tfec_gap_2021, 1)];
      return {
        country: c,
        tooltip: {
          title: c.name,
          sub: `${groupLabel(c.macro_group)} · 2021`,
          rows: [
            [activeMetric === 'tfec' ? t('TFEC Oranı', 'TFEC rate') : t('TFC Oranı', 'TFC rate'), fmtPct(activeMetric === 'tfec' ? c.tfec_2021 : c.tfc_2021, 1)],
            [t('2000–21 Değişim', '2000–21 change'), fmtPoints(c.chg_2000_2021, 1)],
            zLabel,
            [t('2021 TFC hacmi', '2021 TFC volume'), `${fmtTr(c.tfc_ej_2021, 2)} EJ`],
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
