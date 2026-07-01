/* ==========================================================================
   Layer detail modal — opens at the bottom-center of the viewer when a
   layer is clicked (in 3D or in the architecture list). Temporary, closeable.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.LayerModal = (function () {
  let model = null;
  let getInputTensor = null;
  let getStats = null;
  let activeLayerName = null;

  function mount(ctx) {
    model = ctx.model;
    getInputTensor = ctx.getInputTensor;
    getStats = ctx.getStats;

    document.getElementById('layer-modal__close').addEventListener('click', close);
    document.getElementById('filter-lightbox__close').addEventListener('click', closeLightbox);
    document.getElementById('filter-lightbox-backdrop').addEventListener('click', closeLightbox);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); closeLightbox(); } });
    App.I18n.onChange(() => {
      const modal = document.getElementById('layer-modal');
      const body = document.getElementById('layer-modal__body');
      if (!activeLayerName || !modal.classList.contains('open')) return;
      const scrollTop = body.scrollTop;
      open(activeLayerName).then(() => {
        requestAnimationFrame(() => { body.scrollTop = scrollTop; });
      }).catch((error) => console.error('Layer modal language refresh failed:', error));
    });
  }

  function setModel(m) { model = m; }

  function shapeOf(layer) {
    try {
      const s = layer.outputShape;
      const arr = Array.isArray(s[0]) ? s[0] : s;
      return arr.slice(1).join('\u00d7');
    } catch (e) { return '—'; }
  }

  function countParams(layer) {
    try { return layer.countParams ? layer.countParams() : 0; } catch (e) { return 0; }
  }

  function safeConfig(layer) {
    try { return layer.getConfig ? layer.getConfig() : {}; } catch (e) { return {}; }
  }

  function localText(es, en) {
    return App.I18n.getLanguage() === 'en' ? en : es;
  }

  function formatShape(shape) {
    if (!Array.isArray(shape)) return '—';
    const value = Array.isArray(shape[0]) ? shape[0] : shape;
    return value.map((dim) => dim === null ? '?' : dim).join('×');
  }

  function inputShapeOf(layer) {
    try {
      const symbolicInput = Array.isArray(layer.input) ? layer.input[0] : layer.input;
      const config = safeConfig(layer);
      const shape = layer.inputShape
        || (symbolicInput && symbolicInput.shape)
        || layer.batchInputShape
        || config.batchInputShape
        || config.batch_input_shape;
      if (!Array.isArray(shape)) return '—';
      const value = Array.isArray(shape[0]) ? shape[0] : shape;
      const withoutBatch = value[0] === null ? value.slice(1) : value;
      return withoutBatch.map((dim) => dim === null ? '?' : dim).join('×');
    } catch (e) { return '—'; }
  }

  function variableSize(variable) {
    return (variable.shape || []).reduce((total, dim) => total * dim, 1);
  }

  function layerVariables(layer) {
    const trainable = (layer.trainableWeights || []).map((variable) => ({ variable, trainable: true }));
    const frozen = (layer.nonTrainableWeights || []).map((variable) => ({ variable, trainable: false }));
    return trainable.concat(frozen);
  }

  function variableParams(layer, trainable) {
    return layerVariables(layer)
      .filter((item) => item.trainable === trainable)
      .reduce((total, item) => total + variableSize(item.variable), 0);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function humanizeKey(key) {
    return key.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/^./, (letter) => letter.toUpperCase());
  }

  function formatConfigValue(value) {
    if (Array.isArray(value)) return value.join(' × ');
    if (typeof value === 'boolean') return value ? localText('Sí', 'Yes') : localText('No', 'No');
    if (typeof value === 'object' && value !== null) {
      const className = value.className || value.class_name;
      const config = value.config || {};
      const details = Object.entries(config).map(([key, val]) => `${key}: ${val}`).join(', ');
      return className ? `${className}${details ? ` (${details})` : ''}` : JSON.stringify(value);
    }
    return String(value);
  }

  function essentialConfig(layer) {
    const ignored = /(^name$|^trainable$|^dtype$|initializer$|constraint$)/i;
    return Object.entries(safeConfig(layer)).filter(([key, value]) =>
      value !== null && value !== undefined && !ignored.test(key)
    );
  }

  function purposeFor(type) {
    const lang = App.I18n.getLanguage();
    const purposes = {
      InputLayer: ['Define la forma y el tipo de los datos que recibe la red; no transforma valores ni contiene pesos.', 'Defines the shape and data type received by the network; it does not transform values or contain weights.'],
      Conv2D: ['Aplica filtros aprendidos sobre regiones de la entrada para producir mapas de características.', 'Applies learned filters over local input regions to produce feature maps.'],
      BatchNormalization: ['Normaliza cada canal usando la media y varianza móviles aprendidas durante el entrenamiento, y después aplica escala y sesgo.', 'Normalizes each channel using moving mean and variance learned during training, then applies scale and offset.'],
      MaxPooling2D: ['Reduce la resolución espacial conservando el valor máximo de cada ventana; no tiene pesos aprendidos.', 'Reduces spatial resolution by retaining the maximum value in each window; it has no learned weights.'],
      Dropout: ['Durante el entrenamiento desactiva aleatoriamente una fracción de activaciones para reducir sobreajuste. En inferencia deja pasar todos los valores.', 'During training, randomly disables a fraction of activations to reduce overfitting. During inference, every value passes through.'],
      GlobalAveragePooling2D: ['Promedia cada mapa de características completo y convierte cada canal en un único valor; no tiene pesos.', 'Averages each complete feature map, turning every channel into one value; it has no weights.'],
      Dense: ['Combina todas las entradas mediante una matriz de pesos y un sesgo, y aplica la función de activación configurada.', 'Combines all inputs through a weight matrix and bias, then applies the configured activation function.'],
    };
    const fallback = ['Transforma su entrada de acuerdo con la configuración mostrada abajo.', 'Transforms its input according to the configuration shown below.'];
    return (purposes[type] || fallback)[lang === 'en' ? 1 : 0];
  }

  function appendTechnicalDetails(body, layer, type) {
    const purpose = document.createElement('div');
    purpose.className = 'lm-purpose';
    purpose.textContent = purposeFor(type);
    body.appendChild(purpose);

    const config = essentialConfig(layer);
    if (config.length) {
      const section = document.createElement('section');
      section.innerHTML = `<div class="lm-section-label">${localText('Configuración real', 'Actual configuration')}</div>`;
      const grid = document.createElement('div');
      grid.className = 'lm-config-grid';
      config.forEach(([key, value]) => {
        grid.insertAdjacentHTML('beforeend', `
          <div class="lm-config-key">${escapeHtml(humanizeKey(key))}</div>
          <div class="lm-config-value">${escapeHtml(formatConfigValue(value))}</div>
        `);
      });
      section.appendChild(grid);
      body.appendChild(section);
    }

    const variables = layerVariables(layer);
    const section = document.createElement('section');
    section.innerHTML = `<div class="lm-section-label">${localText('Tensores de pesos', 'Weight tensors')}</div>`;
    if (!variables.length) {
      const empty = document.createElement('div');
      empty.className = 'lm-empty-weights';
      empty.textContent = localText('Esta operación no contiene pesos aprendidos.', 'This operation contains no learned weights.');
      section.appendChild(empty);
    } else {
      const table = document.createElement('div');
      table.className = 'lm-weights';
      variables.forEach(({ variable, trainable }) => {
        const rawName = variable.originalName || variable.name || 'tensor';
        const shortName = rawName.split('/').pop();
        table.insertAdjacentHTML('beforeend', `
          <div class="lm-weight-row">
            <div><span class="lm-weight-name">${escapeHtml(shortName)}</span><span class="lm-weight-kind">${trainable ? localText('Entrenable', 'Trainable') : localText('No entrenable', 'Non-trainable')}</span></div>
            <div class="lm-weight-meta">${escapeHtml(formatShape(variable.shape))} · ${variableSize(variable).toLocaleString()} · ${escapeHtml(variable.dtype || 'float32')}</div>
          </div>
        `);
      });
      section.appendChild(table);
    }
    body.appendChild(section);
  }

  async function open(layerName) {
    activeLayerName = layerName;
    const layer = model.getLayer(layerName);
    const type = (() => { try { return layer.getClassName(); } catch (e) { return 'Unknown'; } })();
    const hex = App.LayerStyle.hex(type);
    const stats = getStats ? getStats() : {};
    const activationPct = stats && stats[layerName] !== undefined ? Math.round(stats[layerName] * 100) : null;

    document.getElementById('layer-modal__swatch').style.background = hex;
    document.getElementById('layer-modal__title').textContent = layerName;
    document.getElementById('layer-modal__type').textContent = type;

    const body = document.getElementById('layer-modal__body');
    const trainableParams = variableParams(layer, true);
    const nonTrainableParams = variableParams(layer, false);
    body.innerHTML = `
      <div class="lm-stats">
        <div class="lm-stat"><div class="v">${inputShapeOf(layer)}</div><div class="k">${localText('Forma de entrada', 'Input shape')}</div></div>
        <div class="lm-stat"><div class="v">${shapeOf(layer)}</div><div class="k">${App.I18n.t('lm.outputshape')}</div></div>
        <div class="lm-stat"><div class="v">${countParams(layer).toLocaleString()}</div><div class="k">${App.I18n.t('lm.params')}</div></div>
        <div class="lm-stat"><div class="v">${trainableParams.toLocaleString()}</div><div class="k">${localText('Entrenables', 'Trainable')}</div></div>
        <div class="lm-stat"><div class="v">${nonTrainableParams.toLocaleString()}</div><div class="k">${localText('No entrenables', 'Non-trainable')}</div></div>
        ${activationPct !== null ? `<div class="lm-stat"><div class="v">${activationPct}%</div><div class="k">${App.I18n.t('lm.activation')}</div></div>` : ''}
      </div>
    `;

    appendTechnicalDetails(body, layer, type);

    if (type === 'Conv2D') {
      const filtersWrap = document.createElement('div');
      filtersWrap.innerHTML = `<div class="lm-section-label">${App.I18n.t('lm.filters')}</div>`;
      const filtersGrid = document.createElement('div');
      filtersGrid.id = 'lm-filters-grid';
      filtersWrap.appendChild(filtersGrid);
      body.appendChild(filtersWrap);
      App.FeatureMaps.renderFilterGrid(layer, filtersGrid, 16);
      wireGridClicks(filtersGrid, 'filter', layerName, layer);

      const tensor = getInputTensor ? getInputTensor() : null;
      if (tensor) {
        const fmapsWrap = document.createElement('div');
        fmapsWrap.innerHTML = `<div class="lm-section-label">${App.I18n.t('lm.fmaps')}</div>`;
        const fmapsGrid = document.createElement('div');
        fmapsGrid.id = 'lm-fmaps-grid';
        fmapsWrap.appendChild(fmapsGrid);
        body.appendChild(fmapsWrap);
        await App.FeatureMaps.renderActivationGrid(model, layerName, tensor, fmapsGrid, 16);
        wireGridClicks(fmapsGrid, 'activation', layerName, layer);
      }
    }

    document.getElementById('layer-modal').classList.add('open');
    document.getElementById('layer-modal-backdrop').classList.add('open');
  }

  function wireGridClicks(grid, kind, layerName, layer) {
    grid.querySelectorAll('canvas').forEach((canvas) => {
      canvas.style.cursor = 'zoom-in';
      canvas.addEventListener('click', () => openLightbox(canvas, kind, layerName, layer));
    });
  }

  function openLightbox(srcCanvas, kind, layerName, layer) {
    const dst = document.getElementById('filter-lightbox__canvas');
    const ctx = dst.getContext('2d');
    dst.width  = srcCanvas.width;
    dst.height = srcCanvas.height;
    const maxSide = Math.min(
      kind === 'filter' ? 280 : 360,
      Math.floor(window.innerWidth * 0.36),
      Math.floor(window.innerHeight * 0.38)
    );
    const scale = maxSide / Math.max(srcCanvas.width, srcCanvas.height);
    dst.style.width = `${Math.max(180, Math.round(srcCanvas.width * scale))}px`;
    dst.style.height = `${Math.max(180, Math.round(srcCanvas.height * scale))}px`;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(srcCanvas, 0, 0);

    const lang = App.I18n.getLanguage();
    const meta = document.getElementById('filter-lightbox__meta');

    if (kind === 'filter') {
      const idx   = Number(srcCanvas.dataset.index);
      const kh    = Number(srcCanvas.dataset.kh);
      const kw    = Number(srcCanvas.dataset.kw);
      const inC   = Number(srcCanvas.dataset.inC);
      const outC  = Number(srcCanvas.dataset.outC);
      document.getElementById('filter-lightbox__title').textContent =
        lang === 'en' ? `Learned filter #${idx}` : `Filtro aprendido #${idx}`;
      meta.innerHTML = `
        <div class="flb-stat"><div class="v">${kh}×${kw}</div><div class="k">${lang === 'en' ? 'Kernel size' : 'Tamaño kernel'}</div></div>
        <div class="flb-stat"><div class="v">${inC}</div><div class="k">${lang === 'en' ? 'Input channels' : 'Canales entrada'}</div></div>
        <div class="flb-stat"><div class="v">${outC}</div><div class="k">${lang === 'en' ? 'Output channels' : 'Canales salida'}</div></div>
        <div class="flb-stat"><div class="v">${layerName}</div><div class="k">${lang === 'en' ? 'Layer' : 'Capa'}</div></div>
        <p style="width:100%;font-size:11.5px;color:var(--text-faint);line-height:1.5;margin-top:4px">
          ${lang === 'en'
            ? 'Each color cell is one weight of this 3×3 kernel. Brighter = more positive (detects that pattern), darker = more negative (suppresses it). These weights are fixed after training.'
            : 'Cada celda de color es un peso de este kernel 3×3. Más brillante = más positivo (detecta ese patrón), más oscuro = más negativo (lo suprime). Estos pesos quedan fijos tras el entrenamiento.'}
        </p>`;
    } else {
      const ch    = Number(srcCanvas.dataset.channel);
      const total = Number(srcCanvas.dataset.totalChannels);
      const w     = Number(srcCanvas.dataset.width);
      const h     = Number(srcCanvas.dataset.height);
      document.getElementById('filter-lightbox__title').textContent =
        lang === 'en' ? `Feature map — channel ${ch}` : `Mapa de características — canal ${ch}`;
      meta.innerHTML = `
        <div class="flb-stat"><div class="v">${w}×${h}</div><div class="k">${lang === 'en' ? 'Size' : 'Resolución'}</div></div>
        <div class="flb-stat"><div class="v">${ch + 1} / ${total}</div><div class="k">${lang === 'en' ? 'Channel' : 'Canal'}</div></div>
        <div class="flb-stat"><div class="v">${layerName}</div><div class="k">${lang === 'en' ? 'Layer' : 'Capa'}</div></div>
        <p style="width:100%;font-size:11.5px;color:var(--text-faint);line-height:1.5;margin-top:4px">
          ${lang === 'en'
            ? 'Bright areas show where the corresponding learned filter fired strongly on the input image. This map changes with every image — it is not stored in the model.'
            : 'Las zonas brillantes muestran dónde el filtro aprendido correspondiente se activó con fuerza sobre la imagen de entrada. Este mapa cambia con cada imagen — no está almacenado en el modelo.'}
        </p>`;
    }

    document.getElementById('filter-lightbox').classList.add('open');
    document.getElementById('filter-lightbox-backdrop').classList.add('open');
  }

  function closeLightbox() {
    document.getElementById('filter-lightbox').classList.remove('open');
    document.getElementById('filter-lightbox-backdrop').classList.remove('open');
  }

  function close() {
    activeLayerName = null;
    document.getElementById('layer-modal').classList.remove('open');
    document.getElementById('layer-modal-backdrop').classList.remove('open');
  }

  return { mount, setModel, open, close, openLightbox };
})();
