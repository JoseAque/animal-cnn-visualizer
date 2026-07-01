/* ==========================================================================
   3D scene bootstrap — renderer, camera, lights, grid, resize.
   ========================================================================== */
window.App = window.App || {};

App.Viewer3D = App.Viewer3D || {};

App.Viewer3D.Scene = (function () {
  let scene, camera, renderer, canvasEl, wrapEl;
  const animateCallbacks = [];

  function init(canvasId) {
    canvasEl = document.getElementById(canvasId);
    wrapEl = canvasEl.parentElement;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101010);

    camera = new THREE.PerspectiveCamera(34, wrapEl.clientWidth / wrapEl.clientHeight, 0.1, 300);
    camera.position.set(0, 4, 20);

    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(wrapEl.clientWidth, wrapEl.clientHeight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0x58a6ff, 0.7);
    keyLight.position.set(12, 18, 14);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf85149, 0.3);
    rimLight.position.set(-10, -6, -12);
    scene.add(rimLight);

    window.addEventListener('resize', onResize);

    requestAnimationFrame(loop);
    return { scene, camera, renderer, canvasEl, wrapEl };
  }

  function onResize() {
    camera.aspect = wrapEl.clientWidth / wrapEl.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrapEl.clientWidth, wrapEl.clientHeight);
  }

  function onAnimate(fn) { animateCallbacks.push(fn); }

  function loop(t) {
    requestAnimationFrame(loop);
    animateCallbacks.forEach((fn) => fn(t));
    renderer.render(scene, camera);
  }

  function get() { return { scene, camera, renderer, canvasEl, wrapEl }; }

  return { init, onAnimate, get };
})();
