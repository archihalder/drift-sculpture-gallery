import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';

const source = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const destination = new URL('../public/wasm/', import.meta.url);
const files = (await readdir(source)).filter(name => /^vision_wasm.*\.(js|wasm)$/.test(name));

if (!files.length) throw new Error('MediaPipe vision runtime files are missing.');

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await Promise.all(files.map(name => copyFile(new URL(name, source), new URL(name, destination))));
