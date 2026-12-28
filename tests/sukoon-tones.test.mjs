// QK's phone test, 2026-12-09: "the frequencies all sound the same". 7 of 9 goals used the same 300 Hz tone, and the
// beat difference is only heard through headphones. Each goal now has its own pitch, and binaural really puts a
// different pitch in each ear. Run: node tests/sukoon-tones.test.mjs
import { GOALS, SukoonTones, toneSpec, binauralPair } from '../js/sukoon.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

const pitches = GOALS.map(g => g.carrier);
check('every goal has its own pitch', new Set(pitches).size === GOALS.length, pitches.join());
const sorted = [...pitches].sort((a, b) => a - b);
check('pitches at least 15 Hz apart (easy to tell apart by ear)', sorted.every((p, i) => !i || p - sorted[i - 1] >= 15), sorted.join());
check('no "healing frequency" pitches (432, 528)', !pitches.some(p => [432, 528].includes(p)));

// A recording fake Web Audio engine.
function fakeCtx() {
  const made = [];
  const param = v => ({ value: v, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = kind => { const n = { kind, connect: t => t, disconnect() {}, start() {}, stop() {} }; made.push(n); return n; };
  return { made, currentTime: 0, destination: node('dest'), resume: () => Promise.resolve(),
    createGain() { const n = node('gain'); n.gain = param(1); return n; },
    createOscillator() { const n = node('osc'); n.frequency = param(440); n.type = 'sine'; return n; },
    createStereoPanner() { const n = node('pan'); n.pan = param(0); return n; } };
}
const played = (goal, mode) => { const c = fakeCtx(); globalThis.AudioContext = function () { return c; };
  const t = new SukoonTones(); const s = toneSpec(goal, mode); t.start({ beat: s.beat, carrier: s.carrier, mode: s.mode }); return { c, s }; };

for (const g of GOALS.filter(g => !g.pulse)) {
  const { c, s } = played(g, 'binaural');
  const osc = c.made.filter(n => n.kind === 'osc').map(o => o.frequency.value), pans = c.made.filter(n => n.kind === 'pan').map(p => p.pan.value);
  check(`${g.id}: binaural = two pitches ${g.beat} Hz apart, hard left and right`, osc.length === 2 && Math.abs(osc[1] - osc[0] - g.beat) < 1e-9 && pans.join() === '-1,1' && osc[0] === s.left && osc[1] === s.right, `${osc.join('/')} pan ${pans.join()}`);
}
{ const freqs = GOALS.filter(g => !g.pulse).map(g => played(g, 'binaural').c.made.filter(n => n.kind === 'osc').map(o => o.frequency.value).join('/'));
  check('the oscillator pitches differ from goal to goal', new Set(freqs).size === freqs.length, freqs.join(' ')); }
{ const g = GOALS.find(g => g.id === 'anxiety'), { c, s } = played(g, 'isochronic');
  const osc = c.made.filter(n => n.kind === 'osc').map(o => o.frequency.value).sort((a, b) => a - b);
  check('pulsing (phone speaker): the goal\'s pitch, switched on and off at the beat', s.mode === 'isochronic' && osc.join() === `${g.beat},${g.carrier}`, osc.join()); }
{ const f = GOALS.find(g => g.pulse); check('focus (40 Hz) is always pulsing, never binaural', toneSpec(f, 'binaural').mode === 'isochronic'); }
{ const s = toneSpec(GOALS[0], 'binaural'); check('the screen states both ear pitches and asks for headphones', s.headphones && /Left ear \d+ Hz, right ear \d+ Hz/.test(s.text) && /headphones/.test(s.text), s.text); }
check('binauralPair centres on the carrier', binauralPair(6, 250).left === 247 && binauralPair(6, 250).right === 253);
// Wording (UAE health advertising): no treatment or result claims in the tone text.
const words = GOALS.flatMap(g => ['binaural', 'isochronic'].map(m => toneSpec(g, m).text)).join(' ');
check('tone text makes no health claims', !/\b(heal|cure|treat|reduce|relieve|improve|boost|brain ?wave|anxiety|sleep)/i.test(words));
console.log(fails ? `${fails} FAILED` : 'sukoon-tones: all pass'); process.exit(fails ? 1 : 0);
