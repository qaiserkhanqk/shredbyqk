// Runs the APP'S OWN pose model (vendor/vision_bundle.mjs + models/pose_landmarker_<model>.task, the same files the
// phone uses) over a video, frame by frame, in headless Chromium, and writes the landmarks as JSON.
// Used to compare the app's camera angles with motion capture (tools/mocap-bench/compare.mjs).
//   NODE_PATH=... node tools/mocap-bench/landmarks.cjs <video> <out.json> [--model heavy|full|lite] [--fps 30] [--width 720]
// The video is decoded with ffmpeg into a temporary folder of JPEG frames; nothing is uploaded anywhere.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { launch } = require('../../tests/browser.cjs');

const ROOT = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const [video, out] = args;
if (!video || !out) { console.error('usage: node tools/mocap-bench/landmarks.cjs <video> <out.json> [--model heavy] [--fps 30] [--width 720]'); process.exit(2); }
const model = opt('model', 'heavy'), fps = Number(opt('fps', 30)), width = Number(opt('width', 720));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.jpg': 'image/jpeg' };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocap-frames-'));
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps},scale=${width}:-2`, '-q:v', '3', path.join(dir, 'f%05d.jpg')]);
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort();
    if (!files.length) throw new Error('no frames decoded');
    const b = await launch({ chromiumArgs: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
    const c = await b.newContext();
    await c.route('https://bench.local/**', r => {
      const p = new URL(r.request().url()).pathname;
      if (p === '/') return r.fulfill({ status: 200, body: '<!doctype html><title>bench</title>', headers: { 'content-type': 'text/html' } });
      const f = p.startsWith('/frames/') ? path.join(dir, path.basename(p)) : path.join(ROOT, p);
      if (!f.startsWith(ROOT) && !f.startsWith(dir)) return r.fulfill({ status: 403, body: '' });
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    const p = await c.newPage(); p.on('pageerror', e => console.error('page error:', e.message));
    await p.goto('https://bench.local/');
    const result = await p.evaluate(async ({ files, model, fps }) => {
      const { getVideoLandmarker } = await import('/js/pose.js');
      const lm = await getVideoLandmarker(model);
      const frames = [];
      for (let i = 0; i < files.length; i++) {
        const blob = await (await fetch('/frames/' + files[i])).blob(), bmp = await createImageBitmap(blob);
        const t = Math.round(i * 1000 / fps), r = lm.detectForVideo(bmp, t), W = bmp.width, H = bmp.height; bmp.close();
        const L = r.landmarks?.[0], Wl = r.worldLandmarks?.[0];
        frames.push(L ? { t, px: L.map(q => ({ x: +(q.x * W).toFixed(1), y: +(q.y * H).toFixed(1), v: +(q.visibility ?? 1).toFixed(3) })),
          world: Wl ? Wl.map(q => ({ x: +q.x.toFixed(4), y: +q.y.toFixed(4), z: +q.z.toFixed(4) })) : null } : { t, px: null });
      }
      return { frames };
    }, { files, model, fps });
    await b.close();
    fs.writeFileSync(out, JSON.stringify({ video: path.basename(video), model, fps, width, ...result }));
    const seen = result.frames.filter(f => f.px).length;
    console.log(`${path.basename(video)}: ${result.frames.length} frames, person found in ${seen} (${model}, ${fps} fps)`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e.message); process.exit(1); });
