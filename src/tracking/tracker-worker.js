let landmarker;

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(data.wasm);
      landmarker = await FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: data.model },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5
      });
      self.postMessage({ type: 'ready' });
    } catch {
      self.postMessage({ type: 'error' });
    }
    return;
  }

  const { bitmap, timestamp, calibration } = data;
  try {
    const face = landmarker.detectForVideo(bitmap, timestamp).faceLandmarks[0];
    const eyes = face ? [face[33], face[263]] : null;
    self.postMessage({ type: 'result', eyes, calibration });
  } catch {
    self.postMessage({ type: 'error' });
  } finally {
    bitmap.close();
  }
};
