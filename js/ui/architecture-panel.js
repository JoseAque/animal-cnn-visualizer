/* ==========================================================================
   Architecture panel — model identity, scrollable layer list with
   activation-intensity bars, and a best-effort Keras code exporter.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.ArchitecturePanel = (function () {
  const MODEL_NAME = 'Animals-10_CNNLarge.keras';
  let model = null;
  let onLayerRowClick = null;

  function mount(layerRowClickCb) {
    onLayerRowClick = layerRowClickCb;
  }

  function setModel(m) {
    model = m;
    const totalParams = model.countParams ? model.countParams() : '?';
    document.getElementById('model-name').textContent = MODEL_NAME;
    document.getElementById('model-meta').textContent =
      `${model.layers.length} ${App.I18n.t('panel.layers')} · ${totalParams.toLocaleString()} ${App.I18n.t('panel.params')}`;
    renderLayerList();
  }

  function renderLayerList() {
    const list = document.getElementById('layer-list');
    list.innerHTML = '';
    model.layers.forEach((layer) => {
      const type = (() => { try { return layer.getClassName ? layer.getClassName() : 'Unknown'; } catch (e) { return 'Unknown'; } })();
      const hex = App.LayerStyle.hex(type);
      const row = document.createElement('div');
      row.className = 'layer-row';
      row.dataset.layerName = layer.name;
      row.innerHTML = `
        <span class="swatch" style="background:${hex}"></span>
        <span class="lname" title="${layer.name}">${layer.name}</span>
        <span class="lheat"><span class="lheat-fill" data-layer="${layer.name}"></span></span>
        <span class="lshape">${shapeOf(layer)}</span>
      `;
      row.addEventListener('click', () => onLayerRowClick && onLayerRowClick(layer.name));
      list.appendChild(row);
    });
  }

  function shapeOf(layer) {
    try {
      const s = layer.outputShape;
      const arr = Array.isArray(s[0]) ? s[0] : s;
      return arr.slice(1).join('\u00d7');
    } catch (e) { return ''; }
  }

  function setActiveRow(layerName) {
    document.querySelectorAll('.layer-row').forEach((r) => {
      r.classList.toggle('active', r.dataset.layerName === layerName);
    });
  }

  function updateActivationStats(statsMap) {
    Object.keys(statsMap).forEach((name) => {
      const bar = document.querySelector(`.lheat-fill[data-layer="${name}"]`);
      if (bar) bar.style.width = `${Math.round(statsMap[name] * 100)}%`;
    });
  }

  function resetActivationStats() {
    document.querySelectorAll('.lheat-fill').forEach((bar) => { bar.style.width = '0%'; });
  }

  function pyValue(v) {
    if (typeof v === 'string') return `'${v}'`;
    if (Array.isArray(v)) return `(${v.join(', ')})`;
    if (v === null || v === undefined) return 'None';
    return String(v);
  }

  function layerToPython(layer) {
    const type = (() => { try { return layer.getClassName(); } catch (e) { return 'Unknown'; } })();
    let cfg = {};
    try { cfg = layer.getConfig(); } catch (e) { /* ignore */ }

    switch (type) {
      case 'InputLayer': {
        const shape = (cfg.batchInputShape || []).slice(1);
        return `layers.Input(shape=${pyValue(shape)})`;
      }
      case 'Conv2D':
        return `layers.Conv2D(${cfg.filters}, ${pyValue(cfg.kernelSize || cfg.kernel_size || [3, 3])}, activation=${pyValue(cfg.activation)}, padding=${pyValue(cfg.padding)})`;
      case 'BatchNormalization':
        return `layers.BatchNormalization()`;
      case 'MaxPooling2D':
        return `layers.MaxPooling2D(${pyValue(cfg.poolSize || cfg.pool_size || [2, 2])})`;
      case 'Dropout':
        return `layers.Dropout(${cfg.rate})`;
      case 'Flatten':
        return `layers.Flatten()`;
      case 'GlobalAveragePooling2D':
        return `layers.GlobalAveragePooling2D()`;
      case 'Dense':
        return `layers.Dense(${cfg.units}, activation=${pyValue(cfg.activation)})`;
      case 'Activation':
        return `layers.Activation(${pyValue(cfg.activation)})`;
      default:
        return `# unsupported layer type: ${type}`;
    }
  }

  function generateCode() {
    const lines = model.layers.map((l) => '    ' + layerToPython(l) + ',');
    return [
      'import tensorflow as tf',
      'from tensorflow.keras import layers, models',
      '',
      '# Best-effort reconstruction generated from the loaded TensorFlow.js model.',
      '# Learned weights are NOT included — only the architecture.',
      'model = models.Sequential([',
      ...lines,
      '])',
      '',
      "model.compile(optimizer='adam', loss='categorical_crossentropy', metrics=['accuracy'])",
      'model.summary()',
      '',
    ].join('\n');
  }

  function exportAsCode() {
    const code = generateCode();
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'animals_cnn_reconstructed.py';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return { mount, setModel, setActiveRow, updateActivationStats, resetActivationStats, generateCode, exportAsCode };
})();
