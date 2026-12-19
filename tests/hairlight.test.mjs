// Hair photo light check judged relative to the person's own hair and the surroundings (2026-12-12), and the shared
// light helper in js/skin.js. Run: node tests/hairlight.test.mjs
import * as H from '../js/hair.js';
import * as K from '../js/skin.js';
import * as C from '../js/skincheck.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

// A parting photo: hair everywhere, a scalp stripe down the middle (6% of the width), a little repeatable noise.
function parting({ hair, scalp, gain = 1, w = 120, h = 160 }) {
  const d = new Uint8ClampedArray(w * h * 4); let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = Math.abs(x - w / 2) < w * 0.03 ? scalp : hair, i = (y * w + x) * 4, n = rnd();
    d[i] = c[0] * gain + n; d[i + 1] = c[1] * gain + n; d[i + 2] = c[2] * gain + n; d[i + 3] = 255;
  }
  return d;
}
const BLACK = [30, 24, 22], SCALP_DEEP = [150, 110, 85], BLONDE = [200, 170, 120], SCALP_FAIR = [228, 196, 178];

/* ---- Dark hair ---- */
const darkGood = H.photoLight(parting({ hair: BLACK, scalp: SCALP_DEEP }));
check('black hair in good light: the picture is dark overall (mean under 40, the old rule refused it)', darkGood.mean < 40, JSON.stringify(darkGood));
check('black hair in good light passes the light check', H.lightCheck(darkGood).ok && H.lightCheck(darkGood).id === null, JSON.stringify(darkGood));
check('black hair in good light matches a first photo taken in the same light', H.lightCheck(darkGood, Math.round(darkGood.mean)).ok);
const darkPoor = H.photoLight(parting({ hair: BLACK, scalp: SCALP_DEEP, gain: 0.3 }));
check('black hair in poor light (shadow detail lost) is still flagged as too dark', H.lightCheck(darkPoor).id === 'dark' && darkPoor.crushed > 0.10, JSON.stringify(darkPoor));
const dim = H.photoLight(parting({ hair: [40, 30, 25], scalp: [55, 46, 40] }));
check('dark hair in dim light (no lost detail, but even the scalp is dim) is still flagged as too dark', H.lightCheck(dim).id === 'dark' && dim.crushed <= 0.10 && dim.top < 60, JSON.stringify(dim));
check('dark hair lit differently from the first photo is flagged as different, not as too dark', H.lightCheck(darkGood, 80).id === 'different');

/* ---- Light hair ---- */
const fair = H.photoLight(parting({ hair: BLONDE, scalp: SCALP_FAIR }));
check('light hair in good light passes', H.lightCheck(fair).ok, JSON.stringify(fair));
check('light hair in poor light is flagged as too dark', H.lightCheck(H.photoLight(parting({ hair: BLONDE, scalp: SCALP_FAIR, gain: 0.2 }))).id === 'dark');
check('a washed-out photo is flagged as too bright', H.lightCheck(H.photoLight(parting({ hair: [240, 235, 225], scalp: [252, 250, 248] }))).id === 'bright');
check('older callers that pass only a mean brightness still work', !H.lightCheck(30).ok && !H.lightCheck(240).ok && !H.lightCheck(150, 100).ok && H.lightCheck(105, 100).ok);

/* ---- One shared helper ---- */
const px = parting({ hair: BLONDE, scalp: SCALP_FAIR });
check('photoLight mean is the same number as skin brightness()', Math.abs(K.photoLight(px).mean - K.brightness(px)) < 1e-9);
check('hair uses the helper from js/skin.js (not a copy)', H.photoLight === K.photoLight);
check('no pixels: read as too dark, no crash', K.exposureIssue(K.photoLight(new Uint8ClampedArray(0))) === 'dark');

/* ---- Skin results from 19d33c5 are unchanged ---- */
const skinOk = v => K.lightCheck(v).ok;
check('skin progress photos: too dark under 40, too bright over 215, as before', !skinOk(30) && !skinOk(39) && skinOk(40) && skinOk(45) && skinOk(215) && !skinOk(216) && !skinOk(240));
check('skin progress photos: same wording as before', K.lightCheck(30).text === 'Too dark to compare. Face a window or a light and take it again.' && /washing your skin out/.test(K.lightCheck(240).text) && K.lightCheck(120).text === 'Good light. Use this same spot and time of day for the next ones.');
check('skin progress photos: comparison with the first photo as before', !K.lightCheck(180, 120).ok && K.lightCheck(130, 120).ok && K.lightCheck(130, 120).text === 'The light matches your first photo.');
check('skin check light values as in 19d33c5 (dark: 10% lost detail or L* under 20; bright: 4% clipped or L* over 95)',
  C.lightCheck({ L: 25, clipped: 0, crushed: 0.02, side: 2 }).ok && C.lightCheck({ L: 25, clipped: 0, crushed: 0.11, side: 0 }).issues.some(i => i.id === 'dark') && C.lightCheck({ L: 19, clipped: 0, side: 0 }).issues.some(i => i.id === 'dark')
  && C.lightCheck({ L: 93, clipped: 0.01, crushed: 0, side: 0 }).ok && C.lightCheck({ L: 96, clipped: 0, crushed: 0, side: 0 }).issues.some(i => i.id === 'bright') && C.lightCheck({ L: 60, clipped: 0.05, crushed: 0, side: 0 }).issues.some(i => i.id === 'bright'));
check('skin check uneven and similar light as in 19d33c5', C.lightCheck({ L: 30, clipped: 0, crushed: 0, side: 7 }).issues.some(i => i.id === 'uneven') && C.lightCheck({ L: 62, clipped: 0, crushed: 0, side: 9 }).ok
  && C.similarLight({ L: 60, side: 0, warm: 10 }, { L: 66, side: 0, warm: 10 }) && !C.similarLight({ L: 25, side: 0, warm: 10 }, { L: 31, side: 0, warm: 10 }));
check('camera noise value is still 1.5 (provisional until the grey-card photo)', C.NOISE_SD === 1.5 && C.REF_Y === 0.23);

console.log(fails ? `\n${fails} FAILED` : '\nall hair light tests passed');
process.exit(fails ? 1 : 0);
