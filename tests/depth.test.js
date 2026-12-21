import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restingKnotZ, cameraDepth, neutralCameraZ, neutralKnotZ, sculptureDepth } from '../src/scene/depth.js';

const size = ({cameraZ, knotZ}) => cameraZ / (cameraZ - knotZ);

test('calibrated camera position starts farther back', () => {
  const depth = cameraDepth(10);
  assert.ok(Math.abs(depth.cameraZ - neutralCameraZ) < 1e-9);
  assert.ok(Math.abs(depth.knotZ - restingKnotZ) < 1e-9);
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
    assert.deepEqual(cameraDepth(distance), {cameraZ: neutralCameraZ, knotZ: restingKnotZ});
  }
});

const sculptureHomeDepths = [-6.8, -4.4, -4.2, -3.65, -1.8, -0.65, 0.25, 1.55, 3.55];

test('all sculptures grow and shrink with viewer distance without crossing one another', () => {
  const distances = [0.5, 2, 4, 6, 8.7, 10, 12, 15, 20, 40, 1000];
  let previousSizes;
  for (const distance of distances) {
    const {cameraZ, knotZ} = cameraDepth(distance);
    const positions = sculptureHomeDepths.map(homeZ => sculptureDepth(homeZ, cameraZ, knotZ));
    const sizes = positions.map(z => cameraZ / (cameraZ - z));
    positions.forEach((position, i) => {
      assert.ok(cameraZ - position >= 1.67);
      assert.ok(position >= -11.5);
      if (i) assert.ok(position > positions[i - 1]);
      if (previousSizes) assert.ok(sizes[i] < previousSizes[i]);
    });
    previousSizes = sizes;
  }
});

test('all sculptures retain the original arrangement at the neutral distance', () => {
  for (const homeZ of sculptureHomeDepths) {
    assert.ok(Math.abs(sculptureDepth(homeZ, neutralCameraZ, neutralKnotZ) - homeZ) < 1e-9);
  }
});

test('camera starts every sculpture farther back and softens small distance fluctuations', () => {
  for (const home of sculptureHomeDepths) {
    const projected = distance => {
      const { cameraZ, knotZ } = cameraDepth(distance);
      return cameraZ / (cameraZ - sculptureDepth(home, cameraZ, knotZ));
    };
    assert.ok(projected(10) < neutralCameraZ / (neutralCameraZ - home));
    for (const distance of [9.9, 10.1]) {
      assert.ok(Math.abs(projected(distance) / projected(10) - 1) < 0.006);
    }
  }
});
