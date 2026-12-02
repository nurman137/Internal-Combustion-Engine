// Rumus gerak mesin. Semua posisi dihitung dari satu angka: sudut crank (derajat, 0–720).
// Parameter (bore, stroke, dll.) dibaca dari userData node `Engine` di engine.glb.
// Referensi yang sama ada di fungsi pose() pada blender/build_engine.py.

const DEG = Math.PI / 180;

/** Normalisasi sudut ke rentang 0–720 (satu siklus 4 langkah = 2 putaran crank). */
export function wrapCycle(deg) {
  return ((deg % 720) + 720) % 720;
}

/** Bukaan katup yang disederhanakan: kurva sinus di dalam jendela buka, selain itu 0. */
export function valveLift(deg, start, end, maxLift) {
  const d = wrapCycle(deg);
  if (d < start || d > end) return 0;
  return maxLift * Math.sin((Math.PI * (d - start)) / (end - start));
}

/**
 * Membuat fungsi solve(deg) untuk parameter mesin tertentu.
 * Hasil dalam satuan mm dan radian, koordinat Three.js (Y ke atas).
 */
export function createKinematics(p) {
  const r = p.crank_radius;
  const l = p.conrod_length;

  return function solve(deg) {
    const d = wrapCycle(deg);
    const theta = d * DEG;
    const sx = r * Math.sin(theta);
    const cy = r * Math.cos(theta);
    // Slider-crank: tinggi sumbu piston pin di atas sumbu crankshaft
    const pinY = cy + Math.sqrt(l * l - sx * sx);

    return {
      deg: d,
      theta,
      crankPin: { x: sx, y: cy },
      rodAngle: Math.asin(sx / l), // rotation.z untuk Connecting_Rod
      pinY,
      crownY: pinY + p.pin_to_crown,
      intakeLift: valveLift(d, p.intake_open_start, p.intake_open_end, p.valve_lift),
      exhaustLift: valveLift(d, p.exhaust_open_start, p.exhaust_open_end, p.valve_lift),
    };
  };
}
