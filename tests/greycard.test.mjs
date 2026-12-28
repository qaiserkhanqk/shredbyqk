// Grey-card calibration maths (launch brief §08). Synthetic captures with known noise. Run: node tests/greycard.test.mjs
import * as GC from '../tools/lib/greycard.js';
import { NOISE_SD } from '../js/skincheck.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };

const series = (o, k = 6) => Array.from({ length: k }, (_, i) => ({ id: i, ...GC.synthCapture({ ...o, seed: 11 + i * 7 }) }));
const r2 = GC.analyseSeries(series({ sd: 2 }), { condition: 'dim' });
check('recovers known repeat noise of 2.0 code values (±0.3)', r2.ok && Math.abs(r2.repeatNoiseSd - 2) < 0.3, JSON.stringify(r2));
check('gives a 95% interval that contains the estimate', r2.ci95 && r2.ci95[0] <= r2.repeatNoiseSd && r2.repeatNoiseSd <= r2.ci95[1], JSON.stringify(r2.ci95));
const r4 = GC.analyseSeries(series({ sd: 4 }));
check('more noise reads as more (4 > 2)', r4.repeatNoiseSd > r2.repeatNoiseSd + 1.5);
// A fixed card texture is not repeat noise.
const tex = Float64Array.from({ length: 64 * 48 }, (_, i) => ((i * 2654435761) % 7) - 3);
const rt = GC.analyseSeries(series({ sd: 2, texture: tex }));
check('card texture is separated from repeat noise', Math.abs(rt.repeatNoiseSd - 2) < 0.3 && rt.textureSd > 1.2, JSON.stringify({ n: rt.repeatNoiseSd, t: rt.textureSd }));
// Lighting gradient is reported, and a strong one rejects the capture.
const rg = GC.analyseSeries(series({ sd: 2, gradient: 8 }));
check('a mild light gradient is measured, not counted as noise', rg.ok && rg.lightGradient > 5 && Math.abs(rg.repeatNoiseSd - 2) < 0.3, JSON.stringify(rg));
const bad = GC.checkCapture(GC.synthCapture({ gradient: 30 }));
check('uneven light → retake with a reason', !bad.ok && bad.reasons.some(x => /Uneven light/.test(x)));
check('clipped card → retake', !GC.checkCapture(GC.synthCapture({ level: 254, sd: 2 })).ok);
check('reflection → retake', GC.checkCapture(GC.synthCapture({ glare: 90 })).reasons.some(x => /Reflection/.test(x)));
check('too dark → retake', GC.checkCapture(GC.synthCapture({ level: 25 })).reasons.some(x => /too dark/.test(x)));
check('blurred border → retake', GC.checkCapture(GC.synthCapture({ blur: true })).reasons.some(x => /Blurred/.test(x)));
// Too few good captures: no estimate, a plain reason.
const few = GC.analyseSeries([...series({ sd: 2 }, 2), GC.synthCapture({ gradient: 40 })]);
check('fewer than 3 good captures → no estimate, says why', !few.ok && /at least 3/.test(few.reason) && few.rejected.length === 1);
check('deterministic', JSON.stringify(GC.analyseSeries(series({ sd: 2 }), { condition: 'dim' })) === JSON.stringify(r2));
const sum = GC.summarise([r2, { ...r4, condition: 'bright' }], { device: 'iPhone 12 Pro Max' });
check('report is labelled preliminary and single-device', sum.preliminary && sum.singleDevice && /not validation/.test(sum.note));
check('report suggests from the dim series and never changes NOISE_SD itself', sum.suggestedNoiseSd?.from === 'dim series' && NOISE_SD === 1.5);
check('no dim series → NOISE_SD stays provisional', GC.summarise([{ ...r4, condition: 'bright' }]).suggestedNoiseSd === null);
process.exit(fails ? 1 : 0);
