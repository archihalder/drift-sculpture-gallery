# Drift Sculpture Gallery

[Open the live gallery](https://archihalder.github.io/drift-sculpture-gallery/)

Drift is an interactive 3D gallery built around a floating terracotta knot. Change your viewpoint to see smaller sculptures disappear behind the knot and reappear through its loops.

**Try this first.** Pause the animation, then tilt your phone or move your pointer. Watch how the knot and the back wall move in opposite directions. Pause freezes the sculptures while you keep control of the view.

## Controls

On phones, tilt the device to look around. On desktop, move your pointer or select **Camera** to use head tracking.

Use **Recenter** in Tilt or Camera mode to make your current position the center of the view. The fullscreen button appears in browsers that support it.

### Phone tilt

Hold your phone at a comfortable angle. Tilt starts automatically where supported. If you see **Tap to enable tilt**, tap it and allow motion access. Try a small tilt to either side.

Drift recalibrates when you rotate between portrait and landscape. If motion access is unavailable or denied, the sculptures keep moving with a fixed viewpoint. The phone version never uses the camera.

### Desktop head tracking

Face your webcam, select **Camera** and allow access. Keep both eyes in frame as you lean. Drift tracks your head position using the outer corners of your eyes. Moving your gaze alone has little effect.

The **eye icon** in the upper right toggles a mirrored camera preview. It starts hidden. Two dots show the tracked eye landmarks. If the dots disappear, move back into the camera's view. If the dots stay visible while the knot moves partly offscreen, that's the intended perspective effect.

Hiding the preview keeps tracking active. Switch to **Pointer** to stop the camera. Drift processes video locally in your browser and never records or uploads frames.

## How the 3D effect works

Drift uses a technique called fish tank VR. Three.js treats the screen as a fixed window into the scene. An off-axis perspective projection changes the viewing angle as you move. The knot sits in front of the virtual window and the walls sit behind it, so they shift in opposite directions.

On desktop, MediaPipe estimates lateral movement from the midpoint between the eyes and distance from their apparent separation. A Web Worker runs face detection separately from rendering where supported. On phones, the browser's device orientation data sets the viewpoint relative to the angle you calibrated.

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebGL 2.

```sh
git clone https://github.com/archihalder/drift-sculpture-gallery.git
cd drift-sculpture-gallery
npm ci
npm run dev
```

Open the local URL Vite prints. The original aquarium is available at `/aquarium/` on the development server. For phone sensor testing, use the HTTPS gallery link above. A local network address served over plain HTTP may block motion access.

## Build and publish

Run `npm run build` to generate the static site in `dist/`. Run `npx vite preview` to check the production build locally.

GitHub Pages serves the root of the `gh-pages` branch. The source lives on `main`. To publish a new build, deploy the contents of `dist/` to `gh-pages`. Keep the generated worker, the [MediaPipe Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and the WebAssembly files together with the site.
