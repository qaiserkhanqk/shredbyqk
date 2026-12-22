// The coach's desk (js/coach-notes.js, five-star roadmap Coaching, 22 Dec 2026): private notes and tags per client,
// one record per coach account, a backup file. Synthetic clients only.
// Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/coach-notes.test.mjs
import * as N from '../js/coach-notes.js';
import fs from 'fs';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${typeof got === 'string' ? got : JSON.stringify(got)}`.slice(0, 500)}`); };
const now = new Date(2026, 11, 22, 10, 0).getTime(), H = 36e5;

let d = N.blankDesk();
ok('a blank desk has every shelf', JSON.stringify(Object.keys(d)) === JSON.stringify(['notes', 'tags', 'templates', 'reviews', 'done']) && Array.isArray(d.templates.messages));

// ---- notes ----
const n1 = N.addNote(d, 'd1', '  Prefers mornings.\n\n\n\nTravels to Lahore   most months.  ', now);
ok('a note is saved trimmed, keeping its line breaks', n1 && n1.text === 'Prefers mornings.\n\nTravels to Lahore   most months.' && n1.at === new Date(now).toISOString() && typeof n1.id === 'string', n1);
ok('an empty note or a bad client id saves nothing', N.addNote(d, 'd1', '   ') === null && N.addNote(d, '../x', 'hi') === null && N.addNote(d, '', 'hi') === null && N.noteCount(d, 'd1') === 1);
const n2 = N.addNote(d, 'd1', 'Knee flared after the long run', now + H), n3 = N.addNote(d, 'd1', 'Wedding on 3 Jan', now + 2 * H);
ok('ids are different even in the same millisecond', new Set([N.addNote(N.blankDesk(), 'a', 'x', 5).id, N.addNote(N.blankDesk(), 'a', 'y', 5).id]).size === 2);
ok('newest first', N.notesFor(d, 'd1').map(n => n.id).join() === [n3.id, n2.id, n1.id].join());
N.togglePin(d, 'd1', n1.id);
ok('a pinned note leads, and unpinning puts it back', N.notesFor(d, 'd1')[0].id === n1.id && (N.togglePin(d, 'd1', n1.id), N.notesFor(d, 'd1')[0].id === n3.id));
const e = N.editNote(d, 'd1', n2.id, 'Knee flared after the long run; eased by Friday', now + 3 * H);
ok('editing changes the text and records when', e.text.endsWith('Friday') && e.edited === new Date(now + 3 * H).toISOString() && e.at === new Date(now + H).toISOString());
ok('…editing to the same text or to nothing changes nothing', N.editNote(d, 'd1', n3.id, 'Wedding on 3 Jan', now + 9 * H).edited === undefined && N.editNote(d, 'd1', n3.id, '  ') === null && N.editNote(d, 'd1', 'nope', 'x') === null);
ok('a note is cut at the limit', N.addNote(N.blankDesk(), 'a', 'x'.repeat(5000), now).text.length === N.LIMITS.note);
const full = N.blankDesk(); for (let i = 0; i < N.LIMITS.perClient; i++) N.addNote(full, 'a', `note ${i}`, now + i);
ok(`a client holds at most ${N.LIMITS.perClient} notes`, N.addNote(full, 'a', 'one more', now) === null && N.noteCount(full, 'a') === N.LIMITS.perClient);
ok('deleting removes only that note; the last one removes the client entry', N.deleteNote(d, 'd1', n3.id) && N.noteCount(d, 'd1') === 2 && !N.deleteNote(d, 'd1', n3.id) && (() => { const x = N.blankDesk(), n = N.addNote(x, 'a', 'x', now); N.deleteNote(x, 'a', n.id); return !('a' in x.notes); })());
N.addNote(d, 'd2', 'Race on 14 Feb. KNEE taped for runs.', now + 4 * H);
ok('search finds text in any client, case-blind, newest first', N.searchNotes(d, 'knee').map(x => x.clientId).join() === 'd2,d1' && N.searchNotes(d, '  ').length === 0 && N.searchNotes(d, 'zzz').length === 0);

// ---- tags ----
ok('tags are tidied: trimmed, no repeats, no blanks', JSON.stringify(N.setTags(d, 'd1', [' Online ', 'online', '', 'Ramadan group'])) === JSON.stringify(['Online', 'Ramadan group']));
ok('typed as one comma list works too, cut to the limits', JSON.stringify(N.cleanTags('a, b ,, c')) === JSON.stringify(['a', 'b', 'c']) && N.cleanTags(Array.from({ length: 20 }, (_, i) => `t${i}`)).length === N.LIMITS.tags && N.cleanTags(['x'.repeat(99)])[0].length === N.LIMITS.tag);
N.setTags(d, 'd2', ['online']); N.setTags(d, 'gone', ['online', 'Old']);
ok('tags in use, most used first, counting only clients still on the list', JSON.stringify(N.allTags(d, ['d1', 'd2'])) === JSON.stringify([{ tag: 'Online', n: 2 }, { tag: 'Ramadan group', n: 1 }]), N.allTags(d, ['d1', 'd2']));
ok('hasTag is case-blind; clearing tags removes the entry', N.hasTag(d, 'd1', 'ONLINE') && !N.hasTag(d, 'd2', 'Ramadan group') && (N.setTags(d, 'gone', []), !('gone' in d.tags)));

// ---- one record per coach ----
let all = N.writeDesk(null, 'coach-A', d);
const dB = N.blankDesk(); N.addNote(dB, 'd1', 'Coach B wrote this', now); all = N.writeDesk(all, 'coach-B', dB);
ok('two coaches in one browser never see each other\'s notes', N.notesFor(N.readDesk(all, 'coach-A', now), 'd1').length === 2 && N.notesFor(N.readDesk(all, 'coach-B', now), 'd1')[0].text === 'Coach B wrote this' && N.notesFor(N.readDesk(all, 'coach-C', now), 'd1').length === 0);
ok('the demo dashboard has its own record', N.coachKey(null) === 'demo' && N.coachKey('') === 'demo' && N.noteCount(N.readDesk(all, null, now), 'd1') === 0);
ok('unreadable storage reads as a blank desk', JSON.stringify(N.readDesk(null, 'x', now)) === JSON.stringify(N.blankDesk()) && JSON.stringify(N.readDesk({ coaches: { x: 'junk' } }, 'x', now)) === JSON.stringify(N.blankDesk()));
const dirty = N.cleanDesk({ notes: { d1: [{ id: 'a', at: 'not a date', text: 'x' }, { id: 'b', at: new Date(now).toISOString(), text: '' }, { id: 'c', at: new Date(now).toISOString(), text: 'kept', pin: 1, extra: 'dropped' }, null], '<script>': [{ id: 'z', at: new Date(now).toISOString(), text: 'x' }], d9: 'junk' }, tags: { d1: 'a,b', 'bad id': ['x'] }, done: { d1: { day: '2020-01-01', rank: 1 } }, somethingElse: 1 }, now);
ok('cleaning keeps only well-formed notes and known fields', JSON.stringify(dirty.notes) === JSON.stringify({ d1: [{ id: 'c', at: new Date(now).toISOString(), text: 'kept', pin: true }] }) && JSON.stringify(dirty.tags) === JSON.stringify({ d1: ['a', 'b'] }) && !Object.keys(dirty.done).length && !('somethingElse' in dirty), dirty);

// ---- backup and restore ----
const file = N.backup(d, { now, names: { d1: 'Sara Ahmed', d2: 'Omar Khan', d5: 'Not in the file' } });
ok('the backup names itself, is dated, and lists only clients it holds', file.kind === N.BACKUP_KIND && file.v === 1 && file.exportedAt === new Date(now).toISOString() && JSON.stringify(file.names) === JSON.stringify({ d1: 'Sara Ahmed', d2: 'Omar Khan' }) && N.backupName(now) === 'shred-coach-desk-2026-12-22.json');
ok('…it carries notes, tags, templates and review marks, not today\'s ticks', JSON.stringify(Object.keys(file.desk)) === JSON.stringify(['notes', 'tags', 'templates', 'reviews']));
const fresh = N.blankDesk(), r1 = N.restore(fresh, JSON.parse(JSON.stringify(file)), now);
ok('restoring into an empty desk brings every note and tag back', r1.ok && r1.added === 3 && JSON.stringify(fresh.notes) === JSON.stringify(d.notes) && JSON.stringify(fresh.tags) === JSON.stringify(d.tags), r1);
const r2 = N.restore(fresh, JSON.parse(JSON.stringify(file)), now);
ok('restoring the same file twice adds nothing', r2.ok && r2.added === 0 && r2.updated === 0 && N.noteCount(fresh, 'd1') === 2);
const mineNew = N.addNote(fresh, 'd1', 'Written after the backup', now + 9 * H); N.editNote(fresh, 'd1', n2.id, 'Newer wording here', now + 10 * H);
const r3 = N.restore(fresh, JSON.parse(JSON.stringify(file)), now);
ok('an older backup never overwrites a newer edit or removes a newer note', r3.updated === 0 && fresh.notes.d1.some(n => n.id === mineNew.id) && fresh.notes.d1.find(n => n.id === n2.id).text === 'Newer wording here');
const older = N.blankDesk(); older.notes.d1 = [{ id: n2.id, at: n2.at, text: 'First wording' }];
ok('a newer copy in the backup does replace an older one here', N.restore(older, JSON.parse(JSON.stringify(file)), now).updated === 1 && older.notes.d1.find(n => n.id === n2.id).text.endsWith('Friday'));
ok('restore joins tags', (() => { const x = N.blankDesk(); N.setTags(x, 'd1', ['In person']); N.restore(x, JSON.parse(JSON.stringify(file)), now); return JSON.stringify(N.tagsFor(x, 'd1')) === JSON.stringify(['In person', 'Online', 'Ramadan group']); })());
ok('a file of another kind is refused and changes nothing', (() => { const x = N.blankDesk(); const r = [N.restore(x, null), N.restore(x, { kind: 'shred-backup', v: 1, desk: {} }), N.restore(x, { kind: N.BACKUP_KIND, v: 2, desk: {} }), N.restore(x, { kind: N.BACKUP_KIND, v: 1 })]; return r.every(y => !y.ok && /not a coach desk backup/.test(y.error)) && JSON.stringify(x) === JSON.stringify(N.blankDesk()); })());

// ---- privacy ----
const src = fs.readFileSync(new URL('../js/coach-notes.js', import.meta.url), 'utf8');
ok('the module never talks to the network or the sync code', !/fetch\(|XMLHttpRequest|sync\.js|supabase\.co|Cloud\b/.test(src.replace(/^\/\/.*$/gm, '')));
const sync = fs.readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8');
ok('js/sync.js knows nothing of the desk: notes are not uploaded', !/qk_coach_desk|coach-notes|coach_notes|coach-desk/.test(sync));

console.log(fail ? `coach-notes: ${fail} of ${pass + fail} FAILED` : `coach-notes: all ${pass} pass`); process.exit(fail ? 1 : 0);
