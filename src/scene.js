// Renderer, kamera, cahaya, dan kontrol orbit (mouse & sentuh).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cssColor } from './blueprint.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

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

  function start(onFrame) {
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.1);
      onFrame(dt);
      controls.update();
      renderer.render(scene, camera);
    });
  }

  return { renderer, scene, camera, controls, start };
}
