<h1 align="center">Animal CNN Visualizer</h1>

<p align="center">
  Interactive 3D visualization of a convolutional neural network trained on Animals-10.
</p>

<p align="center">
  <img src="assets/demo.gif" alt="Animal CNN Visualizer demo" width="800">
</p>

## Overview

Animal CNN Visualizer is an educational web application that shows how a
convolutional neural network processes and classifies animal images. It combines
a navigable 3D representation of the architecture with predictions, learned
filters, feature maps, layer configurations and real model parameters.

The classifier recognizes 10 classes from the Animals-10 dataset:

`spider` · `squirrel` · `horse` · `elephant` · `hen` · `cat` · `butterfly` · `sheep` · `dog` · `cow`

The training data comes from
[Animals-10 by Alessio Corrado on Kaggle](https://www.kaggle.com/datasets/alessiocorrado99/animals10).

Inference runs entirely in the browser. Uploaded images are processed locally
and are never sent to a server.

## Features

- Interactive 3D visualization of every model layer.
- Orbit, pan and zoom camera controls.
- Local image classification with TensorFlow.js.
- 260 bundled test images, selected randomly by class.
- Prediction ranking and confidence bars.
- Learned convolution filters and feature maps.
- Detailed layer information: shapes, hyperparameters and weight tensors.
- Spanish and English interface.
- Best-effort Keras architecture export.
- No backend or image upload service.

## Run locally

The application must be served over HTTP. Browsers block model loading when the
page is opened directly with `file://`.

```bash
git clone https://github.com/JoseAque/animal-cnn-visualizer.git
cd animal-cnn-visualizer
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

You can also use another static server, such as VS Code Live Server or:

```bash
npx serve
```

## Usage

1. Select an animal class to load a random bundled image, or choose your own
   image with **Upload image**.
2. Press **RUN** to classify it.
3. Open **Prediction** to inspect the complete probability ranking.
4. Open **Feature maps** or click a 3D layer to inspect its internal data.

| Control | Action |
|---|---|
| Left-click and drag | Orbit around the network |
| Right-click and drag | Pan the camera |
| Mouse wheel | Zoom in or out |
| Click a layer | Open its technical details |
| Click an animal class | Load a random image from that class |
| `?` menu | About page and Keras architecture export |

## Test images

The bundled samples are organized into 10 class folders under
`assets/test-images/`. Each folder contains 26 images. Repeated clicks select a
random image and avoid immediately repeating the previous sample.

See [assets/test-images/README.md](assets/test-images/README.md) for the exact
folder structure, filename rules and extensions.

## Model

The fixed model is loaded from `assets/model/model.json` and its binary weight
shard. It was trained with Keras and converted to TensorFlow.js for browser
inference.

See [assets/model/README.md](assets/model/README.md) for the expected model
files.

## Project structure

```text
animal-cnn-visualizer/
├── index.html
├── css/
│   ├── base.css
│   ├── header.css
│   ├── layer-modal.css
│   ├── panels.css
│   ├── variables.css
│   └── viewer3d.css
├── js/
│   ├── config/       # Classes and layer visual configuration
│   ├── core/         # Model loading, inference and feature maps
│   ├── i18n/         # Spanish and English translations
│   ├── ui/           # Panels, modals and interface components
│   ├── viewer3d/     # Three.js scene, controls and layer geometry
│   └── main.js
└── assets/
    ├── model/        # TensorFlow.js model and trained weights
    └── test-images/  # Randomized samples grouped by class
```

## Activation intensity

The heat bars and layer glow use the mean absolute activation of each layer.
This is an intuitive indication of how strongly a layer responds to the current
image; it is not a gradient-based attribution method such as Grad-CAM.

## Architecture export

The export option generates a best-effort Python/Keras reconstruction from the
loaded TensorFlow.js model. It includes layer types and configurations, but not
the trained weights.

## Built with

- [TensorFlow.js](https://www.tensorflow.org/js)
- [Three.js](https://threejs.org/)
- Vanilla JavaScript, HTML and CSS

## Author

[@JoseAque](https://github.com/JoseAque)
