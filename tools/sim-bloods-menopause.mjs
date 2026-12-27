// Made-up members before and after 27 Dec 2026: blood changes (switch off / on), who is offered the monthly symptom
// check, and the age comparison (nobody). Writes docs/founder/2026-12-27-bloods-menopause/simulation.md.
import { writeFileSync } from 'node:fs';
import * as BP from '../js/bloodsplan.js';
import * as OFF from '../tests/helpers/bloods-off.mjs';
import * as SS from '../js/cycle/symptom-score.js';
import * as M from '../js/cycle/model.js';
import { memberView } from '../js/brain-ages.js';
import { setContext } from '../js/bloods-context.js';
import { marker } from '../js/bloods.js';
const NOW = Date.now(), DAY = 864e5, e = (id, si, x = {}) => ({ id, si, value: si, unit: marker(id).units[0], at: NOW - 3 * DAY, draw: 's1', confirmed: true, via: 'typed', ...x });
const sugar = e('hba1c', 6.0, { hi: 5.6 }), ldl = e('ldl', 4.2, { hi: 3.4 }), vitd = e('vitd', 40, { lo: 50, hi: 250 }), hb = e('hb', 110, { lo: 120, hi: 150 }), tg = e('tg', 2.4, { hi: 1.7 });
const P = [
  ['Woman, 34, no conditions', { age: 34, sex: 'female' }, [sugar, vitd]], ['Man, 45, no conditions', { age: 45, sex: 'male' }, [ldl, tg]],
  ['Man, 52, diabetes tablets', { age: 52, sex: 'male', healthFlags: ['diabetes', 'meds'] }, [sugar, ldl]], ['Woman, 30, pregnant', { age: 30, sex: 'female', healthFlags: ['pregnant'] }, [hb, vitd], { sit: 'pregnant' }],
  ['Woman, 29, breastfeeding', { age: 29, sex: 'female', healthFlags: ['breastfeeding'] }, [vitd, ldl]], ['Man, 60, kidney condition', { age: 60, sex: 'male', healthFlags: ['kidney'] }, [ldl, vitd]],
  ['Woman, 41, health questions not answered', { age: 41, sex: 'female' }, [hb, sugar], { open: true }], ['Boy, 16', { age: 16, sex: 'male' }, [ldl, vitd]],
  ['Woman, 38, results 14 months old', { age: 38, sex: 'female' }, [{ ...ldl, at: NOW - 420 * DAY }]], ['Man, 48, HbA1c high but fasting glucose fine', { age: 48, sex: 'male' }, [sugar, e('glucose', 5, { lo: 3.9, hi: 6.9 })]],
  ['Man, 55, urgent potassium', { age: 55, sex: 'male' }, [ldl, e('k', 7.2, { lo: 3.5, hi: 5.1 })]], ['Woman, 51, menopause', { age: 51, sex: 'female' }, [ldl], { sit: 'perimenopause' }], ['Woman, 54, no life stage said', { age: 54, sex: 'female' }, []],
];
const rows = P.map(([who, profile, bloods, o = {}]) => {
  const mk = () => { const S = { profile: structuredClone(profile), longevity: { bloods: bloods.map(b => ({ ...b })) }, food: o.open ? {} : { supp: { confirmedNone: !profile.healthFlags, flags: [] } }, brainCheck: { speed: [30, 31, 33, 35].map((x, i) => ({ at: NOW - (9 - i) * DAY, symbol: x, wrong: 1, attempted: x + 1, v: 2 })) } }; setContext(S, 'd:s1', { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW); return S; };
  const a = mk(), b = mk(); OFF.update(a, NOW); BP.decide(a, 'accept', null, {}, NOW); BP.update(b, NOW); const asked = !!BP.preview(b); BP.decide(b, 'accept', null, {}, NOW);
  const minor = profile.age < 18, list = minor ? [] : BP.applied(b.bloodPlan).filter(c => c.area !== 'nudge').map(c => c.text), waits = minor ? [] : [...new Set(Object.values(b.bloodPlan?.changes || {}).map(c => BP.waitText(c)).filter(Boolean))];
  const c = M.blankState('u'); M.giveConsent(c); if (o.sit) M.setSituation(c, o.sit, true);
  return { who, before: OFF.applied(a.bloodPlan).length, list, waits, urgent: BP.holdActive(b.bloodPlan), asked, check: SS.offered(c, { adult: !minor, age: profile.age }), brain: memberView(b).length };
});
if (rows.some(r => r.before || r.brain)) throw new Error('before must be none, and nobody may see the age comparison');
writeFileSync(new URL('../docs/founder/2026-12-27-bloods-menopause/simulation.md', import.meta.url), `# Who gets what: made-up members, before and after

Written by \`tools/sim-bloods-menopause.mjs\`. Every person here is made up. Each one accepted everything they were offered.

Before this change, blood results changed nobody's plan. The brain comparison by age shows for nobody.

| Made-up member | Plan changes after | Why nothing, or less | Monthly symptom check |
|---|---|---|---|
${rows.map(r => `| ${r.who} | ${r.list.length ? r.list.map(t => t.replace(/\|/g, '/')).join('; ') : 'None'} | ${[r.urgent ? 'Urgent result: see a doctor first' : '', ...r.waits].filter(Boolean).join(' ') || (r.who.includes('16') ? 'Under 18' : r.who.includes('months old') ? 'Result too old' : '')} | ${r.check ? 'Offered' : 'No'} |`).join('\n')}
`);
for (const r of rows) console.log(r.who, '|', r.list.length, '|', r.waits.length, r.urgent ? 'urgent' : '', '|', r.check);
