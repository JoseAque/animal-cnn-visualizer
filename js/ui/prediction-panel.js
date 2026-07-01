/* ==========================================================================
   Prediction panel — winner banner + sorted probability bars.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.PredictionPanel = (function () {
  let lastProbs = null;
  let lastImageSrc = null;

  function mount() {
    renderEmpty();
    App.I18n.onChange(() => { lastProbs ? render(lastProbs, lastImageSrc) : renderEmpty(); });
  }

  function renderEmpty() {
    lastProbs = null;
    lastImageSrc = null;
    document.getElementById('winner-card').style.display = 'none';
    document.getElementById('prediction-list').innerHTML =
      `<div class="empty-state"><span>${App.I18n.t('pred.empty')}</span></div>`;
  }

  function render(probs, image) {
    lastProbs = probs;
    lastImageSrc = typeof image === 'string' ? image : (image && image.src) || lastImageSrc;
    const sorted = probs.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
    const top = sorted[0];
    const topClass = App.Classes[top.i];

    const winnerCard = document.getElementById('winner-card');
    winnerCard.style.display = 'block';
    winnerCard.innerHTML = `
      <img class="winner-image" alt="">
      <div class="name">${App.Classes.nameFor(top.i)}</div>
      <div class="conf">${(top.p * 100).toFixed(1)}% ${App.I18n.t('pred.confidence')}</div>
    `;
    const winnerImage = winnerCard.querySelector('.winner-image');
    winnerImage.src = lastImageSrc;
    winnerImage.style.borderColor = topClass.color;

    const list = document.getElementById('prediction-list');
    list.innerHTML = '';
    sorted.forEach(({ p, i }) => {
      const cls = App.Classes[i];
      const row = document.createElement('div');
      row.className = 'pred-row';
      row.innerHTML = `
        <div class="pred-row__top">
          <span class="pred-row__swatch" style="background:${cls.color}"></span>
          <span class="pred-row__name">${App.Classes.nameFor(i)}</span>
          <span class="pred-row__pct">${(p * 100).toFixed(1)}%</span>
        </div>
        <div class="pred-row__bar-wrap">
          <div class="pred-row__bar" style="background:${cls.color}; width:0%" data-pct="${p * 100}"></div>
        </div>
      `;
      list.appendChild(row);
    });
    requestAnimationFrame(() => {
      list.querySelectorAll('.pred-row__bar').forEach((bar) => {
        bar.style.width = Math.min(100, parseFloat(bar.dataset.pct)) + '%';
      });
    });
    releaseHeightCap();

    return { winnerIndex: top.i };
  }

  /** Free a stale measured max-height left over from the open animation
   *  so the panel always matches its current content (no leftover gap). */
  function releaseHeightCap() {
    const card = document.getElementById('panel-prediction');
    if (!card || card.classList.contains('collapsed')) return;
    const content = card.querySelector('.collapsible-content');
    if (content) content.style.maxHeight = 'none';
  }

  return { mount, render, renderEmpty };
})();
