import { Euler, Quaternion, Vector3 } from 'three';

const radians = Math.PI / 180;
const range = 20 * radians;
const clamp = value => Math.max(-1, Math.min(1, value));

export function createTilt({ onPose, onStatus }) {
  const orientation = new Quaternion();
  const screenRotation = new Quaternion();
  const reference = new Quaternion();
  const relative = new Quaternion();
  const euler = new Euler(0, 0, 0, 'ZXY');
  const zAxis = new Vector3(0, 0, 1);
  const normal = new Vector3();
  let calibrated = false;
  let active = false;
  let generation = 0;
  let timeout;
  let lastAt;
  let x = 0;
  let y = 0;

  function recenter() {
    calibrated = false;
    lastAt = undefined;
    x = 0;
    y = 0;
    onPose({ x, y });
  }

  function stop() {
    generation++;
    active = false;
    clearTimeout(timeout);
    window.removeEventListener('deviceorientation', handleOrientation);
    screen.orientation?.removeEventListener('change', recenter);
    window.removeEventListener('orientationchange', recenter);
    calibrated = false;
    lastAt = undefined;
  }

  function fail(message) {
    stop();
    onStatus(message, true);
  }

  async function start() {
    stop();
    const run = generation;
    const Sensor = window.DeviceOrientationEvent;
    if (!Sensor) {
      fail('Tilt sensors unavailable. Using touch.');
      return;
    }
    try {
      if (typeof Sensor.requestPermission === 'function') {
        // Invoke within the initiating click so iOS can show its permission prompt.
        const permission = await Sensor.requestPermission();
        if (run !== generation) return;
        if (permission !== 'granted') {
          fail('Motion permission denied. Using touch.');
          return;
        }
      }
      if (run !== generation) return;
      active = true;
      recenter();
      onStatus('Hold your device comfortably to calibrate');
      window.addEventListener('deviceorientation', handleOrientation);
      screen.orientation?.addEventListener('change', recenter);
      window.addEventListener('orientationchange', recenter);
      timeout = setTimeout(() => fail('No tilt data received. Using touch.'), 2500);
    } catch {
      if (run === generation) fail('Motion permission unavailable. Using touch.');
    }
  }

  function handleOrientation(event) {
    if (!active || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    clearTimeout(timeout);
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * radians;
    // Device orientation is an intrinsic Z-X-Y rotation. The screen's axes
    // rotate relative to the device in landscape.
    euler.set(event.beta * radians, event.gamma * radians, (event.alpha ?? 0) * radians, 'ZXY');
    orientation.setFromEuler(euler);
    screenRotation.setFromAxisAngle(zAxis, -angle);
    orientation.multiply(screenRotation);
    if (!calibrated) {
      reference.copy(orientation).invert();
      calibrated = true;
      onStatus('Tilt your device to look around');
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

  return { start, stop, recenter };
}
