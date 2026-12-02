// Pembagian siklus 4 langkah (disederhanakan: tiap langkah = 180° crank).

export const STROKES = ['intake', 'compression', 'power', 'exhaust'];

/** Langkah yang sedang berjalan pada sudut crank `deg` (0–720). */
export function strokeAt(deg) {
  const d = ((deg % 720) + 720) % 720;
  const index = Math.min(3, Math.floor(d / 180));
  return { index, key: STROKES[index], progress: (d - index * 180) / 180 };
}
