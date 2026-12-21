export function createMetrics(renderer) {
  const fps = document.querySelector('#fps');
  const details = document.querySelector('#details');
  const panel = document.querySelector('#metrics');
  let timer;
  let start;
  let frames = 0;

  function refresh() {
    const now = performance.now();
    const interval = now - start;
    const lines = [];
    if (fps.checked) {
      lines.push(frames ? `${Math.round(frames * 1000 / interval)} FPS · ${(interval / frames).toFixed(1)} ms` : 'Idle');
    }
    if (details.checked) {
      const { width, height } = renderer.domElement;
      const { calls, triangles } = renderer.info.render;
      lines.push(`${width} × ${height} · ${renderer.getPixelRatio().toFixed(2)}×`,
        `${calls} calls · ${triangles.toLocaleString()} triangles`);
    }
    panel.textContent = lines.join('\n');
    frames = 0;
    start = now;
  }

  function toggle() {
    clearInterval(timer);
    panel.hidden = !fps.checked && !details.checked;
    if (panel.hidden) return;
    frames = 0;
    refresh();
    timer = setInterval(refresh, 500);
  }

  fps.addEventListener('change', toggle);
  details.addEventListener('change', toggle);
  toggle();
  return { frame() { if (timer && !panel.hidden) frames++; } };
}
