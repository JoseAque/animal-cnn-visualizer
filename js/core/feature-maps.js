/* ==========================================================================
   Feature maps & filter visualization
   Renders Conv2D activations and learned kernels as small canvases.
   ========================================================================== */
window.App = window.App || {};

App.FeatureMaps = (function () {
  const activationModelCache = {};

  function getActivationModel(model, layerName) {
    if (activationModelCache[layerName]) return activationModelCache[layerName];
    const layer = model.getLayer(layerName);
    const m = tf.model({ inputs: model.inputs, outputs: layer.output });
    activationModelCache[layerName] = m;
    return m;
  }

  function drawNormalizedChannel(ctx, w, h, data, channelIndex, totalChannels) {
    const imgData = ctx.createImageData(w, h);
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < w * h; i++) {
      const v = data[i * totalChannels + channelIndex];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const range = max - min || 1;
    for (let i = 0; i < w * h; i++) {
      const v = data[i * totalChannels + channelIndex];
      const n = (v - min) / range;
      const px = i * 4;
      // Viridis-ish colormap
      imgData.data[px]     = Math.floor(n * 50 + (1 - n) * 68);
      imgData.data[px + 1] = Math.floor(n * 180 + (1 - n) * 1);
      imgData.data[px + 2] = Math.floor(n * 100 + (1 - n) * 84);
      imgData.data[px + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Renders up to maxChannels feature-map thumbnails into containerEl.
   */
  async function renderActivationGrid(model, layerName, inputTensor, containerEl, maxChannels = 24) {
    const actModel = getActivationModel(model, layerName);
    const actTensor = actModel.predict(inputTensor);
    const [, h, w, c] = actTensor.shape;
    const data = await actTensor.data();
    actTensor.dispose();

    containerEl.innerHTML = '';
    const n = Math.min(c, maxChannels);
    for (let ch = 0; ch < n; ch++) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.className = 'fmap-thumb';
      canvas.title = `channel ${ch}`;
      canvas.dataset.kind = 'activation';
      canvas.dataset.channel = ch;
      canvas.dataset.totalChannels = c;
      canvas.dataset.width = w;
      canvas.dataset.height = h;
      drawNormalizedChannel(canvas.getContext('2d'), w, h, data, ch, c);
      containerEl.appendChild(canvas);
    }
    return { width: w, height: h, channels: c };
  }

  /**
   * Renders the learned kernels of a Conv2D layer as small thumbnails.
   * For layers with >=3 input channels, the first 3 channels are mapped to RGB.
   * For deeper layers, channels are averaged into a single-tone thumbnail.
   */
  function renderFilterGrid(layer, containerEl, maxFilters = 16) {
    const weights = layer.getWeights();
    if (!weights || !weights.length) {
      containerEl.innerHTML = '';
      return null;
    }
    const kernel = weights[0]; // [kh, kw, inC, outC]
    const [kh, kw, inC, outC] = kernel.shape;
    const kernelData = kernel.dataSync();
    const n = Math.min(outC, maxFilters);

    containerEl.innerHTML = '';
    for (let f = 0; f < n; f++) {
      const canvas = document.createElement('canvas');
      canvas.width = kw;
      canvas.height = kh;
      canvas.title = `filter ${f}`;
      const ctx = canvas.getContext('2d');
      const imgData = ctx.createImageData(kw, kh);

      // Gather raw values for this filter to normalize
      let min = Infinity, max = -Infinity;
      const vals = [];
      for (let y = 0; y < kh; y++) {
        for (let x = 0; x < kw; x++) {
          if (inC >= 3) {
            // use first 3 input channels as RGB preview
            const r = kernelData[((y * kw + x) * inC + 0) * outC + f];
            const g = kernelData[((y * kw + x) * inC + 1) * outC + f];
            const b = kernelData[((y * kw + x) * inC + 2) * outC + f];
            vals.push([r, g, b]);
            min = Math.min(min, r, g, b);
            max = Math.max(max, r, g, b);
          } else {
            let avg = 0;
            for (let ic = 0; ic < inC; ic++) avg += kernelData[((y * kw + x) * inC + ic) * outC + f];
            avg /= inC;
            vals.push([avg, avg, avg]);
            min = Math.min(min, avg);
            max = Math.max(max, avg);
          }
        }
      }
      const range = max - min || 1;
      for (let i = 0; i < vals.length; i++) {
        const [r, g, b] = vals[i];
        const px = i * 4;
        imgData.data[px]     = Math.floor(((r - min) / range) * 255);
        imgData.data[px + 1] = Math.floor(((g - min) / range) * 255);
        imgData.data[px + 2] = Math.floor(((b - min) / range) * 255);
        imgData.data[px + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
      containerEl.appendChild(canvas);
    }
    return { kh, kw, inC, outC };
  }

  /**
   * Renders a single composite preview image for a Conv2D layer's
   * activations (channel-average, normalized, colorized) — used to
   * texture the layer's 3D plates so they show the real feature map
   * instead of a flat color.
   */
  async function renderCompositeTexture(model, layerName, inputTensor, maxDim = 96) {
    const actModel = getActivationModel(model, layerName);
    const actTensor = actModel.predict(inputTensor);
    const [, h, w, c] = actTensor.shape;
    const data = await actTensor.data();
    actTensor.dispose();

    const avg = new Float32Array(h * w);
    for (let i = 0; i < h * w; i++) {
      let sum = 0;
      for (let ch = 0; ch < c; ch++) sum += data[i * c + ch];
      avg[i] = sum / c;
    }
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < avg.length; i++) { if (avg[i] < min) min = avg[i]; if (avg[i] > max) max = avg[i]; }
    const range = max - min || 1;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const n = (avg[i] - min) / range;
      const px = i * 4;
      imgData.data[px]     = Math.floor(n * 50 + (1 - n) * 68);
      imgData.data[px + 1] = Math.floor(n * 180 + (1 - n) * 1);
      imgData.data[px + 2] = Math.floor(n * 100 + (1 - n) * 84);
      imgData.data[px + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    if (Math.max(w, h) < maxDim) {
      const upscaled = document.createElement('canvas');
      const scale = maxDim / Math.max(w, h);
      upscaled.width = Math.round(w * scale);
      upscaled.height = Math.round(h * scale);
      const uctx = upscaled.getContext('2d');
      uctx.imageSmoothingEnabled = false;
      uctx.drawImage(canvas, 0, 0, upscaled.width, upscaled.height);
      return upscaled;
    }
    return canvas;
  }

  return { renderActivationGrid, renderFilterGrid, renderCompositeTexture, getActivationModel };
})();
