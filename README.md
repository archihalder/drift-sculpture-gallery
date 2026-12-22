# Drift Sculpture Gallery

[Open the gallery](https://archihalder.github.io/drift-sculpture-gallery/)

Look through the loops of the terracotta knot. As you change your viewpoint, the knot shifts across the room and reveals the sculptures behind it.

## On a phone

1. Hold your phone at a comfortable angle. If you see **Tap anywhere to begin**, tap the screen and allow motion access. You can also select **Use touch instead**.
2. Hold still for about half a second to set the center. Tilt gently to look around.
3. To reset the view, tap the **crosshair** in the upper right. A dot settles inside a ring, then both fade.

If you start with your phone flat on a table, Drift centers the view again when you pick it up and hold it steady. It also recalibrates when you switch between portrait and landscape.

If motion permission is denied or the sensors send no data, select **Use touch instead** and drag one finger to look around. To try motion again, select **Retry motion**. On iPhone, allow Motion & Orientation Access in Safari Settings first.

The sculptures stay still. Tilt or drag changes the view. Drift never uses the phone's camera.

## On desktop

Move your pointer to look around.

For head tracking, select **Camera** and allow webcam access. The sculptures start slightly farther back in camera mode. Small movements near the center have a gentler effect. Lean sideways, move closer to enlarge the sculptures, or move back to see them retreat toward the rear wall. The sculptures keep their relative depth. Keep both eyes in frame. Drift follows your head position, so moving your gaze alone has little effect.

- **Recenter** sets your current position as the center.
- The **eye icon** toggles a mirrored preview. Two dots mark the outer corners of your eyes. If they disappear, move back into frame.
- **Pointer** stops the camera. Hiding the preview keeps tracking active.

Drift processes video in your browser. It never saves or uploads frames.

## Performance

Open **Settings** (sliders in the top bar) to show the **FPS meter** or **Render details**. Both start off. The meter counts frames drawn each second and shows the average time between frames. Render details show the drawing buffer size, pixel ratio, draw calls and triangles.

On a stationary phone, Drift skips unchanged frames. The meter shows **Idle** until rendering resumes.

## Rendering quality

Drift uses hardware-accelerated WebGL where available. On phones and desktop browsers, it adjusts resolution based on frame times. A sustained slowdown lowers the resolution. Consistently smooth rendering gradually restores it, up to the display's native resolution and a pixel limit. The interface stays sharp.

## How the 3D effect works

Three.js treats the screen as a window. The knot sits in front of it and the gallery walls sit behind it. As your viewpoint moves, they shift in opposite directions. This technique is called off-axis projection.

On phones, Drift measures tilt relative to your starting angle. On desktop, MediaPipe estimates head position from the midpoint between your eyes and the distance between them. A Web Worker runs face detection separately from rendering where supported.

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebGL 2.

```sh
git clone https://github.com/archihalder/drift-sculpture-gallery.git
cd drift-sculpture-gallery
npm ci
npm run dev
```

Open the URL Vite prints. Development and production builds copy the WebAssembly runtime from the installed MediaPipe version. For phone testing, use HTTPS so the browser can access motion sensors.

Run `npm test` to test calibration, camera depth and adaptive resolution.

## Project structure

```text
src/
  main.js       App entry point
  scene/        Gallery, sculptures and lighting
  rendering/    Adaptive resolution
  tracking/     Phone tilt, face tracking and camera worker
  ui/           Styles and camera preview
public/         Face model and generated WebAssembly runtime
scripts/        Copy MediaPipe runtime from installed package
tests/          Calibration, depth and rendering tests
index.html      Page markup
vite.config.js  Build configuration
.github/workflows/deploy.yml  GitHub Pages deployment
.github/dependabot.yml       Dependency updates
```

## Publish

Push to `main`. GitHub Actions installs dependencies, runs the tests, builds the gallery and deploys `dist/` to GitHub Pages. Failed tests or builds prevent deployment. Check the [Actions tab](https://github.com/archihalder/drift-sculpture-gallery/actions) for progress.

To check a production build locally, run `npm run build` followed by `npm run preview`.

## Dependency maintenance

Dependabot checks npm dependencies and GitHub Actions weekly and opens pull requests against the default branch (`main`). It groups minor and patch updates by ecosystem and separates npm production and development dependencies. Major updates get individual pull requests. Keep dependency versions on stable releases and review each update with passing CI before merging.
