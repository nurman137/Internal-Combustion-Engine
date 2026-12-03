// Renderer, kamera, cahaya, dan kontrol orbit (mouse & sentuh).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cssColor } from './blueprint.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Layar sentuh (HP/tablet) dibatasi 1,5× agar GPU tidak terlalu berat; desktop sampai 2×
  const touch = window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));

  const scene = new THREE.Scene();

  // Satuan mm: mesin tingginya ±300 mm
  const camera = new THREE.PerspectiveCamera(32, 1, 5, 5000);
  camera.position.set(-500, 230, 290);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 85, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 200;
  controls.maxDistance = 1400;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.update();

  // Cahaya lembut: cukup agar bentuk 3D terbaca, tanpa kesan logam realistis
  const light = cssColor('--bp-light').color;
  scene.add(new THREE.HemisphereLight(light, cssColor('--bp-light-ground').color, 1.6));
  const key = new THREE.DirectionalLight(light, 1.4);
  key.position.set(-300, 500, 400);
  scene.add(key);

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Di layar tegak (HP) mundurkan kamera agar mesin tetap muat
    camera.fov = camera.aspect < 0.8 ? 44 : 32;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Posisi kamera awal, dipakai tombol "Reset kamera" (transisi halus)
  const home = { pos: camera.position.clone(), target: controls.target.clone() };
  let fly = null;
  function flyTo(pos, target) {
    fly = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(),
      toPos: pos.clone(), toTarget: target.clone() };
  }
  function resetView() {
    flyTo(home.pos, home.target);
  }

  /**
   * Terbang mendekat ke sebuah titik (mis. ruang bakar silinder), dilihat dari arah `dir`
   * dengan jarak `dist` — dipakai tombol "Fokus silinder".
   */
  function focusOn(point, dir, dist) {
    const target = point.clone();
    flyTo(target.clone().addScaledVector(new THREE.Vector3(...dir).normalize(), dist), target);
  }

  /**
   * Bingkai kamera untuk sebuah objek: titik tengah bounding box, dilihat dari arah `dir`,
   * dengan jarak yang memuat seluruh objek. `animate` = terbang halus, selain itu langsung.
   */
  function frame(object, dir, animate = false, exclude = []) {
    // Bounding box tanpa node yang dikecualikan (mis. poros & baling-baling yang menjorok jauh)
    const box = new THREE.Box3();
    object.updateMatrixWorld(true);
    const b = new THREE.Box3();
    object.traverse((o) => {
      if (!o.isMesh || exclude.includes(o.name)) return;
      o.geometry.computeBoundingBox();
      box.union(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); // per mesh, tanpa anak-anaknya
    });
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = (sphere.radius * 1.05) / Math.sin(Math.min(vfov, hfov) / 2);
    home.target.copy(sphere.center);
    home.pos.copy(sphere.center).addScaledVector(new THREE.Vector3(...dir).normalize(), dist);
    controls.minDistance = sphere.radius * 0.12; // cukup dekat untuk melihat satu silinder
    controls.maxDistance = dist * 2.5;
    camera.far = dist * 6;
    camera.near = Math.max(1, sphere.radius / 100);
    camera.updateProjectionMatrix();
    if (animate) {
      resetView();
    } else {
      fly = null;
      camera.position.copy(home.pos);
      controls.target.copy(home.target);
      controls.update();
    }
  }
  function stepFly(dt) {
    if (!fly) return;
    fly.t = Math.min(1, fly.t + dt / 0.7);
    const e = 1 - (1 - fly.t) ** 3;
    camera.position.lerpVectors(fly.fromPos, fly.toPos, e);
    controls.target.lerpVectors(fly.fromTarget, fly.toTarget, e);
    if (fly.t >= 1) fly = null;
  }
  controls.addEventListener('start', () => { fly = null; });

  function start(onFrame) {
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.1);
      stepFly(dt);
      controls.update();
      onFrame(dt);
      renderer.render(scene, camera);
    });
  }

  return { renderer, scene, camera, controls, start, resetView, frame, focusOn };
}
