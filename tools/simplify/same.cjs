// Same answers? The same made-up members through two versions of the app (27 Dec 2026): today's exercises with their weights,
// calories and macros, every score, recovery, the safety decision, the next step, and what the app saved after each screen
// was opened. Prints every difference; exits 1 when there is one. One browser page at a time.
//   node tools/simplify/same.cjs --a=<folder with the earlier code> --who=very-motivated,pregnant
const { launch, fixClock } = require('../../tests/browser.cjs');
const { serve, eightWeeks } = require('./lib.cjs');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('=');
const facts = async () => {
  const w = window.__shred, S = w.S, out = {}, get = (n, f) => { try { out[n] = f(); } catch (e) { out[n] = 'error: ' + e.message; } };
  const N = await import('/js/nutrition.js'), R = await import('/js/lg-model.js').catch(() => null), H = await import('/js/homecard.js');
  get('today', () => w.dayItems()); get('weights', () => (w.dayItems() || []).map(i => [i[0], w.rxFor(i[0])])); get('progress', () => w.progressionLines()); get('recovery', () => w.recoveryNow());
  get('targets', () => N.targets(S.profile)); get('targetsToday', () => N.targetsFor?.(S, Date.now()) ?? N.dayTargets?.(S, Date.now()) ?? null);
  get('rings', () => [...document.querySelectorAll('#scoreCard [data-score]')].map(e => e.getAttribute('aria-label')).sort());
  get('nextStep', () => [document.querySelector('#tcLine')?.textContent, document.querySelector('#hwStart:not([hidden]), #tcBtn:not([hidden])')?.textContent]);
  get('restricted', () => document.querySelector('#today').dataset.restricted);
  get('macros', () => [...document.querySelectorAll('#foodToday .macro-line, #foodToday .macros, #foodToday [class*=macro]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  get('holds', () => [...document.querySelectorAll('#foodToday [id], #foodCare p')].filter(e => /held|paused|doctor|safety/i.test(e.textContent)).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  get('longevity', () => [document.querySelector('#lgNextLine')?.textContent || null, ...[...document.querySelectorAll('#lgBio .lg-as')].map(e => e.getAttribute('aria-label')).sort()]);
  get('scores', () => JSON.parse(JSON.stringify(H.scoreTiles ? H.scoreTiles({}, {}, S) : null)));
  const day = v => (typeof v === 'number' && v > 1.5e12 ? new Date(v).toISOString().slice(0, 10) : Array.isArray(v) ? v.map(day) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, day(x)])) : v);
  // Recovery runs on the clock: two runs a second apart differ from the 5th decimal, so it is compared to 3.
  if (out.recovery) out.recovery = JSON.parse(JSON.stringify(out.recovery, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
  get('saved', () => day(JSON.parse(JSON.stringify(S)))); return day(out);
};
const diff = (a, b, at = '', out = []) => { if (JSON.stringify(a) === JSON.stringify(b)) return out; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], `${at}.${k}`, out); } else out.push(`${at}: ${JSON.stringify(a)?.slice(0, 160)} → ${JSON.stringify(b)?.slice(0, 160)}`); return out; };
(async () => {
  const b = await launch(); let bad = 0;
  for (const who of arg('who', 'very-motivated').split(',')) {
    const S = await eightWeeks(who), got = [];
    for (const rev of [arg('a', ''), 'work']) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' }); await fixClock(c); await serve(c, rev);
      await c.addInitScript(s => { try { if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); localStorage.setItem('shred_launch_flags_v1', '{}'); } catch {} }, JSON.stringify(S));
      const p = await c.newPage(); await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForFunction(() => window.__shred && document.querySelector('#today').childElementCount, null, { timeout: 45000 }); await p.waitForTimeout(900);
      for (const t of ['train', 'food', 'longevity', 'brain', 'today']) { await p.evaluate(t => window.__shred.tab(t, 'tab'), t); await p.waitForTimeout(t === 'today' ? 2200 : 450); }
      got.push(await p.evaluate(facts)); await c.close();
    }
    const d = diff(got[0], got[1]); bad += d.length; const n = JSON.stringify(got[0]).length;
    console.log(`${d.length ? 'DIFFERENT' : 'same     '} ${who}: ${(got[0].today || []).length} exercises, ${got[0].targets?.kcal ?? 'no'} kcal, ${got[0].rings.length} rings, ${got[0].longevity.length} checks, ${n} characters compared; errors read: ${Object.entries(got[0]).filter(([, v]) => /^error/.test(v)).map(([k]) => k).join(',') || 'none'}`); d.slice(0, 12).forEach(x => console.log('   ' + x));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
