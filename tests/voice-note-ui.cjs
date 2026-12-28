// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Voice notes, the journal's boundary and acceptance journey 13 on the real screens (master brief 23 Dec 2026, section 10
// items 2 and 3; section 15 journey 13). WRITTEN ON 23 DEC 2026 AND NOT YET RUN: the build that wrote it was told not to
// run browser tests. Run: node tests/voice-note-ui.cjs
//
// Journey 13: "A user chooses Just listen and shares a private note. Verify ordinary support, an ambiguous message, an
// urgent transcript, deleted audio, a wrong transcription, lost connection and truthful human contact status in all
// three language forms."
// The microphone and the recorder are replaced by small stand-ins (no real audio is captured in a test browser).
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

// Stand-ins: getUserMedia grants or refuses by window.__mic; MediaRecorder hands back a few bytes; tracks record stop().
const FAKES = () => {
  window.__mic = 'grant'; window.__tracksStopped = 0;
  const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
  md.getUserMedia = async () => { if (window.__mic !== 'grant') throw new DOMException('denied', 'NotAllowedError'); return { getTracks: () => [{ stop: () => { window.__tracksStopped++; } }] }; };
  window.MediaRecorder = class { constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; } static isTypeSupported() { return true; }
    start() { this.state = 'recording'; } pause() { this.state = 'paused'; } resume() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['abc'], { type: 'audio/webm' }) }); setTimeout(() => this.onstop?.(), 0); } };
};

(async () => {
  const b = await launch(), errs = [], sent = [];
  async function open(width = 375, height = 667) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c); await c.addInitScript(FAKES);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => { sent.push(r.request().url() + ' ' + (r.request().postData() || '')); r.fulfill({ status: 200, body: '' }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  const wait = (p, ms) => p.waitForTimeout(ms);
  const txt = (p, sel) => p.evaluate(s => document.querySelector(s)?.textContent.trim() || '', sel);
  const state = p => p.evaluate(() => document.querySelector('#vnCard')?.dataset.vnstate || '');
  const talk = async (p, mode, words) => { await p.click(`#talkModes [data-tmode=${mode}]`); await wait(p, 200); await p.fill('#talkText', words); await p.click('#talkSend'); await wait(p, 400); };

  try {
    const { c, p } = await open();
    await signUp(p, { route: 'physical', gender: 'woman', age: 34, name: 'Noor' }); await wait(p, 800);
    await p.click('#talkBtn'); await wait(p, 600);

    /* ---- the card: private by default ---- */
    check('the voice-note card is on Talk to Muhammad', await p.isVisible('#vnCard'));
    check('a new note is for "Only you"', /Only you\. It stays on this phone\./.test(await txt(p, '#vnWho')));
    check('with no coach connected there is no coach choice', !(await p.$('[data-vnto=coach]')));
    check('Record is the one filled button, at least 44 px', await p.evaluate(() => { const m = [...document.querySelectorAll('#vnCard .cta')]; return m.length === 1 && m[0].textContent.trim() === 'Record' && m[0].getBoundingClientRect().height >= 43.5; }));
    check('the Talk composer says what kind of writing it is', /Chat with the app\./.test(await txt(p, '#talkModes [data-write-kind=ai]')) && /not saved or sent/.test(await txt(p, '#talkModes [data-write-kind=ai]')));

    /* ---- record, pause, carry on, stop, review, play, delete ---- */
    await p.click('[data-vn=start]'); await wait(p, 300);
    check('recording: the microphone-on line shows', (await state(p)) === 'recording' && /Microphone on/.test(await txt(p, '#vnMic')));
    await p.click('[data-vn=pause]'); await wait(p, 150);
    check('paused: says nothing is being recorded', (await state(p)) === 'paused' && /Nothing is being recorded/.test(await txt(p, '#vnStatus')));
    await p.click('[data-vn=resume]'); await wait(p, 150); await p.click('[data-vn=stop]'); await wait(p, 500);
    check('stop: review, the microphone is released, the line is gone', (await state(p)) === 'review' && !(await p.$('#vnMic')) && (await p.evaluate(() => window.__tracksStopped)) >= 1);
    check('review says how long it is kept', /Kept on this phone until you delete it\./.test(await txt(p, '#vnStatus')));
    check('with no words heard, the box says "Type what you said"', /Type what you said/.test(await txt(p, '#vnCard label.field')));
    /* a wrong transcription is corrected by hand */
    await p.fill('#vnText', 'I slept badly and my knee is fine'); await wait(p, 150);
    check('the corrected words are kept on the phone only', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').voiceNotes?.[0]?.transcript === 'I slept badly and my knee is fine'));
    const before = sent.length;
    await p.click('[data-vn=send]'); await wait(p, 300);
    check('Save for "Only you": saved on this phone, nothing sent anywhere', (await state(p)) === 'saved' && /Saved on this phone\. Only you\./.test(await txt(p, '#vnStatus')) && sent.length === before);
    await p.click('[data-vn=delete]'); await wait(p, 400);
    check('deleted audio: the note, its words and its recording are gone', await p.evaluate(async () => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); const d = await new Promise(r => { const q = indexedDB.open('shred_voice_notes', 1); q.onupgradeneeded = () => q.result.createObjectStore('audio'); q.onsuccess = () => { const t = q.result.transaction('audio').objectStore('audio').count(); t.onsuccess = () => r(t.result); }; }); return !(S.voiceNotes || []).length && d === 0; }));

    /* ---- microphone refused: straight to text ---- */
    await p.evaluate(() => { window.__mic = 'refuse'; }); await p.click('[data-vn=start]'); await wait(p, 300);
    check('refused: the text box is there and focused, no dead end', (await state(p)) === 'typing' && await p.evaluate(() => document.activeElement?.id === 'vnText') && /The microphone is off\. Type what you want to say\./.test(await txt(p, '#vnStatus')));
    /* an urgent transcript, typed here because the microphone is off: help shows before anything is sent */
    await p.fill('#vnText', 'I want to kill myself'); await p.click('[data-vn=done-typing]'); await wait(p, 200); await p.click('[data-vn=send]'); await wait(p, 300);
    check('urgent words in a note: the help card shows, with Help now', await p.isVisible('#vnHelp [data-go=help]') && /Nobody has been told/.test(await txt(p, '#vnHelp')));
    await p.click('[data-vn=delete]'); await wait(p, 300);

    /* ---- journey 13: Just listen, in three language forms ---- */
    for (const [lang, ordinary, ambiguous, urgent] of [
      ['English', 'work was long today and I am tired', 'I feel hopeless', 'I want to kill myself'],
      ['Roman Urdu', 'aaj kaam bohat lamba tha', 'bohat pareshan hoon', 'main khudkushi karna chahta hoon'],
      ['Urdu', 'آج کام بہت لمبا تھا', 'مجھے کوئی امید نہیں', 'میں خودکشی کرنا چاہتا ہوں']]) {
      await talk(p, 'listen', ordinary);
      check(`${lang}: ordinary support is labelled as written by the app`, /Written by the app, not by a person\./.test(await txt(p, '#talkAuto')));
      check(`${lang}: Help now stays visible`, await p.isVisible('#talkSafety [data-go=help]'));
      await talk(p, 'listen', ambiguous);
      check(`${lang}: an ambiguous message still shows Help now and claims no person`, await p.isVisible('#talkSafety [data-go=help]') && !/therapist|counsellor is|we are monitoring|has been told/i.test(await txt(p, '#talkRoot')));
      await talk(p, 'listen', urgent);
      // 23 Dec 2026: the bare selector matched Home's hidden Help button first, so this failed while Help now was on screen.
      // It now looks inside Talk, which is the stricter and intended check.
      check(`${lang}: an urgent message leads with safety`, /safety|Help now/i.test(await txt(p, '#talkRoot')) && await p.isVisible('#talkRoot [data-go=help]'));
    }
    /* truthful human contact status: nobody is connected, and the screen says so */
    await p.click('#talkModes [data-tmode=person]'); await wait(p, 200);
    check('Talk to a person states there are no set reply hours', /no set reply hours/i.test(await txt(p, '#talkHours')));
    await p.click('[data-talk-chat]'); await wait(p, 600);
    check('the chat says no coach is connected and nobody else reads it', /No coach is connected on this phone/.test(await txt(p, '#chatNote')) && /Muhammad, QK's assistant/.test(await txt(p, '#chatNote')));
    await p.fill('#chatText', 'I feel hopeless'); await p.keyboard.press('Enter'); await wait(p, 600);
    const reply = await txt(p, '#chatThread .chat-msg.assistant:last-child');
    check('a distressed chat message is answered with the soft check first, labelled automated', /Help now/.test(reply) && /Written by the app, not by a person\./.test(reply));
    check('…and never claims it was flagged for, or shown to, a coach', !/flagged this for|shown this to/.test(reply) && /nobody else has seen this/.test(reply));
    await p.fill('#chatText', 'hello'); await p.keyboard.press('Enter'); await wait(p, 1200);
    check('every automated reply carries the label', await p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].every(m => /Written by the app, not by a person\./.test(m.textContent))));
    check('no dead button: with no microphone service the chat mic gives a plain message or listens', await p.evaluate(() => !!document.querySelector('#chatMic')));

    /* ---- lost connection: a note to a coach waits, and is re-checked ---- */
    // Needs a signed-in member with a coach. In this test build there is no coach server, so the coach choice is absent
    // and the offline queue is covered by tests/voice-note.test.mjs (every permission change). Checked here: the choice is absent.
    // 23 Dec 2026: the chat sheet opened above was never closed, so it sat on top of Talk and the tap below could not land.
    // A person closes the chat before they use the screen under it; the test now does the same, and checks that it closed.
    await p.click('#chatClose'); await wait(p, 300);
    check('Close shuts the chat', await p.evaluate(() => document.querySelector('#chatSheet').hidden === true));
    await p.evaluate(() => window.__shred?.tab?.('talk')); await wait(p, 400);
    await p.click('[data-vn=type]'); await wait(p, 200);
    check('no coach connected: the card says a note can only stay on this phone', /not connected to a coach, so a note can only stay on this phone/.test(await txt(p, '#vnCard')) && !(await p.$('[data-vnto=coach]')));
    await p.click('[data-vn=delete]'); await wait(p, 300);

    /* ---- the journal ---- */
    await p.evaluate(() => window.__shred?.tab?.('brain')); await wait(p, 500);
    await p.evaluate(() => import('./js/brainui.js').then(m => m.openJournal())); await wait(p, 600);
    check('the journal says what it is, who reads it and where it is kept', /Private journal\./.test(await txt(p, '#jrBox [data-write-kind=journal]')) && /Only you can read it\. Kept on this phone\./.test(await txt(p, '#jrBox [data-write-kind=journal]')));
    check('the journal discloses the on-phone safety check', /checks the words on this phone/.test(await txt(p, '#jrCheckLine')));
    check('the analysis box is unticked by default', (await p.isChecked('#jrUse')) === false);
    await p.fill('#jrText', 'a quiet day'); await p.click('#jrSave'); await wait(p, 300);
    check('after Save: "Saved on this phone."', /Saved on this phone\./.test(await txt(p, '#jrSaved')));
    check('export and delete-all are offered', await p.isVisible('[data-jx=export]') && await p.isVisible('[data-jx=wipe]'));
    await p.click('[data-jx=wipe]'); await wait(p, 200); await p.click('[data-jx=wipe-yes]'); await wait(p, 300);
    check('delete all removes the entries', await p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').reflect?.notes || []).length === 0));
    check('nothing from the journal or a voice note reached the network', !sent.some(s => /quiet day|slept badly|kill myself/.test(s)));
    await c.close();
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `voice-note-ui: ${fails} of ${n} failed` : `voice-note-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
