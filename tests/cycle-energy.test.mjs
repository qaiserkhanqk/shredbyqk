// Energy days (flag energyTraining, default OFF): Training offers a lighter day from HER OWN logs, never from a
// generic phase calendar. Synthetic data only. Run: node tests/cycle-energy.test.mjs
import * as M from '../js/cycle/model.js';
import { addDays } from '../js/cycle/dates.js';
import { FLAG_DEFS, readFlags } from '../js/cycle/flags.js';
import { FORBIDDEN } from '../research/lib/policy.js';
import * as P from '../js/personal.js';
import { energyToday, markEnergyChoice, LIGHTER } from '../js/cycle/energy.js';

let fails = 0;
const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const run = (label, fn) => { try { fn(); } catch (e) { check(`${label} ran to the end`, false, e.stack.split('\n').slice(0, 2).join(' ')); } };
const AT = '2026-01-01T00:00:00.000Z', FAR = '2027-01-01';
const fresh = (cats = ['energy', 'pain', 'training']) => { const s = M.blankState('u'); M.giveConsent(s, AT); for (const c of cats) M.setCategory(s, c, true, { at: AT }); return s; };
/** Six 28-day cycles ending with a start on `last`. `dip(k)` returns the day fields to log on cycle day k+1, or null. */
function history(last, dip = () => null) {
  const s = fresh(), starts = Array.from({ length: 6 }, (_, i) => addDays(last, -28 * (5 - i)));
  for (const st of starts) M.logPeriodStart(s, st, { today: FAR, at: `${st}T09:00:00.000Z` });
  for (const st of starts.slice(0, 5)) for (let k = 0; k < 28; k++) M.logDay(s, addDays(st, k), dip(k) || { energy: 'usual' }, { today: FAR, at: `${addDays(st, k)}T20:00:00.000Z` });
  return s;
}
const words = v => JSON.stringify(v);

run('flag', () => {
  check('its own flag, on by default since 2026-12-06', FLAG_DEFS.energyTraining?.default === true && readFlags({ getItem: () => null }).energyTraining === true);
});

run('nothing to say', () => {
  check('no consent: null', energyToday(M.blankState('x'), '2026-06-30') === null);
  check('consent but no logs: null', energyToday(fresh(), '2026-06-30') === null);
});

run('1. what she logged today', () => {
  const s = fresh(); M.logDay(s, '2026-06-30', { energy: 'low' }, { today: '2026-06-30' });
  const c = energyToday(s, '2026-06-30');
  check('lower energy today: a lighter-day offer', c?.kind === 'logged' && c.offer === true && /lower energy/.test(c.text) && /keep the plan/i.test(c.text), words(c));
  const p = fresh(); M.logDay(p, '2026-06-30', { pain: 'severe' }, { today: '2026-06-30' });
  const sp = energyToday(p, '2026-06-30');
  check('severe pain today: lighter, rest or keep, with a doctor line', sp?.text.includes('severe pain') && sp.rest === true && /resting today/.test(sp.text) && /check with a doctor/.test(sp.text), JSON.stringify(sp));
  const mo = fresh(); M.logDay(mo, '2026-06-30', { pain: 'moderate' }, { today: '2026-06-30' });
  check('moderate pain: lighter or keep, no rest line', energyToday(mo, '2026-06-30')?.rest !== true);
  const m = fresh(); M.logDay(m, '2026-06-30', { pain: 'mild' }, { today: '2026-06-30' });
  check('mild pain alone: no offer', energyToday(m, '2026-06-30') === null);
  const u = fresh(); M.logDay(u, '2026-06-30', { energy: 'usual' }, { today: '2026-06-30' });
  check('usual energy: no offer', energyToday(u, '2026-06-30') === null);
});

run('2. her own pattern', () => {
  // Lower energy on cycle days 26–28 in 5 of 5 cycles; today is day 27 of the current cycle.
  const last = '2026-06-04', s = history(last, k => (k >= 25 ? { energy: 'low' } : null)), today = addDays(last, 26);
  const c = energyToday(s, today);
  check('her dip comes round again: an offer with her numbers', c?.kind === 'pattern' && c.offer && /around this point in 5 of the 5 cycles you logged energy for then/.test(c.text) && c.evidence?.observed >= 3, words(c));
  const mid = energyToday(s, addDays(last, 10));
  check('outside her dip: no offer', mid === null, words(mid));
  const flat = history(last), f = energyToday(flat, today);
  check('no pattern in her logs: no offer (no generic phase rule)', f === null, words(f));
  M.setSituation(s, 'hormonalContraception', true, { at: AT });
  check('hormonal contraception: no cycle-day pattern offer', energyToday(s, today) === null);
});

run('3. asking on her period days', () => {
  const s = fresh(); M.logPeriodStart(s, '2026-06-29', { today: '2026-06-30', at: AT });
  const c = energyToday(s, '2026-06-30');
  check('day 2 of her period, no energy logged: ask', c?.kind === 'ask' && c.offer === false && /day 2 of the period you logged/i.test(c.text) && !/learn/i.test(c.text), words(c));
  check('day 4: no ask', energyToday(s, '2026-07-02') === null);
  M.logDay(s, '2026-06-30', { energy: 'usual' }, { today: '2026-06-30' });
  check('answered: no ask, no offer', energyToday(s, '2026-06-30') === null);
  const noE = fresh(['pain']); M.logPeriodStart(noE, '2026-06-29', { today: '2026-06-30', at: AT });
  check('energy tracking off: never asks', energyToday(noE, '2026-06-30') === null);
});

run('paused and once a day', () => {
  const s = fresh(); M.logDay(s, '2026-06-30', { energy: 'low' }, { today: '2026-06-30' });
  M.setSituation(s, 'pregnant', true, { at: AT });
  check('pregnancy: nothing (its own training rules)', energyToday(s, '2026-06-30') === null);
  const k = fresh(); M.logDay(k, '2026-06-30', { energy: 'low' }, { today: '2026-06-30' });
  markEnergyChoice(k, '2026-06-30', 'keep');
  check('she chose today: the card stays away', energyToday(k, '2026-06-30') === null);
  check('tomorrow it can come back', energyToday((M.logDay(k, '2026-07-01', { energy: 'low' }, { today: '2026-07-01' }), k), '2026-07-01')?.kind === 'logged');
  let threw = false; try { markEnergyChoice(k, '2026-06-30', 'skip'); } catch { threw = true; }
  check('only "lighter", "rest" or "keep" are saved', threw);
  markEnergyChoice(k, '2026-07-02', 'rest'); check('rest is a choice too', k.energyDays.done['2026-07-02'] === 'rest');
  markEnergyChoice(k, '2026-09-30', 'lighter');
  check('old choices are dropped after two months', !('2026-06-30' in k.energyDays.done) && k.energyDays.done['2026-09-30'] === 'lighter');
  check('a new state has room for her choices', M.blankState('n').energyDays?.done && typeof M.blankState('n').energyDays.done === 'object');
});

run('the lighter day reuses the existing easy day', () => {
  const easy = P.readiness({ sleep: 'ok', sore: 'some', energy: 'low' });
  check('same numbers as readiness "easy" (5% off, one set fewer on extras)', easy.level === 'easy' && LIGHTER.load === easy.load && LIGHTER.setDelta === easy.setDelta, words(easy));
  const both = P.combine(LIGHTER, null);
  check('combines like any other adjustment', both.load === 0.95 && both.setDelta === -1 && /lighter day/.test(both.note));
  check('the note says what the code does: 5% on every lift, main lifts keep their sets', /every lift/.test(LIGHTER.note) && /keep all their sets/.test(LIGHTER.note) && !/Main lifts stay/.test(LIGHTER.note));
});

run('wording', () => {
  const s = fresh(); M.logDay(s, '2026-06-30', { energy: 'low', pain: 'moderate' }, { today: '2026-06-30' });
  const last = '2026-06-04', h = history(last, k => (k >= 25 ? { energy: 'low' } : null));
  const ask = fresh(); M.logPeriodStart(ask, '2026-06-29', { today: '2026-06-30', at: AT });
  const all = [energyToday(s, '2026-06-30'), energyToday(h, addDays(last, 26)), energyToday(ask, '2026-06-30'), LIGHTER, FLAG_DEFS.energyTraining].map(words).join(' ');
  const bad = FORBIDDEN.filter(([, re]) => re.test(all)).map(([c]) => c);
  check('passes the cycle wording policy', !bad.length, bad.join(', '));
  check('no phase, hormone or performance claims', !/follicular|luteal|ovulat|oestrogen|estrogen|progesterone|hormone|fertil|perform better|peak|optimi[sz]e/i.test(all), all.match(/follicular|luteal|ovulat|oestrogen|estrogen|progesterone|hormone|fertil|perform better|peak|optimi[sz]e/i)?.[0]);
  check('the voice note never mentions the cycle (coach voice may use a remote speech service)', !/period|cycle|pain|energy/i.test(LIGHTER.note), LIGHTER.note);
});

console.log(fails ? `cycle-energy: ${fails} FAILED` : 'cycle-energy: all pass');
process.exitCode = fails ? 1 : 0;
