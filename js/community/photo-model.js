// The checker behind js/community/photo-check.js: load() gives a function that takes a canvas and answers
// { drawing, hentai, neutral, porn, sexy }, each 0 to 1. Runs wholly on the phone and is fetched only when somebody adds a
// photo (about 4 MB). Model: NSFWJS MobileNetV2, in models/photo-check (source, licence and limits: LICENCE.md there).
const SIZE = 224, ORDER = ['drawing', 'hentai', 'neutral', 'porn', 'sexy']; // the model's own size and order
const at = f => new URL(`../../models/photo-check/${f}`, import.meta.url);
const fromApp = async f => { const r = await fetch(at(f)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return f.endsWith('.json') ? r.json() : r.arrayBuffer(); };
let ready = null;
export function load(read = fromApp) {
  if (read !== fromApp) return make(read);
  ready ||= make(read).catch(e => { ready = null; throw e; }); // a failed start may be tried again
  return ready;
}
async function make(read) {
  const [tf, m, weightData] = await Promise.all([import('../../vendor/tf.fesm.min.mjs'), read('model.json'), read('weights.bin')]);
  const net = await tf.loadLayersModel({ load: async () => ({ modelTopology: m.modelTopology, weightSpecs: m.weightsManifest.flatMap(g => g.weights), weightData }) });
  // The same steps as NSFWJS 4.4.0 (core.js infer): 0 to 1, then resized with its corners aligned.
  return async pic => {
    const out = tf.tidy(() => net.predict(tf.image.resizeBilinear(tf.browser.fromPixels(pic).toFloat().div(255), [SIZE, SIZE], true).reshape([1, SIZE, SIZE, 3])));
    try { const v = await out.data(); return Object.fromEntries(ORDER.map((k, i) => [k, v[i]])); } finally { out.dispose(); }
  };
}
