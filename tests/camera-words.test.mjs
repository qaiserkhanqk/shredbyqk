// Three things a real walking film showed wrong on the screen (31 Dec 2026): an angle cut off at the picture's edge, steps counted
// with no feet in the picture, and "good recording" beside "the view was not ideal". The bodies here are drawn by code.
import test from 'node:test'; import a from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { ProView } from '../js/prolab.js'; import { stepsSoFar, simulateWalker } from '../js/gait.js';
const W = 720, H = 1280;
function ctxOf(out) { // records every word drawn and how wide it is
  return new Proxy({ canvas: { width: W, height: H }, font: '10px x' }, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? s => ({ width: String(s).length * parseFloat(t.font.match(/[\d.]+px/)[0]) * 0.6 }) : k === 'fillText' ? (s, x) => out.push({ s, x, w: String(s).length * parseFloat(t.font.match(/[\d.]+px/)[0]) * 0.6 }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
}
const body = x => { const p = Array.from({ length: 33 }, () => ({ x, y: 400, v: .95 })), put = (i, X, y) => { p[i] = { x: X, y, v: .95 }; };
  for (const [l, r, d, y] of [[11, 12, 90, 300], [23, 24, 60, 620], [25, 26, 55, 860], [27, 28, 50, 1100], [31, 32, 60, 1130]]) { put(l, x + d, y); put(r, x - d, y); }
  put(13, x + 150, 440); put(15, x + 120, 590); put(14, x - 150, 440); put(16, x - 120, 590); return p; };
test('an angle beside a joint near either edge stays whole inside the picture', () => {
  for (const x of [170, 360, 550]) for (const mirror of [false, true]) { const out = []; new ProView().draw(ctxOf(out), body(x), 1000, { body: true, panels: false, mirror });
    const angles = out.filter(o => /°$/.test(o.s)); a.ok(angles.length >= 2, `${angles.length} angles`); if (!mirror) for (const o of angles) a.ok(o.x - o.w / 2 >= 0 && o.x + o.w / 2 <= W, `${o.s} at ${Math.round(o.x)}`); }
});
test('a joint outside the picture gets no number at all', () => { const p = body(360); for (const i of [13, 14, 15, 16]) p[i] = { x: -80, y: 440, v: .95 };
  const out = []; new ProView().draw(ctxOf(out), p, 1000, { body: true, panels: false }); const all = []; new ProView().draw(ctxOf(all), body(360), 1000, { body: true, panels: false }); a.ok(out.filter(o => /°$/.test(o.s)).length < all.filter(o => /°$/.test(o.s)).length); });
const film = change => Array.from({ length: 240 }, (_, i) => { const px = simulateWalker(i / 30, { asym: false }).map(p => ({ ...p })); change(px); return { t: i * 1000 / 30, px }; });
const size = f => ({ w: Math.max(...f.flatMap(x => x.px.map(p => p.x))) + 50, h: Math.max(...f.flatMap(x => x.px.map(p => p.y))) + 50 });
test('no feet in the picture, no steps: guessed ankles below the edge, or ankles never clearly seen', () => {
  const whole = film(() => {}), s = size(whole); a.ok(stepsSoFar(whole, 'walk', s) >= 8);
  const knee = whole[0].px[25].y; a.equal(stepsSoFar(whole, 'walk', { ...s, h: knee }), 0);
  a.equal(stepsSoFar(film(px => { for (const i of [27, 28]) px[i].v = .2; }), 'walk', s), 0);
});
test('the far foot hidden behind the near one, side-on, still counts', () => { const f = film(px => { px[28].v = .3; }); a.ok(stepsSoFar(f, 'walk', size(f)) >= 8); });
test('"good recording" is never said above a note that the view was not ideal', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), src = app.match(/function qualityHTML\([\s\S]*?\n}/)[0], html = new Function('esc', `${src}; return qualityHTML`)(s => s), q = { score: 98, fps: 25, issues: [], notes: [] };
  a.match(html(q), /good recording/); a.doesNotMatch(html(q, [], true), /good recording/); a.match(html(q, [], true), /see the note below/); a.match(app, /qualityHTML\(q, \[\], !!pn\)/);
});
