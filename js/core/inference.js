/* ==========================================================================
   Inference — preprocessing, prediction, and per-layer activation stats.

   "Activation intensity" is an approximation of how strongly each layer
   reacts to the current input (mean absolute activation), NOT a formal
   gradient-based importance/attribution score. It's a useful, honest
   proxy for "which layers are doing the most work" on this image.
   ========================================================================== */
window.App = window.App || {};

App.Inference = (function () {
  let multiOutputModel = null;
  let multiOutputLayerNames = [];

  function preprocessImage(imgEl, model) {
    const inputShape = model.inputs[0].shape;
    const H = inputShape[1] || 224;
    const W = inputShape[2] || 224;
    return tf.tidy(() => {
      const img = tf.browser.fromPixels(imgEl);
      const resized = tf.image.resizeBilinear(img, [H, W]);
      const normalized = resized.toFloat().div(255.0);
      return normalized.expandDims(0);
    });
  }

  function buildMultiOutputModel(model) {
    if (multiOutputModel) return multiOutputModel;
    const names = [];
    const outputs = [];
    model.layers.forEach((layer) => {
      if (layer.getClassName && layer.getClassName() === 'InputLayer') return;
      try {
        outputs.push(layer.output);
        names.push(layer.name);
      } catch (e) { /* some layers may not expose .output cleanly, skip */ }
    });
    multiOutputModel = tf.model({ inputs: model.inputs, outputs });
    multiOutputLayerNames = names;
    return multiOutputModel;
  }

  /**
   * Runs the model and returns probabilities + per-layer mean|activation|.
   * @returns {{ probs: number[], layerStats: Record<string, number>, inputTensor: tf.Tensor }}
   */
  async function run(model, imgEl) {
    const inputTensor = preprocessImage(imgEl, model);
    const mom = buildMultiOutputModel(model);
    const outputs = mom.predict(inputTensor);
    const outputList = Array.isArray(outputs) ? outputs : [outputs];

    const layerStats = {};
    let maxAbs = 0;
    const rawMeans = [];
    for (let i = 0; i < outputList.length; i++) {
      const meanAbs = tf.tidy(() => outputList[i].abs().mean().dataSync()[0]);
      rawMeans.push(meanAbs);
      maxAbs = Math.max(maxAbs, meanAbs);
    }
    // Normalize 0..1 across layers so it can drive a visual scale
    rawMeans.forEach((v, i) => {
      layerStats[multiOutputLayerNames[i]] = maxAbs > 0 ? v / maxAbs : 0;
    });

    // Find the final dense (softmax) output specifically for probabilities
    const finalLayerName = model.layers[model.layers.length - 1].name;
    const finalIdx = multiOutputLayerNames.indexOf(finalLayerName);
    const probs = Array.from(await outputList[finalIdx].data());

    outputList.forEach((t) => t.dispose());

    return { probs, layerStats, inputTensor };
  }

  return { run, preprocessImage, buildMultiOutputModel };
})();
