/* ==========================================================================
   Custom camera controls — classic spherical orbit (never goes diagonal,
   since theta/phi are only 2 independent degrees of freedom with no roll):
     left-click  drag  → pan (move camera target)
     right-click drag  → orbit the camera around the network
                         (horizontal = left/right, vertical = up/down)
     wheel              → zoom (dolly), capped at a sane max distance
   ========================================================================== */
window.App = window.App || {};
App.Viewer3D = App.Viewer3D || {};

App.Viewer3D.Controls = (function () {
  let camera, canvasEl;
  let target = new THREE.Vector3(0, 0, 0);
  let theta = 0.5, phi = 1.15;
  let radius = 20;
  let minRadius = 3, maxRadius = 180;

  let dragButton = null;
  let lastX = 0, lastY = 0;
  let dragStartX = 0, dragStartY = 0;
  let dragAxisLock = null; // 'theta' | 'phi' | null — decided per drag gesture
  let autoRotate = true;
  let focusTargetX = null;

  const ROTATE_SPEED = 0.0062;
  const AXIS_LOCK_THRESHOLD = 5; // px of cumulative movement before locking an axis
  const PHI_MIN = 0.25, PHI_MAX = Math.PI - 0.25;

  function init(cameraRef, canvasRef) {
    camera = cameraRef;
    canvasEl = canvasRef;

    canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());
    canvasEl.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    canvasEl.addEventListener('wheel', onWheel, { passive: false });

    updateCamera();
  }

  function onDown(e) {
    dragButton = e.button; // 0 = left, 2 = right
    lastX = e.clientX;
    lastY = e.clientY;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragAxisLock = null;
    focusTargetX = null;
    autoRotate = false;
  }

  function onUp() { dragButton = null; }

  function onMove(e) {
    if (dragButton === null) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (dragButton === 2) {
      // right-click: orbit, but lock to whichever axis the gesture is
      // actually moving along — prevents a slightly-diagonal mouse drag
      // from mixing horizontal and vertical rotation together
      if (!dragAxisLock) {
        const totalDx = e.clientX - dragStartX;
        const totalDy = e.clientY - dragStartY;
        if (Math.abs(totalDx) + Math.abs(totalDy) > AXIS_LOCK_THRESHOLD) {
          dragAxisLock = Math.abs(totalDx) > Math.abs(totalDy) ? 'theta' : 'phi';
        }
      }
      if (dragAxisLock === 'theta') {
        theta -= dx * ROTATE_SPEED;
      } else if (dragAxisLock === 'phi') {
        phi = clamp(phi - dy * ROTATE_SPEED, PHI_MIN, PHI_MAX);
      }
      updateCamera();
    } else if (dragButton === 0) {
      // left-click: pan the camera target
      const panScale = radius * 0.0016;
      const right = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      camera.getWorldDirection(right);
      right.cross(up).normalize();
      target.addScaledVector(right, -dx * panScale);
      target.y += dy * panScale;
      updateCamera();
    }
  }

  function onWheel(e) {
    e.preventDefault();
    radius = clamp(radius + e.deltaY * 0.018, minRadius, maxRadius);
    updateCamera();
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function updateCamera() {
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(target);
  }

  function tickIdleRotation() {
    if (focusTargetX !== null) {
      target.x += (focusTargetX - target.x) * 0.12;
      if (Math.abs(focusTargetX - target.x) < 0.015) { target.x = focusTargetX; focusTargetX = null; }
      updateCamera();
    } else if (autoRotate) {
      theta += 0.0012;
      updateCamera();
    }
  }

  function focusOnX(x) {
    autoRotate = false;
    focusTargetX = x;
  }

  function resetCamera() {
    theta = 0.25;
    phi = 1.3;
    target.set(0, 0, 0);
    focusTargetX = null;
    autoRotate = true;
    updateCamera();
  }

  function fitToWidth(totalWidth) {
    radius = clamp(totalWidth * 0.32, minRadius, maxRadius);
    theta = 0.25;
    phi = 1.3;
    target.set(0, 0, 0);
    minRadius = Math.max(2.2, totalWidth * 0.05);
    maxRadius = Math.min(totalWidth * 3.2, 160); // hard ceiling on zoom-out
    autoRotate = true;
    updateCamera();
  }

  function getTarget() { return target; }

  return { init, tickIdleRotation, fitToWidth, getTarget, resetCamera, focusOnX };
})();
