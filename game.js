// The Breakwater v1.0.0 — 3D storm-harbour block-placement puzzle.
// Three.js 0.160.0 pinned CDN import map, no build step. Pure sim in
// physics.js; this file is scene, UI, input, surge animation, audio.
import * as THREE from 'three';
import {
  VERSION, LEVELS, W, H, key, createState, applyAction, stonesUsed,
  stonesLeft, stockLeft,
} from './physics.js?v=1.0.0'; // cache-bust: Pages/CDN must not serve a stale sim

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const unlockAll = params.get('unlock') === '1';

// ---------- save ----------
const SAVE_KEY = 'breakwater-save-v1';
let save = { unlocked: 1, best: {}, salvage: 0, banked: {}, settings: { shake: false, flash: false, volume: 80, muted: false } };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh save */ }
if (unlockAll) save.unlocked = LEVELS.length;
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('canvas-wrap').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); paused = true; });
renderer.domElement.addEventListener('webglcontextrestored', () => { paused = false; });

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x46525a, 26, 62);
function setSky(stops) { // dusk gradient with a pale storm-light band west
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, stops[0]); grad.addColorStop(0.45, stops[1]);
  grad.addColorStop(0.72, stops[2]); grad.addColorStop(1, stops[3]);
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (scene.background) scene.background.dispose();
  scene.background = tex;
}
setSky(['#39434b', '#5b686e', '#8d9287', '#c2b490']);
const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.1, 140);
const CAM_PLAY = new THREE.Vector3(2.2, 9.9, 16.5); // M5 framing: houses + lighthouse in frame
// Portrait pulls the camera back so the whole quay stays in frame.
const camScale = () => (camera.aspect < 1 ? 1 + (1 - camera.aspect) * 1.6 : 1);
const camPlayPos = () => CAM_PLAY.clone().multiplyScalar(camScale());
const CAM_LOOK = new THREE.Vector3(-0.35, 0, -0.35);
camera.position.copy(camPlayPos());
camera.lookAt(CAM_LOOK);

const hemi = new THREE.HemisphereLight(0x9fb4bc, 0x2c3a3a, 1.08);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xe8d9b0, 2.1);
sun.position.set(-14, 11, -7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
sun.shadow.camera.far = 45; sun.shadow.bias = -0.0004;
scene.add(sun);
const rim = new THREE.PointLight(0x57a89b, 26, 30);
rim.position.set(9, 4, 6);
scene.add(rim);


// ---------- procedural textures (M5 PEAK materials pass) ----------
// Canvas-authored per surface so no hero/world surface is a flat fill:
// speckled granite, cobbled paving, streaked plaster, brick courses,
// tarred-timber planks, slate shingles, foam-flecked sea. Seeded, so
// every load dresses the harbour identically.
function makeTexture(size, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  let seed = 424243 + size;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  draw(g, size, rnd);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const speckle = (g, s, rnd, n, cols, rMax = 2.4) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    g.globalAlpha = 0.25 + rnd() * 0.6;
    g.beginPath(); g.arc(rnd() * s, rnd() * s, 0.6 + rnd() * rMax, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
};
const graniteTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#9aa4ab'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) { // weathered tonal patches
    g.fillStyle = rnd() > 0.5 ? '#7d878f' : '#9aa3a9'; g.globalAlpha = 0.35;
    g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 18 + rnd() * 46, 10 + rnd() * 26, rnd() * 3, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
  speckle(g, s, rnd, 2600, ['#6b757d', '#a7b0b6', '#5d686f', '#c2c9cd', '#4e585f']);
  speckle(g, s, rnd, 90, ['#d8cfb8', '#cbbf9e'], 3.2); // barnacle flecks
  g.strokeStyle = 'rgba(52,60,66,0.55)'; g.lineWidth = 1.4; // hairline cracks
  for (let i = 0; i < 7; i++) {
    let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 44; y += (rnd() - 0.5) * 44; g.lineTo(x, y); }
    g.stroke();
  }
  const grad = g.createLinearGradient(0, s * 0.72, 0, s); // tide-line grime
  grad.addColorStop(0, 'rgba(38,66,60,0)'); grad.addColorStop(1, 'rgba(38,66,60,0.5)');
  g.fillStyle = grad; g.fillRect(0, s * 0.72, s, s * 0.28);
});
const pavingTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#7a8078'; g.fillRect(0, 0, s, s); // mortar joints
  const cell = s / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 176 + Math.floor(rnd() * 40);
    g.fillStyle = `rgb(${v},${v + 2},${v - 10})`;
    const inset = 3 + rnd() * 3;
    g.beginPath(); g.roundRect(i * cell + inset, j * cell + inset, cell - inset * 2, cell - inset * 2, 9); g.fill();
    g.fillStyle = 'rgba(255,252,240,0.20)';
    g.beginPath(); g.roundRect(i * cell + inset + 3, j * cell + inset + 3, cell - inset * 2 - 6, 10, 6); g.fill();
  }
  speckle(g, s, rnd, 1500, ['#7c8278', '#c6c9ba', '#666e66']);
  speckle(g, s, rnd, 60, ['#4d6b5c', '#5d7d68'], 4); // moss in the joints
});
const plasterTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 34; i++) { // rain streaks running down
    g.fillStyle = rnd() > 0.5 ? 'rgba(150,132,100,0.20)' : 'rgba(255,252,244,0.28)';
    const x = rnd() * s; g.fillRect(x, rnd() * s * 0.4, 2 + rnd() * 7, 60 + rnd() * 170);
  }
  speckle(g, s, rnd, 1100, ['#ddd0b2', '#fffaf0', '#c9b992'], 2);
  const grad = g.createLinearGradient(0, s * 0.8, 0, s);
  grad.addColorStop(0, 'rgba(70,84,74,0)'); grad.addColorStop(1, 'rgba(70,84,74,0.42)');
  g.fillStyle = grad; g.fillRect(0, s * 0.8, s, s * 0.2);
});
const brickTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#cfc4ae'; g.fillRect(0, 0, s, s); // lime mortar
  const bh = s / 8, bw = s / 3;
  for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
    const v = 0.82 + rnd() * 0.36;
    g.fillStyle = `rgb(${Math.floor(168 * v)},${Math.floor(96 * v)},${Math.floor(72 * v)})`;
    g.fillRect(col * bw + (row % 2) * bw / 2 + 3, row * bh + 3, bw - 6, bh - 6);
  }
  speckle(g, s, rnd, 900, ['#8a4f3c', '#c07a5c', '#6e3f30'], 2);
});
const timberTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#7a5f42'; g.fillRect(0, 0, s, s);
  const ph = s / 5;
  for (let row = 0; row < 5; row++) {
    g.fillStyle = `rgba(${40 + rnd() * 30},${28 + rnd() * 20},16,0.35)`;
    g.fillRect(0, row * ph, s, ph);
    g.fillStyle = 'rgba(18,12,7,0.85)'; g.fillRect(0, row * ph, s, 3);
    for (let i = 0; i < 22; i++) { // grain
      g.strokeStyle = `rgba(30,20,11,${0.16 + rnd() * 0.3})`; g.lineWidth = 1 + rnd();
      const y = row * ph + 4 + rnd() * (ph - 8);
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + (rnd() - 0.5) * 6, s * 0.7, y + (rnd() - 0.5) * 6, s, y); g.stroke();
    }
    g.fillStyle = '#2c2117'; // tarred nail heads
    for (const x of [14, s - 14]) { g.beginPath(); g.arc(x, row * ph + ph / 2, 3, 0, 6.29); g.fill(); }
  }
});
const roofTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#4a555e'; g.fillRect(0, 0, s, s);
  const rh = s / 7, rw = s / 5;
  for (let row = 0; row < 7; row++) for (let col = -1; col < 6; col++) {
    const v = 0.8 + rnd() * 0.45;
    g.fillStyle = `rgb(${Math.floor(96 * v)},${Math.floor(110 * v)},${Math.floor(120 * v)})`;
    g.fillRect(col * rw + (row % 2) * rw / 2 + 2, row * rh + 2, rw - 4, rh - 2);
    g.fillStyle = 'rgba(10,14,16,0.5)';
    g.fillRect(col * rw + (row % 2) * rw / 2 + 2, (row + 1) * rh - 5, rw - 4, 5);
  }
  speckle(g, s, rnd, 500, ['#39434a', '#7d8b93', '#5d7268'], 2);
}, [2, 2]);
const seaTex = makeTexture(256, (g, s, rnd) => {
  g.fillStyle = '#b7cec6'; g.fillRect(0, 0, s, s); // light base: district colour tints it
  for (let i = 0; i < 46; i++) { // swell shading bands
    g.fillStyle = rnd() > 0.5 ? 'rgba(90,140,132,0.20)' : 'rgba(240,252,248,0.18)';
    g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 26 + rnd() * 60, 5 + rnd() * 9, (rnd() - 0.5) * 0.5, 0, 6.29); g.fill();
  }
  speckle(g, s, rnd, 700, ['#ffffff', '#e8f6f0'], 1.8); // foam flecks
}, [9, 7]);
const foamTex = makeTexture(128, (g, s, rnd) => {
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.29, r = Math.sqrt(rnd()) * s * 0.46;
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.25 + rnd() * 0.7;
    g.beginPath(); g.arc(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, 2 + rnd() * 9, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
});

// ---------- shared materials / helpers ----------
const M = {
  granite: new THREE.MeshStandardMaterial({ map: graniteTex, bumpMap: graniteTex, bumpScale: 0.6, roughness: 0.92 }),
  graniteTop: new THREE.MeshStandardMaterial({ map: graniteTex, bumpMap: graniteTex, bumpScale: 0.4, color: 0xd6dde1, roughness: 0.85 }),
  graniteDark: new THREE.MeshStandardMaterial({ map: graniteTex, bumpMap: graniteTex, bumpScale: 0.6, color: 0x7e888f, roughness: 0.95 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08d4f, roughness: 0.38, metalness: 0.75 }),
  brassBright: new THREE.MeshStandardMaterial({ color: 0xd8ae5e, roughness: 0.3, metalness: 0.8, emissive: 0x6e4f14, emissiveIntensity: 0.55 }),
  timber: new THREE.MeshStandardMaterial({ map: timberTex, color: 0xa88a68, roughness: 0.9 }),
  roofSlate: new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 }),
  roofRed: new THREE.MeshStandardMaterial({ map: roofTex, color: 0xc4745e, roughness: 0.85 }),
  cream: new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xe9dcbc, roughness: 0.9 }),
  ochre: new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xc9974f, roughness: 0.9 }),
  brick: new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 }),
  windowLit: new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffa63e, emissiveIntensity: 1.6 }),
  windowDark: new THREE.MeshStandardMaterial({ color: 0x2c383e, roughness: 0.4, metalness: 0.3 }),
  foamSolid: new THREE.MeshStandardMaterial({ color: 0xf4f7f2, roughness: 0.55, emissive: 0x39423e, emissiveIntensity: 0.35 }),
  foam: new THREE.MeshStandardMaterial({ map: foamTex, color: 0xf4f7f2, roughness: 0.6, transparent: true, opacity: 0.95, alphaTest: 0.04, depthWrite: false }),
  sea: new THREE.MeshStandardMaterial({ map: seaTex, color: 0x27665e, roughness: 0.32, metalness: 0.12, flatShading: true }),
  rock: new THREE.MeshStandardMaterial({ map: graniteTex, bumpMap: graniteTex, bumpScale: 0.8, color: 0x8b979f, roughness: 0.97, flatShading: true }),
  lighthouseRed: new THREE.MeshStandardMaterial({ color: 0xa63a2e, roughness: 0.8 }),
  white: new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xf0ead8, roughness: 0.85 }),
  barnacle: new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.9, flatShading: true }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const cellToWorld = (x, y) => new THREE.Vector3(x - (W - 1) / 2, 0, y - (H - 1) / 2);
// Deterministic pseudo-random for dressing only (never the sim).
let dressSeed = 987654321;
const dress = () => { dressSeed = (dressSeed * 1103515245 + 12345) % 2147483648; return dressSeed / 2147483648; };

// ---------- sea ----------
const seaGeo = new THREE.PlaneGeometry(90, 70, 40, 30);
seaGeo.rotateX(-Math.PI / 2);
const seaBase = seaGeo.attributes.position.array.slice();
const sea = new THREE.Mesh(seaGeo, M.sea);
sea.position.set(-8, -0.62, 0);
sea.receiveShadow = true;
scene.add(sea);

// foam patches drifting against the quay edge
const foamPatches = [];
for (let i = 0; i < 26; i++) {
  const f = new THREE.Mesh(new THREE.CircleGeometry(0.28 + dress() * 0.5, 9), M.foam);
  f.rotation.x = -Math.PI / 2;
  f.position.set(-5.6 + dress() * 1.6, -0.5, -4.4 + dress() * 8.8);
  f.scale.y = 0.55;
  scene.add(f);
  foamPatches.push({ mesh: f, phase: dress() * 6.28 });
}

// ---------- quay ----------
const quay = new THREE.Group();
scene.add(quay);
{
  const slab = box(10.6, 0.7, 8.6, M.graniteDark, 0.35, -0.36, 0);
  quay.add(slab);
  const wall = box(0.5, 1.5, 8.6, M.rock, -4.95, -0.8, 0); // sea wall face
  quay.add(wall);
  // per-cell paving slabs with tonal variation; lane rows get a
  // weathered teal wash so the surge lanes read on the quay too
  const laneRows = new Set();
  for (const lv of LEVELS) for (const r of lv.lanes) laneRows.add(r);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const tone = 0.9 + dress() * 0.22;
    const mat = new THREE.MeshStandardMaterial({
      map: pavingTex, bumpMap: pavingTex, bumpScale: 0.35,
      color: new THREE.Color(0xd9dcc9).multiplyScalar(tone), roughness: 0.94,
    });
    if (laneRows.has(y) && x < 8) mat.color.lerp(new THREE.Color(0x3f7a6e), 0.26);
    const p = cellToWorld(x, y);
    const cell = box(0.94, 0.07, 0.94, mat, p.x, 0.015, p.z);
    cell.castShadow = false;
    quay.add(cell);
  }
  // brass mooring bollards along the west edge + rope swags
  for (let y = 0; y < H; y++) {
    const p = cellToWorld(0, y);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.34, 10), M.brass);
    b.position.set(p.x - 0.62, 0.17, p.z);
    b.castShadow = true;
    quay.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.brass);
    cap.position.set(p.x - 0.62, 0.36, p.z);
    quay.add(cap);
  }
  // tarred-timber crates + barrels dressing the east street
  for (let i = 0; i < 7; i++) {
    const z = -3.6 + i * 1.2 + dress() * 0.4;
    if (i % 2) quay.add(box(0.55, 0.55, 0.55, M.timber, 5.15, 0.28, z));
    else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.62, 12), M.timber);
      barrel.position.set(5.15, 0.31, z);
      barrel.castShadow = true; barrel.receiveShadow = true;
      quay.add(barrel);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 18), M.brass);
      hoop.rotation.x = Math.PI / 2; hoop.position.set(5.15, 0.45, z);
      quay.add(hoop);
    }
  }
}

// lane markers: foam chevrons + buoy on the sea at each surge lane
const laneGroup = new THREE.Group();
scene.add(laneGroup);
let laneChevrons = [];
function buildLaneMarkers(level) {
  laneGroup.clear();
  laneChevrons = [];
  // telegraphed surge strips on the quay: west lanes + north columns
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0x2e7a6e, roughness: 0.35, transparent: true, opacity: 0.15, depthWrite: false });
  const northStripMat = new THREE.MeshStandardMaterial({
    color: 0xa63a2e, roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false });
  for (const row of level.lanes) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.88), stripMat);
    strip.rotation.x = -Math.PI / 2;
    const p = cellToWorld(0, row);
    strip.position.set(-0.5, 0.065, p.z);
    laneGroup.add(strip);
  }
  for (const col of (level.storm ? level.storm.northLanes : [])) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 7), northStripMat);
    strip.rotation.x = -Math.PI / 2;
    const p = cellToWorld(col, 0);
    strip.position.set(p.x, 0.07, 0);
    laneGroup.add(strip);
    // foam chevrons + buoy on the north edge, pointing south
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4), M.foamSolid);
      chev.rotation.set(Math.PI / 2, 0, 0);
      chev.scale.set(1, 1, 0.32);
      chev.position.set(p.x, 0.12, -4.7 - i * 1.05);
      laneGroup.add(chev);
      laneChevrons.push({ mesh: chev, phase: i * 0.9 + col, north: true });
    }
    const buoy = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.42, 10), M.lighthouseRed);
    hull.castShadow = true;
    buoy.add(hull);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M.windowLit);
    lamp.position.y = 0.36;
    buoy.add(lamp);
    buoy.position.set(p.x, 0.05, -7.6);
    laneGroup.add(buoy);
    laneChevrons.push({ mesh: buoy, phase: col * 1.7, buoy: true, north: true });
  }
  for (const row of level.lanes) {
    const p = cellToWorld(0, row);
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4), M.foamSolid);
      chev.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      chev.scale.set(1, 1, 0.32);
      chev.position.set(p.x - 1.6 - i * 1.15, -0.4, p.z);
      laneGroup.add(chev);
      laneChevrons.push({ mesh: chev, phase: i * 0.9 + row });
    }
    const buoy = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.42, 10), M.lighthouseRed);
    hull.castShadow = true;
    buoy.add(hull);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M.windowLit);
    lamp.position.y = 0.36;
    buoy.add(lamp);
    buoy.position.set(p.x - 4.6, -0.42, p.z);
    laneGroup.add(buoy);
    laneChevrons.push({ mesh: buoy, phase: row * 1.7, buoy: true });
  }
}

// ---------- houses ----------
const houseGroup = new THREE.Group();
scene.add(houseGroup);
const houseMeshes = new Map(); // key -> {group, windows:[], floodDisc}
function buildHouse(x, y, i, backdrop = false) {
  const g = new THREE.Group();
  const palette = DISTRICT_HOUSES[currentDistrict] || DISTRICT_HOUSES['The Old Quay'];
  const wallMat = palette[i % palette.length];
  const hgt = backdrop ? 1.9 + dress() * 0.9 : 1.25 + (i % 3) * 0.22;
  const body = box(0.82, hgt, 0.86, wallMat, 0, hgt / 2, 0);
  g.add(body);
  // pitched roof: triangular prism
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.52, 0); roofShape.lineTo(0.52, 0); roofShape.lineTo(0, 0.52); roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.94, bevelEnabled: false });
  const roof = new THREE.Mesh(roofGeo, i % 2 ? M.roofSlate : M.roofRed);
  roof.rotation.y = Math.PI / 2;
  roof.position.set(0.47, hgt, 0);
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);
  const chimney = box(0.18, 0.5, 0.18, M.brick, 0.12, hgt + 0.42, -0.2);
  g.add(chimney);
  g.add(box(0.9, 0.18, 0.94, M.graniteDark, 0, 0.09, 0)); // stone plinth
  g.add(box(0.14, 0.09, 0.98, M.timber, 0, hgt + 0.52, 0)); // roof ridge beam
  const windows = [];
  for (const [wy, wz] of [[0.72, -0.22], [0.72, 0.22], [0.32, 0]]) {
    if (wy > hgt - 0.25) continue;
    const lit = dress() > 0.3;
    const frame = box(0.03, 0.32, 0.28, M.timber, -0.42, wy, wz);
    frame.castShadow = false;
    const win = box(0.04, 0.24, 0.2, lit ? M.windowLit.clone() : M.windowDark, -0.43, wy, wz);
    win.castShadow = false;
    g.add(frame, win);
    windows.push(win);
  }
  // south-face windows: the camera reads the street from the south-east
  for (const [wy, wx] of [[0.72, -0.18], [0.38, 0.16]]) {
    if (wy > hgt - 0.25) continue;
    const lit = dress() > 0.35;
    const frame = box(0.28, 0.32, 0.03, M.timber, wx, wy, 0.43);
    frame.castShadow = false;
    const win = box(0.2, 0.24, 0.04, lit ? M.windowLit.clone() : M.windowDark, wx, wy, 0.44);
    win.castShadow = false;
    g.add(frame, win);
    windows.push(win);
  }
  const door = box(0.05, 0.5, 0.26, M.timber, -0.42, 0.25, 0.3);
  g.add(door);
  const p = cellToWorld(x, y);
  g.position.set(p.x + 0.06, 0.05, p.z);
  if (backdrop) g.position.x += 2.6;
  houseGroup.add(g);
  return { group: g, windows, body };
}
function buildHouses(level) {
  houseGroup.clear();
  houseMeshes.clear();
  level.houses.forEach(([x, y], i) => {
    const h = buildHouse(x, y, i);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshStandardMaterial({ color: 0x2e6f6a, roughness: 0.25, transparent: true, opacity: 0 }));
    disc.rotation.x = -Math.PI / 2;
    const p = cellToWorld(x, y);
    disc.position.set(p.x - 0.2, 0.09, p.z);
    houseGroup.add(disc);
    houseMeshes.set(key(x, y), { ...h, floodDisc: disc });
  });
  for (let i = 0; i < 7; i++) buildHouse(8, i, i + 3, true); // east street backdrop
  // church spire behind the street
  const spire = new THREE.Group();
  spire.add(box(0.9, 2.6, 0.9, M.graniteDark, 0, 1.3, 0));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.9, 4), M.roofSlate);
  tip.position.y = 3.55; tip.rotation.y = Math.PI / 4; tip.castShadow = true;
  spire.add(tip);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), M.cream);
  clock.position.set(-0.46, 2.1, 0); clock.rotation.y = -Math.PI / 2;
  spire.add(clock);
  spire.position.set(8.6, 0, -4.6);
  houseGroup.add(spire);
}

// ---------- reefs ----------
const reefGroup = new THREE.Group();
scene.add(reefGroup);
function buildReefs(level) {
  reefGroup.clear();
  for (const [x, y] of level.reefs) {
    const p = cellToWorld(x, y);
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + dress() * 0.2, 0), M.rock);
      r.position.set((dress() - 0.5) * 0.55, 0.14 + dress() * 0.22, (dress() - 0.5) * 0.55);
      r.rotation.set(dress() * 3, dress() * 3, dress() * 3);
      r.castShadow = true; r.receiveShadow = true;
      g.add(r);
    }
    const foam = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 7, 20), M.foamSolid);
    foam.rotation.x = Math.PI / 2; foam.position.y = 0.07; foam.scale.z = 0.5;
    g.add(foam);
    g.position.set(p.x, 0.02, p.z);
    reefGroup.add(g);
  }
}

// ---------- blocks (placed granite) ----------
function wedgeGeometry(dir) {
  // Plan triangle: 'N' wedge solid on NE/SE/SW (throws E->N);
  // 'S' wedge solid on NW/NE/SE (throws E->S). Extruded up.
  const pts = dir === 'N'
    ? [[0.46, -0.46], [0.46, 0.46], [-0.46, 0.46]]
    : [[-0.46, -0.46], [0.46, -0.46], [0.46, 0.46]];
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  shape.lineTo(pts[1][0], pts[1][1]);
  shape.lineTo(pts[2][0], pts[2][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.78, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
  geo.rotateX(Math.PI / 2); // shape XY -> plan XZ, extrusion -> down
  geo.translate(0, 0.83, 0);
  return geo;
}
function makeBlockMesh(block, ghost = false, invalid = false) {
  const g = new THREE.Group();
  const mat = ghost
    ? new THREE.MeshStandardMaterial({ color: invalid ? 0xd86a52 : 0x9fd8cf, roughness: 0.4, transparent: true, opacity: invalid ? 0.38 : 0.45, emissive: invalid ? 0x5e1c10 : 0x0d3330, emissiveIntensity: 0.7 })
    : M.granite;
  if (block.type === 'straight') {
    const body = box(0.88, 0.7, 0.88, mat, 0, 0.42, 0);
    const cap = box(0.76, 0.16, 0.76, ghost ? mat : M.graniteTop, 0, 0.84, 0);
    const groove = box(0.9, 0.07, 0.9, ghost ? mat : M.graniteDark, 0, 0.55, 0);
    g.add(groove);
    const plinth = box(0.96, 0.16, 0.96, ghost ? mat : M.graniteDark, 0, 0.1, 0);
    g.add(body, cap, plinth);
    if (!ghost) { // iron lifting ring set into the cap
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 7, 16), M.brassBright);
      ring.rotation.x = Math.PI / 2.6; ring.position.y = 0.94; ring.castShadow = true;
      g.add(ring);
    }
    if ((block.height || 1) >= 2) {
      g.add(box(0.7, 0.5, 0.7, mat, 0, 1.12, 0));
      g.add(box(0.8, 0.13, 0.8, ghost ? mat : M.brassBright, 0, 0.95, 0)); // brass tide band
      g.add(box(0.58, 0.12, 0.58, ghost ? mat : M.graniteTop, 0, 1.42, 0));
    }
  } else {
    const wedge = new THREE.Mesh(wedgeGeometry(block.dir || 'N'), mat);
    wedge.castShadow = true; wedge.receiveShadow = true;
    g.add(wedge);
    // brass arrow plate on top showing the throw direction
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.66, 4), ghost ? mat : M.brassBright);
    arrow.rotation.x = block.dir === 'S' ? Math.PI / 2 : -Math.PI / 2;
    arrow.scale.z = 0.35;
    arrow.position.set(0.14, 0.92, 0);
    g.add(arrow);
    const plinth = box(0.96, 0.14, 0.96, ghost ? mat : M.graniteDark, 0, 0.08, 0);
    g.add(plinth);
  }
  if (!ghost) {
    // barnacle clusters + foam collar: this granite lives in the sea
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045 + dress() * 0.04, 0), M.barnacle);
      const side = Math.floor(dress() * 4);
      const off = (dress() - 0.5) * 0.7;
      b.position.set(side === 0 ? -0.44 : side === 1 ? 0.44 : off, 0.14 + dress() * 0.3,
        side === 2 ? -0.44 : side === 3 ? 0.44 : off);
      g.add(b);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 7, 22), M.foamSolid);
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.06; collar.scale.z = 0.55;
    g.add(collar);
  }
  return g;
}
const blockGroup = new THREE.Group();
scene.add(blockGroup);
const blockMeshes = new Map();
function syncBlocks(animateKey = null) {
  for (const [k, mesh] of blockMeshes) {
    if (!state.placements.has(k)) { blockGroup.remove(mesh); blockMeshes.delete(k); }
  }
  for (const [k, block] of state.placements) {
    const sig = block.type + ':' + (block.dir || '') + ':' + (block.height || 1);
    const existing = blockMeshes.get(k);
    if (existing && existing.userData.sig === sig) continue;
    if (existing) blockGroup.remove(existing);
    const [x, y] = k.split(',').map(Number);
    const mesh = makeBlockMesh(block);
    const p = cellToWorld(x, y);
    mesh.position.set(p.x, 0.05, p.z);
    mesh.userData.sig = sig;
    mesh.userData.born = performance.now();
    mesh.userData.animate = k === animateKey;
    blockGroup.add(mesh);
    blockMeshes.set(k, mesh);
  }
}

// ---------- cursor + ghost ----------
const cursorGroup = new THREE.Group();
scene.add(cursorGroup);
{
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const armA = box(0.3, 0.07, 0.09, M.brass, sx * 0.36, 0.1, sz * 0.48);
    const armB = box(0.09, 0.07, 0.3, M.brass, sx * 0.48, 0.1, sz * 0.36);
    cursorGroup.add(armA, armB);
  }
}
let ghostMesh = null;
let ghostValid = true;
function syncCursor() {
  const p = cellToWorld(state.cursor.x, state.cursor.y);
  cursorGroup.position.set(p.x, 0.05, p.z);
  if (ghostMesh) { cursorGroup.remove(ghostMesh); ghostMesh = null; }
  const occupied = state.placements.has(key(state.cursor.x, state.cursor.y));
  const blocked = level.reefs.some(([x, y]) => x === state.cursor.x && y === state.cursor.y)
    || level.houses.some(([x, y]) => x === state.cursor.x && y === state.cursor.y);
  ghostValid = !occupied && !blocked;
  if (!occupied && mode === 'play') {
    ghostMesh = makeBlockMesh(
      { type: state.selected, dir: state.deflDir, height: 1 }, true, blocked);
    ghostMesh.position.y = 0.02;
    cursorGroup.add(ghostMesh);
  }
}

// ---------- backdrop: lighthouse, boats, headland, gulls, rain ----------
let lighthouseBeam = null;
{
  const lh = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62 - i * 0.07, 0.7 - i * 0.07, 0.95, 14),
      i % 2 ? M.white : M.lighthouseRed);
    seg.position.y = 0.5 + i * 0.95;
    seg.castShadow = true;
    lh.add(seg);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 14), M.timber);
  gallery.position.y = 5.3; lh.add(gallery);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), M.windowLit);
  lamp.position.y = 5.75; lh.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 14), M.roofSlate);
  cap.position.y = 6.4; lh.add(cap);
  lighthouseBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 12, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  lighthouseBeam.rotation.z = Math.PI / 2.25;
  lighthouseBeam.position.set(5.4, 5.4, 0);
  const beamPivot = new THREE.Group();
  beamPivot.add(lighthouseBeam);
  beamPivot.position.y = 0;
  lh.add(beamPivot);
  lh.userData.beamPivot = beamPivot;
  const rocks = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), M.rock);
  rocks.scale.y = 0.45; rocks.position.y = -0.5; rocks.castShadow = true;
  lh.add(rocks);
  lh.position.set(-10.3, -0.1, -6.5);
  lh.scale.setScalar(0.76);
  scene.add(lh);
  scene.userData.lighthouse = lh;
}
const boats = [];
for (let i = 0; i < 3; i++) {
  const boat = new THREE.Group();
  const hull = box(1.7, 0.42, 0.62, i === 1 ? M.lighthouseRed : M.timber, 0, 0.1, 0);
  hull.scale.z = 1;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 4), hull.material);
  bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4;
  bow.position.set(1.15, 0.1, 0); bow.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8), M.timber);
  mast.position.y = 1.15; mast.castShadow = true;
  const sail = box(0.06, 1.15, 0.85, new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.9, emissive: 0x554a30, emissiveIntensity: 0.35 }), -0.3, 1.05, 0);
  sail.rotation.z = 0.1;
  const lampM = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), M.windowLit);
  lampM.position.set(0.7, 0.55, 0);
  boat.add(hull, bow, mast, sail, lampM);
  boat.position.set(-8.6 - i * 1.9, -0.5, 2.6 - i * 3.1);
  boat.rotation.y = 0.5 + i * 0.45;
  scene.add(boat);
  boats.push({ group: boat, phase: i * 2.1 });
}
{ // headland + distant cliffs, layered silhouettes in the murk
  const cliffMat = scene.userData.cliffMat = new THREE.MeshStandardMaterial({ color: 0x5a686e, roughness: 1, flatShading: true });
  const farMat = scene.userData.farMat = new THREE.MeshStandardMaterial({ color: 0x6d7a7c, roughness: 1, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(6 + dress() * 4, 3.2 + dress() * 2.2, 7), i % 2 ? cliffMat : farMat);
    c.scale.y = 0.52;
    c.position.set(-22 + i * 9, -0.7, -24 - dress() * 6);
    scene.add(c);
  }
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(5.5 + dress() * 3, 2.8 + dress() * 2, 7), cliffMat);
    c.scale.y = 0.52;
    c.position.set(18 + dress() * 4, -0.7, -11 + i * 7);
    scene.add(c);
  }
  // storm cloud banks
  const cloudMat = scene.userData.cloudMat = new THREE.MeshStandardMaterial({ color: 0x424e55, roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6 + dress() * 2.4, 0), cloudMat);
    cloud.scale.y = 0.32;
    cloud.position.set(-20 + dress() * 40, 13.5 + dress() * 4, -16 + dress() * 8);
    scene.add(cloud);
  }
}
const gulls = [];
for (let i = 0; i < 7; i++) {
  const gull = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xd8dcd4, roughness: 0.9, side: THREE.DoubleSide });
  const wl = box(0.44, 0.025, 0.15, wingMat, -0.23, 0, 0);
  const wr = box(0.44, 0.025, 0.15, wingMat, 0.23, 0, 0);
  wl.castShadow = wr.castShadow = false;
  const bodyG = new THREE.Mesh(new THREE.SphereGeometry(0.11, 9, 7), wingMat);
  bodyG.scale.set(0.8, 0.7, 1.9);
  gull.add(wl, wr, bodyG);
  scene.add(gull);
  gulls.push({ group: gull, wl, wr, r: 6.5 + dress() * 5, h: 5.2 + dress() * 2.6, speed: 0.14 + dress() * 0.12, phase: dress() * 6.28 });
}
// rain streaks
const RAIN_N = 420;
const rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) {
  const x = -13 + dress() * 26, y = dress() * 13, z = -9 + dress() * 18;
  rainPos.set([x, y, z, x + 0.16, y - 0.55, z], i * 6);
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo,
  new THREE.LineBasicMaterial({ color: 0xbcccd2, transparent: true, opacity: 0.34 }));
scene.add(rain);

// splash particles (pooled points)
const P_N = 500;
const pPos = new Float32Array(P_N * 3);
const pVel = new Float32Array(P_N * 3);
const pLife = new Float32Array(P_N);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0xf4f7f2, size: 0.13, transparent: true, opacity: 0.95, depthWrite: false }));
particles.frustumCulled = false;
scene.add(particles);
let pCursor = 0;
function splash(at, n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    const j = pCursor; pCursor = (pCursor + 1) % P_N;
    pPos.set([at.x, at.y, at.z], j * 3);
    const a = dress() * Math.PI * 2, r = (0.4 + dress() * 1.3) * power;
    pVel.set([Math.cos(a) * r, (1.6 + dress() * 2.2) * power, Math.sin(a) * r], j * 3);
    pLife[j] = 0.55 + dress() * 0.5;
  }
}

// ---------- audio (Web Audio synth, no assets) ----------
let audioCtx = null, masterGain = null, seaGain = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = save.settings.muted ? 0 : save.settings.volume / 100 * 0.9;
    masterGain.connect(audioCtx.destination);
    // sea wash: looped filtered noise, slow swell
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = audioCtx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 520;
    seaGain = audioCtx.createGain(); seaGain.gain.value = 0.16;
    const lfo = audioCtx.createOscillator(); lfo.frequency.value = 0.11;
    const lfoGain = audioCtx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(seaGain.gain);
    src.connect(filt); filt.connect(seaGain); seaGain.connect(masterGain);
    src.start(); lfo.start();
  } catch { audioCtx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(masterGain);
  osc.start(t); osc.stop(t + dur + 0.05);
}
function noiseBurst(dur, freq, vol, delay = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const filt = audioCtx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = 0.8;
  const g = audioCtx.createGain(); g.gain.value = vol;
  src.connect(filt); filt.connect(g); g.connect(masterGain);
  src.start(t);
}
const sfx = {
  tick: () => tone(880, 0.06, 'triangle', 0.08),
  cursor: () => tone(520, 0.05, 'triangle', 0.05),
  place: () => { tone(74, 0.32, 'sine', 0.55, 46); noiseBurst(0.18, 300, 0.3); },
  lift: () => { noiseBurst(0.22, 700, 0.18); tone(196, 0.18, 'triangle', 0.14, 262); },
  rotate: () => { noiseBurst(0.14, 900, 0.14); tone(392, 0.1, 'triangle', 0.1); },
  deny: () => { tone(128, 0.16, 'square', 0.07, 96); },
  surge: () => { noiseBurst(1.6, 420, 0.5); tone(58, 1.4, 'sine', 0.4, 40); },
  splash: () => noiseBurst(0.4, 1100, 0.28),
  flood: () => { noiseBurst(0.7, 600, 0.45); tone(110, 0.6, 'sawtooth', 0.12, 65); },
  bell: () => { tone(659, 1.6, 'sine', 0.3); tone(988, 1.2, 'sine', 0.16, null, 0.02); tone(1318, 0.9, 'sine', 0.08, null, 0.04); tone(523, 1.8, 'sine', 0.2, null, 0.35); },
};


// ---------- districts: palette / fog / prop shifts (M3) ----------
// The Old Quay is slate dusk; Lighthouse Reach is colder and clearer
// with the beam carrying further; The Storm Wall is darker, rain-
// heavier, sea gone green-black. Same harbour, worsening weather.
let currentDistrict = 'The Old Quay';
let tideOffset = 0; // high tide raises the sea against the quay
const DISTRICT_HOUSES = {
  'The Old Quay': null, // filled below once materials exist in scope order
};
const DISTRICT_LOOKS = {
  'The Old Quay': {
    sky: ['#39434b', '#5b686e', '#8d9287', '#c2b490'],
    fog: 0x46525a, fogNear: 26, fogFar: 62, sea: 0x1f5750,
    sun: 0xe8d9b0, sunI: 2.1, hemiI: 1.08, rim: 0x57a89b, rimI: 26,
    exposure: 1.12, rain: 0.34, beam: 0.055, boats: 3, gulls: 7,
    cliff: 0x5a686e, far: 0x6d7a7c, cloud: 0x424e55,
  },
  'Lighthouse Reach': {
    sky: ['#2e3a44', '#4d5f68', '#7e8b84', '#c9b98f'],
    fog: 0x3d4c54, fogNear: 30, fogFar: 72, sea: 0x1a4f52,
    sun: 0xf0deb2, sunI: 2.3, hemiI: 1.0, rim: 0x4fae9d, rimI: 34,
    exposure: 1.16, rain: 0.26, beam: 0.1, boats: 3, gulls: 7,
    cliff: 0x4e5e66, far: 0x61737a, cloud: 0x38444c,
  },
  'The Storm Wall': {
    sky: ['#232b31', '#3a464c', '#5f6a63', '#97896c'],
    fog: 0x303c40, fogNear: 20, fogFar: 50, sea: 0x143f3a,
    sun: 0xd9c49a, sunI: 1.7, hemiI: 0.92, rim: 0x3f8a7c, rimI: 20,
    exposure: 1.06, rain: 0.52, beam: 0.085, boats: 1, gulls: 3,
    cliff: 0x424f55, far: 0x525f63, cloud: 0x2c363c,
  },
};
DISTRICT_HOUSES['The Old Quay'] = [M.ochre, M.cream, M.brick, M.cream, M.ochre, M.brick, M.cream];
DISTRICT_HOUSES['Lighthouse Reach'] = [M.cream, M.white, M.brick, M.cream, M.white, M.ochre, M.cream];
DISTRICT_HOUSES['The Storm Wall'] = [M.brick, M.graniteDark, M.ochre, M.brick, M.graniteDark, M.cream, M.brick];
function applyDistrict(name) {
  const look = DISTRICT_LOOKS[name] || DISTRICT_LOOKS['The Old Quay'];
  currentDistrict = name;
  setSky(look.sky);
  scene.fog.color.setHex(look.fog);
  scene.fog.near = look.fogNear;
  scene.fog.far = look.fogFar;
  M.sea.color.setHex(look.sea);
  sun.color.setHex(look.sun);
  sun.intensity = look.sunI;
  hemi.intensity = look.hemiI;
  rim.color.setHex(look.rim);
  rim.intensity = look.rimI;
  renderer.toneMappingExposure = look.exposure;
  rain.material.opacity = look.rain;
  if (lighthouseBeam) lighthouseBeam.material.opacity = look.beam;
  boats.forEach((b, i) => { b.group.visible = i < look.boats; });
  gulls.forEach((g, i) => { g.group.visible = i < look.gulls; });
  if (scene.userData.cliffMat) scene.userData.cliffMat.color.setHex(look.cliff);
  if (scene.userData.farMat) scene.userData.farMat.color.setHex(look.far);
  if (scene.userData.cloudMat) scene.userData.cloudMat.color.setHex(look.cloud);
}

// ---------- game state / screens ----------
let mode = 'menu'; // menu | play | complete
let paused = false;
let level = LEVELS[0];
let state = createState(level);
let surgeAnim = null; // {waves, t, done:Set, onDone}
let trauma = 0;
const isAnimating = () => !!surgeAnim;

const SYSTEM_NOTES = {
  tide: () => level.tide === 'high'
    ? 'High tide: single straights are overtopped. Wedges shed it; F reinforces a straight (2 salvage).'
    : 'Low tide: straight granite stops every wave cold.',
  salvage: () => `Salvage banked: ${state.salvage}. F reinforces a straight (2), V buys an extra ${state.selected} stone (3). Spare stones bank once per harbour.`,
  storm: () => level.storm
    ? `Storm schedule: north water rolls down column${level.storm.northLanes.length > 1 ? 's' : ''} ${level.storm.northLanes.map((c) => c + 1).join(', ')}. A south-throw wedge on top turns it east.`
    : 'Storm glass steady: no north surge this harbour.',
};

let toastTimer = null;
function toast(msg, good = false) {
  const el = $('toast');
  $('toast-text').textContent = msg;
  el.className = 'toast show' + (good ? ' good' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('open', s.id === id);
}
function setPlayChrome(on) {
  for (const id of ['hud', 'stagecard', 'yard', 'controls-line']) $(id).classList.toggle('hidden', !on);
}

function refreshMenu() {
  const wrap = $('level-cards');
  wrap.innerHTML = '';
  let lastDistrict = null;
  for (const lv of LEVELS) {
    if (lv.district !== lastDistrict) {
      lastDistrict = lv.district;
      const d = document.createElement('p');
      d.className = 'district-label';
      d.textContent = lv.district;
      wrap.appendChild(d);
    }
    const btn = document.createElement('button');
    btn.className = 'level-card';
    btn.type = 'button';
    const locked = lv.id > save.unlocked;
    btn.disabled = locked;
    const best = save.best[lv.id];
    btn.innerHTML = `<span class="lc-num">${lv.id}</span>` +
      `<span class="lc-name">${locked ? 'Harbour closed' : lv.name}` +
      `<small>${locked ? 'hold the previous first' : `par ${lv.par} · budget ${lv.budget}${lv.tide === 'high' ? ' · high tide' : ''}${lv.storm ? ' · north storm' : ''}`}</small></span>` +
      `<span class="lc-rank">${best ? best.rank : ''}</span>`;
    btn.addEventListener('click', () => { ensureAudio(); sfx.tick(); startLevel(lv.id); });
    wrap.appendChild(btn);
  }
  const held = Object.keys(save.best).length;
  $('menu-tally').textContent = held
    ? `${held} of ${LEVELS.length} harbours held · salvage banked ${save.salvage}`
    : 'No harbour held yet. The gale is coming either way.';
}

function refreshHud() {
  $('hud-level').textContent = `Harbour ${level.id} — ${level.name}`;
  $('hud-left').textContent = stonesLeft(state);
  $('hud-detail').textContent = `${stonesUsed(state)} / ${state.budget} stones · par ${level.par}`;
  $('hud-bar').style.width = `${(stonesUsed(state) / state.budget) * 100}%`;
  $('hud-par-marker').style.left = `${(level.par / state.budget) * 100}%`;
  const housesEl = $('hud-houses');
  if (!state.lastSurge) { housesEl.textContent = 'Houses untested'; housesEl.className = ''; }
  else if (state.lastSurge.dry) { housesEl.textContent = 'Every house dry'; housesEl.className = 'dry'; }
  else {
    housesEl.textContent = `${state.lastSurge.flooded.length} house${state.lastSurge.flooded.length > 1 ? 's' : ''} flooded`;
    housesEl.className = 'flooded';
  }
  // yard
  $('btn-straight').classList.toggle('selected', state.selected === 'straight');
  $('btn-deflector').classList.toggle('selected', state.selected === 'deflector');
  $('btn-straight').classList.toggle('spent', stockLeft(state, 'straight') <= 0);
  $('btn-deflector').classList.toggle('spent', stockLeft(state, 'deflector') <= 0);
  $('stock-straight').textContent = '×' + stockLeft(state, 'straight');
  $('stock-deflector').textContent = '×' + stockLeft(state, 'deflector');
  $('defl-dir').textContent = state.deflDir === 'N' ? '↗ north' : '↘ south';
  $('glyph-deflector').classList.toggle('flip', state.deflDir === 'S');
  $('btn-surge').disabled = isAnimating();
  // harbour notice rows
  const flooded = state.lastSurge ? state.lastSurge.flooded.length : null;
  const north = level.storm ? level.storm.northLanes : [];
  $('card-rows').innerHTML =
    `<div class="row"><span>Stones laid</span><span>${stonesUsed(state)} / ${state.budget} (par ${level.par})</span></div>` +
    `<div class="row"><span>Surge lanes</span><span>${level.lanes.length} west${north.length ? ' + ' + north.length + ' north' : ''}</span></div>` +
    `<div class="row"><span>Tide</span><span class="${level.tide === 'high' ? 'bad' : 'done'}">${level.tide === 'high' ? 'HIGH — straights drown' : 'low'}</span></div>` +
    `<div class="row"><span>Salvage</span><span>${state.salvage} banked</span></div>` +
    `<div class="row"><span>Houses</span><span class="${flooded === 0 ? 'done' : flooded ? 'bad' : ''}">` +
    `${flooded === null ? 'untested' : flooded === 0 ? 'all dry ✓' : flooded + ' flooded ✗'}</span></div>`;
  $('hint').textContent = level.hint;
  // live system chips (bound in M4, no longer sealed)
  const chipTide = $('chip-tide'), chipSalv = $('chip-salvage'), chipStorm = $('chip-storm');
  chipTide.textContent = level.tide === 'high' ? '≋ Tide HIGH' : '≋ Tide low';
  chipTide.className = 'chip live' + (level.tide === 'high' ? ' warn' : '');
  chipSalv.textContent = `⚓ Salvage ${state.salvage}`;
  chipSalv.className = 'chip live';
  chipStorm.textContent = north.length ? `⛈ Storm N×${north.length}` : '⛈ Storm calm';
  chipStorm.className = 'chip live' + (north.length ? ' warn' : '');
  $('salvage-count').textContent = state.salvage;
  $('btn-reinforce').classList.toggle('spent', state.salvage < 2);
  $('btn-extra').classList.toggle('spent', state.salvage < 3);
}

function startLevel(id) {
  level = LEVELS.find((l) => l.id === id) || LEVELS[0];
  state = createState(level);
  state.salvage = save.salvage;
  surgeAnim = null;
  mode = 'play';
  paused = false;
  applyDistrict(level.district);
  tideOffset = level.tide === 'high' ? 0.3 : 0;
  sea.position.y = -0.62 + tideOffset;
  state.bankSalvage = !save.banked[level.id];
  buildLaneMarkers(level);
  buildHouses(level);
  buildReefs(level);
  blockMeshes.clear();
  blockGroup.clear();
  syncBlocks();
  syncCursor();
  showScreen(null);
  setPlayChrome(true);
  refreshHud();
}

function toMenu() {
  mode = 'menu';
  paused = false;
  surgeAnim = null;
  showScreen('screen-menu');
  setPlayChrome(false);
  refreshMenu();
}

// ---------- actions through the sim ----------
function doAction(action, { quietDenial = false } = {}) {
  if (mode !== 'play' || paused || isAnimating()) return null;
  ensureAudio();
  const before = state.status;
  const r = applyAction(level, state, action);
  if (!r.ok) {
    if (!quietDenial) { toast(r.denial); sfx.deny(); }
    return r;
  }
  if (r.event === 'place') {
    sfx.place();
    syncBlocks(r.at);
    trauma = Math.min(1, trauma + 0.14);
    const [x, y] = r.at.split(',').map(Number);
    const p = cellToWorld(x, y);
    splash(new THREE.Vector3(p.x, 0.25, p.z), 14, 0.6);
  } else if (r.event === 'remove') { sfx.lift(); syncBlocks(); }
  else if (r.event === 'reinforce') {
    sfx.place(); syncBlocks(r.at);
    toast('Reinforced to full height — high water will break on it.', true);
  } else if (r.event === 'extra-stone') {
    sfx.bell(); toast(`Extra ${r.kind} stone bought from the salvage ledger.`, true);
  }
  else if (r.event === 'rotate' || r.event === 'rotate-placed') { sfx.rotate(); syncBlocks(); }
  else if (r.event === 'cycle') sfx.tick();
  else if (r.event === 'cursor') sfx.cursor();
  else if (r.event === 'restage') {
    sfx.lift(); syncBlocks();
    for (const h of houseMeshes.values()) h.floodDisc.material.opacity = 0;
    toast('Quay cleared — lay it again.', true);
  } else if (r.event === 'flooded' || r.event === 'won') {
    startSurgeAnim(r);
  }
  syncCursor();
  refreshHud();
  return r;
}

function startSurgeAnim(r) {
  sfx.surge();
  const waves = r.result.waves.map((w, i) => ({
    ...w, delay: i * 0.3, t: 0, crest: makeCrest(), splashed: false,
  }));
  for (const w of waves) scene.add(w.crest);
  surgeAnim = { waves, t: 0, result: r };
  refreshHud();
}
function makeCrest() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x3d968a, roughness: 0.25, flatShading: true, emissive: 0x14423c, emissiveIntensity: 0.5 }));
  body.scale.set(1.15, 0.62, 0.95);
  body.position.y = 0.28;
  body.castShadow = true;
  g.add(body);
  for (let i = 0; i < 10; i++) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18 + dress() * 0.17, 9, 7), M.foamSolid);
    cap.position.set((dress() - 0.5) * 0.85, 0.55 + dress() * 0.2, (dress() - 0.5) * 0.75);
    g.add(cap);
  }
  // curling foam lip on the leading edge + trailing wash disc
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.13, 8, 18, Math.PI), M.foamSolid);
  lip.rotation.set(0, Math.PI / 2, 0); lip.position.set(0.42, 0.42, 0);
  g.add(lip);
  const wash = new THREE.Mesh(new THREE.CircleGeometry(0.78, 18), M.foam);
  wash.rotation.x = -Math.PI / 2; wash.position.set(-0.35, 0.03, 0);
  g.add(wash);
  g.visible = false;
  return g;
}
function finishSurgeAnim() {
  const r = surgeAnim.result;
  for (const w of surgeAnim.waves) scene.remove(w.crest);
  surgeAnim = null;
  // mark flooded houses in the world
  for (const [k, h] of houseMeshes) {
    const flooded = r.result.flooded.includes(k);
    h.floodDisc.material.opacity = flooded ? 0.75 : 0;
    for (const win of h.windows) {
      if (win.material.emissive) win.material.emissiveIntensity = flooded ? 0.15 : 1.6;
    }
  }
  refreshHud();
  if (r.event === 'won') {
    mode = 'complete';
    sfx.bell();
    save.salvage = state.salvage;
    if (state.bankedNow > 0) save.banked[level.id] = true;
    const prev = save.best[level.id];
    if (!prev || state.score > prev.score) {
      save.best[level.id] = { rank: state.rank, score: state.score, used: stonesUsed(state) };
    }
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, level.id + 1));
    persist();
    $('complete-rank').textContent = state.rank;
    $('complete-title').textContent = `Harbour ${level.id} held — ${level.name}`;
    $('complete-detail').textContent =
      `${stonesUsed(state)} stones against par ${level.par} · ${state.score} pts · ` +
      (state.bankedNow > 0
        ? `${state.bankedNow} spare stone${state.bankedNow === 1 ? '' : 's'} banked as salvage (${state.salvage} in the ledger).`
        : `salvage ledger holds ${state.salvage} (this harbour already banked).`);
    $('btn-next').textContent = level.id < LEVELS.length ? 'Next harbour' : 'Back to the menu';
    setTimeout(() => { showScreen('screen-complete'); setPlayChrome(false); }, 650);
    toast('Every house dry. The harbour holds.', true);
  } else {
    const n = r.result.flooded.length;
    toast(`The surge took ${n} house${n > 1 ? 's' : ''} — rearrange and sound it again.`);
  }
}

// ---------- input ----------
const KEYMAP = {
  ArrowUp: 'N', KeyW: 'N', ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W', ArrowRight: 'E', KeyD: 'E',
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  ensureAudio();
  if (mode === 'play' && !paused) {
    if (KEYMAP[e.code]) { e.preventDefault(); doAction(KEYMAP[e.code], { quietDenial: true }); return; }
    switch (e.code) {
      case 'Space': case 'Enter': e.preventDefault(); doAction('place'); return;
      case 'KeyQ': case 'KeyE': case 'Tab': e.preventDefault(); doAction('cycle'); return;
      case 'KeyR': doAction('rotate'); return;
      case 'KeyX': doAction('remove'); return;
      case 'KeyF': doAction('reinforce'); return;
      case 'KeyV': doAction('extra-stone'); return;
      case 'KeyG': doAction('surge'); return;
      case 'Backspace': e.preventDefault(); doAction('restage'); return;
      case 'KeyP': case 'Escape': openPause(); return;
      case 'KeyM': toggleMute(); return;
    }
  } else if (paused && (e.code === 'KeyP' || e.code === 'Escape')) {
    closePause();
  } else if (e.code === 'KeyM') toggleMute();
});
function openPause() {
  if (mode !== 'play') return;
  paused = true;
  showScreen('screen-pause');
}
function closePause() {
  paused = false;
  showScreen(null);
}
function toggleMute() {
  save.settings.muted = !save.settings.muted;
  if (masterGain) masterGain.gain.value = save.settings.muted ? 0 : save.settings.volume / 100 * 0.9;
  $('btn-mute-hud').textContent = save.settings.muted ? '✕' : '♪';
  persist();
}

// pointer: hover moves the brass cursor, click lays / lifts granite
const raycaster = new THREE.Raycaster();
const quayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05);
function pointerCell(e) {
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(quayPlane, hit)) return null;
  const x = Math.round(hit.x + (W - 1) / 2);
  const y = Math.round(hit.z + (H - 1) / 2);
  if (x < 0 || x >= W || y < 0 || y >= H) return null;
  return { x, y };
}
renderer.domElement.addEventListener('pointermove', (e) => {
  if (mode !== 'play' || paused || isAnimating() || e.pointerType === 'touch') return;
  const cell = pointerCell(e);
  if (cell && (cell.x !== state.cursor.x || cell.y !== state.cursor.y)) {
    doAction({ type: 'cursorTo', ...cell }, { quietDenial: true });
  }
});
renderer.domElement.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (mode !== 'play' || paused || isAnimating()) return;
  const cell = pointerCell(e);
  if (!cell) return;
  doAction({ type: 'cursorTo', ...cell }, { quietDenial: true });
  if (state.placements.has(key(cell.x, cell.y))) doAction('remove');
  else doAction('place');
});

// buttons
$('btn-play').addEventListener('click', () => {
  ensureAudio(); sfx.tick();
  const next = LEVELS.find((l) => l.id <= save.unlocked && !save.best[l.id]) || LEVELS[0];
  startLevel(next.id);
});
$('btn-how').addEventListener('click', () => { ensureAudio(); sfx.tick(); showScreen('screen-how'); });
$('btn-how-back').addEventListener('click', () => { sfx.tick(); showScreen('screen-menu'); });
$('btn-settings').addEventListener('click', () => { ensureAudio(); sfx.tick(); showScreen('screen-settings'); });
$('btn-settings-back').addEventListener('click', () => { sfx.tick(); showScreen(mode === 'play' ? null : 'screen-menu'); if (mode === 'play') paused = false; });
$('btn-pause').addEventListener('click', openPause);
$('btn-mute-hud').addEventListener('click', () => { ensureAudio(); toggleMute(); });
$('btn-resume').addEventListener('click', closePause);
$('btn-pause-restage').addEventListener('click', () => { closePause(); doAction('restage'); });
$('btn-quit').addEventListener('click', toMenu);
$('btn-next').addEventListener('click', () => {
  sfx.tick();
  if (level.id < LEVELS.length) startLevel(level.id + 1);
  else toMenu();
});
$('btn-replay').addEventListener('click', () => { sfx.tick(); startLevel(level.id); });
$('btn-complete-menu').addEventListener('click', () => { sfx.tick(); toMenu(); });
$('btn-straight').addEventListener('click', () => { if (state.selected !== 'straight') doAction('cycle'); });
$('btn-deflector').addEventListener('click', () => { if (state.selected !== 'deflector') doAction('cycle'); });
$('btn-place').addEventListener('click', () => doAction('place'));
$('btn-lift').addEventListener('click', () => doAction('remove'));
$('btn-surge').addEventListener('click', () => doAction('surge'));
$('btn-restage').addEventListener('click', () => doAction('restage'));
$('btn-reinforce').addEventListener('click', () => doAction('reinforce'));
$('btn-extra').addEventListener('click', () => doAction('extra-stone'));
for (const [id, k] of [['chip-tide', 'tide'], ['chip-salvage', 'salvage'], ['chip-storm', 'storm']]) {
  $(id).addEventListener('click', () => { ensureAudio(); sfx.tick(); toast(SYSTEM_NOTES[k](), true); });
}
// settings
$('set-shake').checked = !!save.settings.shake;
$('set-flash').checked = !!save.settings.flash;
$('set-volume').value = save.settings.volume;
$('set-shake').addEventListener('change', (e) => { save.settings.shake = e.target.checked; persist(); });
$('set-flash').addEventListener('change', (e) => { save.settings.flash = e.target.checked; persist(); });
$('set-volume').addEventListener('input', (e) => {
  save.settings.volume = Number(e.target.value);
  if (masterGain && !save.settings.muted) masterGain.gain.value = save.settings.volume / 100 * 0.9;
  persist();
});
if (save.settings.muted) $('btn-mute-hud').textContent = '✕';

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- animation loop ----------
const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  if (!paused) elapsed += dt;
  const t = elapsed;

  // sea surface swell
  const pos = seaGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = seaBase[i * 3], z = seaBase[i * 3 + 2];
    pos.array[i * 3 + 1] =
      Math.sin(x * 0.55 + t * 1.5) * 0.13 +
      Math.cos(z * 0.7 + t * 1.1) * 0.11 +
      Math.sin((x + z) * 0.32 + t * 0.7) * 0.08;
  }
  pos.needsUpdate = true; // flatShading derives face normals in-shader
  seaTex.offset.set((t * 0.008) % 1, (t * 0.005) % 1); // foam-fleck drift

  for (const f of foamPatches) {
    const s = 0.85 + Math.sin(t * 1.6 + f.phase) * 0.22;
    f.mesh.scale.set(s, s * 0.55, 1);
    f.mesh.position.y = -0.5 + tideOffset + Math.sin(t * 1.3 + f.phase) * 0.07;
  }
  for (const c of laneChevrons) {
    if (c.buoy) {
      c.mesh.position.y = (c.north ? 0.05 : -0.42 + tideOffset) + Math.sin(t * 1.8 + c.phase) * 0.12;
      c.mesh.rotation.z = Math.sin(t * 1.4 + c.phase) * 0.16;
    } else {
      const pulse = save.settings.flash ? 0.9 : 0.75 + Math.sin(t * 3.2 - c.phase) * 0.3;
      c.mesh.scale.set(pulse, pulse, 0.32);
      c.mesh.position.y = (c.north ? 0.12 : -0.42 + tideOffset) + Math.sin(t * 2 + c.phase) * 0.05;
    }
  }
  for (const b of boats) {
    b.group.position.y = -0.5 + Math.sin(t * 1.25 + b.phase) * 0.13;
    b.group.rotation.z = Math.sin(t * 0.9 + b.phase) * 0.07;
    b.group.rotation.x = Math.cos(t * 0.7 + b.phase) * 0.05;
  }
  const lh = scene.userData.lighthouse;
  if (lh) lh.userData.beamPivot.rotation.y = t * 0.42;
  for (const g of gulls) {
    const a = t * g.speed + g.phase;
    g.group.position.set(Math.cos(a) * g.r - 2, g.h + Math.sin(t * 0.8 + g.phase) * 0.5, Math.sin(a) * g.r * 0.7);
    g.group.rotation.y = -a;
    const flap = Math.sin(t * 7 + g.phase * 3) * 0.55;
    g.wl.rotation.z = flap;
    g.wr.rotation.z = -flap;
  }
  // rain falls, wraps
  const rp = rainGeo.attributes.position;
  for (let i = 0; i < RAIN_N; i++) {
    let y = rp.array[i * 6 + 1] - dt * 11;
    if (y < 0) y += 13;
    rp.array[i * 6 + 1] = y;
    rp.array[i * 6 + 4] = y - 0.55;
  }
  rp.needsUpdate = true;

  // cursor breathing + ghost bob
  cursorGroup.position.y = 0.05 + Math.sin(t * 3.4) * 0.03;
  if (ghostMesh) ghostMesh.position.y = 0.02 + Math.sin(t * 3.4) * 0.05;
  cursorGroup.visible = mode === 'play' && !paused;

  // block drop-in settle
  const now = performance.now();
  for (const mesh of blockMeshes.values()) {
    if (!mesh.userData.animate) continue;
    const k = Math.min(1, (now - mesh.userData.born) / 260);
    const ease = 1 - Math.pow(1 - k, 3);
    mesh.position.y = 0.05 + (1 - ease) * 1.5;
    mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.05);
    if (k >= 1) { mesh.position.y = 0.05; mesh.scale.setScalar(1); mesh.userData.animate = false; }
  }

  // surge crests travel their wave paths cell by cell
  if (surgeAnim && !paused) {
    surgeAnim.t += Math.min(rawDt, 0.3); // wall-clock surge even at low fps
    let allDone = true;
    for (const w of surgeAnim.waves) {
      const local = surgeAnim.t - w.delay;
      if (local < 0) { allDone = false; continue; }
      // path points: start off-grid west, through cells, exit point
      const pts = [];
      pts.push(w.from === 'N' ? cellToWorld(w.lane, -1.8) : cellToWorld(-1.6, w.lane));
      for (const [x, y] of w.path) pts.push(cellToWorld(x, y));
      if (w.outcome === 'dissipated' && w.path.length >= 2) {
        const [lx, ly] = w.path[w.path.length - 1];
        const [px, py] = w.path[w.path.length - 2];
        pts.push(cellToWorld(lx + Math.sign(lx - px) * 1.4, ly + Math.sign(ly - py) * 1.4));
      } else if (w.outcome === 'dissipated' && w.path.length === 1) {
        const [lx, ly] = w.path[0];
        pts.push(cellToWorld(lx + (w.from === 'N' ? 0 : 1.4), ly + (w.from === 'N' ? 1.4 : 0)));
      }
      const speed = 5.0; // cells per second — readable crest-by-crest (M5)
      const dist = local * speed;
      const seg = Math.floor(dist);
      if (seg >= pts.length - 1) {
        w.crest.visible = false;
        if (!w.splashed) {
          w.splashed = true;
          const end = pts[pts.length - 1];
          if (w.outcome === 'stopped') {
            sfx.splash();
            splash(new THREE.Vector3(end.x + 0.45, 0.55, end.z), 34, 1.15);
            trauma = Math.min(1, trauma + 0.22);
          } else if (w.outcome === 'flooded') {
            sfx.flood();
            splash(new THREE.Vector3(end.x, 0.7, end.z), 46, 1.5);
            trauma = Math.min(1, trauma + 0.45);
          } else {
            splash(new THREE.Vector3(end.x, 0.3, end.z), 16, 0.7);
          }
        }
        continue;
      }
      allDone = false;
      const frac = dist - seg;
      const a = pts[seg], b = pts[seg + 1];
      w.crest.visible = true;
      w.crest.position.set(
        a.x + (b.x - a.x) * frac,
        0.12 + Math.sin(local * 9) * 0.05,
        a.z + (b.z - a.z) * frac);
      const dirx = b.x - a.x, dirz = b.z - a.z;
      if (dirx || dirz) w.crest.rotation.y = Math.atan2(dirx, dirz) - Math.PI / 2;
      const swell = (level.tide === 'high' ? 1.28 : 1) + Math.sin(local * 7) * 0.1;
      w.crest.scale.set(swell, 1, swell);
      if (Math.random() < 0.5) splash(w.crest.position.clone().setY(0.35), 2, 0.45);
    }
    if (allDone && surgeAnim.t > 0.4) finishSurgeAnim();
  }

  // particles
  for (let i = 0; i < P_N; i++) {
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -10; continue; }
    pLife[i] -= dt;
    pVel[i * 3 + 1] -= 7.5 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  pGeo.attributes.position.needsUpdate = true;

  // camera: menu drifts over the live harbour, play holds the quay;
  // trauma shake rides an offset, never the sim
  trauma = Math.max(0, trauma - dt * 1.7);
  const shakeAmp = save.settings.shake ? 0 : trauma * trauma * 0.34;
  const shake = new THREE.Vector3(
    (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp * 0.7, 0);
  if (mode === 'menu') {
    const a = Math.sin(t * 0.07) * 0.34;
    const base = camPlayPos();
    camera.position.set(
      base.x + Math.sin(a) * 6.5,
      base.y - 1.4 + Math.sin(t * 0.11) * 0.7,
      base.z - Math.abs(Math.sin(a)) * 2.2);
    camera.lookAt(-1.2, 0.2, -0.4);
  } else {
    camera.position.lerp(camPlayPos(), 0.045);
    camera.position.add(shake);
    camera.lookAt(CAM_LOOK);
  }

  renderer.render(scene, camera);
}

// ---------- boot ----------
buildLaneMarkers(level);
buildHouses(level);
buildReefs(level);
syncCursor();
refreshMenu();
const deepLevel = Number(params.get('level'));
if (deepLevel >= 1 && deepLevel <= LEVELS.length) startLevel(deepLevel);
else toMenu();
animate();

// test hook (public state only; play goes through real inputs)
window.__breakwater = {
  version: VERSION,
  animating: isAnimating,
  state: () => ({
    level: level.id,
    district: level.district,
    mode,
    status: state.status,
    used: stonesUsed(state),
    left: stonesLeft(state),
    cursor: { ...state.cursor },
    selected: state.selected,
    deflDir: state.deflDir,
    surges: state.surges,
    tide: level.tide || 'low',
    northLanes: level.storm ? [...level.storm.northLanes] : [],
    salvage: state.salvage,
    ghostValid,
    budget: state.budget,
    flooded: state.lastSurge ? [...state.lastSurge.flooded] : null,
    placements: [...state.placements.entries()].map(([k, b]) => ({ at: k, ...b })),
  }),
};
