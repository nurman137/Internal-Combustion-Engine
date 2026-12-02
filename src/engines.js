// Profil tiap mesin: file model, komponen yang bisa diklik (kunci TEXT.parts -> nama node GLB),
// jangkar label, arah kamera awal, dan node "rumah mesin" (tembus pandang, bisa disembunyikan).
// Teks tampilan tetap di content/id.js.

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const perCyl = (prefix, n = 4) => range(n).map((i) => `${prefix}_${i}`);
const perValve = (kind, n = 4) => range(n).flatMap((i) => [`${kind}_${i}a`, `${kind}_${i}b`]);

export const ENGINES = {
  motor: {
    model: 'models/engine.glb',
    sheet: '01',
    // Arah kamera dari target (dinormalisasi saat dipakai): kiri-depan-atas, sisi intake
    viewDir: [-0.78, 0.36, 0.45],
    housing: ['Cylinder_Block', 'Cylinder_Head', 'Intake_Port', 'Exhaust_Port'],
    drive: ['Timing_Belt'],
    driveToggle: 'belt',
    parts: {
      Piston: ['Piston'],
      Piston_Pin: ['Piston_Pin'],
      Connecting_Rod: ['Connecting_Rod'],
      Crankshaft: ['Crankshaft'],
      Flywheel: ['Flywheel'],
      Camshaft: ['Camshaft_Intake', 'Camshaft_Exhaust'],
      Valve_Intake: ['Valve_Intake'],
      Valve_Exhaust: ['Valve_Exhaust'],
      Valve_Spring: ['Valve_Spring_Intake', 'Valve_Spring_Exhaust'],
      Spark_Plug: ['Spark_Plug'],
      Timing_Belt: ['Timing_Belt'],
      Cylinder_Head: ['Cylinder_Head'],
      Cylinder_Block: ['Cylinder_Block'],
      Intake_Port: ['Intake_Port'],
      Exhaust_Port: ['Exhaust_Port'],
      Combustion_Chamber: ['Combustion_Gas', 'Combustion_Gas_Dome'],
    },
    // Jangkar = pecahan bounding box geometri node (0..1 per sumbu, ruang lokal node)
    labels: [
      { part: 'Camshaft', node: 'Camshaft_Intake', at: [0.5, 0.5, 0.34] },
      { part: 'Valve_Intake', node: 'Valve_Intake', at: [0.5, 0.45, 0.5] },
      { part: 'Spark_Plug', node: 'Spark_Plug', at: [0.5, 0.8, 0.5] },
      { part: 'Valve_Exhaust', node: 'Valve_Exhaust', at: [0.5, 0.45, 0.5] },
      { part: 'Cylinder_Head', node: 'Cylinder_Head', at: [0.98, 0.3, 0.8] },
      { part: 'Intake_Port', node: 'Intake_Port', at: [0.15, 0.5, 0.5] },
      { part: 'Exhaust_Port', node: 'Exhaust_Port', at: [0.85, 0.5, 0.5] },
      { part: 'Piston', node: 'Piston', at: [0.15, 0.7, 0.85] },
      { part: 'Connecting_Rod', node: 'Connecting_Rod', at: [0.5, 0.5, 0.5] },
      { part: 'Timing_Belt', node: 'Timing_Belt', at: [0.82, 0.45, 1] },
      { part: 'Cylinder_Block', node: 'Cylinder_Block', at: [0.02, 0.2, 0.8] },
      { part: 'Crankshaft', node: 'Crankshaft', at: [0.5, 0.44, 0.76] },
      { part: 'Flywheel', node: 'Flywheel', at: [0.5, 0.5, 0.5] },
    ],
  },

  car: {
    model: 'models/engine_car.glb',
    sheet: '02',
    // Kanan-depan-atas: sisi exhaust (pipa ramping) agar keempat silinder terlihat
    viewDir: [0.78, 0.42, 0.62],
    housing: ['Cylinder_Block', 'Cylinder_Head', 'Intake_Manifold', 'Throttle_Body', 'Exhaust_Manifold'],
    drive: ['Timing_Chain', 'Chain_Guide'],
    driveToggle: 'chain',
    parts: {
      Piston: perCyl('Piston'),
      Piston_Pin: perCyl('Piston_Pin'),
      Connecting_Rod: perCyl('Connecting_Rod'),
      Crankshaft: ['Crankshaft'],
      Flywheel: ['Flywheel'],
      Camshaft: ['Camshaft_Intake', 'Camshaft_Exhaust'],
      Valve_Intake: perValve('Valve_Intake'),
      Valve_Exhaust: perValve('Valve_Exhaust'),
      Valve_Spring: [...perValve('Valve_Spring_Intake'), ...perValve('Valve_Spring_Exhaust')],
      Spark_Plug: perCyl('Spark_Plug'),
      Ignition_Coil: perCyl('Ignition_Coil'),
      Injector: perCyl('Injector'),
      Fuel_Rail: ['Fuel_Rail'],
      Throttle_Body: ['Throttle_Body', 'Throttle_Plate'],
      Intake_Manifold: ['Intake_Manifold'],
      Exhaust_Manifold: ['Exhaust_Manifold'],
      Timing_Chain: ['Timing_Chain', 'Chain_Guide'],
      Cylinder_Head: ['Cylinder_Head'],
      Cylinder_Block: ['Cylinder_Block'],
      Combustion_Chamber: [...perCyl('Combustion_Gas'), ...perCyl('Combustion_Gas_Dome')],
    },
    labels: [
      { part: 'Ignition_Coil', node: 'Ignition_Coil_2', at: [0.5, 0.9, 0.5] },
      { part: 'Camshaft', node: 'Camshaft_Exhaust', at: [0.5, 0.5, 0.86] },
      { part: 'Timing_Chain', node: 'Timing_Chain', at: [0.85, 0.45, 1] },
      { part: 'Fuel_Rail', node: 'Fuel_Rail', at: [0.5, 0.5, 0.15] },
      { part: 'Injector', node: 'Injector_4', at: [0.5, 0.5, 0.5] },
      { part: 'Throttle_Body', node: 'Throttle_Body', at: [0.5, 0.5, 0.2] },
      { part: 'Intake_Manifold', node: 'Intake_Manifold', at: [0.3, 0.85, 0.35] },
      { part: 'Valve_Exhaust', node: 'Valve_Exhaust_1a', at: [0.5, 0.4, 0.5] },
      { part: 'Cylinder_Head', node: 'Cylinder_Head', at: [0.98, 0.5, 0.12] },
      { part: 'Exhaust_Manifold', node: 'Exhaust_Manifold', at: [0.5, 0.25, 0.5] },
      { part: 'Piston', node: 'Piston_4', at: [0.85, 0.7, 0.85] },
      { part: 'Connecting_Rod', node: 'Connecting_Rod_4', at: [0.5, 0.5, 0.5] },
      { part: 'Cylinder_Block', node: 'Cylinder_Block', at: [0.98, 0.2, 0.1] },
      { part: 'Crankshaft', node: 'Crankshaft', at: [0.5, 0.5, 0.93] },
      { part: 'Flywheel', node: 'Flywheel', at: [0.5, 0.5, 0.5] },
    ],
  },
};

export const ENGINE_KEYS = Object.keys(ENGINES);
