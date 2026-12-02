// Memuat engine.glb dan menggerakkan komponennya sesuai sudut crank.
// Konvensi node & pivot: lihat CLAUDE.md, "Konvensi model 3D".

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { createKinematics } from './kinematics.js';

const MODEL_URL = `${import.meta.env.BASE_URL}models/engine.glb`;

const REQUIRED = [
  'Engine', 'Crankshaft', 'Connecting_Rod', 'Piston', 'Camshaft_Intake', 'Camshaft_Exhaust',
  'Valve_Intake', 'Valve_Exhaust', 'Valve_Spring_Intake', 'Valve_Spring_Exhaust', 'Combustion_Gas',
];

export async function loadEngine(onProgress) {
  // engine.glb dikompres Draco (scripts/compress-model.mjs); dekoder ikut dikemas Vite dari paket three
  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG));
  const gltf = await loader.loadAsync(MODEL_URL, (e) => {
    if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
  });
  const root = gltf.scene;
  const nodes = Object.fromEntries(REQUIRED.map((n) => [n, root.getObjectByName(n)]));
  const missing = REQUIRED.filter((n) => !nodes[n]);
  if (missing.length) throw new Error(`Node tidak ditemukan di engine.glb: ${missing.join(', ')}`);

  const params = nodes.Engine.userData;
  const solve = createKinematics(params);

  // Simpan pose awal (TDC) katup; gerakan katup = geser dari posisi ini sepanjang sumbu lokal
  const valveRest = {
    intake: nodes.Valve_Intake.position.clone(),
    exhaust: nodes.Valve_Exhaust.position.clone(),
  };
  const up = new THREE.Vector3(0, 1, 0);
  const valveAxis = {
    intake: up.clone().applyQuaternion(nodes.Valve_Intake.quaternion),
    exhaust: up.clone().applyQuaternion(nodes.Valve_Exhaust.quaternion),
  };

  function setValve(valve, spring, rest, axis, lift) {
    valve.position.copy(rest).addScaledVector(axis, -lift);
    const L = spring.userData.rest_length;
    spring.scale.y = (L - lift) / L;
  }

  /** Menerapkan pose untuk sudut crank `deg` (0–720) dan mengembalikan hasil kinematika. */
  function setAngle(deg) {
    const k = solve(deg);
    nodes.Crankshaft.rotation.z = -k.theta;
    nodes.Connecting_Rod.position.set(k.crankPin.x, k.crankPin.y, 0);
    nodes.Connecting_Rod.rotation.z = k.rodAngle;
    nodes.Piston.position.y = k.pinY;
    nodes.Camshaft_Intake.rotation.z = -k.theta / 2;
    nodes.Camshaft_Exhaust.rotation.z = -k.theta / 2;
    setValve(nodes.Valve_Intake, nodes.Valve_Spring_Intake, valveRest.intake, valveAxis.intake, k.intakeLift);
    setValve(nodes.Valve_Exhaust, nodes.Valve_Spring_Exhaust, valveRest.exhaust, valveAxis.exhaust, k.exhaustLift);
    nodes.Combustion_Gas.scale.y = Math.max(0.01, params.deck_z - k.crownY);
    return k;
  }

  return { root, nodes, params, setAngle };
}
