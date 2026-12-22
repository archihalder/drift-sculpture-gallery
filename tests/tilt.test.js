import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { test } from 'node:test';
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

function observeTilt(t, Sensor) {
  window.DeviceOrientationEvent = Sensor;
  const poses = [];
  const failures = [];
  const controller = createTilt({
    onPose(next) { poses.push(next); },
    onStatus(message, failed, reason) {
      if (failed) failures.push({ message, reason });
    }
  });
  t.after(() => controller.stop());
  return { controller, poses, failures };
}

await test('granted motion resumes without another request before calibration', async t => {
  let requests = 0;
  const { controller, poses } = observeTilt(t, {
    requestPermission() {
      requests++;
      return Promise.resolve('granted');
    }
  });
  const started = controller.start();
  assert.equal(requests, 1);
  await started;
  assert.equal(controller.isActive(), true);
  for (let i = 0; i < 2; i++) {
    controller.stop();
    assert.equal(controller.isActive(), false);
    const stoppedCount = poses.length;
    emit(20);
    assert.equal(poses.length, stoppedCount);
    controller.resume();
    controller.resume();
    assert.equal(controller.isActive(), true);
    assert.equal(poses.length, stoppedCount + 1);
  }
  assert.equal(requests, 1);
});

await test('denied permission leaves sensors stopped and allows a manual retry', async t => {
  let requests = 0;
  const { controller, failures } = observeTilt(t, {
    async requestPermission() {
      return ++requests === 1 ? 'denied' : 'granted';
    }
  });
  await controller.start();
  assert.deepEqual(failures, [{ message: 'Motion permission denied.', reason: 'denied' }]);
  controller.resume();
  assert.equal(controller.isActive(), false);
  assert.equal(requests, 1);
  await controller.start();
  assert.equal(controller.isActive(), true);
});

await test('stopping during the permission prompt ignores its result', async t => {
  let grant;
  const { controller, poses } = observeTilt(t, {
    requestPermission() {
      return new Promise(resolve => { grant = resolve; });
    }
  });
  const started = controller.start();
  controller.stop();
  grant('granted');
  await started;
  controller.resume();
  assert.equal(controller.isActive(), false);
  assert.deepEqual(poses, []);
});

await test('unavailable sensors report a failure', async t => {
  const { controller, failures } = observeTilt(t, undefined);
  await controller.start();
  assert.equal(failures[0].message, 'Tilt sensors unavailable.');
  assert.equal(controller.isActive(), false);
});

await test('missing orientation data times out and stops the sensors', async t => {
  let reportFailure;
  const failed = new Promise(resolve => { reportFailure = resolve; });
  window.DeviceOrientationEvent = class {};
  const controller = createTilt({
    onPose() {},
    onStatus(message, failed) {
      if (failed) reportFailure(message);
    }
  });
  t.after(() => controller.stop());
  await controller.start();
  emit(null, null);
  assert.equal(await failed, 'No tilt data received.');
  assert.equal(controller.isActive(), false);
});
