// Memuat model mesin (GLB) dan menggerakkan komponennya sesuai sudut crank.
// Mendukung 1 silinder (mesin motor, node tanpa akhiran) dan banyak silinder (mesin mobil, akhiran _1.._n).
// Konvensi node & pivot: lihat CLAUDE.md.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { createKinematics } from './kinematics.js';
import { createCycle } from './cycle.js';

// Model dikompres Draco (scripts/compress-model.mjs); dekoder ikut dikemas Vite dari paket three
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG));

// Valve_Exhaust (motor), Valve_Intake_1a (mobil, katup kembar), Valve_Exhaust_3 (kapal, satu katup buang)
const VALVE_RE = /^Valve_(Intake|Exhaust)(?:_(\d+)[ab]?)?$/;

function need(root, name) {
  const o = root.getObjectByName(name);
  if (!o) throw new Error(`Node tidak ditemukan di model: ${name}`);
  return o;
}

export async function loadEngine(modelPath, onProgress) {
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}${modelPath}`, (e) => {
    if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
  });
  const root = gltf.scene;
  const engineNode = need(root, 'Engine');
  const params = engineNode.userData;
  const count = params.cylinders ?? 1;
  const offsets = params.cyl_offsets ?? [0];
  const sfx = (i) => (count > 1 ? `_${i}` : '');
  const cycle = createCycle(params);
  const solve = createKinematics(params, cycle);

  const crank = need(root, 'Crankshaft');
  // Mesin 4-tak punya camshaft intake & exhaust; mesin kapal 2-tak hanya camshaft exhaust
  const cams = ['Camshaft_Intake', 'Camshaft_Exhaust', 'Camshaft'].map((n) => root.getObjectByName(n)).filter(Boolean);
  if (!cams.length) throw new Error('Camshaft tidak ditemukan di model');
  // Rotor turbocharger (opsional): berputar jauh lebih cepat dari crankshaft (rasio di userData, bilangan bulat
  // agar putaran tetap mulus saat sudut kembali ke 0)
  const turbo = root.getObjectByName('Turbo_Rotor');

  // --- Silinder ---------------------------------------------------------------
  const cylinders = [];
  for (let i = 1; i <= count; i++) {
    const piston = need(root, `Piston${sfx(i)}`);
    const rod = need(root, `Connecting_Rod${sfx(i)}`);
    const flowNode = (kind) => [`${kind}_Flow${sfx(i)}`, `${kind}_Port`]
      .map((n) => root.getObjectByName(n))
      .find((o) => o?.userData.flow_path);
    cylinders.push({
      index: i,
      offset: offsets[i - 1] ?? 0,
      piston,
      rod,
      rodZ: rod.position.z, // posisi silinder di sepanjang crankshaft
      gas: need(root, `Combustion_Gas${sfx(i)}`),
      dome: root.getObjectByName(`Combustion_Gas_Dome${sfx(i)}`),
      // Busi (bensin) opsional; mesin diesel memakai injektor (bisa lebih dari satu per silinder: _1a, _1b)
      plug: root.getObjectByName(`Spark_Plug${sfx(i)}`),
      injectors: [`Injector${sfx(i)}`, `Injector${sfx(i)}a`, `Injector${sfx(i)}b`]
        .map((n) => root.getObjectByName(n)).filter(Boolean),
      intakeFlow: flowNode('Intake'),
      scavengeFlow: flowNode('Scavenge'),
      exhaustFlow: flowNode('Exhaust'),
      valves: [],
    });
  }

  // Katup: pose awal disimpan; gerakan = geser sepanjang sumbu lokal katup
  const up = new THREE.Vector3(0, 1, 0);
  root.traverse((o) => {
    const m = o.name.match(VALVE_RE);
    if (!m) return;
    const cyl = cylinders[(m[2] ? Number(m[2]) : 1) - 1];
    cyl.valves.push({
      kind: m[1].toLowerCase(),
      valve: o,
      spring: root.getObjectByName(o.name.replace('Valve_', 'Valve_Spring_')), // opsional (kapal: pegas udara di aktuator)
      rest: o.position.clone(),
      axis: up.clone().applyQuaternion(o.quaternion),
    });
  });

  /**
   * Terapkan pose untuk sudut crank global `deg` (0..panjang siklus: 720 untuk 4-tak, 360 untuk 2-tak).
   * Mengembalikan { deg, theta, cyls: [hasil kinematika tiap silinder dengan sudut lokalnya] }.
   */
  function setAngle(deg) {
    const g = solve(deg);
    crank.rotation.z = -g.theta;
    for (const c of cams) c.rotation.z = -g.theta * cycle.camRatio;
    if (turbo) turbo.rotation.z = -g.theta * (params.turbo_ratio ?? 30);

    const cyls = cylinders.map((c) => {
      const k = solve(deg - c.offset); // sudut lokal: φ = θ − offset
      c.rod.position.set(k.crankPin.x, k.crankPin.y, c.rodZ);
      c.rod.rotation.z = k.rodAngle;
      c.piston.position.y = k.pinY;
      for (const v of c.valves) {
        const lift = v.kind === 'intake' ? k.intakeLift : k.exhaustLift;
        v.valve.position.copy(v.rest).addScaledVector(v.axis, -lift);
        if (v.spring) {
          const L = v.spring.userData.rest_length;
          v.spring.scale.y = (L - lift) / L;
        }
      }
      c.gas.scale.y = Math.max(0.01, params.deck_z - k.crownY);
      return k;
    });
    return { deg: g.deg, theta: g.theta, cyls };
  }

  function dispose() {
    root.traverse((o) => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
    });
  }

  return { root, params, cycle, cylinders, setAngle, dispose };
}
