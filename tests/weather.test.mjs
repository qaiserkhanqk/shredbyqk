// Weather for outdoor sessions (js/weather.js) and the heat signal it feeds (js/brain-signals.js). Fixtures only, no
// network. Run: node tests/weather.test.mjs
import * as W from '../js/weather.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
// 22 Dec 2026: 14:00 on 15 June on the machine's own clock (was 10:00 UTC, which is 14:00 in Dubai). The day's advice
// (js/brain-today.js) is for the phone's own day; 10:00 UTC is already 16 June at UTC+14, so the "very hot" setting
// saved for 15 June was not today's there and the fluid checks failed.
const NOW = new Date(2026, 5, 15, 14).getTime();
const dubai = { fetchedAt: NOW - 30 * 60e3, hours: { '2026-06-15T18:00': { t: 41, feels: 46 }, '2026-06-15T06:00': { t: 31, feels: 33 } } };

// Dubai, same member, same hot hour: outdoor run vs air-conditioned gym.
const run = W.sessionTemp({ fc: dubai, dateKey: '2026-06-15', time: '18:30', venue: 'outdoor', now: NOW });
const gym = W.sessionTemp({ fc: dubai, dateKey: '2026-06-15', time: '18:30', venue: undefined, now: NOW });
ok('Dubai 18:30 outdoor run: forecast used (feels like 46°C)', run.tempC === 46 && run.source === 'forecast', run);
ok('Dubai 18:30 gym (not marked outdoors): no weather advice at all', gym.tempC === null && /Indoor/.test(gym.note), gym);
const stale = W.sessionTemp({ fc: { ...dubai, fetchedAt: NOW - 4 * 3600e3 }, dateKey: '2026-06-15', time: '18:30', venue: 'outdoor', now: NOW });
ok('a forecast older than 3 hours is withheld, and the app says so', stale.tempC === null && /more than 3 hours old/.test(stale.note), stale);
ok('no forecast for the planned hour: withheld', W.sessionTemp({ fc: dubai, dateKey: '2026-06-15', time: '13:00', venue: 'outdoor', now: NOW }).tempC === null);
ok('the person said "hot": their mark is used, not the forecast', W.sessionTemp({ fc: dubai, dateKey: '2026-06-15', time: '18:30', venue: 'hot', now: NOW }).source === null);
// Privacy: only rough coordinates go out.
const u = W.urlFor({ lat: 24.71234, lng: 46.67891 });
ok('request carries only rough lat/lng (1 decimal), nothing else', /latitude=24\.7&longitude=46\.7&/.test(u) && !/name|age|health|id=/.test(u), u);
// refresh(): off by default, no city, outage, success.
const S0 = { prefs: {} };
ok('off by default: nothing fetched', (await W.refresh(S0, () => { throw new Error('should not fetch'); }, NOW)).why === 'off');
ok('on but no city chosen (location denied): nothing fetched', (await W.refresh({ prefs: { weather: true } }, () => { throw new Error('x'); }, NOW)).why === 'no city chosen');
const S1 = { prefs: { weather: true, prayer: { city: 'Dubai', lat: 25.2048, lng: 55.2708 } }, weather: { fetchedAt: NOW - 5 * 3600e3, hours: { old: 1 } } };
const out = await W.refresh(S1, async () => ({ ok: false, status: 503 }), NOW);
ok('provider outage: old forecast kept (and later withheld as stale), reason given', !out.ok && /unavailable/.test(out.why) && S1.weather.hours.old === 1, out);
const body = { hourly: { time: ['2026-06-15T18:00'], temperature_2m: [41], apparent_temperature: [46] } };
const got = await W.refresh(S1, async url => ({ ok: true, json: async () => body }), NOW);
ok('success: forecast stored with time, provider and rough location only', got.ok && S1.weather.hours['2026-06-15T18:00'].feels === 46 && S1.weather.lat === 25.2 && S1.weather.provider, S1.weather);
const bad = await W.refresh({ prefs: S1.prefs }, async () => ({ ok: true, json: async () => ({ nope: 1 }) }), NOW);
ok('unreadable answer: not used', !bad.ok && bad.why === 'unreadable answer');
// Heat advice respects a fluid limit (js/brain-today.js), whatever the temperature.
const BT = await import('../js/brain-today.js');
const dayK = '2026-06-15', base = { profile: { sex: 'male', age: 40 }, dayBrainPrefs: { outdoor: { [dayK]: 'very-hot' } } };
const run1 = o => { try { return BT.decideToday(o, { now: NOW, day: dayK, signals: { heat: { key: 'heat', value: 'extreme', at: dayK } } }); } catch (e) { return { err: e.message }; } };
const fluidOf = d => JSON.stringify(d).match(/"(Drink before[^"]*|Keep to the fluid amount[^"]*)"/)?.[1] || null;
const a = run1(base), b = run1({ ...base, profile: { ...base.profile, health: { bpMeds: true } } }), c = run1({ ...base, profile: { ...base.profile, fluidLimit: 1.5 } });
ok('very hot, no limit: the usual fluids line', /Drink before/.test(fluidOf(a) || ''), fluidOf(a) || a);
ok('very hot, blood-pressure medicine: points to their own limit, never "drink more"', /Keep to the fluid amount/.test(fluidOf(b) || '') && !/Drink before/.test(JSON.stringify(b)), fluidOf(b) || b);
ok('very hot, a fluid limit entered: same', /Keep to the fluid amount/.test(fluidOf(c) || ''), fluidOf(c) || c);
// End to end through the Today decision (review 12 Dec 2026, item 18): a Dubai outdoor run moved indoors at the same
// hour, then a fasting shift change. Only the heat suggestion changes; fasting stays its own, chosen context.
{ const T = await import('../js/brain-today.js');
  const dk = '2026-06-15', base = { profile: { age: 30, sex: 'male' }, plan: { time: '18:30', days: [1] }, dayBrainPrefs: {} };
  const decide = (S, venue, time) => { const wx = W.sessionTemp({ fc: dubai, dateKey: dk, time, venue, now: NOW }); return T.decideToday(S, { now: NOW, tempC: wx.tempC ?? undefined }); };
  const heatRules = d => d.changes.filter(c => /heat|outdoor/.test(c.rule)).map(c => c.rule);
  const out1 = decide({ ...base, dayBrainPrefs: { outdoor: { [dk]: 'outdoor' } } }, 'outdoor', '18:30');
  ok('outdoor run at 18:30 in Dubai (feels 46°C): the heat rule applies', heatRules(out1).some(r => /extreme-heat/.test(r)), heatRules(out1));
  const in1 = decide({ ...base }, undefined, '18:30');
  ok('moved indoors at the same hour: no heat or outdoor suggestion is left', !heatRules(in1).length, heatRules(in1));
  const S2 = { ...base, plan: { ...base.plan, time: '06:00' }, profile: { ...base.profile, ramadan: { until: NOW + 10 * 864e5 } }, dayBrainPrefs: { outdoor: { [dk]: 'outdoor' } } };
  const early = decide(S2, 'outdoor', '06:00');
  ok('shift change to 06:00 outdoors (feels 33°C): heat re-read for the new hour as "hot", no extreme-heat rule', early.signals?.heat?.value === 'hot' && !heatRules(early).some(r => /extreme/.test(r)), { sig: early.signals?.heat?.value, rules: early.changes.map(c => c.rule) });
  ok('fasting: the Ramadan rule (fluids at suhoor/iftar) takes the place of general "drink more" heat advice', early.changes.some(c => c.rule === 'recovery.ramadan') && !early.changes.some(c => c.rule === 'recovery.heat'), early.changes.map(c => c.rule));
  ok('fasting comes only from the person\'s own Ramadan setting, never inferred from venue or time', !!early.signals?.ramadan && !decide(base, undefined, '18:30').signals?.ramadan);
  ok('weather off and no location: training is still planned, with no heat advice', T.decideToday(base, { now: NOW }).changes.every(c => !/heat/.test(c.rule))); }
console.log(fail ? `weather: ${fail} of ${pass + fail} FAILED` : `weather: all ${pass} pass`);
process.exit(fail ? 1 : 0);
