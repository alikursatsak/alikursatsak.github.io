// Dünyada elektriğe erişim: three.js küre üzerinde ülke haritası (2000–2024).
// Veri: Dünya Bankası WDI, EG.ELC.ACCS.ZS (nüfusun elektriğe erişimi olan yüzdesi).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const TEXT = {
  tr: {
    world: 'Dünya', play: 'Oynat', pause: 'Durdur', year: 'Yıl',
    noData: 'Veri yok', legend: 'Nüfusun elektriğe erişimi olan yüzdesi',
    table: 'Tablo görünümü', country: 'Ülke', share: 'Erişim (%)',
    source: 'Kaynak: Dünya Bankası, Dünya Kalkınma Göstergeleri (EG.ELC.ACCS.ZS). Son güncelleme',
    hint: 'Sürükleyerek çevirin, kaydırarak yakınlaşın.',
    loading: 'Grafik yükleniyor…', error: 'Grafik yüklenemedi.',
    locale: 'tr-TR',
  },
  en: {
    world: 'World', play: 'Play', pause: 'Pause', year: 'Year',
    noData: 'No data', legend: 'Share of population with access to electricity',
    table: 'Table view', country: 'Country', share: 'Access (%)',
    source: 'Source: World Bank, World Development Indicators (EG.ELC.ACCS.ZS). Last updated',
    hint: 'Drag to rotate, scroll to zoom.',
    loading: 'Loading chart…', error: 'The chart could not be loaded.',
    locale: 'en-GB',
  },
};

// Sıralı mavi rampa. Açık temada yüksek erişim koyu; koyu temada ters çevrilir,
// yüksek erişim parlak görünür (koyu zemin üzerinde okunabilsin diye).
const RAMP = ['#cce3fd', '#9dc8f7', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'];
const BINS = [
  { max: 25, label: '< 25' },
  { max: 50, label: '25–50' },
  { max: 75, label: '50–75' },
  { max: 90, label: '75–90' },
  { max: 99, label: '90–99' },
  { max: Infinity, label: '≥ 99' },
];
const binIndex = (v) => BINS.findIndex((b) => v < b.max);
const binColor = (i) => (isDark() ? RAMP[RAMP.length - 1 - i] : RAMP[i]);

const TEX_W = 4096, TEX_H = 2048; // görünen doku
const PICK_W = 1024, PICK_H = 512; // fare altındaki ülkeyi bulmak için gizli doku

function isDark() { return document.body.classList.contains('quarto-dark'); }
function palette() {
  return isDark()
    ? { ocean: '#24262b', noData: '#4a4a46', border: '#18191b', glow: 0x338ced }
    : { ocean: '#eef1f5', noData: '#c9c8c2', border: '#ffffff', glow: 0x84b9f3 };
}

function project(lon, lat, w, h) { return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h]; }

function tracePolys(ctx, country, w, h) {
  ctx.beginPath();
  for (const ring of country.rings) {
    ring.forEach(([lon, lat], i) => {
      const [x, y] = project(lon, lat, w, h);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
}

// Küre geometrisindeki (u,v) eşlemesiyle uyumlu boylam/enlem -> 3B nokta.
function lonLatToVec(lon, lat, r = 1) {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * r, Math.cos(theta) * r, Math.sin(phi) * Math.sin(theta) * r);
}

async function init(root) {
  const lang = root.dataset.lang === 'en' ? 'en' : 'tr';
  const t = TEXT[lang];
  const fmt = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  root.innerHTML = `<p class="ev-loading">${t.loading}</p>`;

  let data;
  try {
    const res = await fetch(root.dataset.src);
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch (e) {
    root.innerHTML = `<p class="ev-loading">${t.error}</p>`;
    return;
  }
  const { years, countries, world } = data;
  const pct = (v) => (lang === 'tr' ? `%${fmt.format(v)}` : `${fmt.format(v)}%`);
  const name = (c) => (lang === 'tr' ? c.tr : c.en);
  let yi = years.length - 1;

  root.innerHTML = `
    <div class="ev-head">
      <div class="ev-stat"><span class="ev-stat-label">${t.world}, <span class="ev-year-txt"></span></span>
        <span class="ev-stat-num"></span></div>
      <p class="ev-hint">${t.hint}</p>
    </div>
    <div class="ev-stage"><div class="ev-tip" role="status" hidden></div></div>
    <div class="ev-controls">
      <button type="button" class="ev-play" aria-pressed="false">${t.play}</button>
      <input type="range" class="ev-slider" min="0" max="${years.length - 1}" step="1" value="${yi}" aria-label="${t.year}">
      <output class="ev-year"></output>
    </div>
    <div class="ev-legend" aria-label="${t.legend}">
      <span class="ev-legend-title">${t.legend}</span>
      <ul>${BINS.map((b) => `<li><i></i>${b.label}</li>`).join('')}
        <li><i class="ev-nodata"></i>${t.noData}</li></ul>
    </div>
    <details class="ev-table"><summary>${t.table}</summary><div class="ev-table-body"></div></details>
    <p class="ev-source">${t.source}: ${data.updated}.</p>`;

  const stage = root.querySelector('.ev-stage');
  const tip = root.querySelector('.ev-tip');
  const slider = root.querySelector('.ev-slider');
  const playBtn = root.querySelector('.ev-play');

  // --- Dokular ---
  const tex = document.createElement('canvas');
  tex.width = TEX_W; tex.height = TEX_H;
  const tctx = tex.getContext('2d');
  const pick = document.createElement('canvas');
  pick.width = PICK_W; pick.height = PICK_H;
  const pctx = pick.getContext('2d', { willReadFrequently: true });
  pctx.imageSmoothingEnabled = false;
  countries.forEach((c, i) => {
    const id = i + 1;
    pctx.fillStyle = `rgb(${id},${255 - id},${(id * 37) % 256})`; // kenar karışımlarını ayıklamak için sağlama
    tracePolys(pctx, c, PICK_W, PICK_H);
    pctx.fill('evenodd');
  });
  const pickData = pctx.getImageData(0, 0, PICK_W, PICK_H).data;

  function drawTexture() {
    const p = palette();
    root.querySelectorAll('.ev-legend li i:not(.ev-nodata)').forEach((el, i) => { el.style.background = binColor(i); });
    tctx.fillStyle = p.ocean;
    tctx.fillRect(0, 0, TEX_W, TEX_H);
    for (const c of countries) {
      const v = c.v ? c.v[yi] : null;
      tctx.fillStyle = v == null ? p.noData : binColor(binIndex(v));
      tracePolys(tctx, c, TEX_W, TEX_H);
      tctx.fill('evenodd');
    }
    tctx.strokeStyle = p.border;
    tctx.lineWidth = 1.6;
    tctx.lineJoin = 'round';
    for (const c of countries) { tracePolys(tctx, c, TEX_W, TEX_H); tctx.stroke(); }
    texture.needsUpdate = true;
  }

  // --- Sahne ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', t.legend);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const texture = new THREE.CanvasTexture(tex);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), new THREE.MeshBasicMaterial({ map: texture }));
  scene.add(globe);

  // Hafif atmosfer halesi
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(palette().glow) } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 color; varying vec3 vN; void main(){ float a = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(color, clamp(a,0.0,1.0)*0.9); }',
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.12, 64, 32), glowMat));

  // Seçili ülke kenarlığı
  const outline = new THREE.Group();
  scene.add(outline);
  const outlineMat = new THREE.LineBasicMaterial({ color: 0xffb000 });
  function showOutline(c) {
    outline.clear();
    if (!c) return;
    for (const ring of c.rings) {
      const pts = [];
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = ring[i], [a2, b2] = ring[(i + 1) % ring.length];
        for (let s = 0; s < 4; s++) { const f = s / 4; pts.push(lonLatToVec(a + (a2 - a) * f, b + (b2 - b) * f, 1.002)); }
      }
      pts.push(pts[0]);
      outline.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), outlineMat));
    }
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 6;
  controls.rotateSpeed = 0.5;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  camera.position.copy(lonLatToVec(20, 12, 3.6)); // Afrika önde başlasın

  function resize() {
    const w = stage.clientWidth;
    const h = Math.max(320, Math.min(600, Math.round(w * 0.7)));
    stage.style.height = `${h}px`;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // --- Fareyle ülke bulma ---
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;
  function countryAt(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(globe)[0];
    if (!hit) return null;
    const x = Math.min(PICK_W - 1, Math.floor(hit.uv.x * PICK_W));
    const y = Math.min(PICK_H - 1, Math.floor((1 - hit.uv.y) * PICK_H));
    const o = (y * PICK_W + x) * 4;
    const id = pickData[o];
    if (pickData[o + 3] !== 255 || pickData[o + 1] !== 255 - id || pickData[o + 2] !== (id * 37) % 256) return null;
    return countries[id - 1] || null;
  }
  function tipHtml(c) {
    const v = c.v ? c.v[yi] : null;
    return `<strong>${name(c)}</strong><span>${years[yi]}: ${v == null ? t.noData : pct(v)}</span>`;
  }
  function onMove(e) {
    const c = countryAt(e.clientX, e.clientY);
    if (c !== hovered) { hovered = c; showOutline(c); }
    if (!c) { tip.hidden = true; renderer.domElement.style.cursor = 'grab'; return; }
    renderer.domElement.style.cursor = 'pointer';
    tip.innerHTML = tipHtml(c);
    tip.hidden = false;
    const r = stage.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    tip.style.left = `${Math.min(x + 14, r.width - tip.offsetWidth - 6)}px`;
    tip.style.top = `${Math.max(6, y - tip.offsetHeight - 12)}px`;
  }
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', () => { hovered = null; showOutline(null); tip.hidden = true; });

  // --- Yıl seçimi ---
  function renderTable() {
    const rows = countries.filter((c) => c.v && c.v[yi] != null)
      .sort((a, b) => a.v[yi] - b.v[yi] || name(a).localeCompare(name(b), t.locale));
    root.querySelector('.ev-table-body').innerHTML = `<table class="table table-sm"><thead><tr><th>${t.country}</th><th class="num">${t.share}, ${years[yi]}</th></tr></thead><tbody>${
      rows.map((c) => `<tr><td>${name(c)}</td><td class="num">${fmt.format(c.v[yi])}</td></tr>`).join('')}</tbody></table>`;
  }
  function setYear(i) {
    yi = i;
    slider.value = i;
    root.querySelector('.ev-year').textContent = years[i];
    root.querySelector('.ev-year-txt').textContent = years[i];
    root.querySelector('.ev-stat-num').textContent = world[i] == null ? '–' : pct(world[i]);
    drawTexture();
    if (hovered && !tip.hidden) tip.innerHTML = tipHtml(hovered);
    if (root.querySelector('.ev-table').open) renderTable();
  }
  root.querySelector('.ev-table').addEventListener('toggle', (e) => { if (e.target.open) renderTable(); });
  slider.addEventListener('input', () => { stop(); setYear(+slider.value); });

  let timer = null;
  function stop() { clearInterval(timer); timer = null; playBtn.textContent = t.play; playBtn.setAttribute('aria-pressed', 'false'); }
  playBtn.addEventListener('click', () => {
    if (timer) return stop();
    if (yi === years.length - 1) setYear(0);
    playBtn.textContent = t.pause; playBtn.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => { if (yi >= years.length - 1) stop(); else setYear(yi + 1); }, 450);
  });

  // Açık/koyu tema değişince yeniden boya
  new MutationObserver(() => { glowMat.uniforms.color.value.set(palette().glow); drawTexture(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  setYear(yi);

  // Sadece görünürken çiz
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    controls.update();
    renderer.render(scene, camera);
  });
}

document.querySelectorAll('.elec-viz').forEach(init);
