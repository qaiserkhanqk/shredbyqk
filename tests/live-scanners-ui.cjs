// Live face and scalp scanners in a browser (27 Dec 2026): the real screens, styles and modules on a light page, with a
// drawn face and drawn hair as the camera (tests/fixtures/drawnface.mjs, drawnscalp.mjs; no real person). The face
// points are the ones the app's own model found on that drawing. The whole app is walked in skincheck-ui.cjs,
// skinroutine-ui.cjs and scalp-ui.cjs. Run one part: node tests/live-scanners-ui.cjs face|light|routine|scalp (default: all)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0; const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + String(d).slice(0, 400) : ''}`); };
const section = id => { const ix = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), i = ix.indexOf(`<section class="screen" id="${id}"`); return ix.slice(i, ix.indexOf('</section>', i) + 10); };
const PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/css/styles.css"><body><main>${['skincheck', 'skinroutine', 'scalp'].map(section).join('')}</main><script type="module">
import * as N from '/js/nutrition.js'; import * as SK from '/js/skincheck-ui.js'; import * as RU from '/js/skinroutine-ui.js'; import * as SP from '/js/scalp-ui.js'; import * as SF from '/js/skinface.js'; import * as DF from '/tests/fixtures/drawnface.mjs'; import * as DS from '/tests/fixtures/drawnscalp.mjs';
window.said = []; speechSynthesis.speak = u => said.push(u.text);
window.S = { ownerUid: 'one', profile: { age: 30, ageBand: '18+' }, prefs: {}, beauty: { skin: {}, hair: { profile: {} } } };
window.cam = { kind: 'ok', tone: 'medium', tracks: [] };
SF.useLandmarker(async () => (cam.kind === 'noface' ? null : DF.landmarks(480, 640, cam.at || {})));
const NAMES = { Hairline: 'front', Parting: 'parting', Crown: 'crown', 'Left temple': 'templeL', 'Right temple': 'templeR' };
const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
md.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 480; c.height = 640; const g = c.getContext('2d', { willReadFrequently: true }), k = cam.kind, fr = {}, scalp = !document.querySelector('#slCam').hidden;
  if (k === 'deny') throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
  if (scalp) for (const v of Object.values(NAMES)) { fr[v] = []; for (let i = 0; i < 3; i++) { DS.draw(g, 480, 640, v, { dx: i - 1 }); if (k === 'dark') { g.fillStyle = 'rgba(0,0,0,.9)'; g.fillRect(0, 0, 480, 640); } DF.noise(g, 480, 640, 1.2); fr[v].push([{}, await createImageBitmap(c)]); } }
  else { fr.face = []; for (let i = 0; i < 6; i++) { const at = k === 'moving' ? { dx: i % 2 ? 26 : -26 } : { dx: Math.sin(i) * 2, dy: Math.cos(i) * 1.5 }; DF.draw(g, 480, 640, { skin: DF.TONES[cam.tone], ...at, light: k === 'dark' ? [.12, .12, .12] : k === 'green' ? [.6, 1.1, .6] : [1, 1, 1] }); DF.noise(g, 480, 640); fr.face.push([at, await createImageBitmap(c)]); } }
  let i = 0; const go = () => { const f = fr[scalp ? NAMES[document.querySelector('#slDots .now')?.textContent] || 'front' : 'face'], x = f[i++ % f.length]; cam.at = x[0]; g.drawImage(x[1], 0, 0); }; clearInterval(cam.timer); go(); cam.timer = setInterval(go, 120); // one camera at a time: an old one must not move the new one's face points
 
  const s = c.captureStream(10); s.getTracks().forEach(t => cam.tracks.push(t)); return s; };
const X = { S, N, gate: () => null, persist() { window.saves = (window.saves || 0) + 1; }, toast: m => { window.toastText = m; }, go: id => open_(id) };
SK.initSkinCheck(X); RU.initSkinRoutine(X); SP.initScalp(X);
const draw = { skincheck: () => SK.renderSkinCheck(), skinroutine: () => RU.renderSkinRoutine(), scalp: () => SP.renderScalp() };
window.open_ = async id => { if (id !== 'skincheck') SK.leaveSkinCheck(); if (id !== 'scalp') SP.leaveScalp(); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); await draw[id]?.(); };
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) open_(g.dataset.go); });
window.ready = 1; </script>`;

(async () => {
  const only = process.argv[2], on = k => !only || only === k, b = await launch(), errs = [], out = [];
  const make = async () => { const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route(u => u.hostname !== 'shred.local' && !/^(data|blob):/.test(u.href), r => { out.push(r.request().url()); return r.abort(); });
    await c.route('https://shred.local/**', r => { const p = new URL(r.request().url()).pathname; if (p === '/') return r.fulfill({ status: 200, body: PAGE, headers: { 'content-type': 'text/html' } }); const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.ready, null, { timeout: 40000 });
    const tap = s => p.evaluate(q => { const e = [...document.querySelectorAll(q)].find(x => x.offsetParent || x.closest('.sc-full')); if (!e) throw new Error('not there to tap: ' + q); e.click(); }, s);
    return { c, p, tap, open: id => p.evaluate(i => open_(i), id), seen: s => p.isVisible(s), text: async s => (await p.textContent(s)).replace(/\s+/g, ' ').trim(), wait: (f, a, t = 25000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), live: () => p.evaluate(() => cam.tracks.filter(t => t.readyState === 'live').length), set: o => p.evaluate(x => Object.assign(cam, x), o) }; };
  const shownResult = () => !document.querySelector('#scResult').hidden && !!document.querySelector('#scRoutine, #scNext');
  // 29 Dec 2026: deliberate change. A finished scan opens one finding at a time; Skip goes to the summary these checks read.
  const summary = () => { document.querySelector('[data-sc=skip]')?.click(); };
  try {
    if (on('face')) { const { c, p, tap, open, seen, text, wait, live, set } = await make(); await open('skincheck');
      check('face: one button and the rest behind More', await seen('#scStart') && !(await seen('#scType')) && !(await seen('#scWorry')) && await seen('#scMore > summary'));
      await tap('#scStart'); check('one tap opens the camera full screen', await wait(() => { const r = document.querySelector('#scCam').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }));
      check('views light up on the live picture, one at a time', await wait(() => document.querySelectorAll('#scLiveViews .chip').length === 3 && !document.querySelector('#scLiveViews [data-view=spots]') /* 1 Jan 2027: the dark spots view is hidden (js/skinheld.js) */ && document.querySelectorAll('#scLiveViews .on').length === 1));
      await tap('#scLiveViews [data-view=shine]'); check('a view can be picked while scanning', await p.evaluate(() => document.querySelector('#scLiveViews .on').dataset.view === 'shine'));
      check('it finishes by itself', await wait(shownResult)); check('camera off at the result', await live() === 0);
      check('a finding fits one phone screen: small ring, one row, Next in view', await p.evaluate(() => { scrollTo(0, 0); const r = q => document.querySelector(q).getBoundingClientRect(); return r('#scStory svg').width <= 60 && r('#scStory').height <= 90 && r('#scNext').bottom <= innerHeight - 100; }), await p.evaluate(() => ['#scStory svg', '#scStory', '#scNext'].map(q => JSON.stringify(document.querySelector(q)?.getBoundingClientRect())).join(' ')));
      const story = []; for (let i = 0; i < 4 && await p.$('#scNext'); i++) { story.push(await p.evaluate(() => ({ sign: document.querySelector('#scStory').dataset.area, text: document.querySelector('#scStory').innerText.replace(/\s+/g, ' '), one: document.querySelectorAll('#scStory').length === 1 && !document.querySelector('.sc-area'), pic: document.querySelector('#scCanvas').width > 0, limit: /Worried about a spot/.test(document.querySelector('#scLimit').textContent), save: !!document.querySelector('#scSave') }))); await tap('#scNext'); }
      check('one finding a page, each with the picture, the doctor link and a plain word', story.length >= 2 && story.length <= 3 && new Set(story.map(x => x.sign)).size === story.length && story.every(x => x.one && x.pic && x.limit && !x.save && /(A lot|Some|A little)/.test(x.text) && !/\d/.test(x.text)), JSON.stringify(story));
      check('Next never lands on an action button', await p.evaluate(() => document.activeElement?.id === 'scHead'));
      check('Next on the last finding opens the summary', await seen('#scRoutine') && await seen('#scSave') && !(await p.$('#scNext')) && (await p.$$('.sc-area')).length === story.length);
      const areas = await p.$$eval('.sc-area', x => x.map(e => e.innerText.replace(/\s+/g, ' ')));
      check('two or three areas, each with a ring and a plain word', areas.length >= 2 && areas.length <= 3 && areas.every(a => /(A lot|Some|A little)$/.test(a)) && (await p.$$('.sc-area svg')).length === areas.length, areas.join(' | '));
      check('the shine that was drawn is found', areas.some(a => /^Shine Forehead/.test(a)), areas.join(' | '));
      check('no numbers and no disease names in the result', !/\d/.test(areas.join(' ')) && !/acne|rosacea|melasma|damage/i.test(await text('#scResult')));
      check('nothing saved yet', await p.evaluate(() => !(S.skinCheck?.checks || []).length));
      await tap('#scView [data-view=photo]'); check('views can be changed on the finished picture', await p.evaluate(() => document.querySelector('#scView [data-view=photo]').getAttribute('aria-pressed') === 'true' && document.querySelector('#scCanvas').width > 0));
      await tap('.sc-area'); check('an area opens the drawing, marked as an illustration', await wait(() => /Illustration/.test(document.querySelector('#scLayer .sl-badge')?.textContent || '')) && /Drawing of typical skin, not yours/.test(await text('#scLayer')));
      await tap('#scLayerClose'); check('and closes again', !(await seen('#scLayer')));
      await tap('[data-sc=discard]'); check('Discard keeps nothing', await p.evaluate(() => !(S.skinCheck?.checks || []).length) && await seen('#scStart'));
      await tap('#scStart'); await wait(shownResult); check('a new scan starts at its first finding again', !!(await p.$('#scNext')));
      await tap('#scNext'); check('the finding is what gets read out', await p.evaluate(() => document.activeElement?.id === 'scStory' && /^2 of \d\. \w+, .+: (a lot|some|a little)/.test(document.activeElement.getAttribute('aria-label')))); await tap('[data-sc=prev]'); check('Back returns to the first finding', await p.evaluate(() => /^1 of/.test(document.querySelector('#scStory').getAttribute('aria-label')))); await p.evaluate(summary); await p.evaluate(() => document.querySelector('#scKeepNow').click()); await tap('#scSave'); await wait(() => S.skinCheck.checks.length === 1);
      const kept = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => { r.result.close(); res(q.result); }; }; }));
      check('Save: one scan, the photo only because it was ticked, no picture in the app data', await kept() === 1 && await p.evaluate(() => S.skinCheck.checks[0].photo === true && !JSON.stringify(S).includes('data:image')));
      await tap('#scResult [data-sc=del]'); await wait(() => !S.skinCheck.checks.length); check('Delete: scan and photo both gone', await kept() === 0);
      await tap('#scStart'); await wait(() => !!document.querySelector('#scLiveViews .chip')); await open('skinroutine'); check('leaving mid-scan stops the camera', await live() === 0 && await p.evaluate(() => !document.body.classList.contains('sc-live')));
      await set({ kind: 'deny' }); await open('skincheck'); await tap('#scStart'); check('no camera: says so', await wait(() => /[Cc]amera/.test(document.querySelector('#scResult').textContent)));
      await c.close(); }

    if (on('light')) { const { c, p, tap, open, text, wait, set } = await make(); await open('skincheck');
      for (const [kind, re, name] of [['noface', /face/i, 'no face'], ['dark', /dark/i, 'too dark'], ['green', /coloured/i, 'coloured light'], ['moving', /still|move/i, 'moving']]) {
        await set({ kind, tone: 'medium' }); await tap('#scStart'); const got = await wait(s => new RegExp(s, 'i').test(document.querySelector('#scCamMsg').textContent), re.source, 15000);
        await p.waitForTimeout(1200); check(`${name}: says so, reads nothing and shows no result`, got && await p.evaluate(() => !document.querySelector('#scLiveViews .chip') && document.querySelector('#scResult').hidden), await text('#scCamMsg')); await tap('#scCam [data-sc=stop]'); }
      const got = {}; for (const tone of ['light', 'deep', 'darkest']) { await set({ kind: 'ok', tone }); await tap('#scStart'); if (!(await wait(shownResult, null, 15000))) { got[tone] = 'no result: ' + await text('#scCamMsg'); await tap('#scCam [data-sc=stop]'); continue; }
        if (tone === 'deep') check('what was not read is said on the finding pages too', !(await p.$('#scNext')) || /texture/.test(await text('#scUnread'))); await p.evaluate(summary); got[tone] = await p.evaluate(() => ({ views: [...document.querySelectorAll('#scView [data-view]')].map(b => b.dataset.view).filter(v => !['photo', 'all'].includes(v)).join(), areas: [...document.querySelectorAll('.sc-area')].map(a => a.dataset.area).join(), unread: document.querySelector('#scUnread')?.textContent || '' })); await tap('[data-sc=discard]'); }
      check('light skin: all three views', got.light.views === 'redness,shine,texture', JSON.stringify(got.light));
      check('deep skin: only what can be read there, and it says what was not', got.deep.views && !got.deep.views.includes('texture') && /texture/.test(got.deep.unread), JSON.stringify(got.deep));
      // 1 Jan 2027, deliberate: was "spots are found on light and deep skin alike". The drawn face still has its spots, and nobody is shown them.
      check('the drawn spots are shown to nobody, on any skin', !/spots|tone/.test(JSON.stringify(got)), JSON.stringify(got));
      // The drawn face is not red enough to tick anything by itself, so the tick is checked with a saved scan (made-up numbers, red cheeks, and spots that must stay hidden).
      await p.evaluate(async () => { const z = { scores: { redness: 80, tone: 90, spots: 90, shine: 10, texture: 10, breakouts: 0, pores: 0 }, counts: { breakouts: 0, pores: 0 }, grain: 0.2 };
        S.skinCheck = { checks: [{ id: 'r1', at: Date.now() - 6e4, light: { L: 60, side: 2, warm: 0 }, lightOk: true, v: 99, zones: Object.fromEntries(['forehead', 'nose', 'cheekL', 'cheekR', 'chin'].map(k => [k, z])) }], worries: {} }; await open_('skinroutine'); });
      check('what the scan saw is ticked ready, for the member to confirm', await p.evaluate(() => !!document.querySelector('#srQs [data-srq="concerns|redness"].on') && !document.querySelector('#srQs [data-srq="concerns|pigment"].on')));
      check('the deepest skin gets an honest result or a clear reason, never a made-up view', typeof got.darkest === 'string' ? /light|dark/i.test(got.darkest) : !/texture|redness/.test(got.darkest.views), JSON.stringify(got.darkest));
      await c.close(); }

    if (on('routine')) { const { c, p, tap, open, seen, text, wait } = await make(); await open('skincheck'); await tap('#scStart'); await wait(shownResult); await p.evaluate(summary); await tap('#scRoutine'); await wait(() => document.querySelector('#skinroutine.on #srSave'));
      check('My routine works from a scan that was not saved', await p.evaluate(() => !(S.skinCheck?.checks || []).length));
      check('dark marks are never ticked from a scan', await p.evaluate(() => !!document.querySelector('#srQs [data-srq="concerns|pigment"]') && !document.querySelector('#srQs [data-srq="concerns|pigment"].on')));
      for (const a of ['type|oily', 'sensitive|no', 'preg|no', 'rx|none']) await tap(`[data-srq="${a}"]`); await tap('#srSave'); await wait(() => !document.querySelector('#srPlan').hidden);
      const half = x => tap(`[data-sr=part][data-part=${x}]`); await half('am'); // 29 Dec 2026: one half of the day at a time
      const steps = await p.evaluate(() => ['srAmToday', 'srPmToday'].map(i => [...document.querySelectorAll(`#${i} label`)].map(l => l.innerText.trim())));
      check('morning and evening, two to five short steps each (two on a rest night), sunscreen last in the morning', steps.every(s => s.length >= 2 && s.length <= 5) && /sunscreen/i.test(steps[0].at(-1)), JSON.stringify(steps));
      check('one step is large at a time', await p.evaluate(() => ['srAmToday', 'srPmToday'].every(i => document.querySelectorAll(`#${i} label.now`).length === 1 && document.querySelector(`#${i} label`).classList.contains('now'))));
      await tap('#srAmToday input'); check('the ticked step shrinks and the next one takes its place', await p.evaluate(() => { const l = [...document.querySelectorAll('#srAmToday label')]; return l[0].classList.contains('done') && l[1].classList.contains('now') && document.activeElement === l[1].querySelector('input') && l[0].getBoundingClientRect().width < l[1].getBoundingClientRect().width; })); check('a tick is kept and counted', /^1 of/.test(await text('[data-srcount=am]')) && await p.evaluate(() => Object.values(S.skin.done)[0].am.length === 1));
      await tap('[data-sr=all][data-part=am]'); check('All done ticks the whole morning and nothing in the evening', await p.evaluate(() => { const d = Object.values(S.skin.done)[0], n = document.querySelectorAll('#srAmToday label').length; return d.am.length === n && !d.pm.length && !document.querySelector('#srAmToday .now, [data-sr=all][data-part=am]'); }));
      await tap('#srAmToday input'); check('a mistaken tick can be undone', await p.evaluate(() => Object.values(S.skin.done)[0].am.length === document.querySelectorAll('#srAmToday label').length - 1 && document.querySelectorAll('#srAmToday label.now input:not(:checked)').length === 1)) /* 29 Dec 2026: done steps sit first, so the one unticked is the large one, not the first */;
      await p.evaluate(async () => { const r = S.beauty.skin.routine.answers; window.keep = JSON.stringify(r); r.rx = ['retinoid']; r.preg = 'pregnant'; S.skin.done = {}; await open_('skinroutine'); });
      const rx = () => p.evaluate(() => { const i = document.querySelector('#srPmToday [data-own]'), d = Object.values(S.skin.done)[0]?.pm || []; return { there: !!i, now: !!i?.closest('.now'), ticked: !!i?.checked, line: i?.closest('label').innerText || '', logged: d.some(x => /prescri/i.test(x)), n: d.length }; });
      await half('pm'); const rx0 = await rx(); await tap('[data-sr=all][data-part=pm]'); const rx1 = await rx();
      check('pregnant with a prescription: its caution is on the step, and it is never prompted or ticked in bulk', rx0.there && !rx0.now && /prescriber/.test(rx0.line) && rx1.n > 0 && !rx1.ticked && !rx1.logged && !rx1.now, JSON.stringify([rx0, rx1]));
      await p.evaluate(() => { S.skin.done = {}; }); await half('pm'); await p.evaluate(() => { document.querySelector('#srPlan').dataset.day = '2026-01-02'; }); await tap('[data-sr=all][data-part=pm]'); check('left open past midnight: ticks go to the day on screen', await p.evaluate(() => Object.keys(S.skin.done).filter(k => S.skin.done[k].pm.length).join() === '2026-01-02'));
      await p.evaluate(async () => { S.beauty.skin.routine.answers = JSON.parse(keep); S.skin.done = {}; await open_('skinroutine'); });
      check('everything else is behind More', !(await seen('#srMine')) && !(await seen('#srIngr')) && await seen('#srDoctorFold'));
      await p.evaluate(() => { document.querySelector('#srMore').open = true; }); await tap('[data-sr=edit]'); await tap('[data-srq="preg|pregnant"]'); await tap('#srSave'); await wait(() => /left out/.test(document.querySelector('#srPlan').textContent));
      const preg = await text('#srPlan'); check('pregnant: no retinoid, and the reason is on the first screen', /Retinoids are left out/.test(preg) && !/Retinoid (serum|cream)|Retinol/.test(await text('#srPmToday')), preg);
      await p.evaluate(async () => { S.profile.age = 15; S.profile.ageBand = 'under18'; delete S.beauty.skin.routine.answers.preg; S.beauty.skin.routine.answers.preg = 'no'; await open_('skinroutine'); });
      check('under 18: no retinoid or strong acid', /under-18s/.test(await text('#srPlan')) && !/[Rr]etino|acid/.test(await text('#srPmToday')), await text('#srPlan'));
      await p.evaluate(async () => { S.ownerUid = 'two'; await open_('skinroutine'); }); check('another person on this phone never gets this scan', await p.evaluate(async () => (await import('/js/skinscan.js')).heldScan(S) === null));
      await c.close(); }

    if (on('scalp')) { const { c, p, tap, open, seen, text, wait, live, set } = await make(); await open('scalp');
      check('scalp: one button, who holds the phone, the rest behind More', await seen('#spStart') && await seen('[data-spwho=helper]') && !(await seen('#spCapture')));
      await set({ kind: 'dark' }); await tap('#spStart'); await wait(() => !document.querySelector('#slAsk').hidden); check('asks one thing once: is hair darker than scalp', /darker than your scalp/.test(await text('#slAsk'))); await tap('#slAsk [data-v=darker]');
      check('too dark: said out loud', await wait(() => said.includes('Too dark. Find more light.'), null, 12000)); await tap('#slCam [data-sl=close]'); check('close: camera off, nothing kept', await live() === 0 && await p.evaluate(() => !S.beauty.hair.scalp.scans.length && document.querySelector('#spFound').hidden));
      await set({ kind: 'ok' }); await p.evaluate(() => { said.length = 0; }); await tap('[data-spwho=helper]'); await tap('#spStart'); check('the question is not asked twice', await wait(() => /their hairline/.test(document.querySelector('#slSay').textContent)));
      check('all five places by voice, then the result', await wait(() => !!document.querySelector('#slViews'), null, 55000)); const said = await p.evaluate(() => window.said.join(' | '));
      check('helper words were spoken for each place', ['their hairline', 'middle parting', 'the crown', 'their left temple', 'Their right temple'].every(x => said.includes(x)), said);
      check('camera off at the result', await live() === 0); check('result: own picture with the outline, and the specks that were drawn', await p.evaluate(() => document.querySelector('#slPic').width > 0 && !!document.querySelector('[data-sl=outline]') && !!document.querySelector('#slAreas [data-id=specks]')));
      const t = await text('#spFound'); check('result: no density, no count, no grade, and says so', !/\d|density|thinning|regrow|bald(?! patch)/i.test(t) && /cannot count hairs/.test(t), t);
      await p.evaluate(() => document.querySelector('[data-spliveflag=patches]').click()); check('warning sign: the doctor line shows at once', /Bald patches or spots/.test(await text('#spLiveDoctor')) && !/^$/.test(await text('#spLiveDoctor')));
      check('hair routine: wash day and every day, ticks, no flake shampoo from a picture', /Wash day/.test(await text('#spCare')) && /Every day/.test(await text('#spCare')) && !/Shampoo for flakes/.test(await text('#spCare')));
      await p.evaluate(() => document.querySelector('[data-spdone]').click()); check('a tick is kept', await p.evaluate(() => Object.values(S.beauty.hair.scalp.done)[0].length === 1));
      await tap('#slAreas [data-id=parting]'); check('the hair root drawing is marked as an illustration', await wait(() => /Illustration/.test(document.querySelector('#slLayer .sl-badge')?.textContent || '')) && /not yours/.test(await text('#slLayer'))); await tap('[data-sl=layerClose]');
      await tap('#spLiveSave'); check('Save: every picture kept as its own view', await wait(() => S.beauty.hair.scalp.scans.length >= 4) && await p.evaluate(() => S.beauty.hair.scalp.scans.every(x => x.method === 'live')));
      await p.evaluate(() => { document.querySelector('#spMore').open = true; }); await tap('[data-spwipe]'); await wait(() => !S.beauty.hair.scalp.scans.length);
      check('delete: scans and pictures gone', await p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_scalp', 1); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => res(q.result === 0); }; })));
      await p.evaluate(async () => { S.profile.age = 16; S.profile.ageBand = 'under18'; await open_('scalp'); }); check('under 18: no scalp scanner', !(await seen('#spStart')) && /for adults/.test(await text('#spOff')));
      await c.close(); }
    check('nothing was sent anywhere', !out.length, out.join(' ')); check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran to the end', false, e.message); } finally { await b.close(); }
  console.log(`live-scanners-ui: ${n - fails} of ${n} passed`); process.exit(fails ? 1 : 0);
})();
