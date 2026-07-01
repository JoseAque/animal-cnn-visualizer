/* ==========================================================================
   Layer visual configuration — maps Keras layer class names to
   3D representation styles and colors.
   ========================================================================== */
window.App = window.App || {};

App.LayerStyle = {
  InputLayer:           { color: 0xF6F1E4, geometry: 'input' },
  Conv2D:                { color: 0x58A6FF, geometry: 'conv' },
  BatchNormalization:    { color: 0xBC8CFF, geometry: 'thin' },
  MaxPooling2D:          { color: 0x3FB950, geometry: 'pool' },
  Dropout:               { color: 0x5C5B56, geometry: 'thin' },
  Flatten:               { color: 0xD29922, geometry: 'flatten' },
  GlobalAveragePooling2D:{ color: 0xD29922, geometry: 'flatten' },
  Dense:                 { color: 0xF85149, geometry: 'dense' },
  Activation:            { color: 0x3FB950, geometry: 'thin' },
};

App.LayerStyle.get = function (type) {
  return App.LayerStyle[type] || { color: 0xFFFFFF, geometry: 'box' };
};

App.LayerStyle.hex = function (type) {
  const c = App.LayerStyle.get(type).color;
  return '#' + c.toString(16).padStart(6, '0');
};
