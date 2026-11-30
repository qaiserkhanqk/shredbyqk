// "Map me first" (js/lockon.js). Run: node tests/lockon.test.mjs
import { standingInView, proportions, plausible } from '../js/lockon.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const P = (x, y, v = 0.95) => ({ x, y, v });
// A person facing the camera, 720×1280 picture.
function standing() {
  const px = Array.from({ length: 33 }, () => P(360, 600, 0.2));
  px[0] = P(360, 150); px[11] = P(320, 260); px[12] = P(400, 260); px[13] = P(300, 380); px[14] = P(420, 380); px[15] = P(295, 480); px[16] = P(425, 480);
  px[23] = P(335, 520); px[24] = P(385, 520); px[25] = P(335, 760); px[26] = P(385, 760); px[27] = P(335, 1000); px[28] = P(385, 1000);
  return px;
}
const sitting = () => { const px = standing(); px[25] = P(335, 560); px[26] = P(385, 560); px[27] = P(335, 800); px[28] = P(385, 800); return px; };
check('standing in full view: ready to map', standingInView(standing(), 720, 1280).ok);
check('sitting on a chair: not mapped (knees level with hips)', !standingInView(sitting(), 720, 1280).ok && standingInView(sitting(), 720, 1280).why === 'stand');
const cut = standing(); cut[27] = P(335, 1400); cut[28] = P(385, 1400);
check('feet out of the picture: asks for the whole body', standingInView(cut, 720, 1280).why === 'view');
const ref = proportions(standing());
check('their own body later in the set: counted', plausible(ref, standing()));
const odd = standing(); odd[25] = P(335, 900); odd[26] = P(385, 900); // a thigh 1.5× their own: not them (a chair leg, a shadow)
check('a skeleton with a thigh far longer than theirs: ignored', !plausible(ref, odd));
const fore = standing(); fore[25] = P(335, 600); fore[26] = P(385, 600); fore[27] = P(335, 830); fore[28] = P(385, 830); // shorter thigh = turned or bent: fine
check('a shorter-looking thigh (turned, squatting): still counted', plausible(ref, fore));
console.log(fails ? `${fails} FAILED` : 'lockon: all pass'); if (fails) process.exit(1);
