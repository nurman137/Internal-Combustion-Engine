// Titik awal aplikasi: menyiapkan scene, memuat model, menghubungkan UI, dan menjalankan animasi.

import { createScene } from './scene.js';
import { applyBlueprintStyle, createHighlighter } from './blueprint.js';
import { loadEngine } from './engine.js';
import { createEffects } from './effects.js';
import { createLabels } from './labels.js';
import { createPicker } from './picking.js';
import { createUI } from './ui.js';
import { TEXT } from './content/id.js';

const DEG_PER_SECOND = 180; // kecepatan 1× = 1 siklus (720°) per 4 detik
const DEFAULT_SPEED = 0.5;
// Layar sempit atau pendek (HP tegak/mendatar): label dimatikan dulu agar model tidak tertutup
const MOBILE = window.matchMedia('(max-width: 820px), (max-height: 520px)');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

const canvas = document.getElementById('scene');
const statusEl = document.getElementById('status');
const loader = {
  el: document.getElementById('loader'),
  title: document.getElementById('loader-title'),
  fill: document.getElementById('loader-fill'),
  pct: document.getElementById('loader-pct'),
};
const { scene, camera, controls, start, resetView } = createScene(canvas);

const state = {
  angle: 0, lastAngle: 0, playing: true, speed: DEFAULT_SPEED,
  engine: null, effects: null, labels: null, highlight: null, ui: null,
  selected: null, hovered: null, picker: null, dirty: true,
};

// Nama mesh -> kunci komponen di TEXT.parts
const MESH_TO_PART = new Map();
for (const [key, p] of Object.entries(TEXT.parts)) for (const m of p.meshes) MESH_TO_PART.set(m, key);
const HOUSING = new Set(['Cylinder_Block', 'Cylinder_Head', 'Intake_Port', 'Exhaust_Port']);

function meshesOf(part) {
  return part ? TEXT.parts[part].meshes : [];
}

function refreshHighlight() {
  state.highlight?.set(meshesOf(state.selected), state.hovered !== state.selected ? meshesOf(state.hovered) : []);
  state.labels?.setSelected(state.selected);
  state.labels?.setHovered(state.hovered);
}

function select(part) {
  state.selected = part;
  state.ui.showPart(part);
  refreshHighlight();
  state.dirty = true;
}

function setPlaying(on) {
  state.playing = on;
  state.ui.setPlaying(on);
}

function seek(deg, pause) {
  if (pause) setPlaying(false);
  state.angle = deg;
  state.dirty = true;
}

function render() {
  const k = state.engine.setAngle(state.angle);
  // Perubahan sudut sejak frame lalu, dibungkus ke rentang -360..360 (aman saat lewat 720 -> 0)
  const dDeg = ((state.angle - state.lastAngle + 1080) % 720) - 360;
  state.lastAngle = state.angle;
  const fx = state.effects.update(k, dDeg);
  state.ui.update(k, fx);
}

// Diisi parameter mesin setelah model dimuat; dipakai teks "Lebih dalam" (displacement, CR, ...)
const engineParams = {};

state.ui = createUI({
  params: engineParams,
  initialSpeed: DEFAULT_SPEED,
  onPlayToggle: () => setPlaying(!state.playing),
  onSeek: seek,
  onSpeed: (x) => { state.speed = x; },
  onToggle: (key, on) => {
    const root = state.engine?.root;
    if (key === 'labels') state.labels?.setVisible(on);
    if (key === 'belt' && root) root.getObjectByName('Timing_Belt').visible = on;
    if (key === 'housing' && root) for (const n of HOUSING) root.getObjectByName(n).visible = on;
    state.dirty = true;
  },
  onReset: resetView,
  onSelect: select,
});
// Hormati pengaturan "kurangi gerakan" di perangkat: mulai dalam keadaan jeda
setPlaying(!REDUCED_MOTION.matches);
statusEl.textContent = TEXT.status.loading;
loader.title.textContent = TEXT.loader.title;

function setLoadProgress(pct) {
  loader.fill.style.width = `${pct}%`;
  loader.pct.textContent = `${pct}%`;
  statusEl.textContent = TEXT.status.loadingPct(pct);
  if (pct >= 100) loader.title.textContent = TEXT.loader.decoding; // dekompresi Draco + menyiapkan gaya
}

// Keyboard: spasi = putar/jeda, panah kiri/kanan = geser 5°
window.addEventListener('keydown', (e) => {
  if (!state.engine || e.target.closest('input, button, summary, a')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!state.playing);
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    seek((state.angle + (e.code === 'ArrowRight' ? 5 : -5) + 720) % 720, true);
  } else if (e.code === 'Escape') {
    select(null);
  }
});

loadEngine(setLoadProgress)
  .then((engine) => {
    const parts = applyBlueprintStyle(engine.root);
    state.effects = createEffects(engine, parts);
    state.highlight = createHighlighter(parts);
    scene.add(engine.root);
    engine.root.updateMatrixWorld(true);
    state.engine = engine;

    Object.assign(engineParams, engine.params);

    const names = Object.fromEntries(Object.entries(TEXT.parts).map(([k, p]) => [k, p.name]));
    state.labels = createLabels({
      root: engine.root,
      camera,
      container: document.getElementById('callouts'),
      svg: document.getElementById('callout-lines'),
      names,
      onSelect: (part) => select(state.selected === part ? null : part),
    });
    // Di HP label disembunyikan dulu agar model tidak tertutup
    if (MOBILE.matches) document.getElementById('toggle-labels').click();

    state.picker = createPicker({
      canvas,
      camera,
      root: engine.root,
      meshToPart: (name) => MESH_TO_PART.get(name) ?? null,
      isHousing: (name) => HOUSING.has(name),
      onPick: (part) => select(part),
      onHover: (part) => {
        if (part === state.hovered) return;
        state.hovered = part;
        refreshHighlight();
      },
    });

    window.__ice = { state, engine, camera, controls }; // untuk debugging di konsol browser
    setLoadProgress(100);
    statusEl.textContent = TEXT.status.ready;
    loader.el.classList.add('is-done');
  })
  .catch((err) => {
    console.error(err);
    statusEl.textContent = TEXT.status.error;
    loader.el.classList.add('is-error');
    loader.title.textContent = TEXT.loader.error;
  });

start((dt) => {
  if (!state.engine) return;
  if (state.playing) {
    state.angle = (state.angle + DEG_PER_SECOND * state.speed * dt) % 720;
    state.dirty = true;
  }
  if (state.dirty) {
    render();
    state.dirty = false;
  }
  state.picker?.update();
  state.labels.update(); // label ikut kamera, jadi diperbarui setiap frame
});
