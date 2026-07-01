# Test images

This directory contains the sample images loaded by the animal buttons in the
header. Images are grouped into one folder per model class:

```text
assets/test-images/
  arania/
  ardilla/
  caballo/
  elefante/
  gallina/
  gato/
  mariposa/
  oveja/
  perro/
  vaca/
```

Each folder currently contains 26 images. Clicking a class button chooses one
of them at random and avoids immediately repeating the previous image from that
class. The image is loaded into the viewer; classification starts only after
pressing `RUN`.

## File naming

The unnumbered image always uses `.jpg`:

```text
<class>/<class>.jpg
```

The remaining images are numbered from 1 through 25:

```text
<class>/<class>1.<extension>
...
<class>/<class>25.<extension>
```

| Class | Unnumbered image | Images 1-25 |
|---|---|---|
| `arania` | `.jpg` | `.jpg` |
| `ardilla` | `.jpg` | `.jpeg` |
| `caballo` | `.jpg` | `.jpeg` |
| `elefante` | `.jpg` | `.jpg` |
| `gallina` | `.jpg` | `.jpeg` |
| `gato` | `.jpg` | `.jpeg` |
| `mariposa` | `.jpg` | `.jpg` |
| `oveja` | `.jpg` | `.jpg` |
| `perro` | `.jpg` | `.jpeg` |
| `vaca` | `.jpg` | `.jpeg` |

The image count and numbered-image extension for each class are defined by
`testImageCount` and `testImageExtension` in `js/config/classes.js`. Update
those values if the folder contents or naming scheme changes. Because this is a
static browser application, JavaScript cannot discover directory contents at
runtime; the configuration must match the files on disk.
