// Titik awal aplikasi: menyiapkan scene, memuat mesin, menghubungkan UI, dan menjalankan animasi.

import { createScene } from './scene.js';
import { applyBlueprintStyle, createHighlighter } from './blueprint.js';
import { loadEngine } from './engine.js';
import { createEffects } from './effects.js';
import { createLabels } from './labels.js';
import { createPicker } from './picking.js';
import { createUI } from './ui.js';
import { ENGINES, ENGINE_KEYS } from './engines.js';
import { TEXT } from './content/id.js';

const DEG_PER_SECOND = 180; // kecepatan 1× = setengah putaran crank per detik (mesin 4-tak: 1 siklus per 4 detik)
const DEFAULT_SPEED = 0.5;
// Layar sempit atau pendek (HP tegak/mendatar): label dimatikan dulu agar model tidak tertutup
const MOBILE = window.matchMedia('(max-width: 820px), (max-height: 520px)');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
// Nama mesin di alamat halaman (?mesin=mobil) <-> kunci di engines.js
const URL_NAMES = { motor: 'motor', car: 'mobil', ship: 'kapal' };

const canvas = document.getElementById('scene');
const statusEl = document.getElementById('status');
const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');
const loaderPct = document.getElementById('loader-pct');
const { scene, camera, controls, start, resetView, frame, focusOn } = createScene(canvas);

const state = {
  angle: 0, lastAngle: 0, playing: true, speed: DEFAULT_SPEED, dirty: true,
  key: null, active: null, loading: false, focus: 1,
  labels: null, selected: null, hovered: null,
  toggles: { labels: !MOBILE.matches, drive: true, housing: true },
};
const cache = {}; // mesin yang sudah dimuat: { engine, parts, effects, highlight, profile, meshToPart }

// Parameter mesin aktif; dipakai teks "Lebih dalam" (displacement, compression ratio, ...)
const engineParams = {};

function meshesOf(part) {
  return part && state.active ? state.active.profile.parts[part] ?? [] : [];
}

function refreshHighlight() {
  state.active?.highlight.set(meshesOf(state.selected),
    state.hovered !== state.selected ? meshesOf(state.hovered) : []);
  state.labels?.setSelected(state.selected);
  state.labels?.setHovered(state.hovered);
}

function select(part) {
  state.selected = part;
  ui.showPart(part);
  refreshHighlight();
  state.dirty = true;
}

function setPlaying(on) {
  state.playing = on;
  ui.setPlaying(on);
}

function seek(deg, pause) {
  if (pause) setPlaying(false);
  const len = cycleLength();
  state.angle = ((deg % len) + len) % len;
  state.dirty = true;
}

function cycleLength() {
  return state.active?.engine.cycle.length ?? 720;
}

function updateCylinderUI() {
  const { engine } = state.active;
  ui.setCylinders({
    count: engine.cylinders.length,
    offsets: engine.cylinders.map((c) => c.offset),
    focus: state.focus,
    firingOrder: engine.params.firing_order,
    cycle: engine.cycle,
  });
  state.dirty = true;
}

function applyToggles() {
  const { engine, profile } = state.active;
  for (const n of profile.drive) {
    const o = engine.root.getObjectByName(n);
    if (o) o.visible = state.toggles.drive;
  }
  for (const n of profile.housing) {
    const o = engine.root.getObjectByName(n);
    if (o) o.visible = state.toggles.housing;
  }
  state.labels?.setVisible(state.toggles.labels);
  state.dirty = true;
}

function setLoadProgress(pct) {
  loaderFill.style.width = `${pct}%`;
  loaderPct.textContent = `${pct}%`;
  statusEl.textContent = TEXT.status.loadingPct(pct);
  if (pct >= 100) ui.setLoading(TEXT.loader.decoding); // dekompresi Draco + menyiapkan gaya
}

async function prepare(key) {
  if (cache[key]) return cache[key];
  const profile = ENGINES[key];
  loaderEl.classList.remove('is-done', 'is-error');
  setLoadProgress(0);
  ui.setLoading(TEXT.engines[key].loading);
  const engine = await loadEngine(profile.model, setLoadProgress);
  const parts = applyBlueprintStyle(engine.root, profile.housing);
  const meshToPart = new Map();
  for (const [part, meshes] of Object.entries(profile.parts)) for (const m of meshes) meshToPart.set(m, part);
  cache[key] = {
    key, profile, engine, parts, meshToPart,
    effects: createEffects(engine, parts),
    highlight: createHighlighter(parts),
  };
  return cache[key];
}

/** Ganti mesin yang ditampilkan (memuat modelnya dulu bila belum pernah). */
async function activate(key, { initial = false } = {}) {
  if (state.loading || state.key === key) return;
  state.loading = true;
  try {
    const entry = await prepare(key);
    if (state.selected) select(null);
    state.hovered = null;
    if (state.active) scene.remove(state.active.engine.root);
    state.labels?.destroy();

    state.active = entry;
    state.key = key;
    state.angle %= entry.engine.cycle.length; // siklus 2-tak hanya 360°
    state.lastAngle = state.angle;
    state.focus = 1;
    for (const k of Object.keys(engineParams)) delete engineParams[k];
    Object.assign(engineParams, entry.engine.params);
    scene.add(entry.engine.root);
    entry.engine.root.updateMatrixWorld(true);
    frame(entry.engine.root, entry.profile.viewDir, !initial, entry.profile.frameExclude ?? []);

    state.labels = createLabels({
      root: entry.engine.root,
      camera,
      container: document.getElementById('callouts'),
      svg: document.getElementById('callout-lines'),
      anchors: entry.profile.labels,
      names: Object.fromEntries(Object.keys(entry.profile.parts).map((p) => [p, TEXT.parts[p].name])),
      onSelect: (part) => select(state.selected === part ? null : part),
    });
    applyToggles();
    ui.setEngine(key, {
      sheet: entry.profile.sheet,
      sheets: String(ENGINE_KEYS.length).padStart(2, '0'),
      driveToggle: entry.profile.driveToggle,
    });
    updateCylinderUI();

    const url = new URL(window.location.href);
    url.searchParams.set('mesin', URL_NAMES[key]);
    window.history.replaceState(null, '', url);

    window.__ice = { state, engine: entry.engine, camera, controls, activate }; // untuk debugging
    setLoadProgress(100);
    statusEl.textContent = TEXT.status.ready;
    loaderEl.classList.add('is-done');
  } catch (err) {
    console.error(err);
    statusEl.textContent = TEXT.status.error;
    loaderEl.classList.remove('is-done');
    loaderEl.classList.add('is-error');
    ui.setLoading(TEXT.loader.error);
  } finally {
    state.loading = false;
  }
}

const ui = createUI({
  params: engineParams,
  engineKeys: ENGINE_KEYS,
  initialSpeed: DEFAULT_SPEED,
  onEngine: (key) => activate(key),
  onPlayToggle: () => setPlaying(!state.playing),
  onSeek: seek,
  // Tombol fase di strip: lompat ke sudut global awal fase (dihitung ui.js)
  onJump: (deg) => seek(deg, false),
  onSpeed: (x) => { state.speed = x; },
  onToggle: (key, on) => {
    state.toggles[key] = on;
    if (state.active) applyToggles();
  },
  onReset: resetView,
  onSelect: select,
  // Kamera terbang ke ruang bakar silinder yang sedang dijelaskan (jarak sebanding ukuran silinder)
  onFocusCamera: () => {
    if (!state.active) return;
    const { engine, profile } = state.active;
    const P = engine.params;
    const gas = engine.cylinders[state.focus - 1].gas;
    const point = gas.position.clone();
    point.y = P.deck_z - 0.35 * P.stroke;
    focusOn(point, profile.viewDir, Math.max(P.bore * 5, P.stroke * 1.6));
  },
  onFocus: (i) => {
    state.focus = i;
    updateCylinderUI();
  },
});

// Tombol tampilan mengikuti status awal (label mati di layar kecil)
document.getElementById('toggle-labels').setAttribute('aria-pressed', String(state.toggles.labels));
// Hormati pengaturan "kurangi gerakan" di perangkat: mulai dalam keadaan jeda
setPlaying(!REDUCED_MOTION.matches);
statusEl.textContent = TEXT.status.loading;

// Keyboard: spasi = putar/jeda, panah kiri/kanan = geser 5°, Esc = tutup info komponen
window.addEventListener('keydown', (e) => {
  if (!state.active || e.target.closest('input, button, summary, a')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!state.playing);
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    seek(state.angle + (e.code === 'ArrowRight' ? 5 : -5), true);
  } else if (e.code === 'Escape') {
    select(null);
  }
});

const picker = createPicker({
  canvas,
  camera,
  getRoot: () => (state.loading ? null : state.active?.engine.root),
  meshToPart: (name) => state.active?.meshToPart.get(name) ?? null,
  isHousing: (name) => state.active?.profile.housing.includes(name) ?? false,
  onPick: (part) => select(part),
  onHover: (part) => {
    if (part === state.hovered) return;
    state.hovered = part;
    refreshHighlight();
  },
});

const fromUrl = new URLSearchParams(window.location.search).get('mesin');
const firstKey = ENGINE_KEYS.find((k) => URL_NAMES[k] === fromUrl) ?? ENGINE_KEYS[0];
activate(firstKey, { initial: true });

start((dt) => {
  if (!state.active) return;
  if (state.playing) {
    state.angle = (state.angle + DEG_PER_SECOND * state.speed * dt) % cycleLength();
    state.dirty = true;
  }
  if (state.dirty) {
    const { engine, effects } = state.active;
    const pose = engine.setAngle(state.angle);
    // Perubahan sudut sejak frame lalu, dibungkus ke (−len/2, len/2] (aman saat sudut kembali ke 0)
    const len = engine.cycle.length;
    const dDeg = ((state.angle - state.lastAngle + len * 1.5) % len) - len / 2;
    state.lastAngle = state.angle;
    ui.update(pose, effects.update(pose, dDeg));
    state.dirty = false;
  }
  picker.update();
  state.labels?.update(); // label ikut kamera, jadi diperbarui setiap frame
});
