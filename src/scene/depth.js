export const neutralCameraZ = 10;
export const neutralKnotZ = 3.55;

const backKnotZ = -10.2;
const nearCameraZ = 6;
const farCameraZ = 14;
// Leave at least 1.68 units between the viewer and knot center.
const maximumMagnification = 1 / 0.28;
const minimumMagnification = farCameraZ / (farCameraZ - backKnotZ);
const neutralMagnification = neutralCameraZ / (neutralCameraZ - neutralKnotZ);
const neutralOdds = (maximumMagnification - neutralMagnification) /
  (neutralMagnification - minimumMagnification);

// The eye-width estimate is a distance relative to the calibrated viewer position.
// Smoothly vary the projected size and derive the actual knot depth from it.
// This avoids an abrupt zoom limit, camera intersections, and crossing the rear wall.
export function cameraDepth(estimatedDistance) {
  if (!Number.isFinite(estimatedDistance) || estimatedDistance <= 0) {
    return { cameraZ: neutralCameraZ, knotZ: neutralKnotZ };
  }
  const logRatio = Math.log(estimatedDistance / neutralCameraZ);
  const cameraZ = neutralCameraZ +
    (farCameraZ - nearCameraZ) / 2 * Math.tanh(2.5 * logRatio);
  const retreat = 1 / (1 + Math.exp(-6 * logRatio) / neutralOdds);
  const magnification = maximumMagnification +
    (minimumMagnification - maximumMagnification) * retreat;
  const knotZ = cameraZ * (1 - 1 / magnification);

  return { cameraZ, knotZ };
}

// Apply the knot's zoom progression to every sculpture, keeping depth order.
// Nearby sculptures share the same magnification multiplier on approach.
// On retreat, each approaches a rear position with enough wall clearance.
export function sculptureDepth(homeZ, cameraZ, knotZ) {
  const homeMagnification = neutralCameraZ / (neutralCameraZ - homeZ);
  const knotMagnification = cameraZ / (cameraZ - knotZ);
  let magnification;

  if (knotMagnification >= neutralMagnification) {
    magnification = homeMagnification * knotMagnification / neutralMagnification;
  } else {
    const retreat = (neutralMagnification - knotMagnification) /
      (neutralMagnification - minimumMagnification);
    const backZ = backKnotZ + (homeZ - neutralKnotZ) * 0.1;
    const backMagnification = farCameraZ / (farCameraZ - backZ);
    magnification = homeMagnification +
      (backMagnification - homeMagnification) * retreat;
  }

  return cameraZ * (1 - 1 / magnification);
}
