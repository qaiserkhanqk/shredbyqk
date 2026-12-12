// Longevity's "Your next step" card (js/lgnext.js): one sentence, one button, in a fixed order of priority.
import assert from 'node:assert/strict';
import { nextStep, RECHECK } from '../js/lgnext.js';
let n = 0; const eq = (a, b, m) => { assert.equal(a, b, m); n++; };
const NOW = Date.UTC(2026, 11, 12), DAY = 864e5, ago = d => NOW - d * DAY;
const T = (id, title, o = {}) => ({ id, title, go: id, value: 1, at: ago(2), look: false, ...o });
const fresh = [T('fitage', 'Fitness Age'), T('heart', 'Heart'), T('skin', 'Skin'), T('hair', 'Hair'), T('bloods', 'Bloods'), T('body', 'Body composition')];
const swap = (id, o) => fresh.map(t => (t.id === id ? { ...t, ...o } : t));

eq(nextStep([], NOW), null, 'no tiles: no card');
eq(nextStep([{ id: 'genes', title: 'Genes', go: null, soon: true }], NOW), null, 'a coming-soon tile is never the next step');

let s = nextStep(fresh, NOW);
eq(s.kind, 'none', 'everything recent: nothing to do'); eq(s.cta, null); eq(s.line, 'Your checks are up to date. Nothing to do here today.');

// 1. Something already marked worth a look leads, bloods before the rest.
s = nextStep(swap('skin', { look: true }), NOW);
eq(s.kind, 'look'); eq(s.id, 'skin'); eq(s.line, 'Skin: one of your readings is worth a look.'); eq(s.cta, 'Open Skin'); eq(s.go, 'skin');
s = nextStep(swap('skin', { look: true }).map(t => (t.id === 'bloods' ? { ...t, look: true } : t)), NOW);
eq(s.id, 'bloods', 'a blood result comes first');
eq(nextStep(swap('hair', { look: true, value: null, at: null }).map(t => (t.id === 'heart' ? { ...t, value: null, at: null } : t)), NOW).id, 'hair', 'worth a look beats a check never done');

// 2. A check never done.
s = nextStep(swap('hair', { value: null, at: null }), NOW);
eq(s.kind, 'start'); eq(s.line, "You haven't done your hair check yet."); eq(s.cta, 'Start Hair');
eq(nextStep(swap('hair', { value: null, at: null }).map(t => (t.id === 'heart' ? { ...t, value: null, at: null } : t)), NOW).id, 'heart', 'the first one in screen order');

// 3. The most overdue, measured against each check's own interval.
s = nextStep(swap('skin', { at: ago(42) }), NOW);
eq(s.kind, 'due'); eq(s.line, 'Your skin check is 6 weeks old.'); eq(s.cta, 'Re-check Skin');
eq(nextStep(swap('skin', { at: ago(RECHECK.skin - 1) }), NOW).kind, 'none', 'not due until its interval has passed');
eq(nextStep(swap('bloods', { at: ago(100) }).map(t => (t.id === 'heart' ? { ...t, at: ago(60) } : t)), NOW).id, 'heart', '60 days on a 14-day check is more overdue than 100 on a 90-day one');
eq(nextStep(swap('bloods', { at: ago(200) }), NOW).line, 'Your bloods check is 7 months old.');
eq(nextStep(swap('heart', { at: ago(13) }), NOW).kind, 'none');
eq(nextStep(swap('heart', { at: ago(15) }), NOW).line, 'Your heart check is 2 weeks old.');

// Wording in every state: her readings and dates only.
for (const tiles of [fresh, swap('skin', { look: true }), swap('bloods', { look: true }), swap('hair', { value: null, at: null }), swap('body', { at: ago(90) })]) {
  const x = nextStep(tiles, NOW), text = `${x.line} ${x.cta || ''}`;
  assert.ok(!/accurate|validated|diagnos|treat|cure|risk|disease|abnormal|bad|poor|should|must|because|caused|healthy|unhealthy/i.test(text), `wording: "${text}"`); n++;
  assert.ok(x.line.split(/\s+/).length <= 12, `one short sentence: "${x.line}"`); n++;
}
console.log(`lgnext: all pass (${n})`);
