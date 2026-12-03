// Efek visual siklus: warna gas di silinder, penyalaan (kilatan busi atau semprotan solar) + cahaya
// pembakaran, dan partikel aliran gas (intake / scavenging / exhaust).
// Semua efek dikendalikan oleh sudut crank (bukan waktu), jadi ikut berhenti/mundur saat slider digeser.
// Waktu kejadian dibaca dari deskripsi siklus (cycle.js) — sama untuk 4-tak dan 2-tak.

import * as THREE from 'three';
import { cssColor } from './blueprint.js';
import { rel, wrap } from './cycle.js';

// Kecepatan partikel: bagian jalur yang ditempuh per derajat crank saat katup/port terbuka penuh
const FLOW_PER_DEG = 0.013;
// Pembakaran merambat beberapa derajat setelah penyalaan
const FLAME_GROW = 14;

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
function createFlow(portNode, color, count, dotTex, size = 9) {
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
    size, map: dotTex, vertexColors: true, transparent: true,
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

/** Semprotan solar dari ujung injektor (kerucut partikel), dipakai mesin diesel. */
function createSpray(injector, color, count, dotTex, length, size) {
  const tip = new THREE.Vector3(...injector.userData.spray_tip);
  const dir = new THREE.Vector3(...injector.userData.spray_dir).normalize();
  const side = new THREE.Vector3(1, 0, 0);
  if (Math.abs(side.dot(dir)) > 0.9) side.set(0, 0, 1);
  const u = new THREE.Vector3().crossVectors(dir, side).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u);
  const t = new Float32Array(count);
  const spread = [];
  for (let i = 0; i < count; i++) {
    t[i] = i / count;
    const a = Math.random() * Math.PI * 2;
    const r = 0.22 * Math.sqrt(Math.random()); // sudut kerucut ±12°
    spread.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size, map: dotTex, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.raycast = () => {};
  const p = new THREE.Vector3();
  function update(advance, intensity) {
    for (let i = 0; i < count; i++) {
      t[i] = (((t[i] + advance) % 1) + 1) % 1;
      const d = t[i] * length;
      p.copy(tip).addScaledVector(dir, d)
        .addScaledVector(u, spread[i][0] * d).addScaledVector(v, spread[i][1] * d);
      pos.set([p.x, p.y, p.z], i * 3);
      const b = intensity * (1 - t[i]) ** 0.7; // menipis (menguap) di ujung semprotan
      col.set([color.r * b, color.g * b, color.b * b], i * 3);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    points.visible = intensity > 0.001;
  }
  return { points, update };
}

/** Penyalaan (0..1): segitiga naik-turun di sekitar puncak penyalaan. */
function ignitionAmount(d, ig, len) {
  const r = rel(d, ig.peak, len);
  if (r < -ig.before || r > ig.after) return 0;
  return r < 0 ? 1 + r / ig.before : 1 - r / ig.after;
}

/** Nyala pembakaran (0..1): kuat setelah penyalaan lalu meredup. */
function flameAmount(d, ig, len) {
  const r = rel(d, ig.peak, len);
  if (r < 0 || r >= ig.glow) return 0;
  return clamp01(r / 6) * (1 - r / ig.glow) ** 2;
}

/** Warna & opasitas gas — mesin 4-tak (sudut lokal 0..720). */
function gasLook4T(d, cycle, C, out) {
  const peak = cycle.ignition.peak;
  if (d < 180) {
    // Intake: campuran udara-bahan bakar mulai mengisi silinder
    out.color.copy(C.mixture);
    out.opacity = 0.22 + 0.28 * (d / 180);
  } else if (d < peak) {
    // Compression: campuran dipadatkan, terlihat makin pekat
    out.color.copy(C.mixture);
    out.opacity = 0.5 + 0.3 * ((d - 180) / (peak - 180));
  } else if (d < 540) {
    // Power: menyala oranye, lalu mendingin menjadi gas buang
    const ignite = clamp01((d - peak) / FLAME_GROW);
    const cool = smoothstep(peak + 26, 540, d);
    out.color.copy(C.mixture).lerp(C.combustion, ignite).lerp(C.exhaust, cool);
    out.opacity = 0.8 + 0.15 * ignite - 0.3 * cool;
  } else {
    // Exhaust: gas buang didorong keluar, makin tipis
    out.color.copy(C.exhaust);
    out.opacity = 0.65 - 0.43 * ((d - 540) / 180);
  }
  return out;
}

/** Warna & opasitas gas — mesin 2-tak uniflow (sudut lokal 0..360). */
function gasLook2T(d, cycle, C, out) {
  const [power, blowdown, scavenge, compression] = cycle.phases;
  const peak = cycle.ignition.peak;
  const r = rel(d, peak, 360);
  if (r >= 0 && d < power.end) {
    // Power: solar terbakar (oranye), lalu gas mendingin sambil mendorong piston
    const ignite = clamp01(r / FLAME_GROW);
    const cool = smoothstep(peak + 20, power.end, d);
    out.color.copy(C.air).lerp(C.combustion, ignite).lerp(C.exhaust, cool);
    out.opacity = 0.85 + 0.1 * ignite - 0.25 * cool;
  } else if (d >= blowdown.start && d < blowdown.end) {
    // Exhaust (blowdown): katup buang terbuka, gas buang bertekanan menyembur keluar
    out.color.copy(C.exhaust);
    out.opacity = 0.6 - 0.15 * ((d - blowdown.start) / (blowdown.end - blowdown.start));
  } else if (d >= scavenge.start && d < scavenge.end) {
    // Scavenging: udara bersih dari port mendorong sisa gas buang ke atas
    const t = (d - scavenge.start) / (scavenge.end - scavenge.start);
    out.color.copy(C.exhaust).lerp(C.air, smoothstep(0, 0.8, t));
    out.opacity = 0.45 - 0.1 * t;
  } else {
    // Compression: udara dimampatkan sampai sangat panas
    const t = clamp01(wrap(d - compression.start, 360) / wrap(peak - compression.start, 360));
    out.color.copy(C.air);
    out.opacity = 0.35 + 0.45 * t;
  }
  return out;
}

export function createEffects(engine, parts) {
  const { root, params, cylinders, cycle } = engine;
  const len = cycle.length;
  const ig = cycle.ignition;
  const scale = params.bore / 50; // efek mengikuti ukuran silinder (mesin motor = 1)
  const C = {
    mixture: cssColor('--bp-mixture').color,
    air: cssColor('--bp-air').color,
    fuel: cssColor('--bp-fuel').color,
    combustion: cssColor('--bp-combustion').color,
    exhaust: cssColor('--bp-exhaust').color,
  };
  const gasLook = cycle.kind === '2T' ? gasLook2T : gasLook4T;
  const sparkTex = glowTexture([
    [0, token('--bp-line')], [0.15, token('--bp-highlight')], [0.45, token('--bp-combustion')], [1, 'transparent'],
  ]);
  const flameTex = glowTexture([[0, token('--bp-combustion')], [1, 'transparent']]);
  const dotTex = glowTexture([[0, token('--bp-line')], [0.35, token('--bp-line')], [1, 'transparent']]);

  function glowSprite(tex) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
    }));
    sp.renderOrder = 4;
    sp.raycast = () => {};
    sp.visible = false;
    return sp;
  }

  // Mesin banyak silinder: partikel per jalur dikurangi agar tetap ringan
  const perFlow = cylinders.length > 1 ? 60 : 90;
  const dotSize = 9 * scale; // ukuran partikel sebanding diameter silinder

  const fx = cylinders.map((c) => {
    // Titik penyalaan: celah elektroda busi, atau tengah atas ruang bakar (diesel)
    const firePos = c.plug
      ? c.plug.position.clone().add(new THREE.Vector3(0, -2.4, 0))
      : new THREE.Vector3(c.gas.position.x, params.deck_z + 0.2 * params.bore * 0.3, c.gas.position.z);
    let spark = null;
    const sprays = [];
    if (ig.type === 'spark') {
      spark = glowSprite(sparkTex);
      spark.position.copy(firePos);
      root.add(spark);
    } else {
      for (const inj of c.injectors) {
        if (!inj.userData.spray_tip) continue;
        const sp = createSpray(inj, C.fuel, 40, dotTex, params.bore * 0.42, dotSize * 0.8);
        sprays.push(sp);
        root.add(sp.points);
      }
    }
    const flame = glowSprite(flameTex);
    flame.position.set(c.gas.position.x, params.deck_z - 0.08 * params.bore, c.gas.position.z);
    root.add(flame);

    const flows = {};
    if (c.intakeFlow) flows.intake = createFlow(c.intakeFlow, C.mixture, perFlow, dotTex, dotSize);
    if (c.scavengeFlow) flows.scavenge = createFlow(c.scavengeFlow, C.air, perFlow, dotTex, dotSize);
    if (c.exhaustFlow) flows.exhaust = createFlow(c.exhaustFlow, C.exhaust, perFlow, dotTex, dotSize);
    for (const f of Object.values(flows)) root.add(f.points);

    const gasMats = [c.gas.name, c.dome?.name].filter(Boolean).map((n) => parts.get(n)?.fill).filter(Boolean);
    return { c, firePos, spark, sprays, flame, flows, gasMats };
  });

  // Satu cahaya pembakaran: pindah ke silinder yang sedang menyala (hanya satu pada satu waktu)
  const light = new THREE.PointLight(C.combustion, 0, 260 * scale, 1);
  root.add(light);

  const look = { color: new THREE.Color(), opacity: 1 };
  const vmax = params.valve_lift;

  /**
   * Perbarui semua efek.
   * @param state  hasil engine.setAngle: { cyls: [kinematika per silinder dengan sudut lokal] }
   * @param dDeg   perubahan sudut sejak frame sebelumnya (bisa negatif saat slider digeser mundur)
   * @returns      status per silinder: [{ ignite, flame }] (ignite = busi menyala / solar disemprotkan)
   */
  function update(state, dDeg) {
    let brightest = 0;
    const out = fx.map((f, i) => {
      const k = state.cyls[i];
      const d = k.deg;

      gasLook(d, cycle, C, look);
      for (const m of f.gasMats) {
        m.color.copy(look.color);
        m.opacity = look.opacity;
      }

      const s = ignitionAmount(d, ig, len);
      const g = flameAmount(d, ig, len);
      const flicker = g > 0 ? 0.85 + 0.15 * Math.random() : 1;
      if (f.spark) {
        f.spark.visible = s > 0;
        f.spark.scale.setScalar((10 + 40 * s) * scale);
        f.spark.material.opacity = s;
      }
      for (const sp of f.sprays) sp.update(dDeg * 0.08, s);
      f.flame.visible = g > 0.01;
      f.flame.scale.setScalar(params.bore * (0.5 + 0.6 * g));
      f.flame.material.opacity = 0.9 * g * flicker;

      const glow = (f.spark ? 260 * s : 0) + 160 * g * flicker; // satuan fisik three.js; jarak dalam mm
      if (glow > brightest) {
        brightest = glow;
        light.position.copy(f.firePos);
      }

      const intake = k.intakeLift / vmax;
      const exhaust = k.exhaustLift / vmax;
      f.flows.intake?.update(dDeg * FLOW_PER_DEG * intake, intake);
      f.flows.scavenge?.update(dDeg * FLOW_PER_DEG * k.portOpen, k.portOpen);
      f.flows.exhaust?.update(dDeg * FLOW_PER_DEG * exhaust, exhaust);
      return { ignite: s, flame: g };
    });
    light.intensity = brightest * scale ** 2;
    return out;
  }

  return { update };
}
