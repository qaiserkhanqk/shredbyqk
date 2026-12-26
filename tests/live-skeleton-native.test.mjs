// The skeleton over the slow-motion camera (live skeleton brief, 26 Dec 2026): what can be checked without a phone.
// It reads the Swift for the rules that protect the recording, and runs the little page's script with a pretend page.
// It does not prove the camera holds its frame rate: that is a phone test (docs/live-skeleton/REPORT.md).
import { readFileSync } from 'node:fs';
import { film, body, setSeed } from './fixtures/live-body.mjs';
import { recordFast } from '../js/fastcam.js';
let n = 0, bad = 0; const check = (name, ok, d = '') => { n++; if (!ok) { bad++; console.log(`FAIL ${name} ${d}`); } };
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const cam = read('native/ios/FastCameraPlugin.swift'), live = read('native/ios/LiveSkeletonOverlay.swift'), pbx = read('ios/App/App.xcodeproj/project.pbxproj');

check('both copies of the two Swift files are the same', cam === read('ios/App/App/FastCameraPlugin.swift') && live === read('ios/App/App/LiveSkeletonOverlay.swift'));
check('the new file is in the Xcode build', pbx.split('\n').filter(l => l.includes('LiveSkeletonOverlay.swift')).length === 4);
check('off unless asked for', /getBool\("liveSkeleton"\) \?\? false/.test(cam) && /var liveSkeleton = false/.test(cam) && /if liveSkeleton, #available\(iOS 17\.0, \*\) \{ addOverlay/.test(cam));
check('one camera: no second session or input', !/AVCaptureSession\(\)|AVCaptureDeviceInput|AVCaptureDevice\.default/.test(live));
check('format and frame rate are checked after adding the reader, and put back', /device\.activeFormat == format/.test(live) && /activeVideoMinFrameDuration == shortest/.test(live) && /removeOutput\(output\)/.test(live) && /device\.activeFormat = format/.test(live));
check('hardware cost, heat and a slow last recording keep it off', /hardwareCost > 1/.test(live) && /thermalState/.test(live) && /got < asked \* 0\.95/.test(live) && /bool\(forKey: LiveSkeletonOverlay\.slowKey\)/.test(live));
check('newest picture only, one at a time', /alwaysDiscardsLateVideoFrames = true/.test(live) && /running && pageReady && !pageBusy/.test(live));
check('it cannot be added once a recording is running', /!self\.output\.isRecording, o\.attach/.test(cam));
check('two people: nothing is drawn', /found\.count == 1/.test(live));
check('no picture is saved or sent', !/AVAssetWriter|jpegData|pngData|write\(to|URLSession|https?:\/\//.test(live.replace(/^\s*\/\/.*$/gm, '')));
check('only the app\'s own files are served', /hasPrefix\(root\.path \+ "\/"\)/.test(live) && /standardizedFileURL/.test(live));
check('it goes when the camera closes', /self\.overlayStop\?\(\)/.test(cam));
check('the recording itself is set up as before', /preferredVideoStabilizationMode = \.off/.test(cam) && /startRecording\(to: url/.test(cam) && !/addInput|audio/i.test(live));

const asked = []; globalThis.Capacitor = { isNativePlatform: () => true, convertFileSrc: x => x, Plugins: { FastCamera: { record: async o => { asked.push(o); throw new Error('cancelled'); } } } };
await recordFast({ seconds: 8, title: 'Sprint' }).catch(() => {}); await recordFast({ seconds: 8, title: 'Sprint', liveSkeleton: true, label: 'Illustrative anatomy' }).catch(() => {});
check('with the switch off the camera is asked exactly what it was asked before', JSON.stringify(asked[0]) === '{"seconds":8,"facing":"environment","title":"Sprint"}', JSON.stringify(asked[0]));
check('with it on only the skeleton is added', asked[1].liveSkeleton === true && asked[1].label === 'Illustrative anatomy' && asked[1].seconds === 8);

// The page without a graphics chip: it must say "off", stay blank and not throw.
const said = [], el = () => ({ style: {}, hidden: false, getContext: () => null, addEventListener() {}, removeEventListener() {} }), c = el(), l = el(), real = globalThis.setInterval;
globalThis.window = globalThis; globalThis.webkit = { messageHandlers: { live: { postMessage: m => said.push(m) } } }; globalThis.document = { getElementById: i => (i === 'c' ? c : l) };
globalThis.setInterval = (f, ms) => { const t = real(f, ms); t.unref?.(); return t; };
globalThis.fetch = async u => { const b = readFileSync(new URL('..' + u, import.meta.url)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const quiet = console.warn; console.warn = () => {}; await import('../js/live-skeleton-native.js');
for (let i = 0; i < 100 && !said.length; i++) await new Promise(r => setTimeout(r, 20));
setSeed(1); let threw = null; try { const px = film(body({}), { w: 1080, h: 1920, f: 1.3, dist: 3.6 }); globalThis.liveFrame(1, 1080, 1920, px, px.world); globalThis.liveFrame(2, 1080, 1920, null); } catch (e) { threw = e; } console.warn = quiet;
check('no graphics: the page turns itself off and stays blank', said.join() === 'off' && c.style.visibility === 'hidden' && l.hidden && !threw, `${said} ${threw}`);
console.log(bad ? `live-skeleton-native: ${bad} FAILED of ${n}` : `live-skeleton-native: ${n} checks passed`); process.exit(bad ? 1 : 0);
