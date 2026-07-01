/* ==========================================================================
   Model loader
   The page ships with ONE fixed model at assets/model/model.json.
   There is no upload UI — this module fetches it automatically.

   NOTE: browsers block fetch() of local files when a page is opened
   directly as file://. This module detects that case and reports it
   clearly instead of failing silently.
   ========================================================================== */
window.App = window.App || {};

App.ModelLoader = (function () {
  const MODEL_PATH = 'assets/model/model.json';

  // --- Custom regularizers (model was trained with kernel_regularizer=l2(...)) ---
  function registerRegularizers() {
    if (App.ModelLoader._registered) return;
    App.ModelLoader._registered = true;

    class L2Reg {
      static className = 'L2';
      constructor(config) { this.l2 = (config && config.l2) ? config.l2 : 0.01; }
      apply(x) { return tf.tidy(() => tf.mul(tf.scalar(this.l2), tf.sum(tf.square(x)))); }
      getConfig() { return { l2: this.l2 }; }
    }
    class L1L2Reg {
      static className = 'L1L2';
      constructor(config) {
        this.l1 = (config && config.l1) ? config.l1 : 0;
        this.l2 = (config && config.l2) ? config.l2 : 0;
      }
      apply(x) {
        return tf.tidy(() => {
          let reg = tf.scalar(0);
          if (this.l1) reg = tf.add(reg, tf.mul(tf.scalar(this.l1), tf.sum(tf.abs(x))));
          if (this.l2) reg = tf.add(reg, tf.mul(tf.scalar(this.l2), tf.sum(tf.square(x))));
          return reg;
        });
      }
      getConfig() { return { l1: this.l1, l2: this.l2 }; }
    }
    tf.serialization.registerClass(L2Reg);
    tf.serialization.registerClass(L1L2Reg);
  }

  function isFileProtocol() {
    return location.protocol === 'file:';
  }

  /**
   * Loads the embedded model.
   * @returns {Promise<tf.LayersModel>}
   */
  async function load() {
    registerRegularizers();

    if (isFileProtocol()) {
      const err = new Error('FILE_PROTOCOL_BLOCKED');
      err.code = 'FILE_PROTOCOL_BLOCKED';
      throw err;
    }

    let res;
    try {
      res = await fetch(MODEL_PATH, { method: 'HEAD' });
    } catch (e) {
      const err = new Error('MODEL_NOT_FOUND');
      err.code = 'MODEL_NOT_FOUND';
      throw err;
    }
    if (!res.ok) {
      const err = new Error('MODEL_NOT_FOUND');
      err.code = 'MODEL_NOT_FOUND';
      throw err;
    }

    const model = await tf.loadLayersModel(MODEL_PATH);
    return model;
  }

  return { load, isFileProtocol, MODEL_PATH };
})();
