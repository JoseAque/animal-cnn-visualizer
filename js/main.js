/* ==========================================================================
   main.js — application bootstrap
   ========================================================================== */
(function () {
  let model = null;
  let convLayerNames = [];
  let currentImgEl = null;
  let currentInputTensor = null;
  let lastStats = {};
  let panelSwitchTimer = null;
  const lastTestImageIndex = new Map();

  function $(id) { return document.getElementById(id); }

  // ---------------------------------------------------------------- boot --
  async function boot() {
    App.I18n.refresh();
    App.UI.LanguageToggle.mount('lang-toggle');
    App.UI.Header.mount(onAnimalChipSelected);
    App.UI.PredictionPanel.mount();
    App.UI.FeatureMapPanel.mount((layerName) => {
      App.Viewer3D.Layers.focusAndHighlight(layerName);
    });
    App.UI.ArchitecturePanel.mount(onArchitectureLayerClick);

    // Collapsibles/misc menu are DOM-ready at page load — wire them
    // immediately, but never let a UI-wiring error block the model load.
    try {
      setupCollapsibles();
      setupMiscMenu();
    } catch (uiErr) {
      console.error('UI setup error (non-fatal):', uiErr);
    }

    showBoot('loading');

    try {
      model = await App.ModelLoader.load();
    } catch (err) {
      if (err.code === 'FILE_PROTOCOL_BLOCKED') return showBoot('file-protocol');
      if (err.code === 'MODEL_NOT_FOUND') return showBoot('missing-model');
      console.error(err);
      return showBoot('missing-model');
    }

    hideBoot();
    onModelReady();
  }

  function onModelReady() {
    convLayerNames = model.layers
      .filter((l) => { try { return l.getClassName() === 'Conv2D'; } catch (e) { return false; } })
      .map((l) => l.name);

    App.UI.ArchitecturePanel.setModel(model);
    App.UI.FeatureMapPanel.setModel(model, convLayerNames);
    App.UI.LayerModal.mount({
      model,
      getInputTensor: () => currentInputTensor,
      getStats: () => lastStats,
    });

    const { camera, canvasEl } = App.Viewer3D.Scene.init('three-canvas');
    App.Viewer3D.Controls.init(camera, canvasEl);
    App.Viewer3D.Scene.onAnimate(() => App.Viewer3D.Controls.tickIdleRotation());
    App.Viewer3D.Layers.build(model);
    App.Viewer3D.Interaction.init(camera, canvasEl, (layerObj) => {
      openLayerModal(layerObj.name);
      App.Viewer3D.Layers.focusAndHighlight(layerObj.name);
    }, () => {
      App.UI.LayerModal.close();
      App.Viewer3D.Layers.clearHighlight();
    });

    setupControlBar();
    App.I18n.onChange(() => App.Viewer3D.Layers.refreshOutputTags());
  }

  // --------------------------------------------------------------- boot UI --
  function showBoot(state) {
    const overlay = $('boot-overlay');
    overlay.classList.remove('hidden');
    if (state === 'loading') {
      overlay.innerHTML = `
        <div class="spinner-dot"></div>
        <div id="boot-text">${App.I18n.t('boot.loading')}</div>
      `;
    } else if (state === 'file-protocol') {
      overlay.innerHTML = `
        <div id="boot-text" style="color:var(--accent-red)">${App.I18n.t('boot.error.title')}</div>
        <div id="boot-text">${App.I18n.t('boot.error.fileproto')}</div>
        <div id="boot-text">${App.I18n.t('boot.error.howto')}</div>
        <div class="code-fence">python -m http.server 8000</div>
        <div id="boot-text">${App.I18n.t('boot.error.thenopen')}</div>
        <div class="code-fence">http://localhost:8000/</div>
      `;
    } else if (state === 'missing-model') {
      overlay.innerHTML = `
        <div id="boot-text" style="color:var(--accent-red)">${App.I18n.t('boot.error.title')}</div>
        <div id="boot-text">${App.I18n.t('boot.error.missing')}</div>
        <div class="code-fence">assets/model/model.json
assets/model/group1-shard1of1.bin</div>
      `;
    }
  }

  function hideBoot() { $('boot-overlay').classList.add('hidden'); }

  // ------------------------------------------------------------- image flow --
  function setCurrentImage(imgEl) {
    currentImgEl = imgEl;
    $('run-btn').disabled = false;
    App.Viewer3D.Layers.updateInputTexture(imgEl);
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  function loadImageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  async function onAnimalChipSelected(cls) {
    const imageCount = cls.testImageCount || 1;
    const previousIndex = lastTestImageIndex.get(cls.id);
    let imageIndex;
    do {
      imageIndex = Math.floor(Math.random() * imageCount);
    } while (imageCount > 1 && imageIndex === previousIndex);

    lastTestImageIndex.set(cls.id, imageIndex);
    const filename = imageIndex === 0
      ? `${cls.id}.jpg`
      : `${cls.id}${imageIndex}.${cls.testImageExtension || 'jpg'}`;
    const imagePath = `assets/test-images/${cls.id}/${filename}`;

    try {
      const img = await loadImageFromUrl(imagePath);
      setCurrentImage(img);
    } catch (e) {
      console.warn('No se pudo cargar la imagen de prueba:', imagePath, e);
    }
  }

  function setupControlBar() {
    $('image-file-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const img = await loadImageFromFile(file);
      setCurrentImage(img);
    });

    $('run-btn').addEventListener('click', classify);
    $('clear-btn').addEventListener('click', clearResults);
    $('reset-camera-btn').addEventListener('click', () => App.Viewer3D.Controls.resetCamera());
  }

  // ------------------------------------------------------------- misc menu --
  function setupMiscMenu() {
    const menu = $('misc-menu');
    const menuButton = $('misc-menu-btn');
    const dropdown = $('misc-menu-dropdown');
    function setMiscMenuOpen(open) {
      menu.classList.toggle('open', open);
      menuButton.setAttribute('aria-expanded', String(open));
      dropdown.setAttribute('aria-hidden', String(!open));
    }
    menuButton.addEventListener('click', (e) => {
      e.stopPropagation();
      setMiscMenuOpen(!menu.classList.contains('open'));
    });
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target)) setMiscMenuOpen(false);
    });

    $('misc-export-btn').addEventListener('click', () => {
      setMiscMenuOpen(false);
      try {
        App.UI.ArchitecturePanel.exportAsCode();
      } catch (err) {
        console.error('Export failed:', err);
      }
    });

    $('misc-about-btn').addEventListener('click', () => {
      setMiscMenuOpen(false);
      openAboutModal();
    });
    $('about-modal__close').addEventListener('click', closeAboutModal);
    $('about-modal-backdrop').addEventListener('click', closeAboutModal);
  }

  function openAboutModal() {
    $('about-modal').classList.add('open');
    $('about-modal-backdrop').classList.add('open');
  }

  function closeAboutModal() {
    $('about-modal').classList.remove('open');
    $('about-modal-backdrop').classList.remove('open');
  }

  // ----------------------------------------------------------- collapsible --
  function setPanelCollapsed(cardId, collapsed) {
    const card = $(cardId);
    if (!card) return;

    const content = card.querySelector('.collapsible-content');
    if (content && collapsed) {
      content.style.maxHeight = '';
    }

    card.classList.toggle('collapsed', collapsed);
  }

  function openExclusiveRightPanel(cardId) {
    const otherId = cardId === 'panel-prediction' ? 'panel-featuremaps' : 'panel-prediction';
    const otherCard = $(otherId);

    if (panelSwitchTimer !== null) clearTimeout(panelSwitchTimer);
    document.querySelectorAll('.panel-card.switching-out').forEach((card) => {
      card.classList.remove('switching-out');
    });

    if (!otherCard || otherCard.classList.contains('collapsed')) {
      setPanelCollapsed(cardId, false);
      panelSwitchTimer = null;
      return;
    }

    otherCard.classList.add('switching-out');
    setPanelCollapsed(otherId, true);
    panelSwitchTimer = setTimeout(() => {
      otherCard.classList.remove('switching-out');
      setPanelCollapsed(cardId, false);
      panelSwitchTimer = null;
    }, 170);
  }

  function setupCollapsibles() {
    document.querySelectorAll('.panel-card__head').forEach((head) => {
      head.addEventListener('click', () => {
        const card = head.closest('.panel-card');
        const willCollapse = !card.classList.contains('collapsed');
        const otherId = card.id === 'panel-prediction'
          ? 'panel-featuremaps'
          : card.id === 'panel-featuremaps' ? 'panel-prediction' : null;

        if (!willCollapse && otherId) {
          // Finish the short close transition before opening the requested
          // panel, keeping the exchange sequential instead of simultaneous.
          openExclusiveRightPanel(card.id);
          return;
        }

        if (panelSwitchTimer !== null) {
          clearTimeout(panelSwitchTimer);
          panelSwitchTimer = null;
          document.querySelectorAll('.panel-card.switching-out').forEach((switchingCard) => {
            switchingCard.classList.remove('switching-out');
          });
        }
        setPanelCollapsed(card.id, willCollapse);
      });
    });
    setPanelCollapsed('panel-prediction', true);
    setPanelCollapsed('panel-featuremaps', true);
  }

  function clearResults() {
    if (currentInputTensor) { currentInputTensor.dispose(); currentInputTensor = null; }
    currentImgEl = null;
    lastStats = {};

    $('run-btn').disabled = true;
    $('image-file-input').value = '';

    App.UI.PredictionPanel.renderEmpty();
    App.UI.Header.clearWinner();
    App.UI.ArchitecturePanel.resetActivationStats();
    App.UI.FeatureMapPanel.reset();

    App.Viewer3D.Layers.clearInputTexture();
    App.Viewer3D.Layers.resetConvTextures();
    App.Viewer3D.Layers.resetActivationGlow();

    $('prediction-dot').classList.remove('live');
    $('featuremaps-dot').classList.remove('live');
  }

  // ------------------------------------------------------------- inference --
  async function classify() {
    if (!currentImgEl || !model) return;
    const btn = $('run-btn');
    btn.disabled = true;
    const originalLabel = btn.textContent;
    btn.textContent = App.I18n.t('control.running');

    if (currentInputTensor) currentInputTensor.dispose();

    const { probs, layerStats, inputTensor } = await App.Inference.run(model, currentImgEl);
    currentInputTensor = inputTensor;
    lastStats = layerStats;

    App.UI.PredictionPanel.render(probs, currentImgEl);
    App.UI.ArchitecturePanel.updateActivationStats(layerStats);
    await App.UI.FeatureMapPanel.update(inputTensor);
    App.Viewer3D.Layers.applyActivationStats(layerStats);
    App.Viewer3D.Layers.pulseFlow();
    App.Viewer3D.Layers.applyConvTextures(model, inputTensor);

    $('prediction-dot').classList.add('live');
    $('featuremaps-dot').classList.add('live');
    openExclusiveRightPanel('panel-prediction');

    btn.disabled = false;
    btn.textContent = originalLabel;
  }

  // --------------------------------------------------------------- layer ui --
  function onArchitectureLayerClick(layerName) {
    openLayerModal(layerName);
    App.Viewer3D.Layers.focusAndHighlight(layerName);
  }

  function openLayerModal(layerName) {
    App.UI.ArchitecturePanel.setActiveRow(layerName);
    App.UI.LayerModal.open(layerName);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
