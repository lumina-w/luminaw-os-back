/** True when the browser can draw WebGL; jsdom and very old devices get the flat SVG floor. */
export function canRender3d(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
