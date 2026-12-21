import './ui/style.css';
import * as THREE from 'three';
import { world } from './scene/world.js';
import { cameraDepth, neutralCameraZ, neutralKnotZ } from './scene/depth.js';
import { createTracking } from './tracking/tracking.js';
import { createPreview } from './ui/preview.js';
import { createTilt } from './tracking/tilt.js';
import { createAdaptiveResolution, maximumPixelRatio } from './rendering/resolution.js';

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
const pointerHint = () => "Move your pointer to look around";
const tiltAction = document.querySelector('#tilt-enable');
const tiltActionLabel = document.querySelector('#tilt-action-label');
const tiltFeedback = document.querySelector('#tilt-feedback');
const tiltDot = tiltFeedback.querySelector('span');
let feedbackTimer;
const tiltFooter = document.querySelector('#tilt-footer');
const desktopFooter = document.querySelector('#desktop-controls');
const tiltStatus = document.querySelector('#tilt-status');
const tiltRecenter = document.querySelector('#tilt-recenter');
let tiltPreviouslyGranted = false;
let tiltInitialized = false;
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
const lastRenderedView = view.clone();
const update = world(scene);
let aspect = 1;
let mode = 'pointer';
let paused = false;
let elapsed = 0;
let lastFrame = performance.now();
let previousFrameRendered = false;
let knotZ = neutralKnotZ;
let targetKnotZ = neutralKnotZ;
let shadowKnotZ = neutralKnotZ;
let shadowCameraZ = neutralCameraZ;
const resolution = createAdaptiveResolution();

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
  const maximum = maximumPixelRatio(innerWidth, innerHeight, window.devicePixelRatio, mobile());
  renderer.setPixelRatio(resolution.setMaximum(maximum));
  previousFrameRendered = false;
  renderer.setSize(innerWidth, innerHeight);
  if (!mobile()) {
    target.set(0, 0, 10);
    view.copy(target);
    if (mode === 'camera') tracking.recenter();
  }
  layoutChanged = true;
  setCamera();
}

function pointer(event) {
  if (mobile() || mode !== 'pointer' || (event.pointerType === 'touch' && event.buttons === 0)) return;
  const horizontalLimit = Math.min(3, 1.85 * aspect);
  target.set(
    (event.clientX / innerWidth * 2 - 1) * horizontalLimit,
    (1 - event.clientY / innerHeight * 2) * 1.85,
    10
  );
}
tank.addEventListener('pointermove', pointer);
tank.addEventListener('pointerdown', event => {
  if (mobile()) return;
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
    const depth = cameraDepth(pose.z);
    targetKnotZ = depth.knotZ;
    target.set(
      dx * (base + boost),
      dy * 17,
      depth.cameraZ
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
    if (failed) {
      tiltFooter.hidden = false;
      tiltRecenter.hidden = true;
      tiltAction.hidden = false;
      tiltActionLabel.textContent = 'Tap anywhere to retry';
      tiltStatus.textContent = message;
      target.set(0, 0, 10);
    } else if (message === 'Tilt your device to look around') {
      tiltPreviouslyGranted = true;
      tiltFooter.hidden = true;
      tiltRecenter.hidden = false;
    } else {
      tiltFooter.hidden = false;
      tiltAction.hidden = true;
      tiltStatus.textContent = message;
    }
  }
});
const segments = [...document.querySelectorAll('[data-mode]')];

function setMode(next, message) {
  if (mode === next && !message) return;
  if (mobile() && next === 'camera') return;
  if (mode === 'camera') tracking.stop();
  if (mode === 'tilt') tilt.stop();
  mode = next;
  target.set(0, 0, 10);
  targetKnotZ = neutralKnotZ;
  recenter.hidden = next === 'pointer';
  for (const segment of segments) {
    const active = segment.dataset.mode === next;
    segment.classList.toggle('active', active);
    segment.setAttribute('aria-pressed', String(active));
  }
  if (next === 'camera') tracking.start();
  else if (next === 'tilt') startTilt();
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
function startTilt() {
  mode = 'tilt';
  tiltFooter.hidden = false;
  tiltAction.hidden = true;
  tiltRecenter.hidden = true;
  tiltStatus.textContent = 'Starting tilt…';
  tilt.start();
}
function initializeLayout() {
  pause.hidden = mobile();
  layoutChanged = true;
  if (mobile()) {
    if (mode === 'camera') tracking.stop();
    desktopFooter.hidden = true;
    mode = 'tilt';
    knotZ = targetKnotZ = neutralKnotZ;
    if (tiltInitialized) return;
    tiltInitialized = true;
    tiltFooter.hidden = false;
    if (typeof window.DeviceOrientationEvent?.requestPermission === 'function' && !tiltPreviouslyGranted) {
      tiltStatus.textContent = 'Tilt your phone to look around';
      tiltActionLabel.textContent = 'Tap anywhere to begin';
      tiltAction.hidden = false;
    } else {
      startTilt();
    }
  } else {
    if (mode === 'tilt') {
      setMode('pointer');
    }
    tiltInitialized = false;
    tiltFooter.hidden = true;
    tiltRecenter.hidden = true;
    desktopFooter.hidden = false;
  }
}
tiltAction.addEventListener('click', startTilt);
tiltRecenter.addEventListener('click', () => {
  const x = THREE.MathUtils.clamp(target.x / Math.min(9,5.5*aspect), -1, 1) * 17;
  const y = -THREE.MathUtils.clamp(target.y / 4.3,-1,1) * 17;
  clearTimeout(feedbackTimer);
  tiltFeedback.hidden = false;
  tiltFeedback.getAnimations().forEach(animation => animation.cancel());
  tiltDot.getAnimations().forEach(animation => animation.cancel());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  tiltFeedback.animate([{opacity:1},{opacity:1,offset:.55},{opacity:0}], {duration:reduced?450:760,fill:'forwards'});
  if (!reduced) tiltDot.animate(
    [{transform:`translate(${x}px,${y}px)`},{transform:'translate(0,0)'}],
    {duration:420,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'}
  );
  feedbackTimer = setTimeout(() => {tiltFeedback.hidden = true;}, reduced?450:760);
  target.set(0, 0, 10);
  tilt.recenter();
});
initializeLayout();
touchQuery.addEventListener('change', () => {
  initializeLayout();
  resize();
});
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  layoutChanged = true;
  resolution.resetTiming();
  previousFrameRendered = false;
});
document.addEventListener('visibilitychange', () => {
  resolution.resetTiming();
  previousFrameRendered = false;
});
window.addEventListener('pagehide', () => {
  if (mobile()) {
    tilt.stop();
    tiltInitialized = false;
    tiltFooter.hidden = true;
    tiltRecenter.hidden = true;
    target.set(0, 0, 10);
  } else {
    setMode('pointer', pointerHint());
  }
  view.copy(target);
});
window.addEventListener('pageshow', event => {
  if (event.persisted) initializeLayout();
});
renderer.setAnimationLoop(now => {
  const frameTime = now - lastFrame;
  const dt = Math.min(frameTime / 1000, .05);
  lastFrame = now;
  let resolutionChanged = false;
  // Frame time is meaningful only when the previous callback drew the scene.
  if (previousFrameRendered && !layoutChanged && !document.hidden) {
    const nextRatio = resolution.sample(frameTime);
    if (nextRatio !== null) {
      renderer.setPixelRatio(nextRatio);
      resolutionChanged = true;
    }
  }
  previousFrameRendered = false;
  const mobileScene = mobile();
  if (!paused && !mobileScene) elapsed += dt;
  const positionAlpha = 1 - Math.exp(-dt * (mode === "pointer" ? 14 : 22));
  view.lerp(target, positionAlpha);
  knotZ = THREE.MathUtils.lerp(knotZ, targetKnotZ, positionAlpha);

  // A stationary phone and stationary sculptures already have a valid frame.
  // Draw again as the smoothed viewpoint moves or the layout changes.
  if (mobileScene && !layoutChanged && !resolutionChanged && view.distanceToSquared(lastRenderedView) < 0.00000001) return;
  setCamera();
  update(mobileScene ? 0 : elapsed, aspect, mobileScene ? neutralKnotZ : knotZ, mobileScene ? neutralCameraZ : view.z);
  const shadowInterval = touchQuery.matches ? 1000 / 15 : 1000 / 30;
  const depthChanged = Math.abs(knotZ - shadowKnotZ) > 0.005 || Math.abs(view.z - shadowCameraZ) > 0.005;
  if (layoutChanged || (!mobileScene && (!paused || depthChanged) && now - lastShadowFrame >= shadowInterval)) {
    renderer.shadowMap.needsUpdate = true;
    lastShadowFrame = now;
    shadowKnotZ = knotZ;
    shadowCameraZ = view.z;
    layoutChanged = false;
  }
  renderer.render(scene, camera);
  previousFrameRendered = true;
  lastRenderedView.copy(view);
});
