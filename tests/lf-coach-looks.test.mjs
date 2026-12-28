// Audit v333, 26 Dec 2026: U02 (Training on short phones), U04 (Cycle calendar on narrow phones), U05 (small labels) and
// U06 (long scrolls). What a node test can hold: the rules and the markup. Positions are measured in a browser
// (tests/first-screens.cjs, tests/ease-audit.cjs).
import fs from 'node:fs';
import { calendarHTML } from '../js/cycle/overview-ui.js';
import * as M from '../js/cycle/model.js';
import { rehabTarget } from '../js/studio-health.js';
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.error('FAIL', m); } };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const css = read('css/styles.css'), sh = read('css/studio-health.css'), st = read('css/studio.css'), ui = read('js/cycle/ui.js'), app = read('js/app.js'), sv = read('js/scoreview.js');
const px = (src, sel) => { const i = src.indexOf(sel); if (i < 0) return NaN; const m = /font(?:-size)?:[^;}]*?([\d.]+)(px|rem)/.exec(src.slice(i)); return m ? +m[1] * (m[2] === 'rem' ? 16 : 1) : NaN; };

// U02: the compact rules are Classic only, on short screens only, and shrink no control under 44 px.
const at = css.indexOf('audit U02'), short = css.slice(css.lastIndexOf('@media', at), css.indexOf('\n}', at));
ok(at > 0 && short.startsWith('@media (max-height: 740px)'), 'U02: the compact rules sit in the short-screen block');
const rules = css.slice(at, css.indexOf('\n}', at)).split('\n').filter(l => l.includes('{'));
ok(rules.length >= 4 && rules.every(l => l.trim().startsWith('html:not([data-qk-theme="studio"]) #train')), 'U02: Studio is left alone');
ok([...rules.join('\n').matchAll(/min-height: (\d+)px/g)].every(m => +m[1] >= 44), 'U02: no day cell under 44 px');

// U05: at least 12 px, and allowed to wrap.
for (const [src, sel] of [[sh, '.st-health .st-tag {'], [sh, '.st-pin-label > em {'], [sh, '.st-callout em {'], [st, '.st-day > span:first-child {'], [css, '\n.tag {'], [css, '.file-facts small {'], [css, '\n.wl-grid.head {'], [css, '\n  .wl-grid.head {'], [css, '.streak-chip {'], [css, '.brp-chip {']])
  ok(px(src, sel) >= 12, `U05: ${sel.trim()} is ${px(src, sel)} px`);
ok(/\.st-tag \{[^}]*white-space: normal/.test(sh) && /\.wl-grid\.head span \{[^}]*white-space: normal/.test(css), 'U05: the disclaimer and the workout headings wrap');

// U04: a week per row stays, and a full-size date field shows the same day.
const s = M.blankState('test');
{
  const today = '2026-12-17', h = calendarHTML(s, today, {});
  ok((h.match(/class="cy-cal-wd"/g) || []).length === 7, 'U04: seven days to a row');
  ok(/<label class="field">Pick a date<input type="date" id="cyCalDate" min="\d{4}-\d{2}-01" max="2027-03-31" value="">/.test(h) && h.includes('data-act="calGo"'), 'U04: a labelled date field, limited to the calendar\'s own months');
  const p = calendarHTML(s, today, { pick: '2026-12-10' });
  ok(p.includes('id="cyCalDate" min=') && /value="2026-12-10"/.test(p) && /id="cyCalDay" aria-live="polite"><b>[^<]*10/.test(p), 'U04: the chosen date is shown back in words');
}
ok(/calGo:[\s\S]{0,420}m < b\.min \|\| m > b\.max\) return toast/.test(ui), 'U04: a date outside the calendar is refused');

// U06: Cycle.
ok(/data-act="goLog">/.test(ui) && /data-act="goTop">Back to the top/.test(ui), 'U06: Cycle has a way to the log and back');
const go = ['goLog', 'goTop'].map(k => ui.split('\n').filter(l => l.startsWith(`    ${k}: `)));
ok(go.every(l => l.length === 1 && !/\bact\(|repo\.update/.test(l[0])), 'U06: one handler for each link, and neither saves anything');
// U06: Home. The word "Cycle" only; hidden with the details, and absent when tracking is off.
ok(/id="hsCycleBtn" data-go="cycle"[^`]*>Cycle<\/button>/.test(sv), 'U06: a plain word, no date or phase');
ok(/meta\.cycle \?/.test(sv) && /cycleHomeCard\(S, \{ tracking: !!readFlags\(\)\.cycleTracking \}\)[^\n]*hcShown \? 'on' : 'off'/.test(app), 'U06: same visibility rule as the Cycle card');
ok(/#hsCycleBtn'\)\.hidden = hide/.test(app), 'U06: "Hide details on Home" takes the link away at once');
// U06: Rehab. Straight to Start only when Start is the plan's main step.
const doc = (start, hold = '') => { const plan = { dataset: { hold }, querySelector: q => q === '#rsStart' ? start : null }; return { querySelector: q => q === '#rehabActive' ? plan : null }; };
const btn = (o = {}) => ({ disabled: false, dataset: {}, classList: { contains: c => c === 'cta' && o.cta !== false }, ...o });
ok(rehabTarget(doc(btn())).start, 'U06: Start is offered: go to Start');
for (const [d, why] of [[doc(btn({ disabled: true })), 'disabled'], [doc(btn({ dataset: { demoted: 'ease' } })), 'advice leads'], [doc(btn({ cta: false })), 'a question comes first'], [doc(btn(), 'warning'), 'on hold'], [doc(null), 'no session']])
  ok(rehabTarget(d).plan && !rehabTarget(d).start, `U06: ${why}: go to the top of the plan`);
console.log(bad ? `${bad} of ${n} failed` : `${n} checks passed`); process.exit(bad ? 1 : 0);
