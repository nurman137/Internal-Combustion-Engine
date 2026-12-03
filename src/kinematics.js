// Rumus gerak mesin. Semua posisi dihitung dari satu angka: sudut crank lokal silinder (derajat).
// Parameter (bore, stroke, dll.) dibaca dari userData node `Engine` di model GLB.
// Referensi yang sama ada di fungsi pose() pada skrip Blender (blender/build_*.py).

import { wrap } from './cycle.js';

const DEG = Math.PI / 180;

/** Bukaan katup yang disederhanakan: kurva sinus di dalam jendela buka, selain itu 0. */
export function valveLift(d, start, end, maxLift) {
  if (start === undefined || end === undefined || d < start || d > end) return 0;
  return maxLift * Math.sin((Math.PI * (d - start)) / (end - start));
}

/**
 * Membuat fungsi solve(deg) untuk parameter mesin & siklus tertentu.
 * Hasil dalam satuan mm dan radian, koordinat Three.js (Y ke atas).
 */
export function createKinematics(p, cycle) {
  const r = p.crank_radius;
  const l = p.conrod_length;

  return function solve(deg) {
    const d = wrap(deg, cycle.length);
    const theta = d * DEG;
    const sx = r * Math.sin(theta);
    const cy = r * Math.cos(theta);
    // Slider-crank: tinggi sumbu piston pin (mesin 2-tak: pin crosshead) di atas sumbu crankshaft
    const pinY = cy + Math.sqrt(l * l - sx * sx);
    const crownY = pinY + p.pin_to_crown;

    return {
      deg: d,
      theta,
      crankPin: { x: sx, y: cy },
      rodAngle: Math.asin(sx / l), // rotation.z untuk Connecting_Rod
      pinY,
      crownY,
      intakeLift: valveLift(d, p.intake_open_start, p.intake_open_end, p.valve_lift),
      exhaustLift: valveLift(d, p.exhaust_open_start, p.exhaust_open_end, p.valve_lift),
      // Mesin 2-tak: seberapa terbuka scavenge ports (0..1) — terbuka saat crown piston turun melewati tepi atas port
      portOpen: p.port_top_y === undefined ? 0
        : Math.min(1, Math.max(0, (p.port_top_y - crownY) / p.port_height)),
    };
  };
}
