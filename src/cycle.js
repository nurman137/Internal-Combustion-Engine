// Definisi siklus mesin: 4-tak (720° = 2 putaran crank) dan 2-tak (360° = 1 putaran crank).
// Semua modul (kinematika, efek, UI) membaca siklus dari sini, bukan dari angka tetap.

/** Sudut dibungkus ke 0..len. */
export function wrap(deg, len) {
  return ((deg % len) + len) % len;
}

/** Selisih bertanda d − ref, dibungkus ke (−len/2, len/2] — aman melewati titik 0/len. */
export function rel(d, ref, len) {
  const x = wrap(d - ref, len);
  return x > len / 2 ? x - len : x;
}

/**
 * Membuat deskripsi siklus dari parameter mesin (userData node Engine).
 * - phases: fase berurutan { key, start, end } dalam sudut lokal silinder (0..length)
 * - ignition: saat penyalaan; `type` 'spark' (busi) atau 'injection' (semprotan solar, diesel)
 *   peak = puncak, before/after = lebar jendela (derajat), glow = lama nyala pembakaran setelah puncak
 * - camRatio: putaran camshaft per putaran crankshaft
 */
export function createCycle(p) {
  if (p.cycle === '2T') {
    // 2-tak uniflow: sudut kejadian dihitung dari geometri model di Python (lihat build_ship_engine.py)
    return {
      kind: '2T',
      length: 360,
      camRatio: 1,
      phases: [
        { key: 'power', start: 0, end: p.exhaust_open_start },
        { key: 'blowdown', start: p.exhaust_open_start, end: p.ports_open },
        { key: 'scavenge', start: p.ports_open, end: p.exhaust_open_end },
        { key: 'compression', start: p.exhaust_open_end, end: 360 },
      ],
      ignition: { type: 'injection', peak: p.injection_peak, before: p.injection_before, after: p.injection_after, glow: 100 },
      // Fase tempat nyala pembakaran dimulai (dipakai tombol lompat agar efeknya langsung terlihat)
      firePhase: 'power',
    };
  }
  return {
    kind: '4T',
    length: 720,
    camRatio: 0.5,
    phases: [
      { key: 'intake', start: 0, end: 180 },
      { key: 'compression', start: 180, end: 360 },
      { key: 'power', start: 360, end: 540 },
      { key: 'exhaust', start: 540, end: 720 },
    ],
    // Busi menyala sedikit sebelum TDC (spark advance), puncak di 354°
    ignition: { type: 'spark', peak: 354, before: 6, after: 10, glow: 96 },
    firePhase: 'power',
  };
}

/** Fase yang sedang berjalan pada sudut lokal `deg`. */
export function phaseAt(cycle, deg) {
  const d = wrap(deg, cycle.length);
  const phases = cycle.phases;
  let index = phases.findIndex((ph) => d >= ph.start && d < ph.end);
  if (index < 0) index = phases.length - 1;
  const ph = phases[index];
  return { index, key: ph.key, progress: (d - ph.start) / (ph.end - ph.start) };
}
