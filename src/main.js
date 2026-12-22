import { createMetrics } from './ui/metrics.js';
import './ui/style.css';
import * as THREE from 'three';
import { world } from './scene/world.js';
import { restingKnotZ, cameraDepth, neutralCameraZ, neutralKnotZ } from './scene/depth.js';
import { createTracking } from './tracking/tracking.js';
import { createPreview } from './ui/preview.js';
import { createTilt } from './tracking/tilt.js';
import { createAdaptiveResolution, maximumPixelRatio } from './rendering/resolution.js';

const tank = document.querySelector('#tank');
const renderer = createRenderer();
if (renderer) startGallery(renderer);

function createRenderer() {
  try {
    return new THREE.WebGLRenderer({ antialias: true });
  } catch {
    document.querySelector('#webgl-fallback').hidden = false;
    document.querySelector('.toolbar').hidden = true;
    document.querySelector('#desktop-controls').hidden = true;
    document.querySelector('#performance').hidden = true;
    return null;
  }
}

function startGallery(renderer) {
  const status = document.querySelector('#status');
  const recenter = document.querySelector('#recenter');
  const fullscreen = document.querySelector('#fullscreen');
  const touchQuery = matchMedia("(pointer: coarse)");
  const mobilePlatform = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
  const mobile = () => mobilePlatform || (navigator.maxTouchPoints > 0 && touchQuery.matches);
  const pointerHint = () => "Move your pointer to look around";
  const tiltAction = document.querySelector('#tilt-enable');
  const tiltActionLabel = document.querySelector('#tilt-action-label');
  const touchAction = document.querySelector('#touch-enable');
  const tiltRetry = document.querySelector('#tilt-retry');
  const tiltFeedback = document.querySelector('#tilt-feedback');
  const tiltDot = tiltFeedback.querySelector('span');
  let feedbackTimer;
  const tiltFooter = document.querySelector('#tilt-footer');
  const desktopFooter = document.querySelector('#desktop-controls');
  const tiltStatus = document.querySelector('#tilt-status');
  const tiltRecenter = document.querySelector('#tilt-recenter');
  let paused = document.hidden;
  let pageHidden = false;
  let resumeTilt = false;
  let resumeCamera = false;
  let activeTouch;
  let lastShadowFrame = -Infinity;
  let layoutChanged = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  tank.appendChild(renderer.domElement);
  const metrics = createMetrics(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d5cf');
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  const view = new THREE.Vector3(0, 0, 10);
  const target = view.clone();
  const lastRenderedView = view.clone();
  const update = world(scene);
  let aspect = 1;
  let mode = 'pointer';
  let elapsed = 0;
  let lastFrame;
  let previousFrameRendered = false;
  let firstFrameDrawn = false;
  let cadenceSamples = [];
  let cadenceStart;
  let cadenceProbeTimer;
  let knotZ = neutralKnotZ;
  let targetKnotZ = neutralKnotZ;
  const resolution = createAdaptiveResolution();

  function probeCadence() {
    clearTimeout(cadenceProbeTimer);
    cadenceProbeTimer = undefined;
    if (!firstFrameDrawn || paused || document.hidden) return;
    cadenceSamples = [];
    cadenceStart = undefined;
  }

  function scheduleCadenceProbe() {
    if (!firstFrameDrawn || paused || document.hidden) return;
    clearTimeout(cadenceProbeTimer);
    cadenceProbeTimer = setTimeout(probeCadence, 250);
  }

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
    if (paused || document.hidden) return;
    aspect = innerWidth / Math.max(1, innerHeight);
    const maximum = maximumPixelRatio(innerWidth, innerHeight, window.devicePixelRatio, mobile());
    renderer.setPixelRatio(resolution.setMaximum(maximum));
    previousFrameRendered = false;
    renderer.setSize(innerWidth, innerHeight);
    if (!mobile()) {
      target.set(0, 0, 10);
      view.copy(target);
      if (mode === 'camera') {
        targetKnotZ = restingKnotZ;
        tracking.recenter();
      }
    } else if (mode === 'touch') moveTouch(0, 0);
    layoutChanged = true;
    setCamera();
  }

  function moveTouch(dx, dy) {
    const limit = Math.min(9, 5.5 * aspect);
    target.x = THREE.MathUtils.clamp(target.x + dx / Math.max(1, innerWidth) * 2 * limit, -limit, limit);
    target.y = THREE.MathUtils.clamp(target.y - dy / Math.max(1, innerHeight) * 8.6, -4.3, 4.3);
  }

  function releaseTouch() {
    if (!activeTouch) return;
    const { id } = activeTouch;
    activeTouch = undefined;
    if (tank.hasPointerCapture(id)) tank.releasePointerCapture(id);
  }

  function pointer(event) {
    if (mode === 'touch') {
      if (event.pointerId !== activeTouch?.id) return;
      moveTouch(event.clientX - activeTouch.x, event.clientY - activeTouch.y);
      activeTouch.x = event.clientX;
      activeTouch.y = event.clientY;
      return;
    }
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
    if (mode === 'touch' && event.pointerType === 'touch' && !activeTouch) {
      activeTouch = { id: event.pointerId, x: event.clientX, y: event.clientY };
      tank.setPointerCapture(event.pointerId);
      return;
    }
    if (mobile()) return;
    if (event.pointerType === 'touch') tank.setPointerCapture(event.pointerId);
    pointer(event);
  });
  tank.addEventListener('pointerleave', () => {
    if (mode === 'pointer') target.set(0, 0, 10);
  });
  function endTouch(event) {
    if (event.pointerId === activeTouch?.id) releaseTouch();
  }
  tank.addEventListener('pointerup', endTouch);
  tank.addEventListener('lostpointercapture', endTouch);
  tank.addEventListener('pointercancel', event => {
    endTouch(event);
    if (mode === 'pointer') target.set(0, 0, 10);
  });

  const tracking = createTracking({
    ...createPreview(),
    onPose(pose) {
      const dx = pose.x / 20;
      const dy = pose.y / 15;
      const base = Math.min(16, 11 * aspect);
      const depth = cameraDepth(pose.z);
      targetKnotZ = depth.knotZ;
      target.set(
        dx * base,
        dy * 13,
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
    onStatus(message, failed, reason) {
      if (mode !== 'tilt' || paused || document.hidden) return;
      if (failed) {
        const note = reason === 'denied'
          ? ' On iPhone, you may need to enable Motion & Orientation Access in Safari Settings.'
          : '';
        showTiltStart(message + note, 'Retry motion');
        clearFeedback();
        target.set(0, 0, 10);
      } else if (message === 'Tilt your device to look around') {
        tiltFooter.hidden = true;
        tiltRecenter.hidden = false;
      } else {
        tiltFooter.hidden = false;
        tiltAction.hidden = true;
        touchAction.hidden = true;
        tiltRecenter.hidden = true;
        tiltStatus.textContent = message;
      }
    }
  });
  const segments = [...document.querySelectorAll('[data-mode]')];

  function setMode(next, message) {
    if (mode === next && !message) return;
    if (mobile() && next === 'camera') return;
    if (mode === 'camera') {
      tracking.stop();
      resumeCamera = false;
    }
    if (mode === 'tilt') {
      tilt.stop();
      resumeTilt = false;
    }
    releaseTouch();
    clearFeedback();
    mode = next;
    target.set(0, 0, 10);
    targetKnotZ = neutralKnotZ;
    recenter.hidden = next !== 'camera';
    tiltFooter.hidden = next !== 'tilt';
    tiltRetry.hidden = next !== 'touch';
    tiltRecenter.hidden = next !== 'touch';
    const recenterLabel = next === 'touch' ? 'Recenter view' : 'Recenter tilt';
    tiltRecenter.title = recenterLabel;
    tiltRecenter.setAttribute('aria-label', recenterLabel);
    for (const segment of segments) {
      const active = segment.dataset.mode === next;
      segment.classList.toggle('active', active);
      segment.setAttribute('aria-pressed', String(active));
    }
    if (next === 'camera') {
      targetKnotZ = restingKnotZ;
      if (!paused && !document.hidden) tracking.start();
    } else if (next === 'tilt') showTiltStart();
    else if (next === 'pointer') status.textContent = message || pointerHint();
  }
  segments.forEach(segment => segment.addEventListener('click', () => setMode(segment.dataset.mode)));
  recenter.addEventListener('click', () => {
    target.set(0, 0, 10);
    if (mode === 'camera') {
      targetKnotZ = restingKnotZ;
      tracking.recenter();
    }
    if (mode === 'tilt') tilt.recenter();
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
  function showTiltStart(message = 'Tilt your phone to look around', label = 'Tap anywhere to begin') {
    tiltFooter.hidden = false;
    tiltRecenter.hidden = true;
    tiltAction.hidden = false;
    touchAction.hidden = false;
    tiltStatus.textContent = message;
    tiltActionLabel.textContent = label;
  }

  function startTilt() {
    if (paused || document.hidden || !mobile()) return;
    setMode('tilt');
    tiltFooter.hidden = false;
    tiltAction.hidden = true;
    touchAction.hidden = true;
    tiltRecenter.hidden = true;
    tiltStatus.textContent = 'Starting tilt…';
    tilt.start();
  }
  function initializeLayout() {
    if (paused || document.hidden) return;
    layoutChanged = true;
    const mobileLayout = mobile();
    desktopFooter.hidden = mobileLayout;
    if (mobileLayout && mode !== 'tilt' && mode !== 'touch') {
      setMode('tilt');
      knotZ = targetKnotZ = neutralKnotZ;
      if (typeof window.DeviceOrientationEvent?.requestPermission !== 'function') startTilt();
    } else if (!mobileLayout && (mode === 'tilt' || mode === 'touch')) {
      setMode('pointer');
    }
  }
  tiltAction.addEventListener('click', startTilt);
  tiltRetry.addEventListener('click', startTilt);
  touchAction.addEventListener('click', () => setMode('touch'));

  function clearFeedback() {
    clearTimeout(feedbackTimer);
    tiltFeedback.hidden = true;
    tiltFeedback.getAnimations().forEach(animation => animation.cancel());
    tiltDot.getAnimations().forEach(animation => animation.cancel());
  }

  tiltRecenter.addEventListener('click', () => {
    const x = THREE.MathUtils.clamp(target.x / Math.min(9,5.5*aspect), -1, 1) * 17;
    const y = -THREE.MathUtils.clamp(target.y / 4.3,-1,1) * 17;
    clearFeedback();
    tiltFeedback.hidden = false;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    tiltFeedback.animate([{opacity:1},{opacity:1,offset:.55},{opacity:0}], {duration:reduced?450:760,fill:'forwards'});
    if (!reduced) tiltDot.animate(
      [{transform:`translate(${x}px,${y}px)`},{transform:'translate(0,0)'}],
      {duration:420,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'}
    );
    feedbackTimer = setTimeout(clearFeedback, reduced?450:760);
    target.set(0, 0, 10);
    if (mode === 'tilt') tilt.recenter();
  });
  initializeLayout();
  touchQuery.addEventListener('change', () => {
    initializeLayout();
    resize();
    scheduleCadenceProbe();
  });
  resize();
  window.addEventListener('resize', () => {
    resize();
    scheduleCadenceProbe();
  });
  window.addEventListener('orientationchange', () => {
    resize();
    scheduleCadenceProbe();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    layoutChanged = true;
    resolution.resetTiming();
    previousFrameRendered = false;
  });
  function syncLifecycle() {
    const nextPaused = pageHidden || document.hidden;
    if (paused === nextPaused) return;
    paused = nextPaused;
    resolution.resetTiming();
    previousFrameRendered = false;
    lastFrame = undefined;
    clearTimeout(cadenceProbeTimer);
    cadenceProbeTimer = undefined;
    cadenceSamples = [];
    cadenceStart = undefined;
    if (paused) {
      if (mode === 'camera') {
        resumeCamera = tracking.isActive();
        tracking.stop();
      }
      if (mode === 'tilt') {
        resumeTilt = tilt.isActive();
        tilt.stop();
        if (!resumeTilt && tiltAction.hidden) showTiltStart();
      }
      releaseTouch();
      clearFeedback();
      return;
    }
    initializeLayout();
    resize();
    if (firstFrameDrawn) probeCadence();
    if (mode === 'camera') {
      if (resumeCamera) tracking.start();
      else setMode('pointer', 'Camera start was interrupted. Select Camera to try again.');
    }
    if (mode === 'tilt' && resumeTilt) tilt.resume();
    resumeTilt = false;
    resumeCamera = false;
  }

  document.addEventListener('visibilitychange', syncLifecycle);
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    syncLifecycle();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      pageHidden = false;
      syncLifecycle();
    }
  });
  renderer.setAnimationLoop(now => {
    if (paused || document.hidden) return;
    const frameTime = now - (lastFrame ?? now);
    const dt = Math.min(frameTime / 1000, .05);
    lastFrame = now;
    // Draw the first frame, then measure five intervals between callbacks with no scene drawing.
    if (firstFrameDrawn && cadenceSamples) {
      if (cadenceStart !== undefined) cadenceSamples.push(now - cadenceStart);
      cadenceStart = now;
      previousFrameRendered = false;
      if (cadenceSamples.length < 5) return;
      cadenceSamples.sort((a, b) => a - b);
      resolution.setFrameInterval(cadenceSamples[2]);
      cadenceSamples = null;
    }
    let resolutionChanged = false;
    // Frame time is meaningful only when the previous callback drew the scene.
    if (previousFrameRendered && !layoutChanged) {
      const nextRatio = resolution.sample(frameTime);
      if (nextRatio !== null) {
        renderer.setPixelRatio(nextRatio);
        resolutionChanged = true;
      }
    }
    previousFrameRendered = false;
    const mobileScene = mobile();
    if (!mobileScene) elapsed += dt;
    const positionAlpha = 1 - Math.exp(-dt * (mode === "pointer" ? 14 : 22));
    view.lerp(target, positionAlpha);
    knotZ = THREE.MathUtils.lerp(knotZ, targetKnotZ, positionAlpha);

    // A stationary phone and stationary sculptures already have a valid frame.
    // Draw again as the smoothed viewpoint moves or the layout changes.
    if (mobileScene && !layoutChanged && !resolutionChanged && view.distanceToSquared(lastRenderedView) < 0.00000001) return;
    setCamera();
    update(mobileScene ? 0 : elapsed, aspect, mobileScene ? neutralKnotZ : knotZ, mobileScene ? neutralCameraZ : view.z);
    const shadowInterval = touchQuery.matches ? 1000 / 15 : 1000 / 30;
    if (layoutChanged || (!mobileScene && now - lastShadowFrame >= shadowInterval)) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowFrame = now;
      layoutChanged = false;
    }
    renderer.render(scene, camera);
    firstFrameDrawn = true;
    metrics.frame();
    previousFrameRendered = true;
    lastRenderedView.copy(view);
  });
}
