/* ==========================================================================
   Layer geometry builder
   Each Keras layer gets a visual representation that reflects its role:
     - InputLayer        → textured plane showing the uploaded image
     - Conv2D            → stack of thin plates (depth ~ filter count)
     - MaxPooling2D      → smaller block + downward funnel cue
     - BatchNorm/Dropout → thin slab (minor step)
     - Flatten/GAP       → flattened bar
     - Dense (hidden)    → column of neuron spheres (capped, "+N" overflow)
     - Dense (output)    → 10 spheres mapped 1:1 to animal classes
   ========================================================================== */
window.App = window.App || {};
App.Viewer3D = App.Viewer3D || {};

App.Viewer3D.Layers = (function () {
  const MODEL_VISUAL_SCALE = 1.55;
  const FOOTPRINT = {
    input: 5.0, conv: 3.5, pool: 2.2, thin: 1.1,
    flatten: 1.8, dense: 2.8, output: 3.9, box: 2.4,
  };

  let scene;
  let networkRoot = null;
  let layerObjects = []; // { name, type, group, footprintX, layerRef, isOutput }
  let inputPlaneMesh = null;
  let connectorLines = [];
  let outputTagRefs = []; // { sprite, classIndex, color } — refreshed on language change
  let highlightedLayerName = null;
  let arrowSprite = null;
  let arrowRAF = null;

  function ensureRoot(sceneRef) {
    if (!networkRoot) networkRoot = new THREE.Group();
    if (networkRoot.parent !== sceneRef) sceneRef.add(networkRoot);
    return networkRoot;
  }

  function getRoot() { return networkRoot; }

  function makeTextSprite(text, opts = {}) {
    const { size = 28, color = '#F6F1E4', font = '600 24px "JetBrains Mono", monospace' } = opts;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = font;
    const metrics = ctx.measureText(text);
    canvas.width = Math.ceil(metrics.width) + 24;
    canvas.height = 32;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(material);
    const aspect = canvas.width / canvas.height;
    sprite.scale.set((size / 28) * aspect * 0.72, (size / 28) * 0.72, 1);
    return sprite;
  }

  function clear() {
    layerObjects.forEach((o) => { networkRoot.remove(o.group); networkRoot.remove(o.label); });
    connectorLines.forEach((l) => networkRoot.remove(l));
    layerObjects = [];
    connectorLines = [];
    inputPlaneMesh = null;
    outputTagRefs = [];
    clearHighlight();
  }

  function getType(layer) {
    try { return layer.getClassName ? layer.getClassName() : 'Unknown'; }
    catch (e) { return 'Unknown'; }
  }

  function shapeString(layer) {
    try {
      const s = layer.outputShape;
      const arr = Array.isArray(s[0]) ? s[0] : s;
      return arr.slice(1).join('\u00d7');
    } catch (e) { return ''; }
  }

  function outputSpatialDims(layer) {
    try {
      const s = layer.outputShape;
      const arr = Array.isArray(s[0]) ? s[0] : s;
      const dims = arr.slice(1).filter((n) => Number.isFinite(n) && n > 0);
      if (dims.length < 2) return null;
      return [dims[0], dims[1]];
    } catch (e) {
      return null;
    }
  }

  function referenceSpatialArea(layers) {
    for (const layer of layers) {
      const dims = outputSpatialDims(layer);
      if (dims) return dims[0] * dims[1];
    }
    return 1;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function fitLabelText(text, maxChars) {
    if (!text || text.length <= maxChars) return text;
    if (maxChars <= 4) return `${text.slice(0, Math.max(1, maxChars - 1))}…`;
    return `${text.slice(0, maxChars - 1)}…`;
  }

  function visualScaleForLayer(layer, type, referenceArea, isOutput) {
    if (type === 'Dense') return isOutput ? 0.98 : 0.88;
    if (type === 'Flatten') return 0.92;
    if (type === 'GlobalAveragePooling2D') return 0.94;

    const dims = outputSpatialDims(layer);
    if (!dims) return 0.94;

    const area = dims[0] * dims[1];
    const spatialRatio = Math.sqrt(area / referenceArea);
    return clamp(0.74 + spatialRatio * 0.72, 0.74, 1.42);
  }

  function layerDisplayMetrics(layer, type, visualScale, isOutput) {
    const cfg = safeConfig(layer);
    const labelGapY = 1.1;
    const labelGapZ = 0.9;

    if (type === 'InputLayer') {
      const height = 4.8 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.85, arrowZ: 0.08, arrowScale: 1.7, labelSize: 24, labelMaxChars: 12 };
    }

    if (type === 'Conv2D') {
      const filters = cfg.filters || 32;
      const depth = Math.min(4.0, 0.75 + Math.log2(filters + 1) * 0.58) * visualScale;
      const height = 3.5 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.85, arrowZ: 0.08, arrowScale: Math.min(2.1, 1.1 + visualScale * 0.3), labelSize: 24, labelMaxChars: 14 };
    }

    if (type === 'MaxPooling2D') {
      const height = 2.25 * visualScale;
      const depth = 1.4 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.8, arrowZ: 0.08, arrowScale: 1.45, labelSize: 22, labelMaxChars: 14 };
    }

    if (type === 'Dropout') {
      const height = 2.6 * visualScale;
      const depth = 0.55 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.8, arrowZ: 0.08, arrowScale: 1.35, labelSize: 22, labelMaxChars: 14 };
    }

    if (type === 'BatchNormalization' || type === 'Activation') {
      const height = 2.6 * visualScale;
      const depth = 0.85 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.8, arrowZ: 0.08, arrowScale: 1.3, labelSize: 22, labelMaxChars: 14 };
    }

    if (type === 'Flatten' || type === 'GlobalAveragePooling2D') {
      const height = 4.0 * visualScale;
      const depth = 0.55 * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.9, arrowZ: 0.08, arrowScale: 1.45, labelSize: 23, labelMaxChars: 14 };
    }

    if (type === 'Dense') {
      const cfgUnits = cfg.units || 64;
      const maxVisible = isOutput ? 10 : 8;
      const visible = Math.min(cfgUnits, maxVisible);
      const height = ((visible - 1) * 0.64 + 0.42) * visualScale;
      return { blockTopY: height / 2, labelY: height / 2 + labelGapY, labelZ: 0.04, arrowY: height / 2 + 0.85, arrowZ: 0.08, arrowScale: isOutput ? 1.35 : 1.5, labelSize: 24, labelMaxChars: isOutput ? 14 : 12 };
    }

    return { blockTopY: 3.2, labelY: 3.2, labelZ: 0.04, arrowY: 4.0, arrowZ: 0.08, arrowScale: 1.3, labelSize: 24, labelMaxChars: 12 };
  }

  function layerInternalTopY(layer, type, visualScale, isOutput) {
    if (type === 'Conv2D') return 3.75 * visualScale;
    if (type === 'MaxPooling2D') return 3.2 * visualScale;
    if (type === 'Dropout') return 3.45 * visualScale;
    if (type === 'Dense') {
      const cfg = safeConfig(layer);
      const units = cfg.units || 64;
      const maxVisible = isOutput ? 10 : 8;
      const visible = Math.min(units, maxVisible);
      return (((visible - 1) / 2) * 0.64 + 0.42) * visualScale;
    }
    return 0;
  }

  function buildInputGroup() {
    const group = new THREE.Group();
    const geo = new THREE.PlaneGeometry(4.8, 4.8);
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);

    const edges = new THREE.EdgesGeometry(geo);
    const frame = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xf6f1e4, transparent: true, opacity: 0.4 }));
    group.add(frame);

    inputPlaneMesh = mesh;
    return group;
  }

  function buildConvGroup(filters) {
    const group = new THREE.Group();
    const depth = Math.min(4.0, 0.75 + Math.log2(filters + 1) * 0.58);
    const plates = Math.min(6, Math.max(2, Math.round(Math.log2(filters + 1))));
    const plateMeshes = [];
    for (let i = 0; i < plates; i++) {
      const geo = new THREE.BoxGeometry(0.46, 3.5, depth);
      const mat = new THREE.MeshPhongMaterial({
        color: App.LayerStyle.Conv2D.color, transparent: true, opacity: 0.78,
        emissive: App.LayerStyle.Conv2D.color, emissiveIntensity: 0.06,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.x = (i - (plates - 1) / 2) * 0.37;
      group.add(mesh);
      plateMeshes.push(mesh);
      const edges = new THREE.EdgesGeometry(geo);
      const wf = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: App.LayerStyle.Conv2D.color, transparent: true, opacity: 0.35 }));
      wf.position.copy(mesh.position);
      group.add(wf);
    }
    group.userData.plateMeshes = plateMeshes;
    const tag = makeTextSprite(`${filters}f`, { size: 28, color: '#58A6FF' });
    tag.position.y = 3.75;
    group.add(tag);
    return group;
  }

  function buildPoolGroup() {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1.4, 2.25, 1.4);
    const mat = new THREE.MeshPhongMaterial({
      color: App.LayerStyle.MaxPooling2D.color, transparent: true, opacity: 0.75,
      emissive: App.LayerStyle.MaxPooling2D.color, emissiveIntensity: 0.06,
    });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    const edges = new THREE.EdgesGeometry(geo);
    group.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: App.LayerStyle.MaxPooling2D.color, transparent: true, opacity: 0.4 })));
    const tag = makeTextSprite('\u2193\u00bd', { size: 26, color: '#3FB950' });
    tag.position.y = 3.2;
    group.add(tag);
    return group;
  }

  function buildDropoutGroup(rate) {
    const group = new THREE.Group();
    // Very faint — Dropout is a pass-through during inference, not an active operation
    const geo = new THREE.BoxGeometry(0.18, 2.6, 0.55);
    const mat = new THREE.MeshPhongMaterial({
      color: App.LayerStyle.Dropout.color,
      transparent: true, opacity: 0.18,
      emissive: App.LayerStyle.Dropout.color, emissiveIntensity: 0.02,
    });
    group.add(new THREE.Mesh(geo, mat));
    // Dashed-look wireframe: EdgesGeometry with very low opacity
    const edges = new THREE.EdgesGeometry(geo);
    group.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
      color: App.LayerStyle.Dropout.color, transparent: true, opacity: 0.25,
    })));
    const tag = makeTextSprite(
      `×${Math.round(rate * 100)}%`,
      { size: 20, color: '#5C5B56' }
    );
    tag.position.y = 3.05;
    group.add(tag);
    const offLabel = makeTextSprite('OFF', { size: 18, color: '#3a3a3a' });
    offLabel.position.y = 3.45;
    group.add(offLabel);
    return group;
  }

  function buildThinGroup(color) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.36, 2.6, 0.85);
    const mat = new THREE.MeshPhongMaterial({ color, transparent: true, opacity: 0.55, emissive: color, emissiveIntensity: 0.04 });
    group.add(new THREE.Mesh(geo, mat));
    return group;
  }

  function buildFlattenGroup() {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.55, 4.0, 0.55);
    const mat = new THREE.MeshPhongMaterial({
      color: App.LayerStyle.Flatten.color, transparent: true, opacity: 0.7,
      emissive: App.LayerStyle.Flatten.color, emissiveIntensity: 0.05,
    });
    group.add(new THREE.Mesh(geo, mat));
    return group;
  }

  function buildDenseGroup(units, isOutput) {
    const group = new THREE.Group();
    const maxVisible = isOutput ? 10 : 8;
    const n = Math.min(units, maxVisible);
    const spacing = 0.64;
    for (let i = 0; i < n; i++) {
      const y = (i - (n - 1) / 2) * spacing;
      let color = App.LayerStyle.Dense.color;
      if (isOutput && App.Classes[i]) color = parseInt(App.Classes[i].color.replace('#', '0x'));
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 20, 20),
        new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.25 })
      );
      sphere.position.y = y;
      sphere.userData.neuronIndex = i;
      group.add(sphere);

      if (isOutput && App.Classes[i]) {
        const tag = makeTextSprite(App.Classes.nameFor(i).slice(0, 3).toUpperCase(), { size: 24, color: App.Classes[i].color });
        tag.position.set(1.15, y, 0.1);
        group.add(tag);
        outputTagRefs.push({ sprite: tag, classIndex: i, color: App.Classes[i].color, size: 24 });
      }
    }
    if (units > n) {
      const more = makeTextSprite(`+${units - n}`, { size: 24, color: '#5C5B56' });
      more.position.y = -(n / 2) * spacing - 0.55;
      group.add(more);
    }
    return group;
  }

  function buildGenericBox(color) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1.15, 2.15, 1.15);
    const mat = new THREE.MeshPhongMaterial({ color, transparent: true, opacity: 0.7, emissive: color, emissiveIntensity: 0.05 });
    group.add(new THREE.Mesh(geo, mat));
    return group;
  }

  function safeConfig(layer) {
    try { return layer.getConfig ? layer.getConfig() : {}; } catch (e) { return {}; }
  }

  function buildGroupForLayer(layer, type, isOutput) {
    const cfg = safeConfig(layer);
    switch (type) {
      case 'InputLayer': return buildInputGroup();
      case 'Conv2D': return buildConvGroup(cfg.filters || 32);
      case 'MaxPooling2D': return buildPoolGroup();
      case 'BatchNormalization': return buildThinGroup(App.LayerStyle.BatchNormalization.color);
      case 'Dropout': return buildDropoutGroup(cfg.rate || 0);
      case 'Activation': return buildThinGroup(App.LayerStyle.Activation.color);
      case 'Flatten':
      case 'GlobalAveragePooling2D': return buildFlattenGroup();
      case 'Dense': return buildDenseGroup(cfg.units || 64, isOutput);
      default: return buildGenericBox(0xffffff);
    }
  }

  /**
   * Builds the full architecture visualization.
   * @param {tf.LayersModel} model
   */
  function build(model) {
    const sceneRef = App.Viewer3D.Scene.get();
    scene = sceneRef.scene;
    const root = ensureRoot(scene);
    clear();

    const layers = model.layers;
    const referenceArea = referenceSpatialArea(layers);
    const footprints = layers.map((l) => {
      const t = getType(l);
      const styleKey = App.LayerStyle.get(t).geometry;
      const isLast = l === layers[layers.length - 1];
      return (isLast && t === 'Dense') ? FOOTPRINT.output : (FOOTPRINT[styleKey] || FOOTPRINT.box);
    });
      const visualScales = layers.map((layer, idx) => {
        const type = getType(layer);
        const isOutput = (layer === layers[layers.length - 1]) && type === 'Dense';
        return MODEL_VISUAL_SCALE * visualScaleForLayer(layer, type, referenceArea, isOutput);
      });
        const layoutMeta = layers.map((layer, idx) => {
          const type = getType(layer);
          const isOutput = (layer === layers[layers.length - 1]) && type === 'Dense';
          return layerDisplayMetrics(layer, type, visualScales[idx], isOutput);
        });
      const layoutSteps = footprints.map((fp, idx) => {
        const visualFp = fp * visualScales[idx];
        return visualFp + Math.max(0.7, fp * 0.16);
      });
      const layoutWidth = layoutSteps.reduce((a, b) => a + b, 0);
      let cursor = -layoutWidth / 2;

    layers.forEach((layer, idx) => {
      const type = getType(layer);
      const isOutput = (layer === layers[layers.length - 1]) && type === 'Dense';
      const fp = footprints[idx];
      const visualScale = visualScales[idx];
      const visualFp = fp * visualScale;
      const layoutStep = layoutSteps[idx];
      const x = cursor + layoutStep / 2;
      cursor += layoutStep;
      const metrics = layoutMeta[idx];
      const labelMaxChars = Math.max(8, Math.min(16, Math.floor(layoutStep * 1.55)));
      const labelSize = Math.max(metrics.labelSize || 24, Math.min(30, 24 + layoutStep * 0.45));
      const labelY = (metrics.labelY || 3.2) + 0.9;
      const labelZ = metrics.labelZ ?? 0.04;
      const internalTopY = layerInternalTopY(layer, type, visualScale, isOutput);
      const convArrowBoost = type === 'Conv2D' ? 0.7 : 0;
      const arrowY = Math.max(labelY, internalTopY) + 1.35 + convArrowBoost;
      const arrowZ = (metrics.arrowZ ?? 0.08);

      const group = buildGroupForLayer(layer, type, isOutput);
      group.position.x = x;
      group.scale.setScalar(visualScale);
      root.add(group);

      const labelText = fitLabelText(layer.name, Math.min(metrics.labelMaxChars || 12, labelMaxChars));
      const label = makeTextSprite(labelText, { size: labelSize, color: '#8C8A82' });
      label.position.set(x, labelY, labelZ);
      root.add(label);

      if (idx > 0) {
        const prev = layerObjects[idx - 1];
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(prev.x + prev.layoutStep / 2 - 0.05, 0, 0),
          new THREE.Vector3(x - visualFp / 2 + 0.05, 0, 0),
        ]);
        const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x2a2a30 }));
        root.add(line);
        connectorLines.push(line);
      }

      layerObjects.push({
        name: layer.name, type, group, x, fp, visualScale, visualFp, layoutStep, layerRef: layer, isOutput, label,
        labelY, labelZ, arrowY, arrowZ, arrowScale: metrics.arrowScale,
        labelText,
      });
    });

      App.Viewer3D.Controls.fitToWidth(layoutWidth);
      return { totalWidth: layoutWidth, layerObjects };
  }

  function updateInputTexture(imgEl) {
    if (!inputPlaneMesh) return;
    const texture = new THREE.Texture(imgEl);
    texture.needsUpdate = true;
    inputPlaneMesh.material.map = texture;
    inputPlaneMesh.material.color.set(0xffffff);
    inputPlaneMesh.material.needsUpdate = true;
  }

  function applyActivationStats(statsMap) {
    layerObjects.forEach((o) => {
      const v = statsMap[o.name];
      if (v === undefined) return;
      o.group.traverse((child) => {
        if (child.isMesh && child.material && 'emissiveIntensity' in child.material) {
          child.material.emissiveIntensity = 0.04 + v * 0.5;
        }
      });
    });
  }

  function pulseFlow(durationMs = 1600) {
    const start = performance.now();
    const n = layerObjects.length;
    function step(now) {
      const t = (now - start) / durationMs;
      if (t > 1) return;
      const activeIdx = Math.floor(t * n);
      layerObjects.forEach((o, i) => {
        const boost = i === activeIdx ? 1 : 0;
        o.group.traverse((c) => {
          if (c.isMesh && c.material && 'emissiveIntensity' in c.material) {
            c.material.emissiveIntensity = 0.04 + boost * 0.55;
          }
        });
      });
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  async function applyConvTextures(model, inputTensor) {
    const convLayers = layerObjects.filter((o) => o.type === 'Conv2D');
    for (const o of convLayers) {
      const plateMeshes = o.group.userData.plateMeshes || [];
      if (!plateMeshes.length) continue;
      try {
        const canvas = await App.FeatureMaps.renderCompositeTexture(model, o.name, inputTensor);
        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        plateMeshes.forEach((mesh) => {
          mesh.material.map = texture;
          mesh.material.color.set(0xffffff);
          mesh.material.transparent = false;
          mesh.material.opacity = 1;
          mesh.material.needsUpdate = true;
        });
      } catch (e) { /* leave the flat color if texture generation fails */ }
    }
  }

  function clearInputTexture() {
    if (!inputPlaneMesh) return;
    inputPlaneMesh.material.map = null;
    inputPlaneMesh.material.color.set(0x2a2a30);
    inputPlaneMesh.material.needsUpdate = true;
  }

  function resetConvTextures() {
    layerObjects.filter((o) => o.type === 'Conv2D').forEach((o) => {
      (o.group.userData.plateMeshes || []).forEach((mesh) => {
        mesh.material.map = null;
        mesh.material.color.set(App.LayerStyle.Conv2D.color);
        mesh.material.transparent = true;
        mesh.material.opacity = 0.78;
        mesh.material.needsUpdate = true;
      });
    });
  }

  function resetActivationGlow() {
    layerObjects.forEach((o) => {
      o.group.traverse((child) => {
        if (child.isMesh && child.material && 'emissiveIntensity' in child.material) {
          child.material.emissiveIntensity = 0.05;
        }
      });
    });
  }

  function makeArrowSprite() {
    const canvas = document.createElement('canvas');
    canvas.width = 48; canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#3FB950';
    ctx.beginPath();
    ctx.moveTo(24, 40);
    ctx.lineTo(8, 12);
    ctx.lineTo(40, 12);
    ctx.closePath();
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(1.3, 1.3, 1);
    return sprite;
  }

  function clearHighlight() {
    if (highlightedLayerName) {
      const prev = layerObjects.find((l) => l.name === highlightedLayerName);
      if (prev) {
        prev.group.traverse((child) => {
          if (child.isMesh && child.material && 'emissiveIntensity' in child.material) {
            child.material.emissiveIntensity = 0.05;
          }
        });
      }
    }
    if (arrowSprite && networkRoot) { networkRoot.remove(arrowSprite); arrowSprite = null; }
    if (arrowRAF) { cancelAnimationFrame(arrowRAF); arrowRAF = null; }
    highlightedLayerName = null;
  }

  /**
   * Points the camera at the given layer, highlights it, and shows a
   * bouncing arrow above it. Used by architecture-list clicks and
   * feature-map tab selection.
   */
  function focusAndHighlight(layerName) {
    const o = layerObjects.find((l) => l.name === layerName);
    if (!o) return;
    clearHighlight();
    highlightedLayerName = layerName;

    if (App.Viewer3D.Controls && App.Viewer3D.Controls.focusOnX) {
      App.Viewer3D.Controls.focusOnX(o.x);
    }

    arrowSprite = makeArrowSprite();
    const arrowBaseY = (o.arrowY || (o.labelY || 0) + 1.35);
    const arrowBaseZ = (o.arrowZ || 0.08) + 0.1;
    const arrowScale = (o.arrowScale || 1.3) * 1.12;
    arrowSprite.scale.set(arrowScale, arrowScale, 1);
    arrowSprite.position.set(o.x, arrowBaseY, arrowBaseZ);
    networkRoot.add(arrowSprite);
    const start = performance.now();
    function bounce(now) {
      if (!arrowSprite) return;
      const t = (now - start) / 1000;
      arrowSprite.position.y = arrowBaseY + Math.sin(t * 4.5) * 0.24;
      arrowRAF = requestAnimationFrame(bounce);
    }
    arrowRAF = requestAnimationFrame(bounce);

    o.group.traverse((child) => {
      if (child.isMesh && child.material && 'emissiveIntensity' in child.material) {
        child.material.emissiveIntensity = 0.75;
      }
    });
  }

  /** Re-renders the output layer's class abbreviation tags in the
   *  current language (they default to Spanish ids otherwise). */
  function refreshOutputTags() {
    outputTagRefs.forEach((ref) => {
      const text = App.Classes.nameFor(ref.classIndex).slice(0, 3).toUpperCase();
      const fresh = makeTextSprite(text, { size: ref.size || 24, color: ref.color });
      if (ref.sprite.material.map) ref.sprite.material.map.dispose();
      ref.sprite.material.map = fresh.material.map;
      ref.sprite.scale.copy(fresh.scale);
      ref.sprite.material.needsUpdate = true;
    });
  }

  function getLayerObjects() { return layerObjects; }

  return {
    build, updateInputTexture, applyActivationStats, pulseFlow, applyConvTextures,
    clearInputTexture, resetConvTextures, resetActivationGlow,
    focusAndHighlight, clearHighlight, refreshOutputTags,
    getLayerObjects, makeTextSprite, getRoot,
  };
})();
