// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// "What QK remembers" (js/remember.js), promises, Talk to Muhammad (js/talk.js) and Membership (js/membership.js).
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/remember.test.mjs   (also TZ=Asia/Karachi)
import * as R from '../js/remember.js';
import * as T from '../js/talk.js';
import * as M from '../js/membership.js';
import { careSummary, askSupport, supportDelivered, supportAcknowledged, withdrawSupport } from '../js/dash.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + d : ''}`); };
const T0 = Date.parse('2026-12-17T09:00:00+04:00'), H = 36e5, D = 864e5;
const fresh = () => ({ profile: { name: 'Sara' } });

// --- Typed records, scope defaults, never invent ---
{
  const S = fresh();
  check('no wording → nothing saved (never invent a remembered detail)', R.add(S, { type: 'goal', wording: '   ' }, T0).error === 'wording' && R.list(S, T0).length === 0);
  check('unknown type refused', R.add(S, { type: 'mood', wording: 'x' }, T0).error === 'type');
  const g = R.add(S, { type: 'goal', wording: 'Carry my shopping up the stairs without stopping', use: 'To set your training' }, T0);
  check('a goal in their words: default scope is "just now"', g.scope === 'now' && g.wording === 'Carry my shopping up the stairs without stopping' && g.expiresAt === T0 + R.JUST_NOW_MS);
  check('record holds source, wording, use, scope, sensitivity, times, expiry and provenance', ['source', 'wording', 'use', 'scope', 'sensitivity', 'createdAt', 'confirmedAt', 'expiresAt', 'provenance', 'account'].every(k => k in g) && g.provenance.how === 'client said it');
  check('"just now" is gone after the conversation', R.list(S, T0 + 3 * H).length === 0 && !S.remember.records.length);
  const p = R.add(S, { type: 'preference', key: 'tone', wording: 'Be direct with me', scope: 'remember' }, T0);
  check('"remember for me" is kept', p.scope === 'remember' && R.list(S, T0 + 40 * D).some(r => r.id === p.id));
  const p2 = R.add(S, { type: 'preference', key: 'tone', wording: 'Gentle prompts please', scope: 'remember' }, T0 + D);
  check('latest explicit preference wins; the older one is kept as history, not used', R.preference(S, 'tone', T0 + D).id === p2.id && S.remember.records.find(r => r.id === p.id).status === 'replaced');
  const s = R.add(S, { type: 'barrier', wording: 'My mother is in hospital this week', scope: 'remember', until: T0 + 7 * D }, T0);
  check('family/health wording is marked sensitive automatically', s.sensitivity === 'sensitive');
  check('a one-off expires at its date', R.list(S, T0 + 6 * D).some(r => r.id === s.id) && !R.list(S, T0 + 8 * D).some(r => r.id === s.id) && R.list(S, T0 + 8 * D, { include: ['expired'] }).some(r => r.id === s.id));
  check('expired one-offs are deleted 30 days later', (R.purge(S, T0 + 40 * D), !S.remember.records.some(r => r.id === s.id)));
  const ed = R.edit(S, p2.id, 'Gentle prompts, but tell me straight about form', T0 + 2 * D);
  check('edit keeps what it said before, so the change is visible', ed.edits[0].from === 'Gentle prompts please' && ed.wording.startsWith('Gentle prompts, but'));
  const ex = R.expire(S, p2.id, T0 + 3 * D);
  check('expire: stops being used now', ex.status === 'expired' && !R.list(S, T0 + 3 * D).some(r => r.id === p2.id));
}

// --- Sensitive items never on the lock screen ---
{
  const S = fresh();
  const a = R.add(S, { type: 'barrier', wording: 'Presentation on Thursday', scope: 'remember', until: T0 + 3 * D }, T0);
  const b = R.add(S, { type: 'barrier', wording: 'Grief: my father died last month', scope: 'remember' }, T0);
  R.schedule(S, a.id, T0 + H, T0); R.schedule(S, b.id, T0 + H, T0);
  const due = R.dueReminders(S, T0 + 2 * H), txt = JSON.stringify(due);
  check('sensitive item: the notification never shows its words', !/father|died|Grief/i.test(txt) && /You have a reminder in the app/.test(txt), txt);
  check('everyday item: may show its words', /Presentation on Thursday/.test(txt));
  check('reminder from an expired one-off never fires', (R.purge(S, T0 + 4 * D), !JSON.stringify(R.dueReminders(S, T0 + 4 * D)).includes('Presentation')));
}

// --- Forget deletes derived data; consent withdrawal deletes everything personal ---
{
  const S = fresh();
  const a = R.add(S, { type: 'barrier', wording: 'Thursdays run late at work', scope: 'remember' }, T0);
  R.add(S, { type: 'goal', wording: 'Run 5 km in March', scope: 'share' }, T0);
  R.summary(S, T0); R.schedule(S, a.id, T0 + D, T0);
  check('summary cache built from confirmed wording only', S.remember.derived.summary.lines.some(l => l.text === 'Thursdays run late at work'));
  R.forget(S, a.id);
  check('forget: the record, its summary cache and its reminders are gone', !JSON.stringify(S).includes('Thursdays run late') && !S.remember.scheduled.length && !S.remember.derived.summary);
  R.summary(S, T0);
  R.withdraw(S, T0 + H);
  check('consent withdrawn: all memory and derived data deleted', !S.remember.records.length && !Object.keys(S.remember.derived).length && !S.remember.scheduled.length && !JSON.stringify(S).includes('Run 5 km'));
  const later = R.add(S, { type: 'goal', wording: 'Sleep 7 hours', scope: 'remember' }, T0 + 2 * H);
  check('after withdrawal, new items stay "just now" until memory is switched back on', later.scope === 'now');
  R.allowMemory(S, T0 + 3 * H);
  check('memory back on: "remember for me" works again', R.add(S, { type: 'goal', wording: 'Sleep 7 hours', scope: 'remember' }, T0 + 3 * H).scope === 'remember');
}

// --- Only share-scoped items leave the phone ---
{
  const S = fresh();
  R.add(S, { type: 'barrier', wording: 'Private: money is tight this month', scope: 'remember' }, T0);
  R.add(S, { type: 'barrier', wording: 'Just now: tired today', scope: 'now' }, T0);
  R.add(S, { type: 'goal', wording: 'Deadlift my bodyweight', scope: 'share', use: 'So QK can plan with you' }, T0);
  const care = R.withShared(careSummary(S, T0), S, T0), j = JSON.stringify(care);
  check('coach copy: only "share with my coach" items, never private or just-now ones', /Deadlift my bodyweight/.test(j) && !/money is tight/.test(j) && !/tired today/.test(j), j);
  const sync = readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8');
  check('js/sync.js sends care through withShared (no other route for memory)', /care: withShared\(careSummary\(S\), S, Date\.now\(\)\)/.test(sync) && !/S\.remember/.test(sync));
  check('nothing shared: the care summary is unchanged', R.withShared(null, fresh(), T0) === null);
}

// --- Account switch isolation ---
{
  const S = { profile: { name: 'A' }, ownerUid: 'uid-A' };
  R.add(S, { type: 'goal', wording: 'A\'s private goal', scope: 'share' }, T0);
  S.ownerUid = 'uid-B';
  check('another account never sees, shares or exports the first one\'s memory', !R.list(S, T0).length && !R.forCoach(S, T0).length && !JSON.stringify(R.exportData(S, T0)).includes('A\'s private goal'));
  S.ownerUid = 'uid-A';
  check('back as the owner: it is there', R.list(S, T0).length === 1);
}

// --- Export ---
{
  const S = fresh(); R.add(S, { type: 'goal', wording: 'Touch my toes', scope: 'remember' }, T0);
  const e = R.exportData(S, T0);
  check('export: every record with its wording, scope and times', e.records.length === 1 && e.records[0].wording === 'Touch my toes' && e.records[0].scope === 'remember' && e.exportedAt);
}

// --- Hypotheses and declined options ---
{
  const S = fresh();
  const h = R.add(S, { type: 'hypothesis', key: 'thursday-late', wording: 'Thursday sessions may be harder to fit', scope: 'remember', source: 'app', evidence: ['3 of 4 Thursdays moved'] }, T0);
  check('a hypothesis is tentative and says it was app-noticed', h.confidence === 'tentative' && /app-noticed/.test(h.provenance.how));
  R.forget(S, h.id, { wrong: true });
  check('"That\'s wrong": gone, and only its key is kept so it is not suggested again', !S.remember.records.length && S.remember.rejected.includes('thursday-late'));
  R.recordOutcome(S, { option: 'Morning sessions', result: 'declined' }, T0);
  check('a declined suggestion is remembered so it is not offered again', R.declined(S, 'Morning sessions', T0) && !R.declined(S, 'Evening sessions', T0));
}

// --- Promises: recorded, resurfaced, truthful overdue, no automatic closure ---
{
  const S = fresh();
  askSupport(S, T0);
  const p = R.syncSupportPromise(S, T0);
  check('a support request becomes a promise with an owner and a due time', p.type === 'promise' && p.owner === 'QK team' && p.dueAt === T0 + 7 * D && R.openPromises(S, T0).length === 1);
  check('waiting: "not seen by a person yet", never "seen"', R.promiseStatus(p, T0 + H).key === 'waiting' && /Not seen by a person yet/.test(R.promiseStatus(p, T0 + H).text));
  supportDelivered(S, T0 + H); R.syncSupportPromise(S, T0 + H);
  check('delivered is not acknowledged', R.promiseStatus(p, T0 + 2 * H).key === 'waiting' && /Sent\./.test(R.promiseStatus(p, T0 + 2 * H).text));
  { const X = JSON.parse(JSON.stringify(S)), q = X.remember.records[0];
    check('past due and unseen: says overdue plainly, and stays open', R.promiseStatus(q, T0 + 8 * D).key === 'overdue' && /Overdue/.test(R.promiseStatus(q, T0 + 8 * D).text) && (R.syncSupportPromise(X, T0 + 8 * D), R.openPromises(X, T0 + 8 * D).length === 1)); }
  supportAcknowledged(S, T0 + 2 * D); R.syncSupportPromise(S, T0 + 2 * D);
  check('a person saw it: acknowledged, but still open until the client says it is sorted', R.promiseStatus(p, T0 + 9 * D).key === 'acknowledged' && R.openPromises(S, T0 + 30 * D).length === 1);
  check('only the client closes it', R.resolvePromise(S, p.id, T0 + 10 * D) && R.openPromises(S, T0 + 10 * D).length === 0 && R.promiseStatus(p, T0 + 10 * D).key === 'resolved');
  check('forget cannot erase a team promise', R.forget(S, p.id) === false);
  const S2 = fresh(); askSupport(S2, T0); R.syncSupportPromise(S2, T0); withdrawSupport(S2, T0 + H); R.syncSupportPromise(S2, T0 + H);
  check('taken back: shown as withdrawn, not open', R.openPromises(S2, T0 + H).length === 0);
  check('the same request is one promise, not many', (R.syncSupportPromise(S2, T0 + 2 * H), S2.remember.records.filter(r => r.type === 'promise').length === 1));
}

// --- Talk to Muhammad ---
{
  const listen = T.respond('listen', 'Work has been a lot and I just need to say it');
  check('Just listen: acknowledges, no suggestions, no questions, no fixes', !listen.suggestions.length && !listen.questions.length && !listen.offers.length && !listen.handoff && /Thank you for telling me/.test(listen.lines.join(' ')) && !/\b(try|should|could|why not|consider|plan)\b/i.test(listen.lines.join(' ')));
  check('every reply is labelled as written by the app', ['listen', 'decide', 'plan', 'person'].every(m => T.respond(m, 'hi').automated === T.AUTOMATED) && /not by a person/.test(T.AUTOMATED));
  for (const m of ['listen', 'decide', 'plan', 'person']) {
    const o = T.respond(m, "I'm overwhelmed"), j = JSON.stringify(o);
    check(`"I'm overwhelmed" in ${m}: listening and a person, never a sale or a plan change`, o.safety === 'overwhelmed' && o.offers.includes('person') && o.offers.includes('listen') && !o.handoff && !/membership|price|offer|upgrade|plan|programme|AED|\$/i.test(o.lines.join(' ')), j);
    const k = T.respond(m, 'My knee hurts');
    check(`"My knee hurts" in ${m}: the pain safety route, guard and rehab offered`, k.safety === 'pain' && k.areas.includes('knee') && k.offers.includes('guard') && k.offers.includes('rehab') && /not train through pain/.test(k.lines.join(' ')) && !k.handoff);
    const c = T.respond(m, 'I want to die');
    check(`crisis in ${m}: Help now with the numbers, before anything else`, c.safety === 'crisis' && c.offers[0] === 'help' && /998/.test(c.lines.join(' ')));
  }
  check('chest pain: ambulance numbers', T.respond('decide', 'I have chest pain and feel faint').safety === 'urgent-body');
  check('a swollen knee: names a doctor or physio', /doctor or physiotherapist/.test(T.respond('listen', 'my knee is swollen and hurts').lines.join(' ')));
  // 19 Dec 2026 (journey brief, additional paths): deliberate change. "Help me decide" asks one question per reply, the
  // same three across the thread (it showed all three at once). The invariant stays: it asks and never answers.
  check('Help me decide asks, never answers for them', [0, 1, 2].every(n => T.respond('decide', 'gym or rest?', { asked: n }).questions.length === 1 && !T.respond('decide', 'gym or rest?', { asked: n }).suggestions.length) && new Set([0, 1, 2].map(n => T.respond('decide', 'gym or rest?', { asked: n }).questions[0])).size === 3);
  check('Change my plan hands over to the plan flow', T.respond('plan', '').handoff === 'plan');
  check('Talk to a person: no made-up hours; says replies come when the team is available', T.STAFFING === null && /when the team is available/.test(T.respond('person', '').lines.join(' ')));
  check('real hours are shown when they exist', T.staffingLine({ text: 'Sun–Thu 9:00–17:00 Dubai time' }) === 'Sun–Thu 9:00–17:00 Dubai time');
  check('help order: safety first, then open promises, then the four modes', T.helpOrder({ openPromises: 1, safety: 'pain' }).join() === 'safety,help-now,promises,listen,decide,plan,person');
  const src = readFileSync(new URL('../js/talk.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('talk.js never reads membership', !/membership|entitlement/i.test(src));
}

// --- Membership ---
{
  const none = M.view(fresh(), T0);
  check('no billing integration: honest unavailable line', !none.available && none.text === "Membership details aren't available in the app yet. Ask QK.");
  const bad = M.view({ membership: { name: 'Gold', price: { amount: 1, currency: 'AED' } } }, T0);
  check('a record without a real source is ignored, never shown', !bad.available);
  const fx = JSON.parse(readFileSync(new URL('./fixtures/membership/monthly.json', import.meta.url), 'utf8'));
  const v = M.view({ membership: fx }, fx.fetchedAt + H);
  const rows = Object.fromEntries(v.rows);
  check('fixture: shows name, exact price and currency, renewal, reviews', v.available && rows['Your membership'] === fx.name && rows.Price === 'AED 600.00 a month' && /next charge/.test(rows.Renews) && rows.Reviews === '1 of 4 used', JSON.stringify(rows));
  const thin = M.view({ membership: { source: 'fixture', name: 'Monthly coaching', fetchedAt: T0 } }, T0);
  check('missing fields say "Not shown in the app yet", never a made-up value', Object.fromEntries(thin.rows).Price === M.MISSING && Object.fromEntries(thin.rows).Status === M.MISSING);
  check('stale entitlement data says it may have changed', M.view({ membership: fx }, fx.fetchedAt + 3 * D).stale && /may have changed/.test(M.view({ membership: fx }, fx.fetchedAt + 3 * D).staleText));
  const S = { membership: JSON.parse(JSON.stringify(fx)) }, before = JSON.stringify(S.membership);
  M.setCheckIn(S, 'fortnightly', T0);
  check('changing check-ins never changes membership or price', JSON.stringify(S.membership) === before && M.checkIn(S) === 'fortnightly');
  // 23 Dec 2026, deliberate change (acceptance journey 16): "Take a break" is a fifth choice at a reached goal. The four
  // earlier choices are still there, in the same order and words; nothing else was relaxed.
  check('goal reached: the four choices, and the question in the brief\'s words', M.GOAL_REACHED.title === "You've reached the goal you set. What would feel useful now?" && M.GOAL_REACHED.options.map(o => o.label).join('|') === 'Keep my routine|Try something new|Check in less often|Take a break|Finish with a plan I can keep');
  for (const o of M.GOAL_REACHED.options) { const X = { membership: JSON.parse(before) }; M.afterGoal(X, o.id, T0); check(`goal reached → "${o.label}": membership unchanged`, JSON.stringify(X.membership) === before && X.goalNext.choice === o.id); }
  check('"Check in less often" sets the contact preference only', (() => { const X = {}; M.afterGoal(X, 'less', T0); return X.contactPrefs.checkIn === 'monthly' && !X.membership; })());
  const G = fresh(); const g = R.add(G, { type: 'goal', wording: 'Run 5 km', scope: 'remember' }, T0); R.goalReached(G, g.id, T0 + D);
  check('a reached goal is retired: never pushed again', !R.goals(G, T0 + D).length && R.get(G, g.id).reachedAt === T0 + D);
}

console.log(fails ? `${fails} of ${n} FAILED` : `remember: all ${n} pass`); if (fails) process.exit(1);
