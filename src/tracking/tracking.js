import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';

const modelOptions = {
  runningMode: 'VIDEO',
  numFaces: 1,
  minFaceDetectionConfidence: 0.5,
  minFacePresenceConfidence: 0.5
};

export function createTracking({ onPose, onStatus, onVideo, onEyes }) {
  let stream;
  let video;
  let worker;
  let workerTimer;
  let frame;
  let generation = 0;
  let calibration = 0;
  let landmarker;
  let loadingModel;
  let origin;
  let filtered;
  let lastFaceAt;
  let lastSampleAt;
  let lastVideoTime = -1;
  let lastCaptureAt = -Infinity;
  let lastDetectionAt = -Infinity;
  let inFlight = false;
  let fallback = false;

  function recenter() {
    calibration++;
    onEyes?.(null);
    origin = undefined;
    filtered = undefined;
    onPose({ x: 0, y: 0, z: 10 });
  }

  function clearWorker() {
    clearTimeout(workerTimer);
    worker?.terminate();
    worker = undefined;
  }

  function stop() {
    generation++;
    clearWorker();
    if (video?.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    if (video) {
      video.removeEventListener('resize', recenter);
      video.srcObject = null;
    }
    video = undefined;
    stream = undefined;
    onVideo?.(null);
    onEyes?.(null);
    origin = undefined;
    filtered = undefined;
    lastVideoTime = -1;
    lastCaptureAt = -Infinity;
    inFlight = false;
    fallback = false;
    screen.orientation?.removeEventListener('change', recenter);
    window.removeEventListener('orientationchange', recenter);
  }

  function assetUrls() {
    return {
      wasm: new URL('wasm', document.baseURI).href,
      model: new URL('face_landmarker.task', document.baseURI).href
    };
  }

  async function initializeModel() {
    const { wasm, model } = assetUrls();
    const files = await FilesetResolver.forVisionTasks(wasm);
    return FaceLandmarker.createFromOptions(files, {
      ...modelOptions,
      baseOptions: { modelAssetPath: model }
    });
  }

  function fail(run) {
    if (run !== generation) return;
    stop();
    onStatus('Tracking interrupted. Using pointer.', true);
  }

  async function start() {
    stop();
    const run = generation;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access unavailable');
      onStatus('Allow camera access to look around');
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      if (run !== generation) {
        cameraStream.getTracks().forEach(track => track.stop());
        return;
      }
      stream = cameraStream;
      video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      video.addEventListener('resize', recenter);
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => fail(run)));
      await video.play();
      if (run !== generation) return;
      onVideo?.(video);
      // Attaching the preview can interrupt playback on some browsers.
      await video.play();
      if (run !== generation) return;
      onStatus('Starting face tracking…');
      screen.orientation?.addEventListener('change', recenter);
      window.addEventListener('orientationchange', recenter);
      if (typeof Worker === 'function' && typeof createImageBitmap === 'function') startWorker(run);
      else startFallback(run);
    } catch (error) {
      if (run !== generation) return;
      stop();
      onStatus(error.name === 'NotAllowedError' ? 'Camera permission denied. Using pointer.' : 'Camera unavailable. Using pointer.', true);
    }
  }

  function startWorker(run) {
    try {
      worker = new Worker(new URL('./tracker-worker.js', import.meta.url));
      worker.onerror = event => {
        event.preventDefault();
        startFallback(run);
      };
      worker.onmessage = ({ data }) => {
        if (run !== generation || fallback) return;
        if (data.type === 'error') {
          startFallback(run);
        } else if (data.type === 'ready') {
          clearTimeout(workerTimer);
          beginCapture(run);
        } else if (data.type === 'result') {
          inFlight = false;
          if (data.calibration === calibration) processEyes(data.eyes);
        }
      };
      workerTimer = setTimeout(() => startFallback(run), 12000);
      worker.postMessage({ type: 'init', ...assetUrls() });
    } catch {
      startFallback(run);
    }
  }

  async function startFallback(run) {
    if (run !== generation || fallback) return;
    fallback = true;
    clearWorker();
    inFlight = false;
    if (video?.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    try {
      if (!landmarker) {
        loadingModel ||= initializeModel().catch(error => {
          loadingModel = undefined;
          throw error;
        });
        landmarker = await loadingModel;
      }
      if (run === generation) beginCapture(run);
    } catch {
      fail(run);
    }
  }

  function beginCapture(run) {
    lastFaceAt = performance.now();
    onStatus('Look toward your camera');
    schedule(run);
  }

  function schedule(run) {
    if (run !== generation || !video) return;
    if (video.requestVideoFrameCallback) {
      frame = video.requestVideoFrameCallback(now => capture(run, now));
    } else {
      frame = requestAnimationFrame(now => capture(run, now));
    }
  }

  async function capture(run, now) {
    if (run !== generation || !video) return;
    schedule(run);
    if (inFlight || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    if (now - lastCaptureAt < (fallback ? 100 : 24)) return;
    lastVideoTime = video.currentTime;
    lastCaptureAt = now;
    const timestamp = Math.max(now, lastDetectionAt + 1);
    lastDetectionAt = timestamp;

    if (fallback) {
      try {
        const face = landmarker.detectForVideo(video, timestamp).faceLandmarks[0];
        processEyes(face ? [face[33], face[263]] : null);
      } catch {
        fail(run);
      }
      return;
    }

    inFlight = true;
    const currentCalibration = calibration;
    try {
      const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
      const bitmap = await createImageBitmap(video, {
        resizeWidth: Math.max(1, Math.round(video.videoWidth * scale)),
        resizeHeight: Math.max(1, Math.round(video.videoHeight * scale)),
        resizeQuality: 'low'
      });
      if (run !== generation || !worker || fallback) {
        bitmap.close();
        return;
      }
      try {
        worker.postMessage({ type: 'frame', bitmap, timestamp, calibration: currentCalibration }, [bitmap]);
      } catch (error) {
        bitmap.close();
        throw error;
      }
    } catch {
      startFallback(run);
    }
  }

  function processEyes(eyes) {
    const now = performance.now();
    onEyes?.(eyes || null);
    if (!eyes) {
      const missingFor = now - lastFaceAt;
      if (missingFor > 200) onStatus('Look toward your camera');
      if (missingFor > 850) {
        filtered = undefined;
        onPose({ x: 0, y: 0, z: 10 });
      }
      return;
    }
    lastFaceAt = now;
    const [left, right] = eyes;
    const sample = {
      x: 1 - (left.x + right.x) / 2,
      y: (left.y + right.y) / 2,
      // The model's relative z coordinates help correct apparent eye width
      // when the head turns sideways.
      scale: Math.max(0.01, Math.hypot(
        (left.x - right.x) * video.videoWidth / video.videoHeight,
        left.y - right.y,
        ((left.z ?? 0) - (right.z ?? 0)) * video.videoWidth / video.videoHeight
      ))
    };
    origin ||= sample;
    const pose = {
      x: (sample.x - origin.x) * 20,
      y: (origin.y - sample.y) * 15,
      z: 10 * origin.scale / sample.scale
    };
    if (!filtered) filtered = pose;
    else {
      const dt = Math.min(150, now - lastSampleAt);
      const positionAlpha = 1 - Math.exp(-dt / 26);
      const depthAlpha = 1 - Math.exp(-dt / 75);
      filtered.x += (pose.x - filtered.x) * positionAlpha;
      filtered.y += (pose.y - filtered.y) * positionAlpha;
      filtered.z += (pose.z - filtered.z) * depthAlpha;
    }
    lastSampleAt = now;
    onPose(filtered);
    onStatus('Move your head to look around');
  }

  return { start, stop, recenter, isActive: () => !!stream };
}
