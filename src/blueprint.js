// Gaya visual "blueprint": isi gelap + garis tepi terang, warna diambil dari token CSS (--bp-*).

import * as THREE from 'three';

/** Membaca token warna CSS dari :root sebagai THREE.Color (+ alpha). */
export function cssColor(name) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = raw.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map((v) => parseFloat(v));
    return { color: new THREE.Color(r / 255, g / 255, b / 255), alpha: a };
  }
  // Hasil build bisa meringkas rgba() menjadi #rrggbbaa atau #rgba
  let hex = raw.replace('#', '');
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('');
  if (hex.length === 8) {
    return { color: new THREE.Color(`#${hex.slice(0, 6)}`), alpha: parseInt(hex.slice(6), 16) / 255 };
  }
  return { color: new THREE.Color(`#${hex.slice(0, 6)}`), alpha: 1 };
}

// Rumah mesin: hampir transparan agar bagian dalam terlihat
const HOUSING = new Set(['Cylinder_Block', 'Cylinder_Head', 'Intake_Port', 'Exhaust_Port']);
// Volume gas: warna diatur oleh efek gas (tahap 5)
const GAS = new Set(['Combustion_Gas', 'Combustion_Gas_Dome']);

const EDGE_ANGLE = 28; // derajat; sisi lengkung halus tidak digambar sebagai garis

/**
 * Mengganti material bawaan glTF dengan gaya blueprint.
 * Mengembalikan peta nama -> { mesh, fill, edges } untuk dipakai highlight/label nanti.
 */
export function applyBlueprintStyle(root) {
  const t = {
    partFill: cssColor('--bp-part-fill').color,
    housingFill: cssColor('--bp-housing-fill'),
    line: cssColor('--bp-cyan').color,
    lineDim: cssColor('--bp-line-dim'),
    mixture: cssColor('--bp-mixture').color,
  };

  const parts = new Map();
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));

  for (const mesh of meshes) {
    const name = mesh.name || mesh.parent?.name;
    const isHousing = HOUSING.has(name);
    const isGas = GAS.has(name);
    mesh.material.dispose?.();

    let fill;
    if (isGas) {
      fill = new THREE.MeshBasicMaterial({
        color: t.mixture, transparent: true, opacity: 0.32, depthWrite: false,
      });
    } else if (isHousing) {
      fill = new THREE.MeshBasicMaterial({
        color: t.housingFill.color, transparent: true, opacity: t.housingFill.alpha,
        depthWrite: false, side: THREE.DoubleSide,
      });
    } else {
      fill = new THREE.MeshLambertMaterial({
        color: t.partFill,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      });
    }
    mesh.material = fill;

    let edges = null;
    if (!isGas) {
      const lineMat = new THREE.LineBasicMaterial({
        color: isHousing ? t.lineDim.color : t.line,
        transparent: isHousing,
        opacity: isHousing ? t.lineDim.alpha : 1,
      });
      edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, EDGE_ANGLE), lineMat);
      edges.name = `${name}__edges`;
      edges.raycast = () => {}; // garis tidak ikut dipilih saat diklik
      mesh.add(edges);
    }
    if (isHousing) mesh.renderOrder = 2;
    if (isGas) mesh.renderOrder = 1;

    parts.set(name, { mesh, fill, edges, kind: isHousing ? 'housing' : isGas ? 'gas' : 'part' });
  }
  return parts;
}
