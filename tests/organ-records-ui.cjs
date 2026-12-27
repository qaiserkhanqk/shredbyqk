// 20 Dec 2026 (kit patch 01, QK Studio brief): private saved-results fold and the fail-closed scan-rule switch.
// Run with node tests/organ-records-ui.cjs. Real viewer and CSS; intentionally offline for model downloads.
const { launch } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const browser = await launch(process.env.QK_TEST_BROWSER_PATH ? { executablePath: process.env.QK_TEST_BROWSER_PATH } : {});
  try {
    for (const timezoneId of ['Asia/Dubai', 'Asia/Karachi']) {
      const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId });
      const page = await c.newPage(), errors = [];
      page.setDefaultTimeout(5000);
      page.on('pageerror', e => errors.push(e.message));
      await c.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== 'https://shred.local') return route.abort();
        if (u.pathname === '/') return route.fulfill({ body: '<!doctype html><html lang="en"><body></body></html>', contentType: 'text/html' });
        if (!/^\/(?:js\/[\w/-]+\.js|css\/move\.css)$/.test(u.pathname)) return route.abort();
        return route.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', u.pathname)), contentType: u.pathname.endsWith('.js') ? 'text/javascript' : 'text/css' });
      });
      await page.goto('https://shred.local/');
      const gate = await page.evaluate(async () => {
        localStorage.setItem('shred_imaging_flags_v1', JSON.stringify({ imagingReport: true, scanRules: true }));
        const { cardHTML } = await import('/js/ownerpreview.js');
        const { scanRulesOn, imagingOn } = await import('/js/rehab-imaging.js');
        const holder = document.createElement('div');
        holder.innerHTML = cardHTML({ on: false });
        const cb = holder.querySelector('#opScanRules');
        return [imagingOn(), scanRulesOn(), cb.checked, cb.disabled];
      });
      // 21 Dec 2026, QK: scan rules on for review (unsigned): saved switch on → rules on, checkbox ticked and usable.
      // 25 Dec 2026 (Injury & Recovery brief, section G): review mode is off again while the form is unsigned, so a saved
      // switch cannot turn the rules on and the checkbox is disabled. Was [true, true, true, false] (21 Dec review mode).
      assert.deepEqual(gate, [true, false, false, true]);
      await page.evaluate(async () => {
        const { openAnatomy } = await import('/js/anatomy-viewer-ui.js');
        const { readResult } = await import('/js/bloods.js');
        const row = { ...readResult({ id: 'ldl', value: 118, unit: 'mg/dL', at: +new Date(2025, 11, 12, 12) }).entry,
          via: 'report', q: '<=', source: '<img src=x onerror="window.injected=1">' };
        window.readCount = 0;
        const S = { sessions: [], longevity: { get bloods() { window.readCount++; return [row]; } } };
        openAnatomy({ feature: 'gut', organ: 'liver' }, { S, large: true, reduced: true, fetchFn: async () => { throw Error('offline'); } });
      });
      const fold = page.locator('[data-av-records]'), key = fold.locator('summary').first(); // the outer row: each test now has its own fold inside
      assert.equal(await key.isVisible(), true);
      assert.equal(await page.evaluate(() => window.readCount), 0);
      await key.click();
      // 27 Dec 2026, deliberate change (six-month Twin brief, section 2): the fold now shows the same text as the Organs
      // screen, with the trend, corrections and each result's own ID, so rows are [data-otest] and dates read as days.
      // The privacy checks (read only when asked, cleared on closing and in the report view, no markup) are unchanged.
      const row = fold.locator('[data-otest]');
      await row.waitFor();
      const txt = await fold.textContent();
      assert.match(txt, /LDL cholesterol\s+<=118 mg\/dL/);
      assert.match(txt, /12 Dec[^·]*· Confirmed report/);
      assert.ok(!txt.includes('travels in the blood'));
      assert.equal(await fold.locator('img').count(), 0);
      assert.equal(await page.evaluate(() => !!window.injected), false);
      await key.click();
      await row.waitFor({ state: 'detached' });
      await key.click();
      await row.waitFor();
      await page.click('[data-av=report]');
      assert.equal(await fold.count(), 0);
      assert.ok(!(await page.textContent('.av-info')).includes('118 mg/dL'));
      await page.click('[data-av=report]');
      assert.equal(await row.count(), 0);
      await page.click('.av-tools > summary');
      await page.click('[data-id="organ:kidneys"]');
      await key.click();
      await page.getByText('No confirmed results to show.', { exact: true }).waitFor();
      await page.click('[data-av=close]');
      assert.equal(await fold.count(), 0);
      assert.deepEqual(errors, []);
      await c.close();
      console.log('organ results UI passed in', timezoneId);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
