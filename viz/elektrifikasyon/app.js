import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import {
  THEME_CONFIG,
  MACRO_GROUP_COLORS,
  MACRO_GROUP_ORDER,
  SECTOR_DEFS,
  fmtPct,
  fmtTr,
  fmtPoints,
  getCountryMetricAtYear,
} from './scenes/utils.js';
import { IS_EN, LANG, t, groupLabel, localizeData } from './scenes/i18n.js';
import { createGlobeScene } from './scenes/globeScene.js';
import { createRibbonScene } from './scenes/ribbonScene.js';
import { createGalaxyScene } from './scenes/galaxyScene.js';
import { createSectoralScene } from './scenes/sectoralScene.js';

const SCENE_CAPTIONS = {
  globe: t(
    'Küreyi döndürün, bir ülke sütununa tıklayarak 50 yıllık yörüngesini inceleyin.',
    'Rotate the globe and click a country spire to explore its 50-year path.'
  ),
  ribbons: t(
    '16 seçili ekonomi ve bölgenin 1971–2021 seyri · Zaman kaydırıcısı kesit düzlemini hareket ettirir.',
    '1971–2021 paths of 16 selected economies and regions · The time slider moves the cross-section plane.'
  ),
  galaxy: t(
    '2000 ve 2021 verisi bulunan 152 ülke · Yatay: 2021 seviyesi · Dikey: 21 yıllık değişim · Derinlik: seçili 3. boyut.',
    '152 countries with 2000 and 2021 data · Horizontal: 2021 level · Vertical: 21-year change · Depth: chosen third dimension.'
  ),
  sectoral: t(
    '14 ekonominin 2021 sektörel mimarisi · En öndeki kırmızı kanyon: Ulaştırmada küresel %1,3 darboğazı.',
    'Sectoral make-up of 14 economies in 2021 · The red canyon at the front: the global 1.3% bottleneck in transport.'
  ),
};

/** index.html içindeki data-en* öznitelikleriyle statik metni İngilizceye çevirir */
function applyStaticText() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-lang]').forEach((el) => {
    el.hidden = el.dataset.lang !== LANG;
  });
  if (!IS_EN) return;
  document.title = 'Global Electrification Atlas · 1971–2021 (Three.js)';
  document.querySelectorAll('[data-en]').forEach((el) => {
    el.textContent = el.dataset.en;
  });
  for (const attr of ['title', 'placeholder', 'aria-label']) {
    document.querySelectorAll(`[data-en-${attr}]`).forEach((el) => {
      el.setAttribute(attr, el.getAttribute(`data-en-${attr}`));
    });
  }
}

const state = {
  sceneKey: 'globe',
  theme: 'dark',
  metric: 'tfc',
  yearIdx: 50, // 2021
  zMode: 'gap',
  selectedIso: 'TUR',
  playing: false,
  autoRotateGlobe: true,
};

// Gömülü sayfadan tema mesajı: { type: 'set-theme', theme: 'light' | 'dark' }.
// Sahne yüklenmeden gelirse başlangıç teması olarak saklanır.
let themeHandler = (theme) => {
  state.theme = theme;
};
window.addEventListener('message', (e) => {
  if (e.origin !== window.location.origin) return;
  const msg = e.data;
  if (msg && msg.type === 'set-theme' && THEME_CONFIG[msg.theme]) themeHandler(msg.theme);
});

function parseQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const s = params.get('scene');
  if (s && ['globe', 'ribbons', 'galaxy', 'sectoral'].includes(s)) state.sceneKey = s;
  const t = params.get('theme');
  if (t && ['dark', 'light'].includes(t)) state.theme = t;
  const m = params.get('metric');
  if (m && ['tfc', 'tfec'].includes(m)) state.metric = m;
  if (params.get('theme') === 'auto') {
    state.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  if (params.get('embed') === '1') {
    document.body.classList.add('embed-mode');
  }
}

function checkWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

async function init() {
  parseQueryParams();
  applyStaticText();

  if (!checkWebGL()) {
    document.getElementById('webgl-fallback').classList.remove('hidden');
    return;
  }

  const [dataResp, coastResp] = await Promise.all([
    fetch('./data/electrification_web.json'),
    fetch('./data/world_coastlines.json'),
  ]);
  if (!dataResp.ok || !coastResp.ok) {
    throw new Error(t('Veri dosyaları yüklenemedi.', 'Could not load data files.'));
  }
  const [rawData, coastlines] = await Promise.all([dataResp.json(), coastResp.json()]);
  const data = localizeData(rawData);

  const stage = document.getElementById('canvas-stage');
  const width = stage.clientWidth || window.innerWidth;
  const height = stage.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  // Dikey (telefon) ekranlarda sahnenin yanlardan kesilmemesi için görüş açısını genişlet
  const fovForAspect = (aspect) =>
    aspect >= 1 ? 44 : Math.min(80, (2 * Math.atan(Math.tan((22 * Math.PI) / 180) / (aspect * 1.15)) * 180) / Math.PI);
  const camera = new THREE.PerspectiveCamera(fovForAspect(width / height), width / height, 0.1, 120);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(width, height);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.top = '0';
  labelRenderer.domElement.style.left = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  stage.appendChild(labelRenderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 3.2;
  controls.maxDistance = 32;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, THEME_CONFIG.dark.ambientIntensity);
  scene.add(ambientLight);
  const keyLight = new THREE.DirectionalLight(0xfff5ea, THEME_CONFIG.dark.dirIntensity);
  keyLight.position.set(8, 12, 9);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xa5d8ff, 0.45);
  fillLight.position.set(-9, -4, -7);
  scene.add(fillLight);

  // Camera smooth tweening
  let camTween = null;
  const cameraController = {
    tweenTo(pos, target) {
      camTween = {
        startPos: camera.position.clone(),
        endPos: pos.clone(),
        startTarget: controls.target.clone(),
        endTarget: target.clone(),
        t: 0,
      };
    },
  };

  controls.addEventListener('start', () => {
    camTween = null;
    state.autoRotateGlobe = false;
  });

  // Build 4 Scenes
  const onSelectCountry = (iso3) => {
    selectCountry(iso3, state.sceneKey === 'globe');
  };

  const scenes = {
    globe: createGlobeScene({ data, coastlines, onSelectCountry }),
    ribbons: createRibbonScene({ data, onSelectCountry }),
    galaxy: createGalaxyScene({ data, onSelectCountry }),
    sectoral: createSectoralScene({ data, onSelectCountry }),
  };

  Object.values(scenes).forEach((s) => {
    s.unmount();
    scene.add(s.group);
  });

  const byIso = new Map(data.countries.map((c) => [c.iso3, c]));
  // Sıralamadaki ülke sayısı (2021 değeri olanlar), metriğe göre
  const rankTotals = {
    tfc: Math.max(...data.countries.map((c) => c.rank_tfc_2021 || 0)),
    tfec: Math.max(...data.countries.map((c) => c.rank_tfec_2021 || 0)),
  };
  const wldSeriesTfc = data.aggregates.WLD.tfc_series;
  const wldSeriesTfec = data.aggregates.WLD.tfec_series;

  // DOM References
  const tooltipEl = document.getElementById('hover-tooltip');
  const yearSlider = document.getElementById('year-slider');
  const yearReadout = document.getElementById('year-readout');
  const playBtn = document.getElementById('play-btn');
  const playIcon = document.getElementById('play-icon');
  const timelineBox = document.getElementById('timeline-controls');
  const galaxyZBox = document.getElementById('galaxy-z-controls');
  const sceneCaption = document.getElementById('scene-caption');
  const legendBox = document.getElementById('scene-legend');
  const searchInput = document.getElementById('country-search');
  const searchResults = document.getElementById('search-results');

  // Dikey ekranda geniş sahneler (küre dışındakiler) için kamerayı geri çek
  function cameraDefaults(key) {
    const def = scenes[key].getCameraDefaults();
    if (key === 'globe' || camera.aspect >= 0.8) return def;
    const pull = 1.55;
    // Masaüstünde sağdaki panel için sahne sağa kaydırılmış; telefonda panel altta olduğundan ortala
    const target = def.target.clone().setX(0);
    const pos = target.clone().add(def.position.clone().sub(def.target).multiplyScalar(pull));
    return { position: pos, target };
  }

  function applyTheme(themeName) {
    state.theme = themeName;
    document.documentElement.setAttribute('data-theme', themeName);
    const cfg = THEME_CONFIG[themeName];
    scene.background = new THREE.Color(cfg.bg);
    ambientLight.intensity = cfg.ambientIntensity;
    keyLight.intensity = cfg.dirIntensity;
    document.getElementById('theme-label').textContent =
      themeName === 'dark' ? t('Açık', 'Light') : t('Koyu', 'Dark');
    Object.values(scenes).forEach((s) => s.setTheme(themeName));
    renderInspector();
  }

  function renderLegend() {
    if (state.sceneKey === 'globe' || state.sceneKey === 'ribbons') {
      legendBox.innerHTML = `
        <div class="legend-title">${t('Elektrifikasyon oranı', 'Electrification rate')} (${state.metric.toUpperCase()}, %)</div>
        <div class="legend-ramp"></div>
        <div class="legend-ticks">${[0, 15, 30].map((n) => `<span>${IS_EN ? `${n}%` : `%${n}`}</span>`).join('')}<span>${IS_EN ? '50%+' : '%50+'}</span></div>
      `;
    } else if (state.sceneKey === 'galaxy') {
      const items = MACRO_GROUP_ORDER.map(
        (g) => `<span class="legend-item"><i class="legend-swatch" style="background:${MACRO_GROUP_COLORS[g]}"></i>${groupLabel(g)}</span>`
      ).join('');
      legendBox.innerHTML = `<div class="legend-title">${t('Bölgeler (daire hacmi = 2021 TFC, EJ)', 'Regions (sphere volume = 2021 TFC, EJ)')}</div><div class="legend-items">${items}</div>`;
    } else {
      const items = SECTOR_DEFS.map(
        (s) => `<span class="legend-item"><i class="legend-swatch" style="background:${s.color}"></i>${s.short}</span>`
      ).join('');
      legendBox.innerHTML = `<div class="legend-title">${t('Sektör sütunları (2021, %)', 'Sector columns (2021, %)')}</div><div class="legend-items">${items}</div>`;
    }
  }

  function renderInspector() {
    const c = byIso.get(state.selectedIso) || byIso.get('TUR');
    if (!c) return;

    document.getElementById('insp-region-badge').textContent = c.region_name;
    const rankVal = state.metric === 'tfec' ? c.rank_tfec_2021 : c.rank_tfc_2021;
    document.getElementById('insp-rank-badge').textContent = rankVal
      ? `#${rankVal} / ${rankTotals[state.metric]}`
      : '—';
    document.getElementById('insp-name-tr').textContent = c.name;
    document.getElementById('insp-name-en').textContent = `${c.name_en} · ${c.iso3}`;

    const yr = 1971 + state.yearIdx;
    const liveVal = getCountryMetricAtYear(c, state.yearIdx, state.metric);
    const rateWord = t('Oranı', 'rate');
    document.getElementById('insp-live-label').textContent = `${yr} ${state.metric.toUpperCase()} ${rateWord}`;
    document.getElementById('insp-live-val').textContent = fmtPct(liveVal, 1);
    // İkinci kart da seçili yılı gösterir (önceden hep 2021'de kalıyordu)
    const otherMetric = state.metric === 'tfec' ? 'tfc' : 'tfec';
    document.getElementById('insp-other-label').textContent = `${yr} ${otherMetric.toUpperCase()} ${rateWord}`;
    document.getElementById('insp-tfec-val').textContent = fmtPct(
      getCountryMetricAtYear(c, state.yearIdx, otherMetric),
      1
    );
    document.getElementById('insp-chg-val').textContent = fmtPoints(c.chg_2000_2021, 1);
    document.getElementById('mobile-insp-name').textContent = c.name;
    document.getElementById('mobile-insp-val').textContent = fmtPct(liveVal, 1);
    document.getElementById('insp-ej-val').textContent = `${fmtTr(c.tfc_ej_2021, 2)} EJ`;

    // Inline SVG Sparkline
    const svg = document.getElementById('insp-sparkline');
    const cSeries = state.metric === 'tfec' ? c.tfec_series : c.tfc_series;
    const wSeries = state.metric === 'tfec' ? wldSeriesTfec : wldSeriesTfc;
    const allNums = [...cSeries, ...wSeries].filter((v) => v !== null);
    const maxY = Math.max(30, Math.ceil((Math.max(...allNums) + 4) / 10) * 10);

    const W = 260;
    const H = 82;
    const padX = 8;
    const padY = 8;
    const px = (i) => padX + (i / 50) * (W - 2 * padX);
    const py = (v) => H - padY - (v / maxY) * (H - 2 * padY);

    const buildPath = (arr) => {
      let d = '';
      arr.forEach((v, i) => {
        if (v === null || v === undefined) return;
        const cmd = d === '' || arr[i - 1] === null ? 'M' : 'L';
        d += `${cmd}${px(i).toFixed(1)},${py(v).toFixed(1)} `;
      });
      return d.trim();
    };

    const heroColor = state.theme === 'dark' ? '#e04f6d' : '#990f3d';
    const wldColor = state.theme === 'dark' ? '#8e8379' : '#736c66';
    const dotVal = cSeries[state.yearIdx];
    const dotMarkup =
      dotVal !== null
        ? `<circle cx="${px(state.yearIdx).toFixed(1)}" cy="${py(dotVal).toFixed(1)}" r="3.8" fill="${heroColor}" stroke="#fff1e5" stroke-width="1.2" />`
        : '';

    svg.innerHTML = `
      <line x1="${padX}" y1="${py(20).toFixed(1)}" x2="${W - padX}" y2="${py(20).toFixed(1)}" stroke="${wldColor}" stroke-opacity="0.25" stroke-dasharray="2 3" />
      <path d="${buildPath(wSeries)}" fill="none" stroke="${wldColor}" stroke-width="1.4" stroke-dasharray="4 3" />
      <path d="${buildPath(cSeries)}" fill="none" stroke="${heroColor}" stroke-width="2.2" />
      ${dotMarkup}
    `;

    // Sector Bars
    const barsEl = document.getElementById('insp-sector-bars');
    barsEl.innerHTML = SECTOR_DEFS.map((s) => {
      const v = c.sectors_2021 ? c.sectors_2021[s.key] : null;
      const pctW = v !== null && v !== undefined ? Math.min(100, Math.max(0, v)) : 0;
      return `
        <div class="sector-row">
          <span class="sector-name">${s.short}</span>
          <div class="sector-track">
            <div class="sector-fill" style="width:${pctW.toFixed(1)}%;background:${s.color}"></div>
          </div>
          <span class="sector-val">${fmtPct(v, 1)}</span>
        </div>
      `;
    }).join('');
  }

  function selectCountry(iso3, flyToGlobe = false) {
    if (!byIso.has(iso3)) return;
    state.selectedIso = iso3;
    document.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.iso === iso3);
    });
    Object.values(scenes).forEach((s) => s.setState({ selectedIso: iso3 }));
    renderInspector();
    if (flyToGlobe && state.sceneKey === 'globe') {
      state.autoRotateGlobe = false;
      scenes.globe.focusCountry(iso3, cameraController);
    }
  }

  function setYearIdx(idx) {
    state.yearIdx = Math.max(0, Math.min(50, idx));
    const yr = 1971 + state.yearIdx;
    yearSlider.value = String(yr);
    yearReadout.textContent = String(yr);
    document.querySelectorAll('.decade-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.year) === yr);
    });
    Object.values(scenes).forEach((s) => s.setState({ yearIdx: state.yearIdx }));
    renderInspector();
  }

  function setMetric(metric) {
    state.metric = metric;
    document.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.metric === metric);
    });
    Object.values(scenes).forEach((s) => s.setState({ metric }));
    renderInspector();
    renderLegend();
  }

  function switchScene(key, instantCam = false) {
    if (!scenes[key]) return;
    Object.values(scenes).forEach((s) => s.unmount());
    state.sceneKey = key;
    const active = scenes[key];
    active.setState({
      yearIdx: state.yearIdx,
      metric: state.metric,
      zMode: state.zMode,
      selectedIso: state.selectedIso,
    });
    active.mount();

    document.querySelectorAll('.scene-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.scene === key);
    });
    sceneCaption.textContent = SCENE_CAPTIONS[key];

    const usesTimeline = key === 'globe' || key === 'ribbons';
    timelineBox.classList.toggle('dimmed', !usesTimeline);
    if (!usesTimeline && state.playing) togglePlay(false);

    galaxyZBox.classList.toggle('hidden', key !== 'galaxy');
    renderLegend();

    const camDef = cameraDefaults(key);
    if (instantCam) {
      camera.position.copy(camDef.position);
      controls.target.copy(camDef.target);
      controls.update();
    } else {
      cameraController.tweenTo(camDef.position, camDef.target);
    }
  }

  function togglePlay(forceVal) {
    state.playing = forceVal !== undefined ? forceVal : !state.playing;
    playIcon.textContent = state.playing ? '❚❚' : '▶';
    if (state.playing && state.yearIdx >= 50) {
      setYearIdx(0);
    }
  }

  // Event Wiring
  document.querySelectorAll('.scene-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchScene(btn.dataset.scene));
  });

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMetric(btn.dataset.metric));
  });

  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  document.getElementById('reset-camera-btn').addEventListener('click', () => {
    const camDef = cameraDefaults(state.sceneKey);
    cameraController.tweenTo(camDef.position, camDef.target);
  });

  const modal = document.getElementById('info-modal');
  document.getElementById('info-btn').addEventListener('click', () => modal.classList.remove('hidden'));
  document.getElementById('modal-close').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  document.getElementById('inspector-toggle').addEventListener('click', () => {
    const panel = document.getElementById('inspector-panel');
    const collapsed = panel.classList.toggle('collapsed');
    document.getElementById('inspector-toggle').setAttribute('aria-expanded', String(!collapsed));
  });

  yearSlider.addEventListener('input', (e) => {
    if (state.playing) togglePlay(false);
    setYearIdx(Number(e.target.value) - 1971);
  });

  document.querySelectorAll('.decade-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.playing) togglePlay(false);
      setYearIdx(Number(btn.dataset.year) - 1971);
    });
  });

  playBtn.addEventListener('click', () => togglePlay());

  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectCountry(btn.dataset.iso, true));
  });

  document.querySelectorAll('.z-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.zMode = btn.dataset.zmode;
      document.querySelectorAll('.z-btn').forEach((b) => b.classList.toggle('active', b === btn));
      scenes.galaxy.setState({ zMode: state.zMode });
    });
  });

  // Search Box
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLocaleLowerCase('tr');
    if (!q) {
      searchResults.classList.add('hidden');
      return;
    }
    const matches = data.countries
      .filter(
        (c) =>
          c.name_tr.toLocaleLowerCase('tr').includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.name_en.toLowerCase().includes(q) ||
          c.iso3.toLowerCase().includes(q)
      )
      .slice(0, 12);

    if (!matches.length) {
      searchResults.innerHTML = `<div class="search-item"><span>${t('Sonuç bulunamadı', 'No results')}</span></div>`;
    } else {
      searchResults.innerHTML = matches
        .map(
          (c) => `
            <button class="search-item" data-iso="${c.iso3}">
              <span>${c.name} (${c.iso3})</span>
              <span>${fmtPct(c.tfc_2021, 1)}</span>
            </button>
          `
        )
        .join('');
    }
    searchResults.classList.remove('hidden');
  });

  searchResults.addEventListener('click', (e) => {
    const item = e.target.closest('.search-item[data-iso]');
    if (!item) return;
    selectCountry(item.dataset.iso, true);
    searchInput.value = '';
    searchResults.classList.add('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      searchResults.classList.add('hidden');
    }
  });

  // Mobil: ülke panelini alttan aç/kapat
  const inspectorPanel = document.getElementById('inspector-panel');
  const mobileInspBtn = document.getElementById('mobile-inspector-btn');
  mobileInspBtn.addEventListener('click', () => {
    const open = inspectorPanel.classList.toggle('mobile-open');
    mobileInspBtn.setAttribute('aria-expanded', String(open));
  });

  // Sahne hazır: bundan sonraki tema mesajları doğrudan uygulanır
  themeHandler = (theme) => {
    if (theme !== state.theme) applyTheme(theme);
  };

  // Raycasting Hover & Click
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-99, -99);
  let pointerDownPos = null;
  let lastHoverHit = null;

  renderer.domElement.addEventListener('pointermove', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hit = scenes[state.sceneKey].raycast(raycaster);
    lastHoverHit = hit;

    if (hit && hit.tooltip) {
      renderer.domElement.style.cursor = 'pointer';
      const rowsHtml = hit.tooltip.rows
        .map(([k, v]) => `<div class="tt-row"><span>${k}</span><strong>${v}</strong></div>`)
        .join('');
      tooltipEl.innerHTML = `
        <div class="tt-title">${hit.tooltip.title}</div>
        <div class="tt-sub">${hit.tooltip.sub}</div>
        ${rowsHtml}
      `;
      tooltipEl.classList.remove('hidden');
      const tx = Math.min(window.innerWidth - 250, e.clientX + 16);
      const ty = Math.min(window.innerHeight - 130, e.clientY + 14);
      tooltipEl.style.left = `${tx}px`;
      tooltipEl.style.top = `${ty}px`;
    } else {
      renderer.domElement.style.cursor = 'grab';
      tooltipEl.classList.add('hidden');
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!pointerDownPos) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist < 6 && lastHoverHit) {
      scenes[state.sceneKey].handleClick(lastHoverHit);
    }
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    tooltipEl.classList.add('hidden');
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === searchInput) return;
    if (e.key === '1') switchScene('globe');
    else if (e.key === '2') switchScene('ribbons');
    else if (e.key === '3') switchScene('galaxy');
    else if (e.key === '4') switchScene('sectoral');
    else if (e.key === ' ') {
      e.preventDefault();
      if (state.sceneKey === 'globe' || state.sceneKey === 'ribbons') togglePlay();
    } else if (e.key.toLowerCase() === 'r') {
      const camDef = cameraDefaults(state.sceneKey);
      cameraController.tweenTo(camDef.position, camDef.target);
    } else if (e.key.toLowerCase() === 't') {
      setMetric(state.metric === 'tfc' ? 'tfec' : 'tfc');
    }
  });

  // Resize Handler
  const onResize = () => {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.fov = fovForAspect(camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // Sekme gizliyken ya da sahne ekran dışındayken çizimi durdur (pil ve işlemci tasarrufu)
  let stageVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      stageVisible = entries[0].isIntersecting;
    }).observe(stage);
  }

  // Initial State Application
  applyTheme(state.theme);
  setMetric(state.metric);
  setYearIdx(state.yearIdx);
  selectCountry(state.selectedIso, false);
  switchScene(state.sceneKey, true);

  // Main Animation Loop
  let prevTime = performance.now();
  let playAccum = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    if (document.hidden || !stageVisible) {
      prevTime = now;
      return;
    }
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;

    if (state.playing) {
      playAccum += dt;
      if (playAccum >= 0.17) {
        playAccum = 0;
        if (state.yearIdx < 50) {
          setYearIdx(state.yearIdx + 1);
        } else {
          togglePlay(false);
        }
      }
    }

    if (camTween) {
      camTween.t = Math.min(1, camTween.t + dt * 2.2);
      const ease = 1 - Math.pow(1 - camTween.t, 3);
      camera.position.lerpVectors(camTween.startPos, camTween.endPos, ease);
      controls.target.lerpVectors(camTween.startTarget, camTween.endTarget, ease);
      if (camTween.t >= 1) camTween = null;
    }

    controls.update();
    scenes[state.sceneKey].update(dt, now / 1000, camera, state.autoRotateGlobe);
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error(err);
  document.getElementById('webgl-fallback').classList.remove('hidden');
});
