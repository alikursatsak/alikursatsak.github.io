import * as THREE from 'three';
import {
  THEME_CONFIG,
  latLonToVec3,
  rateToColor,
  makeCssLabel,
  setGroupLabelsVisible,
  getCountryMetricAtYear,
  fmtPct,
  fmtPoints,
} from './utils.js';
import { t } from './i18n.js';

const GLOBE_RADIUS = 2.4;
const UP_VEC = new THREE.Vector3(0, 1, 0);
const ANCHOR_ISOS = new Set([
  'TUR', 'CHN', 'USA', 'NOR', 'ISL', 'JPN', 'DEU', 'IND', 'BRA', 'NGA', 'VNM', 'AUS', 'ZAF',
]);

export function createGlobeScene({ data, coastlines, onSelectCountry }) {
  const group = new THREE.Group();
  const countries = data.countries;
  const count = countries.length;

  // 1. Earth sphere
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: THEME_CONFIG.dark.globeSurface,
    roughness: 0.88,
    metalness: 0.08,
  });
  const globeMesh = new THREE.Mesh(sphereGeo, sphereMat);
  group.add(globeMesh);

  // 2. Atmospheric Fresnel rim
  const rimMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(THEME_CONFIG.dark.globeRim) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float alpha = pow(rim, 3.2) * 0.48;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
  const rimMesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.018, 48, 36), rimMat);
  group.add(rimMesh);

  // 3. Subtle Lat/Lon Graticule
  const gratPositions = [];
  for (let lat = -60; lat <= 60; lat += 30) {
    for (let lon = -180; lon < 180; lon += 6) {
      const a = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.004);
      const b = latLonToVec3(lat, lon + 6, GLOBE_RADIUS + 0.004);
      gratPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  for (let lon = -180; lon < 180; lon += 30) {
    for (let lat = -84; lat < 84; lat += 6) {
      const a = latLonToVec3(lat, lon, GLOBE_RADIUS + 0.004);
      const b = latLonToVec3(lat + 6, lon, GLOBE_RADIUS + 0.004);
      gratPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const gratGeo = new THREE.BufferGeometry();
  gratGeo.setAttribute('position', new THREE.Float32BufferAttribute(gratPositions, 3));
  const gratMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.graticule,
    transparent: true,
    opacity: 0.45,
  });
  group.add(new THREE.LineSegments(gratGeo, gratMat));

  // 4. World Coastlines (broken at antimeridian jumps)
  const coastPositions = [];
  for (const ring of coastlines.lines || []) {
    for (let i = 0; i < ring.length - 1; i++) {
      const [lon1, lat1] = ring[i];
      const [lon2, lat2] = ring[i + 1];
      if (Math.abs(lon2 - lon1) > 180) continue;
      const a = latLonToVec3(lat1, lon1, GLOBE_RADIUS + 0.008);
      const b = latLonToVec3(lat2, lon2, GLOBE_RADIUS + 0.008);
      coastPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const coastGeo = new THREE.BufferGeometry();
  coastGeo.setAttribute('position', new THREE.Float32BufferAttribute(coastPositions, 3));
  const coastMat = new THREE.LineBasicMaterial({
    color: THEME_CONFIG.dark.coastline,
    transparent: true,
    opacity: 0.78,
  });
  group.add(new THREE.LineSegments(coastGeo, coastMat));

  // 5. Country Spires (InstancedMesh + Hit Proxy InstancedMesh)
  const spireGeo = new THREE.CylinderGeometry(0.75, 1.0, 1.0, 12);
  spireGeo.translate(0, 0.5, 0);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.15,
  });
  const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, count);
  spireInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(spireInst);

  const hitGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 8);
  hitGeo.translate(0, 0.5, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitInst = new THREE.InstancedMesh(hitGeo, hitMat, count);
  hitInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(hitInst);

  // Selected Country Pulsing Beacon Ring
  const beaconGeo = new THREE.RingGeometry(0.055, 0.088, 32);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  group.add(beaconMesh);

  // Precompute surface positions & orientations + selective CSS2D labels
  const countryMeta = countries.map((c) => {
    const pos = latLonToVec3(c.lat, c.lon, GLOBE_RADIUS + 0.005);
    const normal = pos.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, normal);
    const radius = 0.017 + 0.012 * Math.cbrt(Math.max(0.01, c.tfc_ej_2021 || 0.05));

    let labelObj = null;
    if (ANCHOR_ISOS.has(c.iso3)) {
      labelObj = makeCssLabel(c.name, c.iso3 === 'TUR' ? 'css2d-label hero' : 'css2d-label');
      group.add(labelObj);
    }

    return {
      country: c,
      pos,
      normal,
      quat,
      radius,
      currentH: 0.04,
      targetH: 0.04,
      labelObj,
    };
  });

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const hitScale = new THREE.Vector3();
  let activeYearIdx = 50;
  let activeMetric = 'tfc';
  let activeSelectedIso = 'TUR';
  let isActive = false;

  function recomputeTargets() {
    for (let i = 0; i < count; i++) {
      const m = countryMeta[i];
      const val = getCountryMetricAtYear(m.country, activeYearIdx, activeMetric);
      if (val === null) {
        m.targetH = 0.008;
        tmpColor.setHex(0x554d46);
      } else {
        m.targetH = 0.03 + Math.min(val, 62) * 0.015;
        rateToColor(val, tmpColor);
      }
      if (m.country.iso3 === activeSelectedIso) {
        tmpColor.lerp(new THREE.Color('#ffffff'), 0.25);
      }
      spireInst.setColorAt(i, tmpColor);
      if (m.labelObj) {
        const valStr = val === null ? '—' : fmtPct(val, 1);
        m.labelObj.element.textContent = `${m.country.name} ${valStr}`;
      }
    }
    if (spireInst.instanceColor) spireInst.instanceColor.needsUpdate = true;
    updateBeaconPosition();
  }

  function updateBeaconPosition() {
    const m = countryMeta.find((item) => item.country.iso3 === activeSelectedIso);
    if (!m) return;
    beaconMesh.position.copy(m.normal).multiplyScalar(GLOBE_RADIUS + 0.016);
    const qRing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), m.normal);
    beaconMesh.quaternion.copy(qRing);
  }

  function applyMatrices(instant = false) {
    for (let i = 0; i < count; i++) {
      const m = countryMeta[i];
      m.currentH = instant ? m.targetH : THREE.MathUtils.lerp(m.currentH, m.targetH, 0.16);
      dummy.position.copy(m.pos);
      dummy.quaternion.copy(m.quat);
      dummy.scale.set(m.radius, m.currentH, m.radius);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);

      // Hit proxy slightly taller & thicker for effortless hover/click
      hitScale.set(Math.max(m.radius * 1.9, 0.042), Math.max(m.currentH, 0.14), Math.max(m.radius * 1.9, 0.042));
      dummy.scale.copy(hitScale);
      dummy.updateMatrix();
      hitInst.setMatrixAt(i, dummy.matrix);

      if (m.labelObj) {
        m.labelObj.position.copy(m.normal).multiplyScalar(GLOBE_RADIUS + m.currentH + 0.13);
      }
    }
    spireInst.instanceMatrix.needsUpdate = true;
    hitInst.instanceMatrix.needsUpdate = true;
  }

  recomputeTargets();
  applyMatrices(true);

  const camDir = new THREE.Vector3();
  const labelWorldPos = new THREE.Vector3();
  const labelScreenPos = new THREE.Vector3();

  return {
    group,
    getCameraDefaults() {
      const focus = latLonToVec3(26, 38, 7.8);
      return {
        position: focus,
        target: new THREE.Vector3(0.65, -0.1, -0.35),
      };
    },
    focusCountry(iso3, cameraController) {
      const m = countryMeta.find((item) => item.country.iso3 === iso3);
      if (!m) return;
      const worldNormal = m.normal.clone().applyQuaternion(group.quaternion);
      const targetCamPos = worldNormal.multiplyScalar(7.4);
      targetCamPos.y = Math.max(-4.5, Math.min(4.8, targetCamPos.y + 0.55));
      targetCamPos.normalize().multiplyScalar(7.4);
      cameraController.tweenTo(targetCamPos, new THREE.Vector3(0.55, -0.05, 0));
    },
    setState({ yearIdx, metric, selectedIso }) {
      let dirty = false;
      if (yearIdx !== undefined && yearIdx !== activeYearIdx) {
        activeYearIdx = yearIdx;
        dirty = true;
      }
      if (metric !== undefined && metric !== activeMetric) {
        activeMetric = metric;
        dirty = true;
      }
      if (selectedIso !== undefined && selectedIso !== activeSelectedIso) {
        activeSelectedIso = selectedIso;
        dirty = true;
      }
      if (dirty) recomputeTargets();
    },
    setTheme(themeName) {
      const cfg = THEME_CONFIG[themeName];
      sphereMat.color.setHex(cfg.globeSurface);
      rimMat.uniforms.uColor.value.setHex(cfg.globeRim);
      rimMat.blending = themeName === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending;
      coastMat.color.setHex(cfg.coastline);
      gratMat.color.setHex(cfg.graticule);
      beaconMat.color.setHex(cfg.turHighlight);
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
    update(dt, elapsed, camera, autoRotate) {
      if (!isActive) return;
      applyMatrices(false);

      // Gentle beacon pulse
      const pulse = 1.0 + 0.28 * Math.sin(elapsed * 3.2);
      beaconMesh.scale.set(pulse, pulse, 1);
      beaconMat.opacity = 0.55 + 0.35 * Math.cos(elapsed * 3.2);

      // Optional gentle auto-rotation
      if (autoRotate) {
        group.rotation.y += dt * 0.085;
      }

      // Hemisphere + HUD-safe screen-space culling for CSS2D labels (must toggle object.visible for CSS2DRenderer!)
      camera.updateMatrixWorld();
      group.updateMatrixWorld(true);
      camDir.copy(camera.position).normalize();
      const inspCollapsed =
        window.innerWidth <= 760 || document.getElementById('inspector-panel')?.classList.contains('collapsed');
      const maxNdcX = inspCollapsed ? 0.88 : 0.38;
      for (const m of countryMeta) {
        if (!m.labelObj) continue;
        const worldNormal = m.normal.clone().applyQuaternion(group.quaternion);
        const dot = worldNormal.dot(camDir);
        if (dot <= 0.28) {
          m.labelObj.visible = false;
          continue;
        }
        m.labelObj.getWorldPosition(labelWorldPos);
        labelScreenPos.copy(labelWorldPos).project(camera);
        const inTopLeftHint = labelScreenPos.x < -0.18 && labelScreenPos.y > 0.52;
        const inSafeZone =
          !inTopLeftHint &&
          labelScreenPos.z >= -1 &&
          labelScreenPos.z <= 1 &&
          labelScreenPos.x > -0.86 &&
          labelScreenPos.x < maxNdcX &&
          labelScreenPos.y > -0.64 &&
          labelScreenPos.y < 0.64;
        m.labelObj.visible = inSafeZone;
        if (inSafeZone) {
          m.labelObj.element.style.opacity = Math.min(1, (dot - 0.28) * 3.6).toFixed(2);
        }
      }
    },
    raycast(raycaster) {
      const hits = raycaster.intersectObject(hitInst, false);
      if (!hits.length) return null;
      const idx = hits[0].instanceId;
      if (idx === undefined || !countryMeta[idx]) return null;
      const c = countryMeta[idx].country;
      const val = getCountryMetricAtYear(c, activeYearIdx, activeMetric);
      return {
        country: c,
        tooltip: {
          title: c.name,
          sub: `${c.region_name} · ${1971 + activeYearIdx}`,
          rows: [
            [activeMetric === 'tfec' ? t('TFEC Oranı', 'TFEC rate') : t('TFC Oranı', 'TFC rate'), val === null ? t('Veri yok', 'No data') : fmtPct(val, 1)],
            [t('2021 küresel sıra', '2021 global rank'), activeMetric === 'tfec' ? `#${c.rank_tfec_2021} / ${count}` : `#${c.rank_tfc_2021} / ${count}`],
            [t('2000–21 Değişim', '2000–21 change'), fmtPoints(c.chg_2000_2021, 1)],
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
