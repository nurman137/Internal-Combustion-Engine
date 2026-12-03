// Mengompres model hasil Blender (blender/build/*.raw.glb) menjadi public/models/*.glb dengan Draco.
// Pakai: node scripts/compress-model.mjs [motor|car|ship]   (tanpa argumen: semua model yang ada) Nama node, hierarki, transform, dan extras (userData) tidak diubah — kode web
// bergantung pada semuanya (lihat CLAUDE.md, "Konvensi model 3D").

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, draco } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { existsSync, statSync } from 'node:fs';

const MODELS = {
  motor: ['blender/build/engine.raw.glb', 'public/models/engine.glb'],
  car: ['blender/build/engine_car.raw.glb', 'public/models/engine_car.glb'],
  ship: ['blender/build/engine_ship.raw.glb', 'public/models/engine_ship.glb'],
};

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule() });

const wanted = process.argv[2] ? [process.argv[2]] : Object.keys(MODELS);
for (const key of wanted) {
  const [src, dst] = MODELS[key] ?? [];
  if (!src) throw new Error(`Model tidak dikenal: ${key}`);
  if (!existsSync(src)) {
    console.log(`Lewati ${key}: ${src} belum ada (jalankan skrip Blender-nya dulu)`);
    continue;
  }
  const doc = await io.read(src);
  const before = doc.getRoot().listNodes().map((n) => n.getName()).join(',');

  await doc.transform(
    dedup(),
    weld(),
    // Presisi posisi 14 bit: ±0,02 mm pada mesin setinggi ±300 mm — tak terlihat
    draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10 }),
  );

  const after = doc.getRoot().listNodes().map((n) => n.getName()).join(',');
  if (before !== after) throw new Error('Node berubah saat kompresi — periksa langkah transform.');

  await io.write(dst, doc);
  const kb = (p) => `${Math.round(statSync(p).size / 1024)} KB`;
  console.log(`Model dikompres: ${kb(src)} -> ${kb(dst)} (${dst})`);
}
