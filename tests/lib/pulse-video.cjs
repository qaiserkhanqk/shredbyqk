// The fake fingertip camera video for tests/camera-pulse.cjs and tests/heart-ui.cjs (tools/make-pulse-video.py).
// 27 Dec 2026: both tests now run in npm run test:e2e, so each makes its own video instead of needing one ready made.
// Anything missing stops the test with exit code 1 and says why: with no video Chromium shows its own test picture, so a
// run without one would be checking nothing.
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const BPM = 72, HRV_AMP_MS = 30, W = 64, H = 48;
const stop = why => { console.error(`FAIL no fingertip video, so nothing was checked: ${why}`); process.exit(1); };

/** Returns { file, bpm }. `given`: a video made by hand (its true rate is not known here, so bpm is null). */
function pulseVideo(given, secs = 40, fps = 30) {
  // The video goes in through a Chromium-only switch.
  const browser = (process.env.E2E_BROWSER || 'chromium').toLowerCase();
  if (browser !== 'chromium') stop(`this test needs Chromium, the only browser that takes a video as its camera (asked for: ${browser})`);
  if (given) {
    if (!fs.existsSync(given)) stop(`${given} does not exist`);
    return { file: path.resolve(given), bpm: null };
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shred-pulse-')), file = path.join(dir, `p${BPM}.y4m`);
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  const r = spawnSync('python3', [path.join(__dirname, '../../tools/make-pulse-video.py'), file, BPM, HRV_AMP_MS, secs, fps].map(String), { encoding: 'utf8' });
  if (r.error) stop(`python3 could not be run (${r.error.code || r.error.message})`);
  if (r.status !== 0) stop(`tools/make-pulse-video.py failed: ${(r.stderr || '').trim().split('\n').pop()}`);
  const want = secs * fps * (W * H * 1.5 + 6), got = fs.existsSync(file) ? fs.statSync(file).size : 0; // 6 = "FRAME\n"
  if (got < want) stop(`the video is cut short (${got} of ${want} bytes); is the disk full?`);
  console.log(`made a ${secs} s fingertip video: ${r.stdout.trim()}`);
  return { file, bpm: BPM };
}
module.exports = { pulseVideo };
