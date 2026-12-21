import './style.css';
import * as THREE from 'three';
import { world } from './world.js';
import { createTracking } from './tracking.js';

const tank = document.querySelector('#tank');
const status = document.querySelector('#status');
const recenter = document.querySelector('#recenter');
const pause = document.querySelector('#pause');
const fullscreen = document.querySelector('#fullscreen');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
tank.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8d5cf');
const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
const view = new THREE.Vector3(0, 0, 10);
const target = view.clone();
const update = world(scene);
let aspect = 1;
let mode = 'pointer';
let paused = false;
let elapsed = 0;
let lastFrame = performance.now();

function setCamera() {
  camera.position.copy(view);
  // The virtual window stays fixed at z=0 while the viewer moves.
  const distance = view.z;
  const width = 4 * aspect;
  const near = camera.near;
  camera.projectionMatrix.makePerspective(
    (-width - view.x) * near / distance,
    (width - view.x) * near / distance,
    (4 - view.y) * near / distance,
    (-4 - view.y) * near / distance,
    near, camera.far
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function resize() {
  aspect = innerWidth / Math.max(1, innerHeight);
  renderer.setSize(innerWidth, innerHeight);
  setCamera();
}
resize();
window.addEventListener('resize', resize);

function pointer(event) {
  if (mode !== 'pointer') return;
  const horizontalLimit = Math.min(3, 1.85 * aspect);
  target.set(
    THREE.MathUtils.clamp((event.clientX / innerWidth * 2 - 1) * 3, -horizontalLimit, horizontalLimit),
    THREE.MathUtils.clamp((1 - event.clientY / innerHeight * 2) * 2.4, -1.85, 1.85),
    10
  );
}
tank.addEventListener('pointermove', pointer);
tank.addEventListener('pointerdown', pointer);
tank.addEventListener('pointerleave', () => {
  if (mode === 'pointer') target.set(0, 0, 10);
});
tank.addEventListener('pointercancel', () => {
  if (mode === 'pointer') target.set(0, 0, 10);
});

const tracking = createTracking({
  onPose(pose) {
    const horizontalLimit = Math.min(3, 1.85 * aspect);
    target.set(
      THREE.MathUtils.clamp(pose.x, -horizontalLimit, horizontalLimit),
      THREE.MathUtils.clamp(pose.y, -1.85, 1.85),
      THREE.MathUtils.clamp(pose.z, 8.7, 14)
    );
  },
  onStatus(message, failed) {
    if (failed) setMode('pointer', message);
    else if (status.textContent !== message) status.textContent = message;
  }
});
const segments = [...document.querySelectorAll('[data-mode]')];

function setMode(next, message) {
  if (mode === next && !message) return;
  mode = next;
  target.set(0, 0, 10);
  recenter.hidden = next !== 'camera';
  for (const segment of segments) {
    const active = segment.dataset.mode === next;
    segment.classList.toggle('active', active);
    segment.setAttribute('aria-pressed', String(active));
  }
  if (next === 'camera') tracking.start();
  else {
    tracking.stop();
    status.textContent = message || 'Move your pointer to look around';
  }
}
segments.forEach(segment => segment.addEventListener('click', () => setMode(segment.dataset.mode)));
recenter.addEventListener('click', () => {
  target.set(0, 0, 10);
  tracking.recenter();
});
pause.addEventListener('click', () => {
  paused = !paused;
  const label = paused ? 'Resume animation' : 'Pause animation';
  pause.title = label;
  pause.setAttribute('aria-label', label);
  pause.setAttribute('aria-pressed', String(paused));
  document.querySelector('#pause-icon').setAttribute('d', paused ? 'M9 5 19 12 9 19Z' : 'M9 5v14M15 5v14');
});
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    status.textContent = 'Fullscreen is unavailable in this browser';
  }
});
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement;
  const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
  fullscreen.title = label;
  fullscreen.setAttribute('aria-label', label);
  document.querySelector('#fullscreen-icon').setAttribute('d', active ? 'M4 9h5V4M20 9h-5V4M15 20v-5h5M9 20v-5H4' : 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5');
});
if (!document.fullscreenEnabled) fullscreen.hidden = true;
window.addEventListener('pagehide', () => tracking.stop());
renderer.setAnimationLoop(now => {
  const dt = Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;
  if (!paused) elapsed += dt;
  view.lerp(target, 1 - Math.exp(-dt * 14));
  setCamera();
  update(elapsed, aspect);
  renderer.render(scene, camera);
});
