import { Group } from 'three';
import { water } from './water.js';
import { jelly } from './jelly.js';

export function world(scene) {
  const updateWater = water(scene);
  const specifications = [
    [0.12, 1.08, -1, 1.36, -0.32, 1],
    [-0.51, 0.25, -4, 0.77, 0.38, 2],
    [0.64, 1.68, -8, 0.53, -0.24, 3],
    [0.68, -1.1, 1, 0.43, 0.42, 4],
    [-0.72, 2.04, -10, 0.31, -0.42, 5]
  ];
  const creatures = specifications.map(([x, y, z, radius, tilt, seed]) => {
    const group = new Group();
    scene.add(group);
    const perspectiveScale = (10 - z) / 10;
    const update = jelly(group, 0, 0, 0, radius * perspectiveScale, tilt, seed);
    return { group, x, y, z, perspectiveScale, update };
  });
  let previousAspect;

  return (time, aspect) => {
    if (aspect !== previousAspect) {
      const narrowScale = Math.max(0.6, Math.min(1, aspect / 1.2));
      for (const { group, x, y, z, perspectiveScale } of creatures) {
        group.position.set(x * 4 * aspect * perspectiveScale / narrowScale, y * perspectiveScale, z);
        group.scale.setScalar(narrowScale);
      }
      previousAspect = aspect;
    }
    updateWater(time);
    for (const creature of creatures) creature.update(time);
  };
}
