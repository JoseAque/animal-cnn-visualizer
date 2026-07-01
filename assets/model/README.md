# Model files

Place the converted TensorFlow.js model here:

```
assets/model/model.json
assets/model/group1-shard1of1.bin   (or however many shards your export produced)
```

These are the exact files you get from the Colab conversion pipeline
(the `tfjs_final` export — `model.json` + the `.bin` weight file(s)).

The app loads this model automatically on page load. There is no
upload UI anymore — this is the one fixed model the page ships with.

If `model.json` is missing, the page will show an in-app error
explaining how to fix it.
