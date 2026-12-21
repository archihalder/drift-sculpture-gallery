import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';

export function createTracking({ onPose, onStatus }) {
  let landmarker;
  let stream;
  let video;
  let frame;
  let generation = 0;
  let lastVideoTime = -1;
  let origin;
  let lastFaceAt = 0;
  let loadingModel;

  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    if (video) video.srcObject = null;
    stream = undefined;
    origin = undefined;
    lastVideoTime = -1;
  }

  async function initializeModel() {
    const files = await FilesetResolver.forVisionTasks(new URL('wasm', document.baseURI).href);
    return FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL('face_landmarker.task', document.baseURI).href },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5
    });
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
      await video.play();
      if (run !== generation) return;
      onStatus('Starting face tracking…');
      if (!landmarker) {
        loadingModel ||= initializeModel().catch(error => {
          loadingModel = undefined;
          throw error;
        });
        landmarker = await loadingModel;
      }
      if (run !== generation) return;
      lastFaceAt = performance.now();
      onStatus('Look toward your camera');
      track(run);
    } catch (error) {
      if (run !== generation) return;
      stop();
      const permissionDenied = error.name === 'NotAllowedError';
      onStatus(permissionDenied ? 'Camera permission denied. Using pointer.' : 'Camera unavailable. Using pointer.', true);
    }
  }

  function track(run) {
    if (run !== generation) return;
    frame = requestAnimationFrame(() => track(run));
    if (!video || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    const now = performance.now();
    let face;
    try {
      face = landmarker.detectForVideo(video, now).faceLandmarks[0];
    } catch {
      stop();
      onStatus('Tracking interrupted. Using pointer.', true);
      return;
    }
    if (!face) {
      if (now - lastFaceAt > 450) {
        onStatus('Look toward your camera');
        onPose({ x: 0, y: 0, z: 10 });
      }
      return;
    }
    lastFaceAt = now;
    const left = face[33];
    const right = face[263];
    const sample = {
      x: 1 - (left.x + right.x) / 2,
      y: (left.y + right.y) / 2,
      scale: Math.max(0.01, Math.hypot((left.x - right.x) * video.videoWidth / video.videoHeight, left.y - right.y))
    };
    origin ||= sample;
    onPose({
      x: (sample.x - origin.x) * 20,
      y: (origin.y - sample.y) * 15,
      z: 10 * origin.scale / sample.scale
    });
    onStatus('Move your head to look around');
  }

  return { start, stop, recenter() { origin = undefined; } };
}
