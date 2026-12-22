import { Euler, Quaternion, Vector3 } from 'three';

const radians = Math.PI / 180;
const range = 20 * radians;
const settleDuration = 500;
const maxSettlingDuration = 1600;
const jitterTolerance = 3 * radians;
const clamp = value => Math.max(-1, Math.min(1, value));

export function createTilt({ onPose, onStatus }) {
  const orientation = new Quaternion();
  const screenRotation = new Quaternion();
  const reference = new Quaternion();
  const stableAnchor = new Quaternion();
  const relative = new Quaternion();
  const euler = new Euler(0, 0, 0, 'ZXY');
  const zAxis = new Vector3(0, 0, 1);
  const normal = new Vector3();
  let calibrated = false;
  let active = false;
  let authorized = false;
  let generation = 0;
  let timeout;
  let settleTimer;
  let deadlineTimer;
  let settling = false;
  let initialCalibration = false;
  let pickupAvailable = false;
  let hasSample = false;
  let lastAt;
  let x = 0;
  let y = 0;

  function resetPose() {
    lastAt = undefined;
    x = 0;
    y = 0;
    onPose({ x, y });
  }

  function clearSettling() {
    clearTimeout(settleTimer);
    clearTimeout(deadlineTimer);
    settling = false;
  }

  function completeCalibration() {
    if (!active || !hasSample) return;
    clearSettling();
    reference.copy(orientation).invert();
    calibrated = true;
    if (initialCalibration) {
      // Only a screen-up flat starting position qualifies for pickup recalibration.
      pickupAvailable = normal.copy(zAxis).applyQuaternion(orientation).z >= Math.cos(20 * radians);
      initialCalibration = false;
    }
    resetPose();
    onStatus('Tilt your device to look around');
  }

  function startSettling() {
    clearSettling();
    calibrated = false;
    settling = true;
    stableAnchor.copy(orientation);
    resetPose();
    onStatus('Hold your device comfortably to calibrate');
    settleTimer = setTimeout(completeCalibration, settleDuration);
    deadlineTimer = setTimeout(completeCalibration, maxSettlingDuration);
  }

  function recenter() {
    pickupAvailable = false;
    initialCalibration = false;
    if (active && hasSample) completeCalibration();
    else resetPose();
  }

  function applyScreenOrientation() {
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * radians;
    orientation.setFromEuler(euler);
    screenRotation.setFromAxisAngle(zAxis, -angle);
    orientation.multiply(screenRotation);
  }

  function handleRotation() {
    if (!active || !hasSample) return;
    pickupAvailable = false;
    initialCalibration = false;
    applyScreenOrientation();
    startSettling();
  }

  function stop() {
    generation++;
    active = false;
    clearTimeout(timeout);
    clearSettling();
    window.removeEventListener('deviceorientation', handleOrientation);
    screen.orientation?.removeEventListener('change', handleRotation);
    window.removeEventListener('orientationchange', handleRotation);
    calibrated = false;
    initialCalibration = false;
    pickupAvailable = false;
    hasSample = false;
    lastAt = undefined;
  }

  function fail(message, reason) {
    stop();
    onStatus(message, true, reason);
  }

  function attach() {
    active = true;
    initialCalibration = true;
    resetPose();
    onStatus('Hold your device comfortably to calibrate');
    window.addEventListener('deviceorientation', handleOrientation);
    screen.orientation?.addEventListener('change', handleRotation);
    window.addEventListener('orientationchange', handleRotation);
    timeout = setTimeout(() => fail('No tilt data received.'), 2500);
  }

  function resume() {
    if (active) return;
    if (!window.DeviceOrientationEvent) {
      fail('Tilt sensors unavailable.');
      return;
    }
    if (authorized) attach();
  }

  async function start() {
    stop();
    const run = generation;
    const Sensor = window.DeviceOrientationEvent;
    if (!Sensor) {
      fail('Tilt sensors unavailable.');
      return;
    }
    try {
      if (!authorized && typeof Sensor.requestPermission === 'function') {
        // Invoke within the initiating click so iOS can show its permission prompt.
        const permission = await Sensor.requestPermission();
        if (run !== generation || globalThis.document?.hidden) return;
        if (permission !== 'granted') {
          fail('Motion permission denied.', 'denied');
          return;
        }
      }
      authorized = true;
      attach();
    } catch {
      if (run === generation) fail('Motion permission unavailable.');
    }
  }

  function handleOrientation(event) {
    if (!active || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    clearTimeout(timeout);
    // Device orientation is an intrinsic Z-X-Y rotation. The screen's axes
    // rotate relative to the device in landscape.
    euler.set(event.beta * radians, event.gamma * radians, (event.alpha ?? 0) * radians, 'ZXY');
    applyScreenOrientation();
    hasSample = true;

    if (settling) {
      if (orientation.angleTo(stableAnchor) > jitterTolerance) {
        stableAnchor.copy(orientation);
        clearTimeout(settleTimer);
        settleTimer = setTimeout(completeCalibration, settleDuration);
      }
      return;
    }

    if (!calibrated) {
      startSettling();
      return;
    }

    if (pickupAvailable && normal.copy(zAxis).applyQuaternion(orientation).z < Math.cos(30 * radians)) {
      pickupAvailable = false;
      startSettling();
      return;
    }

    // Express the current screen normal in its calibrated screen frame.
    // This avoids Euler angle wrapping and ignores rotation around the normal.
    relative.multiplyQuaternions(reference, orientation);
    normal.set(0, 0, 1).applyQuaternion(relative);
    // In the phone's coordinate space, the viewer moves opposite to its tilt.
    const targetX = clamp(-Math.atan2(normal.x, normal.z) / range);
    const targetY = clamp(-Math.atan2(normal.y, normal.z) / range);
    const now = performance.now();
    const alpha = lastAt === undefined ? 1 : 1 - Math.exp(-Math.min(100, now - lastAt) / 35);
    lastAt = now;
    x += (targetX - x) * alpha;
    y += (targetY - y) * alpha;
    onPose({ x, y });
  }

  return { start, stop, resume, recenter, isActive: () => active };
}
