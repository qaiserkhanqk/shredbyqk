// The backup file: locked with a password (WebCrypto), opened again, and refused when it should be.
// Build 2, backend, 23 Dec 2026. All data is made up. Run: node tests/backup-file.test.mjs
import { pack, unpack, peek, clean, summary, passwordProblem, toB64, fromB64, ITER, MIN_ITER, WARNING, VERSION } from '../js/backup-file.js';
import { encode, decode, PHOTO_DBS } from '../js/backup-photos.js';
import { STORES } from '../js/owner.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra); } };
const code = async f => { try { await f(); return null; } catch (e) { return e.code || `threw without a code: ${e.message}`; } };
const FAST = 100000; // the lowest count a file may carry: keeps this test quick; one case below uses the real count

const state = () => ({
  profile: { name: 'Test Person', sex: 'female', heightCm: 165, weeklyGoal: 4 }, ownerUid: 'client-a',
  sessions: [{ at: 1766400000000, ex: 'squat', reps: 5, kg: 40, note: 'MARK-SET' }, { at: 1766486400000, ex: 'row', reps: 8, kg: 30, demo: true }],
  scans: [], checkins: [], plan: { days: [1, 3], time: '', place: '' },
  food: { log: [{ at: 1766400000000, name: 'dal', kcal: 300 }] }, readiness: [{ at: 1766400000000, sleep: 3 }],
  longevity: { bloods: [{ at: 1766000000000, m: { ferritin: 18 }, note: 'MARK-BLOOD' }] },
  cloud: { session: { access_token: 'MARK-TOKEN', refresh_token: 'MARK-REFRESH' }, coach: 'QK' },
  otherRecords: { pulseLogs: '[{"bpm":61}]' },
});

// ---- 1. unlocked: the same plain JSON as before, plus a note of when it was made
{
  const text = await pack(state(), { meta: { at: 1766500000000, build: 'v312' } });
  const o = JSON.parse(text);
  ok('unlocked file is plain JSON with the sessions at the top level (older app versions can still read it)', Array.isArray(o.sessions) && o.sessions.length === 2);
  ok('unlocked file says when it was made', o.backupMeta?.at === 1766500000000 && o.backupMeta.v === VERSION);
  const p = peek(text);
  ok('peek: not locked', p.locked === false && p.meta.at === 1766500000000);
  const got = await unpack(text);
  ok('unpack: state comes back', got.data.state.sessions[0].note === 'MARK-SET' && got.locked === false);
  ok('unpack: the file\'s own keys are not state', !('backupMeta' in got.data.state) && !('otherRecords' in got.data.state) && !('photos' in got.data.state));
  ok('unpack: records kept outside the state come back separately', got.data.other?.pulseLogs === '[{"bpm":61}]');
  ok('unpack: sign-in tokens are never restored, the rest of cloud is kept', got.data.state.cloud?.coach === 'QK' && !('session' in got.data.state.cloud) && !JSON.stringify(got.data).includes('MARK-TOKEN'));
}

// ---- 2. locked: nothing readable in the file, opens only with the password
{
  const text = await pack(state(), { password: 'correct horse 9', iter: FAST, meta: { at: 1766500000000, build: 'v312' } });
  const o = JSON.parse(text);
  ok('locked file is JSON with a header', o.shredBackup === 2 && o.locked === true && o.kdf.name === 'PBKDF2' && o.kdf.hash === 'SHA-256' && o.cipher.name === 'AES-GCM');
  ok('no personal text is readable in the locked file', !/MARK-SET|MARK-BLOOD|MARK-TOKEN|Test Person|ferritin|squat|pulseLogs|client-a/.test(text));
  ok('the password is not in the file', !text.includes('correct horse 9'));
  ok('salt is 16 bytes, iv is 12 bytes', fromB64(o.kdf.salt).length === 16 && fromB64(o.cipher.iv).length === 12);
  const p = peek(text);
  ok('peek: locked, with the date readable', p.locked === true && p.meta.at === 1766500000000 && p.meta.build === 'v312');
  ok('no password: asked for one', await code(() => unpack(text)) === 'need-password');
  ok('wrong password: refused', await code(() => unpack(text, { password: 'correct horse 8' })) === 'wrong-password');
  ok('password differing only in case: refused', await code(() => unpack(text, { password: 'Correct horse 9' })) === 'wrong-password');
  const got = await unpack(text, { password: 'correct horse 9' });
  ok('right password: every record comes back', got.locked && got.data.state.sessions[0].note === 'MARK-SET' && got.data.state.longevity.bloods[0].note === 'MARK-BLOOD' && got.data.other.pulseLogs === '[{"bpm":61}]');
  ok('right password: tokens still left out', !JSON.stringify(got.data).includes('MARK-TOKEN'));
  // two files of the same data never look alike (fresh salt and iv each time)
  const again = JSON.parse(await pack(state(), { password: 'correct horse 9', iter: FAST }));
  ok('a second file has a different salt, iv and body', again.kdf.salt !== o.kdf.salt && again.cipher.iv !== o.cipher.iv && again.data !== o.data);

  // tampering: any change to the body or the header makes it fail to open
  const flip = s => (s[10] === 'A' ? s.slice(0, 10) + 'B' + s.slice(11) : s.slice(0, 10) + 'A' + s.slice(11));
  ok('changed body: refused', await code(() => unpack(JSON.stringify({ ...o, data: flip(o.data) }), { password: 'correct horse 9' })) === 'wrong-password');
  ok('changed date in the header: refused', await code(() => unpack(JSON.stringify({ ...o, meta: { ...o.meta, at: 1 } }), { password: 'correct horse 9' })) === 'wrong-password');
  ok('changed salt: refused', await code(() => unpack(JSON.stringify({ ...o, kdf: { ...o.kdf, salt: toB64(new Uint8Array(16)) } }), { password: 'correct horse 9' })) === 'wrong-password');
  ok('a file asking for a weak key (few iterations) is refused before any work', await code(() => unpack(JSON.stringify({ ...o, kdf: { ...o.kdf, iter: 1000 } }), { password: 'correct horse 9' })) === 'damaged');
  ok('a file asking for an absurd count is refused (it would hang the phone)', await code(() => unpack(JSON.stringify({ ...o, kdf: { ...o.kdf, iter: 5e9 } }), { password: 'x'.repeat(8) })) === 'damaged');
  ok('truncated body: refused, never half-read', await code(() => unpack(JSON.stringify({ ...o, data: o.data.slice(0, 40) }), { password: 'correct horse 9' })) === 'wrong-password');
  ok('body that is not base64: damaged', await code(() => unpack(JSON.stringify({ ...o, data: '<script>' }), { password: 'correct horse 9' })) === 'damaged');
  ok('another cipher name is refused', await code(() => unpack(JSON.stringify({ ...o, cipher: { ...o.cipher, name: 'AES-CBC' } }), { password: 'correct horse 9' })) === 'damaged');
  ok('a newer file version says to update the app', await code(() => unpack(JSON.stringify({ ...o, shredBackup: 3 }), { password: 'correct horse 9' })) === 'newer');
}

// ---- 3. the real iteration count, once, and non-Latin passwords
{
  ok('default is 600,000 rounds, floor 100,000', ITER === 600000 && MIN_ITER === 100000);
  const t0 = Date.now(), text = await pack(state(), { password: 'پاس ورڈ ١٢٣٤٥' }), ms = Date.now() - t0;
  ok('default file carries the real count', JSON.parse(text).kdf.iter === 600000);
  ok('a password in Urdu script opens its own file', (await unpack(text, { password: 'پاس ورڈ ١٢٣٤٥' })).data.state.sessions.length === 2, `${ms} ms to lock`);
  // the same characters typed in a different Unicode form still open it (NFKC)
  const t2 = await pack(state(), { password: 'caf\u00e9-1234', iter: FAST });
  ok('composed and decomposed accents are the same password', (await unpack(t2, { password: 'cafe\u0301-1234' })).locked === true);
}

// ---- 4. passwords
{
  ok('short password refused', passwordProblem('1234567') !== null && await code(() => pack(state(), { password: 'short' })) === 'weak-password');
  ok('8 characters accepted', passwordProblem('12345678') === null);
  ok('two different entries refused', /not the same/.test(passwordProblem('12345678', '12345679')));
  ok('the warning says a lost password cannot be recovered', /no way to recover/i.test(WARNING) && /nobody can open/i.test(WARNING));
}

// ---- 5. what restore refuses or cleans
{
  ok('not JSON', await code(() => unpack('hello')) === 'not-backup');
  ok('empty', await code(() => unpack('')) === 'not-backup');
  ok('a list', await code(() => unpack('[1,2]')) === 'not-backup');
  ok('an object without sessions', await code(() => unpack('{"profile":{}}')) === 'not-backup');
  ok('sessions not a list', await code(() => unpack('{"sessions":"x"}')) === 'not-backup');
  const polluted = '{"sessions":[],"__proto__":{"polluted":"yes"},"profile":{"__proto__":{"polluted":"yes"},"name":"x"}}';
  const got = await unpack(polluted);
  ok('"__proto__" keys are dropped at every depth', ({}).polluted === undefined && got.data.state.profile.polluted === undefined && !Object.prototype.hasOwnProperty.call(got.data.state, '__proto__'));
  ok('store bookkeeping is not restored', !('_rev' in clean({ sessions: [], _rev: 'x', _parent: 'y' }).state));
  ok('cloud of the wrong kind is dropped', !('cloud' in clean({ sessions: [], cloud: 'token' }).state));
  ok('otherRecords of the wrong kind is ignored', clean({ sessions: [], otherRecords: [1] }).other === null);
  const big = { sessions: [], blob: 'x'.repeat(61e6) };
  ok('an app state over the size cap is refused', (() => { try { clean(big); return false; } catch (e) { return e.code === 'too-big'; } })());
  const s = summary({ sessions: [{ at: 5, ex: 'a' }, null, 'x', { at: 9, demo: true }], food: { log: [1, 2] }, readiness: 'bad' });
  ok('summary never throws on odd records and skips demo sets', s.sets === 1 && s.meals === 2 && s.checkins === 0 && s.last === 5);
}

// ---- 6. photo values survive the trip through JSON
{
  const bytes = new Uint8Array(70000).map((_, i) => (i * 7) % 256);
  const v = { at: new Date(1766400000000), blob: new Blob([bytes], { type: 'image/jpeg' }), thumb: bytes.slice(0, 9), buf: bytes.slice(0, 5).buffer, list: [1, 'two', null, { deep: true }], $odd: 'key starting with a dollar', n: 1.5 };
  const j = JSON.parse(JSON.stringify(await encode(v))), back = decode(j);
  const bb = new Uint8Array(await back.blob.arrayBuffer());
  ok('a Blob keeps its bytes and type', back.blob instanceof Blob && back.blob.type === 'image/jpeg' && bb.length === 70000 && bb.every((x, i) => x === bytes[i]));
  ok('a date, raw bytes and a typed array come back as they were', back.at instanceof Date && back.at.getTime() === 1766400000000 && back.thumb instanceof Uint8Array && back.thumb[8] === bytes[8] && back.buf instanceof ArrayBuffer && back.buf.byteLength === 5);
  ok('plain values and odd keys come back', back.list[1] === 'two' && back.list[3].deep === true && back.$odd === 'key starting with a dollar' && back.n === 1.5);
  ok('photo databases are a subset of the owner inventory, without the gene note', PHOTO_DBS.every(n => STORES['personal-db'].includes(n)) && !PHOTO_DBS.includes('shred_genes') && !PHOTO_DBS.some(n => /cycle/.test(n)));
}

// ---- 7. the screen says what the code does
{
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ui = fs.readFileSync(new URL('../js/backup-ui.js', import.meta.url), 'utf8'), app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('Settings offers the lock, and says an unlocked file can be read by anyone', /id="bkLock"/.test(html) && /Not locked: anyone who opens the file can read it/.test(html));
  ok('photos can only be ticked inside the password box', /id="bkPwBox" hidden>[\s\S]*id="bkPhotos"[\s\S]*?<\/div>/.test(html));
  ok('restore asks before it writes: store.save only runs from the Restore button', ui.indexOf('ctx.store.save') > ui.indexOf("$('#bkDoRestore').onclick") && (ui.match(/ctx\.store\.save/g) || []).length === 1);
  ok('a backup of another account is refused while this phone holds data', /belongs to a different account/.test(ui));
  ok('app.js no longer restores a file without the checks', !/store\.save\(data, \{ replace: true \}\)/.test(app));
}

console.log(fail ? `backup-file: ${fail} FAILED, ${pass} passed` : `backup-file: all ${pass} pass`);
process.exit(fail ? 1 : 0);
