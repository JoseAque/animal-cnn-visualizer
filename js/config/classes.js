/* ==========================================================================
   Class configuration
   IMPORTANT: order must exactly match the training label order:
   {'arania':0,'ardilla':1,'caballo':2,'elefante':3,'gallina':4,
    'gato':5,'mariposa':6,'oveja':7,'perro':8,'vaca':9}
   ========================================================================== */
window.App = window.App || {};

App.Classes = [
  { id: 'arania',   nameEs: 'araña',    nameEn: 'spider', color: '#F85149', testImageCount: 26, testImageExtension: 'jpg' },
  { id: 'ardilla',  nameEs: 'ardilla',  nameEn: 'squirrel', color: '#D29922', testImageCount: 26, testImageExtension: 'jpeg' },
  { id: 'caballo',  nameEs: 'caballo',  nameEn: 'horse', color: '#BC8CFF', testImageCount: 26, testImageExtension: 'jpeg' },
  { id: 'elefante', nameEs: 'elefante', nameEn: 'elephant', color: '#58A6FF', testImageCount: 26, testImageExtension: 'jpg' },
  { id: 'gallina',  nameEs: 'gallina',  nameEn: 'hen', color: '#3FB950', testImageCount: 26, testImageExtension: 'jpeg' },
  { id: 'gato',     nameEs: 'gato',     nameEn: 'cat', color: '#F85149', testImageCount: 26, testImageExtension: 'jpeg' },
  { id: 'mariposa', nameEs: 'mariposa', nameEn: 'butterfly', color: '#BC8CFF', testImageCount: 26, testImageExtension: 'jpg' },
  { id: 'oveja',    nameEs: 'oveja',    nameEn: 'sheep', color: '#58A6FF', testImageCount: 26, testImageExtension: 'jpg' },
  { id: 'perro',    nameEs: 'perro',    nameEn: 'dog', color: '#D29922', testImageCount: 26, testImageExtension: 'jpeg' },
  { id: 'vaca',     nameEs: 'vaca',     nameEn: 'cow', color: '#3FB950', testImageCount: 26, testImageExtension: 'jpeg' },
];

App.Classes.nameFor = function (idx) {
  const lang = App.I18n.getLanguage();
  const c = App.Classes[idx];
  return lang === 'en' ? c.nameEn : c.nameEs;
};
