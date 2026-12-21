import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createTilt } from '../src/tracking/tilt.js';

globalThis.window = new EventTarget();
window.DeviceOrientationEvent = class {};
globalThis.screen = { orientation: new EventTarget() };
screen.orientation.angle = 0;
let pose;
let status;
let readyCount = 0;
const tilt = createTilt({
  onPose(next) { pose = next; },
  onStatus(message, failed) {
    assert.ok(!failed, message);
    status = message;
    if (message === 'Tilt your device to look around') readyCount++;
  }
});
const emit = (beta, gamma = 0, alpha = 0) => {
  const event = new Event('deviceorientation');
  Object.assign(event, { beta, gamma, alpha });
  window.dispatchEvent(event);
};
const neutral = () => assert.deepEqual(pose, { x: 0, y: 0 });

await tilt.start();
emit(0);
await wait(250);
emit(1); // Small jitter must not delay initial calibration.
await wait(300);
neutral();
assert.equal(readyCount, 1);

emit(35);
await wait(200);
emit(52);
await wait(350);
assert.notEqual(status, 'Tilt your device to look around');
await wait(200);
neutral();
assert.equal(readyCount, 2);

emit(65);
assert.ok(Math.abs(pose.y) > 0.4);
await wait(550);
assert.ok(Math.abs(pose.y) > 0.4);
assert.equal(readyCount, 2);

tilt.recenter();
neutral();
assert.equal(readyCount, 3);
emit(60);
assert.ok(Math.abs(pose.y) > 0.2);

screen.orientation.angle = 90;
screen.orientation.dispatchEvent(new Event('change'));
await wait(550);
neutral();
assert.equal(readyCount, 4);

tilt.stop();
const stoppedPose = pose;
emit(10);
await wait(550);
assert.equal(pose, stoppedPose);
assert.equal(readyCount, 4);
console.log('Tilt calibration checks passed.');
