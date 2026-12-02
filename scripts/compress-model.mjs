// Mengompres model hasil Blender (blender/build/engine.raw.glb) menjadi public/models/engine.glb
// dengan Draco. Nama node, hierarki, transform, dan extras (userData) tidak diubah — kode web
// bergantung pada semuanya (lihat CLAUDE.md, "Konvensi model 3D").

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, draco } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { statSync } from 'node:fs';

const SRC = 'blender/build/engine.raw.glb';
const DST = 'public/models/engine.glb';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule() });

const doc = await io.read(SRC);
const before = doc.getRoot().listNodes().map((n) => n.getName()).join(',');

await doc.transform(
  dedup(),
  weld(),
  // Presisi posisi 14 bit: ±0,02 mm pada mesin setinggi ±300 mm — tak terlihat
  draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10 }),
);

const after = doc.getRoot().listNodes().map((n) => n.getName()).join(',');
if (before !== after) throw new Error('Node berubah saat kompresi — periksa langkah transform.');

await io.write(DST, doc);
const kb = (p) => `${Math.round(statSync(p).size / 1024)} KB`;
console.log(`Model dikompres: ${kb(SRC)} -> ${kb(DST)} (${DST})`);
