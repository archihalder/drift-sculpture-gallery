import './style.css';
import * as THREE from 'three';
import { world } from './world.js';
import { createTracking } from './tracking.js';
import { createPreview } from './preview.js';
import { createTilt } from './tilt.js';

const tank = document.querySelector('#tank');
const status = document.querySelector('#status');
const recenter = document.querySelector('#recenter');
const pause = document.querySelector('#pause');
const fullscreen = document.querySelector('#fullscreen');
const renderer = new THREE.WebGLRenderer({ antialias: true });
const touchQuery = matchMedia("(pointer: coarse)");
const mobilePlatform = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
const mobile = () => mobilePlatform || (navigator.maxTouchPoints > 0 && touchQuery.matches);
const pointerHint = () => mobile() ? "Drag to look around" : "Move your pointer to look around";
let lastShadowFrame = -Infinity;
let layoutChanged = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, touchQuery.matches ? 1.25 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  target.set(0, 0, 10);
  view.copy(target);
  if (mode === 'camera') tracking.recenter();
  if (mode === 'tilt') tilt.recenter();
  layoutChanged = true;
  setCamera();
}

function pointer(event) {
  if (mode !== 'pointer' || (event.pointerType === 'touch' && event.buttons === 0)) return;
  const horizontalLimit = Math.min(3, 1.85 * aspect);
  target.set(
    (event.clientX / innerWidth * 2 - 1) * horizontalLimit,
    (1 - event.clientY / innerHeight * 2) * 1.85,
    10
  );
}
tank.addEventListener('pointermove', pointer);
tank.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch') tank.setPointerCapture(event.pointerId);
  pointer(event);
});
tank.addEventListener('pointerleave', () => {
  if (mode === 'pointer') target.set(0, 0, 10);
});
tank.addEventListener('pointercancel', () => {
  if (mode === 'pointer') target.set(0, 0, 10);
});

const tracking = createTracking({
  ...createPreview(),
  onPose(pose) {
    const dx = pose.x / 20;
    const dy = pose.y / 15;
    const base = Math.min(20, 14 * aspect);
    const boost = Math.max(0, 19 * aspect - base) * Math.min(1, Math.abs(dx) / .32) ** 2;
    target.set(
      dx * (base + boost),
      dy * 17,
      THREE.MathUtils.clamp(pose.z, 8.7, 14)
    );
  },
  onStatus(message, failed) {
    if (failed) setMode('pointer', message);
    else if (status.textContent !== message) status.textContent = message;
  }
});
const tilt = createTilt({
  onPose({x,y}) {
    if (mode === 'tilt') target.set(x * Math.min(9, 5.5 * aspect), y * 4.3, 10);
  },
  onStatus(message, failed) {
    if (mode !== 'tilt') return;
    if (failed) setMode('pointer', message);
    else if (status.textContent !== message) status.textContent = message;
  }
});
const segments = [...document.querySelectorAll('[data-mode]')];

function setMode(next, message) {
  if (mode === next && !message) return;
  if (mode === 'camera') tracking.stop();
  if (mode === 'tilt') tilt.stop();
  mode = next;
  target.set(0, 0, 10);
  recenter.hidden = next === 'pointer';
  for (const segment of segments) {
    const active = segment.dataset.mode === next;
    segment.classList.toggle('active', active);
    segment.setAttribute('aria-pressed', String(active));
  }
  if (next === 'camera') tracking.start();
  else if (next === 'tilt') tilt.start();
  else {
    status.textContent = message || pointerHint();
  }
}
segments.forEach(segment => segment.addEventListener('click', () => setMode(segment.dataset.mode)));
recenter.addEventListener('click', () => {
  target.set(0, 0, 10);
  if (mode === 'camera') tracking.recenter();
  if (mode === 'tilt') tilt.recenter();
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
function updateTouchLabels() {
  const button = segments.find(segment => segment.dataset.mode === 'pointer');
  const mobileDevice = mobile();
  button.lastChild.textContent = mobileDevice ? 'Touch' : 'Pointer';
  segments.find(segment => segment.dataset.mode === 'camera').hidden = mobileDevice;
  segments.find(segment => segment.dataset.mode === 'tilt').hidden = !mobileDevice;
  if ((mobileDevice && mode === 'camera') || (!mobileDevice && mode === 'tilt')) setMode('pointer');
  if (mode === 'pointer') status.textContent = pointerHint();
}
updateTouchLabels();
touchQuery.addEventListener('change', () => {
  updateTouchLabels();
  resize();
});
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.addEventListener('pagehide', () => {
  setMode('pointer', pointerHint());
  view.copy(target);
});
renderer.setAnimationLoop(now => {
  const dt = Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;
  if (!paused) elapsed += dt;
  view.lerp(target, 1 - Math.exp(-dt * (mode === "pointer" ? 14 : 22)));
  setCamera();
  update(elapsed, aspect);
  const shadowInterval = touchQuery.matches ? 1000 / 15 : 1000 / 30;
  if (layoutChanged || (!paused && now - lastShadowFrame >= shadowInterval)) {
    renderer.shadowMap.needsUpdate = true;
    lastShadowFrame = now;
    layoutChanged = false;
  }
  renderer.render(scene, camera);
});
