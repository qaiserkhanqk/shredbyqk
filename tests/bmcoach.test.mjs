// "Map my body", live: counts the squats and hinges it asks for, and says "back into position" only when the person
// is off (found on a real phone, 2026-11-30: head and hips lifted on purpose, nothing said, squats not counted).
// Run: node tests/bmcoach.test.mjs
import { BodyMapDemo, BODYMAP_SECS, BODYMAP_DEMO_STEPS, DEMO_W, DEMO_H } from '../js/demo.js';
import { BodyMapCoach } from '../js/bmcoach.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const stepAt = el => BODYMAP_DEMO_STEPS.filter(x => el >= x[0]).pop()[1];
function run(edit = (px, el, step) => px) {
  const demo = new BodyMapDemo(), coach = new BodyMapCoach(), said = [];
  for (let t = 0; t <= BODYMAP_SECS * 1000; t += 1000 / 30) {
    const el = t / 1000, step = stepAt(el), px = edit(demo.frame(t).map(p => ({ ...p })), el, step);
    const ev = coach.frame(px, step, el, DEMO_W, DEMO_H); if (ev) said.push(`${el.toFixed(1)} ${step}: ${ev.say}`);
  }
  return said;
}
const good = run(); console.log(good.join('\n'));
check('counts the 3 squats out loud, side-on', ['One', 'Two', 'Three.'].every(w => good.some(s => / squat: /.test(s) && s.includes(w))), good.join(' | '));
check('counts the 2 hinges', good.filter(s => / hinge: (One|Two)/.test(s)).length === 2, good.join(' | '));
check('counts the 2 squats facing the camera', good.filter(s => / fsquat: (One|Two)/.test(s)).length === 2, good.join(' | '));
check('a person doing every step right hears no corrections', !good.some(s => /position|level|whole body|slowly|Slide/.test(s)), good.filter(s => /position|level|whole|slowly|Slide/.test(s)).join(' | '));
// Hips pushed out (leaning) while asked to stand still, 1–2.8 s in: "back into position".
const hips = run((px, el) => { if (el > 1.6 && el < 2.9) for (const i of [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16]) px[i].x += 90; return px; });
check('hips out of position while standing → "back into position"', hips.some(s => / stand: Back into position/.test(s)), hips.slice(0, 3).join(' | '));
// Head tipped back while on the toes.
const head = run((px, el) => { if (el > 4 && el < 6) px[0].y -= 25; return px; });
check('head lifted while it should be level → "keep your head level"', head.some(s => /toes: Keep your head level/.test(s)), head.slice(0, 3).join(' | '));
// Walks out of the picture.
const gone = run((px, el) => { if (el > 19 && el < 21) for (const p of px) p.v = 0.1; return px; });
check('out of view → "step back, whole body in view"', gone.some(s => /whole body in view/.test(s)));
// Stands and does nothing when asked for squats.
const idle = run((px, el, step) => step === 'squat' ? new BodyMapDemo().frame(1000).map(p => ({ ...p })) : px);
check('no squats when asked → one reminder, squats not counted', idle.some(s => / squat: Squat down slowly/.test(s)) && !idle.some(s => / squat: One/.test(s)), idle.filter(s => / squat/.test(s)).join(' | '));
check('…and it never repeats itself more than once every 4 seconds', (() => { const ts = idle.map(s => +s.split(' ')[0]); return ts.every((t, i) => i === 0 || t - ts[i - 1] >= 0.9); })());
console.log(fails ? `${fails} FAILED` : 'bmcoach: all pass'); if (fails) process.exit(1);
