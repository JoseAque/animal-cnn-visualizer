/* ==========================================================================
   Feature maps panel — Conv2D layer tabs (single scrollable row) +
   activation thumbnail grid.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.FeatureMapPanel = (function () {
  let convLayerNames = [];
  let activeLayer = null;
  let model = null;
  let lastInputTensor = null;
  let onLayerFocus = null;

  function mount(onLayerFocusCb) {
    onLayerFocus = onLayerFocusCb;
    renderEmpty();
    App.I18n.onChange(() => {
      const emptyState = document.querySelector('#fmap-grid .empty-state');
      if (!emptyState) return;
      const messageKey = lastInputTensor && !convLayerNames.length ? 'fmap.select' : 'fmap.empty';
      emptyState.textContent = App.I18n.t(messageKey);
    });

    document.getElementById('fmap-scroll-left').addEventListener('click', () => {
      document.getElementById('fmap-tabs').scrollBy({ left: -220, behavior: 'smooth' });
    });
    document.getElementById('fmap-scroll-right').addEventListener('click', () => {
      document.getElementById('fmap-tabs').scrollBy({ left: 220, behavior: 'smooth' });
    });
  }

  function renderEmpty() {
    document.getElementById('fmap-tabs').innerHTML = '';
    document.getElementById('fmap-grid').innerHTML =
      `<div class="empty-state" style="grid-column:1/-1"><span>${App.I18n.t('fmap.empty')}</span></div>`;
  }

  function setModel(m, convNames) {
    model = m;
    convLayerNames = convNames;
    activeLayer = convNames[0] || null;
    renderTabs();
  }

  function renderTabs() {
    const tabsEl = document.getElementById('fmap-tabs');
    tabsEl.innerHTML = '';
    convLayerNames.forEach((name) => {
      const tab = document.createElement('button');
      tab.className = 'fmap-tab' + (name === activeLayer ? ' active' : '');
      tab.textContent = name;
      tab.addEventListener('click', () => {
        activeLayer = name;
        renderTabs();
        if (lastInputTensor) renderGrid();
        // Only point the camera at the corresponding 3D layer — do NOT open
        // the center layer-detail modal.
        if (onLayerFocus) onLayerFocus(name);
      });
      tabsEl.appendChild(tab);
    });
  }

  async function renderGrid() {
    if (!activeLayer || !model || !lastInputTensor) return;
    const grid = document.getElementById('fmap-grid');
    await App.FeatureMaps.renderActivationGrid(model, activeLayer, lastInputTensor, grid, 20);
    const layer = model.getLayer(activeLayer);
    grid.querySelectorAll('canvas').forEach((canvas) => {
      canvas.style.cursor = 'zoom-in';
      canvas.addEventListener('click', () => {
        // Enlarge this feature map in the shared lightbox (same one used
        // by the center modal), without opening the center modal itself.
        App.UI.LayerModal.openLightbox(canvas, 'activation', activeLayer, layer);
      });
    });
    releaseHeightCap();
  }

  /** Whenever the grid's content changes while the panel is already open,
   *  free its measured max-height so it always matches the new content
   *  instead of staying capped at whatever the previously-selected tab
   *  needed (which left an empty gap if the new tab has less content). */
  function releaseHeightCap() {
    const card = document.getElementById('panel-featuremaps');
    if (!card || card.classList.contains('collapsed')) return;
    const content = card.querySelector('.collapsible-content');
    if (content) content.style.maxHeight = 'none';
  }

  async function update(inputTensor) {
    lastInputTensor = inputTensor;
    if (!convLayerNames.length) {
      document.getElementById('fmap-grid').innerHTML =
        `<div class="empty-state" style="grid-column:1/-1">${App.I18n.t('fmap.select')}</div>`;
      return;
    }
    await renderGrid();
  }

  function reset() {
    lastInputTensor = null;
    renderEmpty();
    renderTabs();
  }

  return { mount, setModel, update, reset };
})();
