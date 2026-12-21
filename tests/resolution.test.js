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
  assert.equal(controller.sample(1000), null);
  assert.equal(runFrames(controller, 48, 16.7, ratio), 3);
});

test('resize preserves reduced quality and clamps to new bounds', () => {
  const controller = createAdaptiveResolution();
  let ratio = controller.setMaximum(3);
  ratio = runFrames(controller, 30, 35, ratio);
  assert.equal(controller.setMaximum(2.8), ratio);
  assert.equal(controller.setMaximum(1.5), 1.5);
  assert.equal(controller.setMaximum(3), 1.5);
  assert.equal(controller.setMaximum(0.8), 0.8);
});

test('a slow 1x desktop display can render below native resolution', () => {
  const controller = createAdaptiveResolution();
  const ratio = controller.setMaximum(1);
  assert.equal(runFrames(controller, 200, 35, ratio), 0.75);
});
