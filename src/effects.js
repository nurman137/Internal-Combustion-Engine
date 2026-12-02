// Efek visual siklus: warna gas di silinder, kilatan busi + cahaya pembakaran,
// dan partikel aliran gas di saluran intake/exhaust.
// Semua efek dikendalikan oleh sudut crank (bukan waktu), jadi ikut berhenti/mundur saat slider digeser.

import * as THREE from 'three';
import { cssColor } from './blueprint.js';

// Busi menyala sedikit sebelum TDC (spark advance), puncak di 354°
export const SPARK = { start: 348, peak: 354, end: 364 };
// Pembakaran merambat beberapa derajat setelah percikan, lalu gas mendingin menuju exhaust
const FLAME = { grow: 14, fadeStart: 380, glowEnd: 450 };
// Kecepatan partikel: bagian jalur yang ditempuh per derajat crank saat katup terbuka penuh
const FLOW_PER_DEG = 0.013;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Tekstur titik/kilau bulat dari gradien radial (warna dari token CSS). */
function glowTexture(stops) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Partikel yang mengalir sepanjang jalur saluran (flow_path dari engine.glb). */
function createFlow(portNode, color, count, dotTex) {
  const flat = portNode.userData.flow_path;
  const pts = [];
  for (let i = 0; i < flat.length; i += 3) pts.push(new THREE.Vector3(flat[i], flat[i + 1], flat[i + 2]));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const radius = portNode.userData.flow_radius ?? 5;

  const t = new Float32Array(count);
  const offsets = [];
  for (let i = 0; i < count; i++) {
    t[i] = i / count;
    offsets.push(new THREE.Vector3().randomDirection().multiplyScalar(radius * Math.sqrt(Math.random())));
  }

  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 9, map: dotTex, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = `${portNode.name}__flow`;
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.raycast = () => {};

  const p = new THREE.Vector3();
  function update(advance, intensity) {
    for (let i = 0; i < count; i++) {
      t[i] = (((t[i] + advance) % 1) + 1) % 1;
      curve.getPointAt(t[i], p).add(offsets[i]);
      pos.set([p.x, p.y, p.z], i * 3);
      // muncul halus di awal jalur, memudar di ujung
      const b = intensity * smoothstep(0, 0.1, t[i]) * (1 - smoothstep(0.75, 1, t[i]));
      col.set([color.r * b, color.g * b, color.b * b], i * 3);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    points.visible = intensity > 0.001;
  }
  return { points, update };
}

export function createEffects(engine, parts) {
  const { root, params } = engine;
  const C = {
    mixture: cssColor('--bp-mixture').color,
    combustion: cssColor('--bp-combustion').color,
    exhaust: cssColor('--bp-exhaust').color,
  };

  // --- Gas di ruang bakar ---------------------------------------------------
  const gasMats = ['Combustion_Gas', 'Combustion_Gas_Dome'].map((n) => parts.get(n).fill);

  function gasLook(d) {
    const color = new THREE.Color();
    let opacity;
    if (d < 180) {
      // Intake: campuran udara-bahan bakar mulai mengisi silinder
      color.copy(C.mixture);
      opacity = 0.22 + 0.28 * (d / 180);
    } else if (d < SPARK.peak) {
      // Compression: campuran dipadatkan, terlihat makin pekat
      color.copy(C.mixture);
      opacity = 0.5 + 0.3 * ((d - 180) / (SPARK.peak - 180));
    } else if (d < 540) {
      // Power: menyala oranye, lalu mendingin menjadi gas buang
      const ignite = clamp01((d - SPARK.peak) / FLAME.grow);
      const cool = smoothstep(FLAME.fadeStart, 540, d);
      color.copy(C.mixture).lerp(C.combustion, ignite).lerp(C.exhaust, cool);
      opacity = 0.8 + 0.15 * ignite - 0.3 * cool;
    } else {
      // Exhaust: gas buang didorong keluar, makin tipis
      color.copy(C.exhaust);
      opacity = 0.65 - 0.43 * ((d - 540) / 180);
    }
    return { color, opacity };
  }

  // --- Busi & cahaya pembakaran --------------------------------------------
  const plug = root.getObjectByName('Spark_Plug');
  const sparkPos = plug.position.clone().add(new THREE.Vector3(0, -2.4, 0)); // celah elektroda

  const sparkTex = glowTexture([
    [0, token('--bp-line')], [0.15, token('--bp-highlight')], [0.45, token('--bp-combustion')], [1, 'transparent'],
  ]);
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sparkTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
  }));
  spark.position.copy(sparkPos);
  spark.renderOrder = 4;
  spark.raycast = () => {};

  const flameTex = glowTexture([[0, token('--bp-combustion')], [1, 'transparent']]);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
  }));
  flame.position.set(0, params.deck_z - 4, 0);
  flame.renderOrder = 4;
  flame.raycast = () => {};

  const light = new THREE.PointLight(C.combustion, 0, 260, 1);
  light.position.copy(sparkPos);

  root.add(spark, flame, light);

  // --- Aliran gas -----------------------------------------------------------
  const dotTex = glowTexture([[0, token('--bp-line')], [0.35, token('--bp-line')], [1, 'transparent']]);
  const intake = createFlow(root.getObjectByName('Intake_Port'), C.mixture, 90, dotTex);
  const exhaust = createFlow(root.getObjectByName('Exhaust_Port'), C.exhaust, 90, dotTex);
  root.add(intake.points, exhaust.points);

  /**
   * Perbarui semua efek.
   * @param k      hasil kinematika (deg, intakeLift, exhaustLift, ...)
   * @param dDeg   perubahan sudut sejak frame sebelumnya (bisa negatif saat slider digeser mundur)
   */
  function update(k, dDeg) {
    const d = k.deg;

    const { color, opacity } = gasLook(d);
    for (const m of gasMats) {
      m.color.copy(color);
      m.opacity = opacity;
    }

    // Kilatan busi: segitiga naik-turun di sekitar SPARK.peak
    const s = d >= SPARK.start && d <= SPARK.end
      ? (d < SPARK.peak
        ? (d - SPARK.start) / (SPARK.peak - SPARK.start)
        : 1 - (d - SPARK.peak) / (SPARK.end - SPARK.peak))
      : 0;
    // Nyala pembakaran: kuat setelah percikan lalu meredup
    const g = d >= SPARK.peak && d < FLAME.glowEnd
      ? clamp01((d - SPARK.peak) / 6) * (1 - (d - SPARK.peak) / (FLAME.glowEnd - SPARK.peak)) ** 2
      : 0;
    const flicker = g > 0 ? 0.85 + 0.15 * Math.random() : 1;

    spark.visible = s > 0;
    spark.scale.setScalar(10 + 40 * s);
    spark.material.opacity = s;

    flame.visible = g > 0.01;
    flame.scale.setScalar(params.bore * (0.5 + 0.6 * g));
    flame.material.opacity = 0.9 * g * flicker;

    light.intensity = 260 * s + 160 * g * flicker; // satuan fisik three.js; jarak dalam mm

    const vmax = params.valve_lift;
    intake.update(dDeg * FLOW_PER_DEG * (k.intakeLift / vmax), k.intakeLift / vmax);
    exhaust.update(dDeg * FLOW_PER_DEG * (k.exhaustLift / vmax), k.exhaustLift / vmax);

    return { spark: s, flame: g };
  }

  return { update };
}
