// Memilih komponen dengan klik/tap dan menyorot saat kursor di atasnya.
// Rumah mesin (blok, kepala) tembus pandang, jadi diprioritaskan paling akhir.

import * as THREE from 'three';

const DRAG_TOLERANCE = 6; // px; lebih dari ini dianggap memutar kamera, bukan klik

// getRoot/meshToPart/isHousing berupa fungsi agar picker tetap berlaku saat mesin diganti.
export function createPicker({ canvas, camera, getRoot, meshToPart, isHousing, onPick, onHover }) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;

  function visibleUp(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const root = getRoot();
    if (!root) return null;
    const hits = ray.intersectObject(root, true).filter((h) => h.object.isMesh && visibleUp(h.object));
    const solid = hits.find((h) => meshToPart(h.object.name) && !isHousing(h.object.name));
    const any = solid ?? hits.find((h) => meshToPart(h.object.name));
    return any ? meshToPart(any.object.name) : null;
  }

  canvas.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; });
  canvas.addEventListener('pointerup', (ev) => {
    if (!down) return;
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
    down = null;
    if (moved <= DRAG_TOLERANCE) onPick(pick(ev));
  });

  // Sorotan saat kursor di atas komponen (hanya mouse, bukan sentuh)
  let pending = null;
  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse' || ev.buttons) return;
    pending = ev;
  });
  canvas.addEventListener('pointerleave', () => { pending = null; onHover(null); });

  return {
    /** Dipanggil sekali per frame agar raycast hover tidak berjalan di setiap event mouse. */
    update() {
      if (!pending) return;
      const part = pick(pending);
      pending = null;
      canvas.style.cursor = part ? 'pointer' : '';
      onHover(part);
    },
  };
}
