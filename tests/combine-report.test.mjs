// Athlete Combine report for printing or saving as PDF (2026-12-06). Synthetic results only.
// Run: node tests/combine-report.test.mjs
import { reportHTML } from '../js/combine/ui.js';

let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + extra}`); if (!ok) fails++; };
const day = 864e5, now = Date.UTC(2026, 11, 6);
const c = {
  sport: 'football', role: 'gk', sex: 'm', age: 22, massKg: 78, ready: true, checks: {},
  results: { cmj: { value: 46 } },
  history: { cmj: [{ at: now - 30 * day, v: 41 }, { at: now, v: 46 }] },
};
const html = reportHTML(c, now);
check('names the sport and position', /Football/.test(html) && /Goalkeeper/.test(html), html.slice(0, 200));
check('shows the latest jump and its history first → latest', /46/.test(html) && /41/.test(html) && /→/.test(html));
check('untested tests say so', /not tested/.test(html));
check('says bands are provisional and readings are estimates, not a medical assessment', /provisional/.test(html) && /estimates/.test(html) && /not a medical assessment/.test(html));
check('makes no accuracy or treatment claim', !/\b(accurate|validated (?!norm)|approved|treat|cure|prevent)/i.test(html.replace(/not a validated norm/, '')), html);
check('escapes what it prints', !/<script/i.test(reportHTML({ ...c, age: '<script>x</script>' }, now)));
console.log(fails ? `${fails} FAILED` : 'combine-report: all pass'); process.exit(fails ? 1 : 0);
