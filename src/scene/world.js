import { gallery } from './gallery.js';
import { sculptures } from './sculptures.js';

export function world(scene) {
  const updateGallery = gallery(scene);
  const updateSculptures = sculptures(scene);

  return (time, aspect, knotZ, cameraZ) => {
    updateGallery(time, aspect);
    updateSculptures(time, aspect, knotZ, cameraZ);
  };
}
