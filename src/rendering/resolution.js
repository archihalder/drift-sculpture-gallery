const windowSize = 24;
const recoveryWindows = 4;
const warmupFrames = 4;
const minimumPixelRatio = 0.75;

export function maximumPixelRatio(width, height, nativeRatio, mobile) {
  const pixelBudget = mobile ? 3_000_000 : 5_000_000;
  const ratioCap = mobile ? 3 : 2.5;
  return Math.min(nativeRatio || 1, ratioCap, Math.sqrt(pixelBudget / Math.max(1, width * height)));
}

export function createAdaptiveResolution() {
  let maximum = 0;
  let ratio = 0;
  let frameCount = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  let timeTotal = 0;
  let fastWindows = 0;
  let warmup = warmupFrames;

  function clearWindow() {
    frameCount = slowFrames = fastFrames = timeTotal = 0;
  }

  function resetTiming() {
    clearWindow();
    fastWindows = 0;
    warmup = warmupFrames;
  }

  function setMaximum(next) {
    // Keep the selected quality through browser resizes and device rotation.
    ratio = maximum === 0 ? next : Math.max(Math.min(minimumPixelRatio, next), Math.min(ratio, next));
    maximum = next;
    resetTiming();
    return ratio;
  }

  function sample(frameTime) {
    if (!Number.isFinite(frameTime) || frameTime <= 0 || frameTime > 250) {
      resetTiming();
      return null;
    }
    if (warmup > 0) {
      warmup--;
      return null;
    }

    frameCount++;
    timeTotal += frameTime;
    if (frameTime > 24) slowFrames++;
    if (frameTime <= 19) fastFrames++;
    if (frameCount < windowSize) return null;

    const minimum = Math.min(minimumPixelRatio, maximum);
    let next = ratio;
    if (slowFrames >= windowSize / 3 || timeTotal / windowSize > 24) {
      next = Math.max(minimum, ratio * 0.8);
      fastWindows = 0;
    } else if (fastFrames >= windowSize * 0.9) {
      fastWindows++;
      if (fastWindows >= recoveryWindows) {
        next = Math.min(maximum, ratio + 0.15);
        fastWindows = 0;
      }
    } else {
      fastWindows = 0;
    }
    clearWindow();

    // Reallocate the drawing buffer only for a real resolution change.
    if (Math.abs(next - ratio) < 0.001) return null;
    ratio = next;
    resetTiming();
    return ratio;
  }

  return { setMaximum, sample, resetTiming };
}
