// Semua teks tampilan (bahasa Indonesia; istilah teknis tetap bahasa Inggris).

export const TEXT = {
  status: {
    loading: 'Memuat model mesin…',
    loadingPct: (pct) => `Memuat model mesin… ${pct}%`,
    ready: 'Seret untuk memutar · scroll/cubit untuk zoom',
    error: 'Model gagal dimuat. Coba muat ulang halaman.',
  },
  controls: {
    play: 'Putar',
    pause: 'Jeda',
    angle: 'Sudut crank',
  },
  strokes: {
    intake: { name: 'Intake', id: 'Langkah hisap' },
    compression: { name: 'Compression', id: 'Langkah kompresi' },
    power: { name: 'Power', id: 'Langkah usaha' },
    exhaust: { name: 'Exhaust', id: 'Langkah buang' },
  },
};
