// The app picks the frame rate itself (js/fastcam.js, native/ios/FastCameraPlugin.swift).
// Run: node tests/fastcam.test.mjs
import { readFileSync } from 'node:fs';
import { fastMode, isRealSpeed, uploadTimeScale, bestWebFps, bestFormat, isVideoInput, REAL_SPEED_PREFIX, nativeFast, routeUploads } from '../js/fastcam.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// Which modes film fast movement
check('timed tests use the fast camera', ['jump', 'sprint', 'gait', 'c_cmj', 'c_chk_bowlSide', 'c_dj_side'].every(m => fastMode(m)));
check('form, body map and range of motion keep the live camera', ['form', 'bodymap', 'rom'].every(m => !fastMode(m)));
check('the hands-free camera coach keeps the live camera', !fastMode('jump', true));

// Real-speed files never get a slow-down factor
const real = { name: `${REAL_SPEED_PREFIX}240fps.mov` }, plain = { name: 'IMG_0042.MOV' };
check('native file is recognised', isRealSpeed(real) && !isRealSpeed(plain) && !isRealSpeed(null));
check('native file: 1 even if the old "slowed down 8×" choice is set', uploadTimeScale(real, '8', 'c_cmj') === 1);
check('browser upload: the chosen factor still applies', uploadTimeScale(plain, '8', 'c_cmj') === 8 && uploadTimeScale(plain, '4', 'jump') === 4);
check('browser upload: nothing chosen = real speed', uploadTimeScale(plain, undefined, 'jump') === 1 && uploadTimeScale(plain, '3', 'jump') === 1);
check('form checks are always real speed', uploadTimeScale(plain, '8', 'form') === 1);

// Web camera: raise to its own maximum
check('web camera offering 120 → ask 120', bestWebFps({ frameRate: { min: 1, max: 120 } }) === 120);
check('web camera offering 60 → leave alone', bestWebFps({ frameRate: { max: 60 } }) === null);
check('capped at 240', bestWebFps({ frameRate: { max: 480 } }) === 240);
check('no capabilities → null', bestWebFps(undefined) === null && bestWebFps({}) === null);

// Native format choice (mirrored in Swift fastestFormat)
const iphone12 = [{ width: 4032, height: 3024, maxFps: 30 }, { width: 3840, height: 2160, maxFps: 60 }, { width: 1920, height: 1080, maxFps: 240 }, { width: 1280, height: 720, maxFps: 240 }, { width: 640, height: 480, maxFps: 240 }];
check('iPhone 12: 1080p at 240', JSON.stringify(bestFormat(iphone12)) === JSON.stringify({ width: 1920, height: 1080, fps: 240 }));
check('older phone: 720p at 120 beats 1080p at 60', bestFormat([{ width: 1920, height: 1080, maxFps: 60 }, { width: 1280, height: 720, maxFps: 120 }]).fps === 120);
check('never under 720p', bestFormat([{ width: 640, height: 480, maxFps: 240 }]) === null);
check('caps at 240', bestFormat([{ width: 1920, height: 1080, maxFps: 480 }]).fps === 240);

// Upload routing only touches video inputs, and only inside the app
check('video input recognised', isVideoInput({ type: 'file', accept: 'video/*' }) && !isVideoInput({ type: 'file', accept: 'image/*' }) && !isVideoInput({ type: 'text' }));
check('browser: no native plugin, uploads untouched', nativeFast() === null && routeUploads({ addEventListener() { throw new Error('should not attach'); } }) === false);

// The native plugin is registered and in the Xcode project, in both copies
const mv = readFileSync(new URL('../ios/App/App/MainViewController.swift', import.meta.url), 'utf8'), mv2 = readFileSync(new URL('../native/ios/MainViewController.swift', import.meta.url), 'utf8');
const pbx = readFileSync(new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url), 'utf8');
const a = readFileSync(new URL('../native/ios/FastCameraPlugin.swift', import.meta.url), 'utf8'), b = readFileSync(new URL('../ios/App/App/FastCameraPlugin.swift', import.meta.url), 'utf8');
check('plugin registered in both MainViewControllers', mv.includes('FastCameraPlugin()') && mv2.includes('FastCameraPlugin()'));
check('plugin in the Xcode build (file ref + sources)', pbx.split('\n').filter(l => l.includes('FastCameraPlugin.swift')).length === 4);
check('native and ios copies identical', a === b);
check('native picks the fastest format and records at real speed', /fastestFormat/.test(a) && /activeVideoMinFrameDuration/.test(a) && /AVCaptureMovieFileOutput/.test(a));
check('picker copies the original file', /PHAssetResourceManager/.test(a) && /\.video/.test(a));

console.log(fails ? `\n${fails} failed` : '\nAll fastcam checks passed');
process.exit(fails ? 1 : 0);
