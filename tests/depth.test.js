import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraDepth, neutralCameraZ, neutralKnotZ } from '../src/scene/depth.js';

const size = ({cameraZ, knotZ}) => cameraZ / (cameraZ - knotZ);

test('calibrated camera position preserves the original view', () => {
  const depth = cameraDepth(10);
  assert.ok(Math.abs(depth.cameraZ - neutralCameraZ) < 1e-9);
  assert.ok(Math.abs(depth.knotZ - neutralKnotZ) < 1e-9);
});

test('projected size increases continuously as the viewer approaches', () => {
  const distances = [10, 8.7, 7.5, 6, 4, 2, 1];
  const sizes = distances.map(distance => size(cameraDepth(distance)));
  sizes.slice(1).forEach((current, i) => assert.ok(current > sizes[i]));
  assert.ok(sizes.at(-1) > sizes[0] * 2);
});

test('moving back shrinks the knot and approaches the rear wall', () => {
  const depths = [10, 12, 14, 18, 25, 40].map(cameraDepth);
  depths.slice(1).forEach((depth, i) => {
    assert.ok(depth.knotZ < depths[i].knotZ);
    assert.ok(size(depth) < size(depths[i]));
  });
  assert.ok(depths.at(-1).knotZ < -10);
});

test('extreme distances preserve clearance from the camera and wall', () => {
  for (const distance of [0.000001, 0.01, 1, 5, 10, 20, 100, 1e9]) {
    const {cameraZ, knotZ} = cameraDepth(distance);
    assert.ok(cameraZ - knotZ >= 1.67);
    assert.ok(knotZ >= -10.2 - 1e-9);
  }
});

test('invalid estimates return neutral pose', () => {
  for (const distance of [0, -1, NaN, Infinity]) {
    assert.deepEqual(cameraDepth(distance), {cameraZ: neutralCameraZ, knotZ: neutralKnotZ});
  }
});
