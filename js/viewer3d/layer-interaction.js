/* ==========================================================================
   Layer interaction — hover tooltip + click-to-inspect.
   A left-click that didn't drag (used for orbit) opens the layer modal.
   ========================================================================== */
window.App = window.App || {};
App.Viewer3D = App.Viewer3D || {};

App.Viewer3D.Interaction = (function () {
  let camera, canvasEl, raycaster, mouse;
  let downX = 0, downY = 0, downButton = null;
  const CLICK_THRESHOLD = 5;
  let onLayerClick = null;
  let onBackgroundClick = null;

  function init(cameraRef, canvasRef, clickHandler, missHandler) {
    camera = cameraRef;
    canvasEl = canvasRef;
    onLayerClick = clickHandler;
    onBackgroundClick = missHandler;
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    canvasEl.addEventListener('mousedown', (e) => {
      downX = e.clientX; downY = e.clientY; downButton = e.button;
    });
    canvasEl.addEventListener('mouseup', (e) => {
      if (downButton === 0) {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist < CLICK_THRESHOLD) handleClick(e);
      }
      downButton = null;
    });
    canvasEl.addEventListener('mousemove', handleHover);
    canvasEl.addEventListener('mouseleave', () => {
      document.getElementById('layer-tooltip').style.display = 'none';
    });
  }

  function pickObjects(e) {
    const rect = canvasEl.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const meshes = [];
    App.Viewer3D.Layers.getLayerObjects().forEach((o) => {
      o.group.traverse((c) => { if (c.isMesh) { c.userData.__layerRef = o; meshes.push(c); } });
    });
    return raycaster.intersectObjects(meshes);
  }

  function handleHover(e) {
    const hits = pickObjects(e);
    const tooltip = document.getElementById('layer-tooltip');
    if (hits.length > 0) {
      const o = hits[0].object.userData.__layerRef;
      const rect = canvasEl.getBoundingClientRect();
      tooltip.style.display = 'block';
      tooltip.style.left = (e.clientX - rect.left + 14) + 'px';
      tooltip.style.top = (e.clientY - rect.top + 10) + 'px';
      tooltip.innerHTML = `<div class="t-name">${o.name}</div><div class="t-meta">${o.type}</div>`;
      canvasEl.style.cursor = 'pointer';
    } else {
      tooltip.style.display = 'none';
      canvasEl.style.cursor = 'default';
    }
  }

  function handleClick(e) {
    const hits = pickObjects(e);
    if (hits.length > 0 && onLayerClick) {
      const o = hits[0].object.userData.__layerRef;
      onLayerClick(o);
    } else if (hits.length === 0 && onBackgroundClick) {
      onBackgroundClick();
    }
  }

  return { init };
})();
