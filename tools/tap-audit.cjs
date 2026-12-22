// Tap-target audit (QK 4.7 brief Batch 2, 21 Dec 2026). Headless Chromium on the SHIPPED defaults (Studio look + short
// sign-up), phone viewport 390×844, a synthetic signed-up person. Opens each screen below and lists every visible,
// enabled control (button, link, input, select, summary, [role=button|tab|switch|checkbox|radio]) whose box is under
// 44 CSS px wide or tall (QK's design target; WCAG 2.2 2.5.8 asks only 24 px and exempts inline text links, so inline
// links inside a sentence are counted separately). A control is counted once per screen. Browser emulation, not a
// device result; VoiceOver, TalkBack and large text need a person on a device.
// Usage: NODE_PATH=<playwright> node tools/tap-audit.cjs   env: OUT=<json>, SHRED_ROOT, TZ (page time zone)
process.env.SHRED_DEFAULT_FLAGS = '1';
const path = require('path'), fs = require('fs');
const { launch } = require('../tests/browser.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SCREENS = (process.env.SCREENS || 'today,train,food,longevity,mind,brain,braincheck,rehab,cycle,health,report,settings,calm,help').split(',');
const MIN = 44;

(async () => {
  const b = await launch(), out = { at: new Date().toISOString(), min: MIN, screens: {} };
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: process.env.TZ || 'Asia/Dubai' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { state: 'visible', timeout: 30000 });
    out.screens.welcome = await scan(p);
    await signUp(p, { route: 'physical', short: true, name: 'Omar' }); await p.waitForTimeout(800);
    for (const id of SCREENS) {
      const ok = await p.evaluate(i => { try { window.__shred.tab(i); return document.querySelector('.screen.on')?.id || null; } catch { return null; } }, id);
      await p.waitForTimeout(700);
      if (!ok) { out.screens[id] = { skipped: 'no such screen' }; continue; }
      out.screens[id] = await scan(p);
    }
  } finally { await b.close(); }
  const all = Object.entries(out.screens).filter(([, v]) => v.small);
  const small = all.flatMap(([s, v]) => v.small.map(x => ({ screen: s, ...x })));
  const byKey = {}; for (const x of small) { const k = x.key; (byKey[k] ||= { key: k, n: 0, screens: new Set(), example: x }).n++; byKey[k].screens.add(x.screen); }
  out.total = small.filter(x => !x.inline).length; out.inlineLinks = small.filter(x => x.inline).length;
  out.under24 = small.filter(x => !x.inline && (x.w < 24 || x.h < 24)).length;
  out.byKind = Object.values(byKey).map(v => ({ ...v, screens: [...v.screens] })).sort((a, b) => b.n - a.n);
  console.log(`controls under ${MIN} px: ${out.total} (plus ${out.inlineLinks} inline text links); under 24 px: ${out.under24}`);
  for (const [s, v] of Object.entries(out.screens)) console.log(`  ${s}: ${v.skipped || `${v.small.filter(x => !x.inline).length} of ${v.controls}`}`);
  console.log('most common:'); for (const k of out.byKind.slice(0, 25)) console.log(`  ${k.n}× ${k.key}  e.g. "${k.example.text}" ${k.example.w}×${k.example.h} on ${k.screens.join(',')}`);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });

function scan(p) {
  return p.evaluate(MIN => {
    const sc = document.querySelector('#welcome:not([hidden])') || document.querySelector('.screen.on') || document.body;
    const roots = [sc, ...document.querySelectorAll('nav.tabs, #tabbar, .st-tabbar')].filter(Boolean);
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio]';
    const seen = new Set(), small = []; let controls = 0;
    for (const r of roots) for (const e of r.querySelectorAll(sel)) {
      if (seen.has(e)) continue; seen.add(e);
      if (e.disabled || e.closest('[hidden], [inert]')) continue;
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
      // A checkbox or radio is measured by its label (tapping the label ticks it), when it has one.
      let box = b, el = e;
      if (e.type === 'checkbox' || e.type === 'radio') { /* the whole label is the tap target when the box sits in one */ const l = e.closest('label') || (e.id && document.querySelector(`label[for="${e.id}"]`)); if (l) { box = l.getBoundingClientRect(); el = l; } }
      controls++;
      if (box.width >= MIN && box.height >= MIN) continue;
      const inline = e.tagName === 'A' && cs.display === 'inline' && /\S/.test(e.parentElement?.textContent.replace(e.textContent, '') || '');
      const cls = (el.className && typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '') || '';
      small.push({ key: `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${e.getAttribute('role') ? `[role=${e.getAttribute('role')}]` : ''}`, w: Math.round(box.width), h: Math.round(box.height), text: (e.getAttribute('aria-label') || e.textContent || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 40), id: e.id || null, inline });
    }
    return { controls, small };
  }, MIN);
}
