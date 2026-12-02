// Label anotasi ala gambar teknik: kotak nama di dua kolom (kiri/kanan mesin) + garis penunjuk
// ke titik pada komponen. Titik jangkar ikut bergerak bersama komponennya.

import * as THREE from 'three';

// Jangkar = pecahan bounding box geometri node (0..1 per sumbu, ruang lokal node).
// Dengan begitu tidak ada koordinat mentah; label tetap pas walau model dibuat ulang.
const ANCHORS = [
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
];

const ROW = 26;       // jarak vertikal minimum antar-label (px)
const GAP = 28;       // jarak kolom label dari tepi mesin di layar (px)
const EDGE = 8;       // jarak minimum dari tepi viewport (px)
const SVG_NS = 'http://www.w3.org/2000/svg';

export function createLabels({ root, camera, container, svg, names, onSelect }) {
  const items = [];
  for (const a of ANCHORS) {
    const node = root.getObjectByName(a.node);
    if (!node?.geometry) continue;
    node.geometry.computeBoundingBox();
    const bb = node.geometry.boundingBox;
    const local = new THREE.Vector3(
      THREE.MathUtils.lerp(bb.min.x, bb.max.x, a.at[0]),
      THREE.MathUtils.lerp(bb.min.y, bb.max.y, a.at[1]),
      THREE.MathUtils.lerp(bb.min.z, bb.max.z, a.at[2]),
    );

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'callout';
    el.textContent = names[a.part];
    el.dataset.part = a.part;
    el.addEventListener('click', () => onSelect(a.part));
    container.append(el);

    const line = document.createElementNS(SVG_NS, 'polyline');
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '2.5');
    svg.append(line, dot);

    items.push({ ...a, nodeObj: node, local, el, line, dot, width: 0, sx: 0, sy: 0, y: 0 });
  }

  // Kotak pembatas seluruh mesin (statis cukup akurat untuk menentukan kolom)
  const engineBox = new THREE.Box3().setFromObject(root);
  const corners = [];
  for (let i = 0; i < 8; i++) {
    corners.push(new THREE.Vector3(
      i & 1 ? engineBox.max.x : engineBox.min.x,
      i & 2 ? engineBox.max.y : engineBox.min.y,
      i & 4 ? engineBox.max.z : engineBox.min.z,
    ));
  }

  let visible = true;
  let selected = null;
  let hovered = null;
  const v = new THREE.Vector3();

  function toScreen(p, w, h) {
    v.copy(p).project(camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, behind: v.z > 1 };
  }

  /** Susun label dalam satu kolom: urut berdasarkan y, dorong ke bawah bila terlalu rapat. */
  function stack(list, h) {
    list.sort((a, b) => a.sy - b.sy);
    let y = EDGE + ROW / 2;
    for (const it of list) {
      it.y = Math.max(it.sy, y);
      y = it.y + ROW;
    }
    // Kalau melewati bawah layar, geser seluruh kolom ke atas
    const overflow = y - ROW - (h - EDGE - ROW / 2);
    if (overflow > 0) {
      let limit = h - EDGE - ROW / 2;
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].y = Math.min(list[i].y, limit);
        limit = list[i].y - ROW;
      }
    }
  }

  function update() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (!visible) return;

    let minX = Infinity;
    let maxX = -Infinity;
    for (const c of corners) {
      const s = toScreen(c, w, h);
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
    }
    const cx = (minX + maxX) / 2;

    const left = [];
    const right = [];
    for (const it of items) {
      const shown = it.nodeObj.visible && isVisibleUp(it.nodeObj);
      it.el.hidden = !shown;
      it.line.style.display = shown ? '' : 'none';
      it.dot.style.display = shown ? '' : 'none';
      if (!shown) continue;
      if (!it.width) it.width = it.el.offsetWidth;
      const s = toScreen(it.nodeObj.localToWorld(v.copy(it.local)), w, h);
      it.sx = s.x;
      it.sy = s.y;
      (s.x < cx ? left : right).push(it);
    }
    stack(left, h);
    stack(right, h);

    for (const it of left) place(it, Math.max(EDGE, minX - GAP - it.width), 'left');
    for (const it of right) place(it, Math.min(w - EDGE - it.width, maxX + GAP), 'right');
  }

  function place(it, x, side) {
    it.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(it.y - ROW / 2 + 3)}px)`;
    const edgeX = side === 'left' ? x + it.width : x;
    const elbowX = side === 'left' ? edgeX + 8 : edgeX - 8;
    it.line.setAttribute('points', `${it.sx},${it.sy} ${elbowX},${it.y} ${edgeX},${it.y}`);
    it.dot.setAttribute('cx', it.sx);
    it.dot.setAttribute('cy', it.sy);
    const active = it.part === selected || it.part === hovered;
    it.el.classList.toggle('is-active', active);
    it.line.classList.toggle('is-active', active);
    it.dot.classList.toggle('is-active', active);
  }

  function isVisibleUp(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  return {
    update,
    setVisible(on) {
      visible = on;
      container.hidden = !on;
      svg.style.display = on ? '' : 'none';
    },
    setSelected(part) { selected = part; },
    setHovered(part) { hovered = part; },
  };
}
