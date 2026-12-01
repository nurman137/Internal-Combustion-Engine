// Titik awal aplikasi.
// Tahap 1: hanya menyiapkan kanvas Three.js transparan di atas kertas blueprint.
// Model mesin akan dimuat di tahap 3 (lihat CLAUDE.md, "Tahapan").

import * as THREE from 'three';

const canvas = document.getElementById('scene');
const status = document.getElementById('status');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
camera.position.set(0, 120, 700);

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => renderer.render(scene, camera));

status.textContent = 'Area gambar siap — model mesin dimuat pada tahap berikutnya.';
