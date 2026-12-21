# Drift Sculpture Gallery

[Open the live gallery](https://archihalder.github.io/drift-sculpture-gallery/)

Drift is an interactive 3D gallery built around a floating terracotta knot. Change your viewpoint to see smaller sculptures disappear behind the knot and reappear through its loops.

Try a small sideways tilt on your phone or move the pointer on desktop. Watch how the knot and the back wall shift in opposite directions.

## On your phone

The sculptures stay still. Only tilting your phone changes the viewpoint. Drift uses your phone's orientation sensors and never opens its camera.

1. **Start.** Tilt starts automatically where supported. If you see **Tap anywhere to begin**, tap anywhere on the screen and allow motion access when prompted.
2. **Set the center.** Hold your phone at a comfortable angle for about half a second. If you started with the phone flat on a table, pick it up and hold it steady. Drift centers the view again once at your new angle.
3. **Look around.** Tilt gently in any direction. Drift recalibrates when you switch between portrait and landscape.
4. **Reset.** Tap the crosshair in the upper right to make your current angle the new center. A dot settles inside a thin ring, then the ring fades away.

If motion access is denied or unavailable, the view stays still. Check your browser's motion permissions and retry. Fullscreen is available in browsers that support it.

## On desktop

Move the pointer to look around. **Pause** freezes the sculptures while keeping the viewpoint responsive. Use **Play** to resume the animation.

### Head tracking

Face your webcam, select **Camera** and allow access. Keep both eyes in frame as you lean. Select **Recenter** to set a new neutral position. Drift tracks your head position using the outer corners of your eyes. Moving your gaze alone has little effect.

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
