/* ==========================================================================
   i18n — bilingual string dictionary + language switcher
   No persistence (in-memory only): defaults to Spanish on load.
   ========================================================================== */
window.App = window.App || {};

App.I18n = (function () {
  const dict = {
    es: {
      'project.tagline': 'Visualizador de red neuronal convolucional',
      'header.path.viewer': 'visualizador',
      'nav.rotate': 'rotar',
      'nav.pan': 'mover',
      'nav.zoom': 'zoom',
      'control.upload': 'Subir imagen',
      'control.run': 'RUN',
      'control.running': 'Procesando…',
      'panel.architecture': 'Arquitectura',
      'panel.prediction': 'Predicción',
      'panel.featuremaps': 'Mapas de características',
      'panel.export': 'Exportar código de la CNN',
      'panel.exporttitle': 'Código',
      'control.noimage': 'JPG · PNG · WEBP',
      'control.clear': 'Limpiar',
      'nav.resetcamera': 'Resetear cámara',
      'panel.params': 'parámetros',
      'panel.layers': 'capas',
      'pred.empty': 'Sube una imagen o elige un animal de prueba para ver las probabilidades',
      'pred.confidence': 'confianza',
      'fmap.empty': 'Los mapas de características aparecerán aquí',
      'fmap.select': 'Selecciona una capa Conv2D para ver sus mapas de características',
      'boot.loading': 'Cargando modelo…',
      'boot.error.title': 'No se pudo cargar el modelo',
      'boot.error.fileproto': 'El navegador bloquea la carga de archivos locales al abrir esta página directamente (file://). Necesitas servirla desde un servidor local.',
      'boot.error.howto': 'Abre una terminal en esta carpeta y ejecuta:',
      'boot.error.thenopen': 'Luego abre esta URL en tu navegador:',
      'boot.error.missing': 'No se encontró el modelo en assets/model/model.json. Asegúrate de copiar ahí model.json y los archivos .bin.',
      'lm.outputshape': 'Forma de salida',
      'lm.params': 'Parámetros',
      'lm.activation': 'Intensidad de activación',
      'lm.filters': 'Filtros aprendidos',
      'lm.fmaps': 'Mapas de características',
      'lm.noextra': 'Esta capa no tiene filtros ni mapas de características visualizables.',
      'lm.dropoutNote_es': '<b style="color:#F6F1E4">Dropout — inactivo durante inferencia</b><br><br>Dropout solo actúa durante el <b>entrenamiento</b>: apaga aleatoriamente una fracción de neuronas en cada pasada para evitar que la red "memorice" los datos (sobreajuste). Al hacer una predicción (<b>inferencia</b>), Keras lo desactiva automáticamente — todas las neuronas pasan su señal completa. Esta capa no tiene filtros aprendidos ni genera mapas de características propios; es transparente en este contexto.',
      'modal.close': 'Cerrar',
      'export.title': 'Reconstrucción del modelo en Keras',
      'export.copy': 'Copiar',
      'export.copied': 'Copiado',
      'export.download': 'Descargar .py',
      'misc.about': 'Acerca de esta página',
      'misc.aboutbody': 'Este visualizador muestra, capa por capa, cómo una red neuronal convolucional (CNN) clasifica imágenes de 10 tipos de animales (araña, ardilla, caballo, elefante, gallina, gato, mariposa, oveja, perro y vaca).\n\nEl modelo se entrenó sobre el dataset público "Animals-10", una colección de miles de fotografías de animales recopiladas de la web y agrupadas por especie. La arquitectura es una CNN tipo VGG: varios bloques de capas convolucionales con normalización por lotes, max pooling y dropout, seguidos de una capa de pooling global y capas densas que terminan en una salida softmax de 10 clases.\n\nEl modelo entrenado en Python/Keras se convirtió a TensorFlow.js para poder correr la inferencia directamente en tu navegador, sin servidor: la imagen que subes nunca se envía a ningún lado.\n\nEl propósito de la página es educativo: ayudar a entender visualmente qué hace cada tipo de capa (extracción de bordes y texturas en las primeras capas convolucionales, patrones más abstractos en las capas profundas, y la decisión final en las capas densas) en lugar de tratar a la red como una caja negra. \n\n@JoseAque',
    },
    en: {
      'project.tagline': 'Convolutional neural network visualizer',
      'header.path.viewer': 'viewer',
      'nav.rotate': 'orbit',
      'nav.pan': 'pan',
      'nav.zoom': 'zoom',
      'control.upload': 'Upload image',
      'control.run': 'RUN',
      'control.running': 'Running…',
      'control.noimage': 'JPG · PNG · WEBP',
      'panel.architecture': 'Architecture',
      'panel.prediction': 'Prediction',
      'panel.featuremaps': 'Feature Maps',
      'panel.export': 'Export CNN code',
      'panel.exporttitle': 'Code',
      'control.clear': 'Clear',
      'nav.resetcamera': 'Reset camera',
      'panel.params': 'params',
      'panel.layers': 'layers',
      'pred.empty': 'Upload an image or pick a sample animal to see the probabilities',
      'pred.confidence': 'confidence',
      'fmap.empty': 'Feature maps will appear here',
      'fmap.select': 'Select a Conv2D layer to see its feature maps',
      'boot.loading': 'Loading model…',
      'boot.error.title': 'Could not load the model',
      'boot.error.fileproto': 'Browsers block local file loading when this page is opened directly (file://). You need to serve it from a local server.',
      'boot.error.howto': 'Open a terminal in this folder and run:',
      'boot.error.thenopen': 'Then open this URL in your browser:',
      'boot.error.missing': 'Could not find the model at assets/model/model.json. Make sure model.json and the .bin files are copied there.',
      'lm.outputshape': 'Output shape',
      'lm.params': 'Parameters',
      'lm.activation': 'Activation intensity',
      'lm.filters': 'Learned filters',
      'lm.fmaps': 'Feature maps',
      'lm.noextra': 'This layer has no filters or feature maps to visualize.',
      'lm.dropoutNote_en': '<b style="color:#F6F1E4">Dropout — inactive during inference</b><br><br>Dropout only operates during <b>training</b>: it randomly switches off a fraction of neurons on each forward pass to prevent the network from memorizing the training data (overfitting). When making a prediction (<b>inference</b>), Keras deactivates it automatically — all neurons pass their full signal through. This layer has no learned filters and generates no feature maps of its own; it is completely transparent in this context.',
      'modal.close': 'Close',
      'export.title': 'Keras model reconstruction',
      'export.copy': 'Copy',
      'export.copied': 'Copied',
      'export.download': 'Download .py',
      'misc.about': 'About this page',
      'misc.aboutbody': 'This visualizer shows, layer by layer, how a convolutional neural network (CNN) classifies images across 10 animal classes (spider, squirrel, horse, elephant, hen, cat, butterfly, sheep, dog and cow).\n\nThe model was trained on the public "Animals-10" dataset, a collection of thousands of animal photographs gathered from the web and grouped by species. The architecture is a VGG-style CNN: several blocks of convolutional layers with batch normalization, max pooling and dropout, followed by a global average pooling layer and dense layers ending in a 10-class softmax output.\n\nThe model was trained in Python/Keras and converted to TensorFlow.js so inference runs directly in your browser, with no server involved: the image you upload never gets sent anywhere.\n\nThe page exists for educational purposes — to help visualize what each type of layer is actually doing (edge and texture extraction in the early convolutional layers, more abstract patterns deeper in the network, and the final decision in the dense layers) instead of treating the network as a black box. \n\n@JoseAque',
    },
  };

  let current = 'en';
  const listeners = [];

  function t(key) {
    return (dict[current] && dict[current][key]) || (dict.es[key]) || key;
  }

  function applyStaticText() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const value = t(key);
      if (key === 'misc.aboutbody') {
        const authorMatch = value.match(/(?:^|\n\n)(@[^\n]+)\s*$/);
        if (authorMatch) {
          el.textContent = value.slice(0, authorMatch.index).trimEnd();
          const author = document.createElement('div');
          author.className = 'about-modal__author';
          author.textContent = authorMatch[1];
          el.appendChild(author);
          return;
        }
      }
      el.textContent = value;
    });
  }

  function setLanguage(lang) {
    if (!dict[lang] || lang === current) return;
    current = lang;
    document.documentElement.lang = lang;
    applyStaticText();
    listeners.forEach((fn) => fn(current));
  }

  function onChange(fn) { listeners.push(fn); }
  function getLanguage() { return current; }
  function refresh() { applyStaticText(); }

  return { t, setLanguage, getLanguage, onChange, refresh };
})();
