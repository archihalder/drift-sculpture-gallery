export function createPreview() {
  const toggle = document.querySelector('#preview-toggle');
  const panel = document.querySelector('#preview');
  const markers = [...panel.querySelectorAll('.preview-eye')];
  let video;
  let latestEyes;
  let visible = false;
  let preferredVisible = false;

  function renderEyes() {
    if (!visible) return;
    for (const [index, marker] of markers.entries()) {
      const eye = latestEyes?.[index];
      marker.hidden = !eye;
      if (eye) {
        marker.style.left = (1 - eye.x) * 100 + '%';
        marker.style.top = eye.y * 100 + '%';
      }
    }
  }

  function setVisible(next) {
    visible = next;
    panel.hidden = !visible;
    toggle.setAttribute('aria-pressed', String(visible));
    const label = visible ? 'Hide camera preview' : 'Show camera preview';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (visible) renderEyes();
  }

  toggle.addEventListener('click', () => {
    preferredVisible = !visible;
    setVisible(preferredVisible);
  });

  return {
    onVideo(nextVideo) {
      video?.remove();
      video = nextVideo;
      latestEyes = null;
      setVisible(!!video && preferredVisible);
      toggle.hidden = !video;
      if (!video) return;
      video.classList.add('preview-video');
      video.setAttribute('aria-label', 'Live mirrored camera feed');
      panel.prepend(video);
    },
    onEyes(eyes) {
      latestEyes = eyes;
      renderEyes();
    }
  };
}
