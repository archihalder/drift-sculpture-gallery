# Drift

Drift turns the browser window into a view of a small 3D aquarium. Move the pointer or drag across the scene to try it.

## Run locally

Use Node.js 22.12 or later. Run `npm ci` once after cloning, then `npm run dev`. Open the local address Vite prints in a WebGL 2 browser.

## Try head tracking

Sit facing the webcam. Choose Camera and allow camera access. Keep both eyes in view and lean slowly sideways. Watch the distant fish shift behind the jellyfish. Move closer to see more of the scene around the edges. Choose Pointer to stop the camera.

MediaPipe estimates the position of your head using the midpoint between your eyes and their apparent separation. Looking to one side while holding still has little effect. The browser processes video locally. Drift never saves or uploads frames. Camera access requires localhost or HTTPS.

## How it works

The renderer treats the screen as a fixed rectangle in 3D space. The camera moves with the viewer and projects through that rectangle using an asymmetric perspective frustum. Objects on the screen plane stay in place, while objects at different depths shift by different amounts.

Run `npm run build` to produce a static site in `dist/`. Serve it at the root of a web origin. The public directory contains the [MediaPipe Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and the WebAssembly runtime from the installed @mediapipe/tasks-vision package.
