// The pass conditions of tests/ease-audit.cjs, kept apart from the measuring code so they are easy to read.
// Each one is something measured and fixed on 22 Dec 2026 (docs/roadmap/design.md), or something that was clean then and must stay clean.
module.exports = function rules({ check, scr, out, SCREENS, ONLY }) {
  const ACCTS = [['new', 'fresh'], ['active', 'active']].filter(([, only]) => ONLY.includes(only)).map(a => a[0]);
  // Small targets that are left on purpose, with the reason. Anything else under 44 px fails.
  const LEFT = {
    // Seven days across a 320 px screen cannot each be 44 px wide in the cycle calendar (36 px, inside a card); it passes at 390.
    // 22 Dec 2026 (design pass 2): the week strip is no longer left out. It now takes taps 44 px wide at 320 px, so it is checked.
    '320': [/button\.cy-cal-day/],
    '390': [], '390 large text': [],
  };
  // Screens where two filled buttons are right: both are emergency numbers.
  const TWO_FILLED_OK = new Set(['Help now']);
  for (const acct of ACCTS) {
    for (const mode of ['390', '320', '390 large text']) {
      for (const label of SCREENS) {
        const m = scr(acct, mode, label), at = `${label} (${acct} account, ${mode})`;
        if (!m) { check(`${at}: was measured`, false, 'no measurement'); continue; }
        check(`${at}: nothing is wider than the screen`, m.overflowPx <= 1 && !m.wide.length, `${m.overflowPx}px; ${m.wide.join(' ; ')}`);
        check(`${at}: no text is cut off`, !m.clipped.length, m.clipped.join(' ; '));
        check(`${at}: every button has a name and every input a label`, !m.noName.length && !m.noLabel.length, [...m.noName, ...m.noLabel].join(' ; '));
        const small = m.targets.filter(t => !LEFT[mode].some(re => re.test(t)));
        check(`${at}: every tap target is at least 44 x 44 px`, !small.length, small.join(' ; '));
        if (mode !== '390') continue;
        check(`${at}: no colour contrast failure`, !(m.contrast || []).length, (m.contrast || []).join(' ; '));
        check(`${at}: no controls drawn over each other`, !m.overlap.length, m.overlap.join(' ; '));
        check(`${at}: there is a way back`, !m.deadEnd, m.deadEnd);
        check(`${at}: no blank card`, !m.empty.some(e => /^blank card/.test(e)), m.empty.join(' ; '));
        check(`${at}: one filled button in a view${TWO_FILLED_OK.has(label) ? ' (two emergency numbers allowed)' : ''}`, (m.primaries?.max || 0) <= (TWO_FILLED_OK.has(label) ? 2 : 1), (m.primaries?.labels || []).join(' | '));
      }
    }
  }
  if (ONLY.includes('fresh')) for (const mode of ['390', '320', '390 large text']) for (const [label, m] of Object.entries(out.screens['sign-up']?.[mode] || {})) {
    const bad = [...m.wide, ...m.clipped, ...m.noName, ...m.noLabel, ...m.targets, ...(m.contrast || []), ...m.overlap];
    check(`Sign-up ${label} (${mode}): no small target, overflow, cut-off text, unnamed control, overlap or contrast failure`, m.overflowPx <= 1 && !bad.length, bad.join(' ; '));
  }
  // The Today button on Cycle saves a period start or end, and is not always on screen, so this is also checked in the source.
  const cyc = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'studio-gaps-data.js'), 'utf8').split('cycle() {')[1].split('fitage(')[0];
  check('Cycle: the Studio card\'s "Open your log" does not press another button', /label: 'Open your log'/.test(cyc) && !/click:/.test(cyc), cyc.slice(0, 400));
  if (ONLY.includes('taps')) {
    // The six daily jobs: each still completes, and none takes more taps than on 22 Dec 2026.
    // 22 Dec 2026 (design pass 2): breakfast tightened from 3 to 2, the usual-meal chips now sit at the top of Nutrition.
    // 23 Dec 2026: checkin4 was 2 (open, Save) while Save stored untouched sliders. Since 22 Dec an untouched slider is not an
    // answer (QK: only full answers count), so the honest count is open + four sliders + Save = 6. The one-tap answer is still 1.
    const MAX = { set: 3, breakfast: 2, checkin: 1, checkin4: 6, period: 2, rehab: 2, bloods: 2 };
    for (const [id, max] of Object.entries(MAX)) { const t = out.taps[id];
      check(`Daily job "${t?.title || id}": done from Home in ${max} tap${max === 1 ? '' : 's'} or fewer`, !!t && t.ok && t.taps <= max, t ? `${t.taps} taps (${t.path.join(' → ')}) ${t.note}` : 'not run'); }
    const c = out.cycleOpenLog;
    // 27 Dec 2026 (QK: "way too crowded"): the card, and its button, are gone; the log is the page. Opening it must still save nothing.
    check('Cycle: opening the log saves nothing', !!c && (c.had || c.gone) && c.before.btn === c.after.btn && c.before.line === c.after.line && !/saved/i.test(c.after.toast), JSON.stringify(c));
  }
};
