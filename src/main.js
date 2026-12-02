// Titik awal aplikasi: menyiapkan scene, memuat model, dan menjalankan animasi siklus.

import { createScene } from './scene.js';
import { applyBlueprintStyle } from './blueprint.js';
import { loadEngine } from './engine.js';
import { createEffects } from './effects.js';
import { strokeAt } from './cycle.js';
import { TEXT } from './content/id.js';

const DEG_PER_SECOND = 180; // 1 siklus (720°) ≈ 4 detik — sengaja lambat agar mudah diikuti

const canvas = document.getElementById('scene');
const statusEl = document.getElementById('status');
const playBtn = document.getElementById('play');
const angleInput = document.getElementById('angle');
const angleOut = document.getElementById('angle-value');
const strokeOut = document.getElementById('stroke');

const { scene, camera, controls, start } = createScene(canvas);

const state = { angle: 0, lastAngle: 0, playing: true, engine: null, effects: null };

function render() {
  if (!state.engine) return;
  const k = state.engine.setAngle(state.angle);
  // Perubahan sudut sejak frame lalu, dibungkus ke rentang -360..360 (aman saat lewat 720 -> 0)
  const dDeg = ((state.angle - state.lastAngle + 1080) % 720) - 360;
  state.lastAngle = state.angle;
  state.effects.update(k, dDeg);
  const s = TEXT.strokes[strokeAt(k.deg).key];
  angleInput.value = Math.round(k.deg);
  angleOut.textContent = `${String(Math.round(k.deg)).padStart(3, '0')}°`;
  strokeOut.innerHTML = `<em>${s.name}</em> · ${s.id}`;
}

function setPlaying(on) {
  state.playing = on;
  playBtn.textContent = on ? TEXT.controls.pause : TEXT.controls.play;
  playBtn.setAttribute('aria-pressed', String(on));
}

playBtn.addEventListener('click', () => setPlaying(!state.playing));
angleInput.addEventListener('input', () => {
  setPlaying(false);
  state.angle = Number(angleInput.value);
  render();
});

setPlaying(true);
statusEl.textContent = TEXT.status.loading;

loadEngine((pct) => (statusEl.textContent = TEXT.status.loadingPct(pct)))
  .then((engine) => {
    const parts = applyBlueprintStyle(engine.root);
    state.effects = createEffects(engine, parts);
    scene.add(engine.root);
    state.engine = engine;
    window.__ice = { state, engine, camera, controls }; // untuk debugging di konsol browser
    statusEl.textContent = TEXT.status.ready;
    render();
  })
  .catch((err) => {
    console.error(err);
    statusEl.textContent = TEXT.status.error;
  });

start((dt) => {
  if (state.playing && state.engine) {
    state.angle = (state.angle + DEG_PER_SECOND * dt) % 720;
    render();
  }
});
