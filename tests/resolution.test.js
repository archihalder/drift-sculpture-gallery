import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAdaptiveResolution, maximumPixelRatio } from '../src/rendering/resolution.js';

function runFrames(controller, count, frameTime, initial) {
  let ratio = initial;
  for (let i = 0; i < count; i++) {
    const next = controller.sample(typeof frameTime === 'function' ? frameTime(i) : frameTime);
    if (next !== null) ratio = next;
  }
  return ratio;
}

test('sharp displays use native resolution within pixel budgets', () => {
  assert.equal(maximumPixelRatio(390, 844, 3, true), 3);
  assert.equal(maximumPixelRatio(1440, 900, 1, false), 1);
  assert.equal(maximumPixelRatio(1280, 720, 2, false), 2);
  assert.ok(maximumPixelRatio(2560, 1440, 2, false) ** 2 * 2560 * 1440 <= 5_000_001);
});

test('steady fast frames retain native resolution', () => {
  const controller = createAdaptiveResolution();
  const ratio = controller.setMaximum(3);
  assert.equal(runFrames(controller, 480, 16.7, ratio), 3);
});

test('sustained slow frames reduce resolution and respect the lower bound', () => {
  const controller = createAdaptiveResolution();
  controller.setFrameInterval(1000 / 60);
  let ratio = controller.setMaximum(3);
  ratio = runFrames(controller, 30, 35, ratio);
  assert.ok(ratio < 3 && ratio > 0.75);
  assert.equal(runFrames(controller, 600, 35, ratio), 0.75);
});

test('resolution recovers gradually after sustained fast frames', () => {
  const controller = createAdaptiveResolution();
  let ratio = controller.setMaximum(2);
  ratio = runFrames(controller, 30, 32, ratio);
  const lower = ratio;
  ratio = runFrames(controller, 65, 16.7, ratio);
  assert.equal(ratio, lower);
  ratio = runFrames(controller, 80, 16.7, ratio);
  assert.ok(ratio > lower && ratio < 2);
  assert.equal(runFrames(controller, 1000, 16.7, ratio), 2);
});

test('isolated stalls and timing gaps do not lower quality', () => {
  const controller = createAdaptiveResolution();
  const ratio = controller.setMaximum(3);
  assert.equal(runFrames(controller, 240, i => i % 24 === 10 ? 45 : 16.7, ratio), 3);
  assert.equal(runFrames(controller, 240, i => i % 24 === 10 ? 300 : 16.7, ratio), 3);
  assert.equal(runFrames(controller, 23, 35, ratio), 3);
  assert.equal(controller.sample(1000), null);
  assert.equal(runFrames(controller, 27, 35, ratio), 3);
  const next = controller.sample(35);
  assert.ok(next !== null && next < 3);
});

for (const frameTime of [251, 300]) {
  test(`sustained ${frameTime} ms frames reduce resolution`, () => {
    const controller = createAdaptiveResolution();
    const ratio = controller.setMaximum(2);
    assert.equal(runFrames(controller, 28, frameTime, ratio), 1.6);
  });
}

test('30 Hz maintains resolution across resets and resizes', () => {
  const controller = createAdaptiveResolution();
  controller.setFrameInterval(1000 / 30);
  const ratio = controller.setMaximum(2);
  assert.equal(runFrames(controller, 240, 33.4, ratio), 2);
  controller.resetTiming();
  assert.equal(runFrames(controller, 240, 33.4, ratio), 2);
});

for (const hz of [48, 50]) {
  test(`resolution recovers at ${hz} Hz`, () => {
    const controller = createAdaptiveResolution();
    controller.setFrameInterval(1000 / hz);
    const ratio = controller.setMaximum(2);
    const lower = runFrames(controller, 28, 35, ratio);
    assert.equal(lower, 1.6);
    assert.equal(runFrames(controller, 500, 1000 / hz, lower), 2);
  });
}

test('missed frames at 60 Hz reduce resolution', () => {
  const controller = createAdaptiveResolution();
  controller.setFrameInterval(1000 / 60);
  const ratio = controller.setMaximum(2);
  assert.equal(runFrames(controller, 28, 33, ratio), 1.6);
});

test('resize preserves reduced quality and clamps to new bounds', () => {
  const controller = createAdaptiveResolution();
  controller.setFrameInterval(1000 / 60);
  let ratio = controller.setMaximum(3);
  ratio = runFrames(controller, 30, 35, ratio);
  assert.equal(controller.setMaximum(2.8), ratio);
  assert.equal(controller.setMaximum(1.5), 1.5);
  assert.equal(controller.setMaximum(3), 1.5);
  assert.equal(controller.setMaximum(0.8), 0.8);
});

test('a slow 1x desktop display can render below native resolution', () => {
  const controller = createAdaptiveResolution();
  controller.setFrameInterval(1000 / 60);
  const ratio = controller.setMaximum(1);
  assert.equal(runFrames(controller, 200, 35, ratio), 0.75);
});
