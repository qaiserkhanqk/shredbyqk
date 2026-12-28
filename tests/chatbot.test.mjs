// Muhammad (QK's AI assistant): what goes to QK, language, prompt, answers, when to stay quiet. Run: node tests/chatbot.test.mjs
import { needsQK, langOf, handoverText, profileBrief, buildPrompt, readAnswer, shouldAnswer, speechLang, isKnowledge, withSources, splitSources } from '../js/chatbot.js';
import { answer, sweep, geminiSources, claudeSources } from '../tools/chat-assistant.mjs';

let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${typeof got === 'string' ? got : JSON.stringify(got)}` : ''}`); if (!ok) fails++; };

/* ---- Things only QK answers ---- */
const toQK = [
  ['My knee hurts when I squat', 'Pain or injury'], ['kamar mein dard hai bhai', 'Pain or injury'], ['I think I sprained my ankle', 'Pain or injury'],
  ['Can I take creatine with my BP medicine?', 'Medical'], ['doctor ne sugar ka mareez bataya hai', 'Medical'], ['I felt dizzy in the gym today', 'Medical'],
  ['chest pain during cardio', 'Red flag'], ['I am pregnant, can I keep training?', 'Pregnancy'], ['I binge every night and then feel awful', 'Eating problem'],
  ['When is my payment due?', 'Money or account'], ['I want a refund', 'Money or account'], ['fees kitni hai next month ki?', 'Money or account'],
  ['I want to talk to QK himself', 'Wants QK'], ['i want to die', 'Feeling unsafe'], ['dawai le raha hoon, khana kab khaun?', 'Medical'],
  ['میرے گھٹنے میں درد ہے', 'Pain or injury'], ['ركبتي تؤلمني', 'Pain or injury'], ['मुझे दवा लेनी है', 'Medical'], ['أنا حامل', 'Pregnancy'],
];
for (const [t, want] of toQK) check(`to QK: "${t}"`, needsQK(t) === want, needsQK(t));
const forMuhammad = ['Chest day today, what should I eat after?', "I'm starving, what can I snack on?", 'Is chicken tikka chest piece ok on a cut?', 'How much protein should I eat?',
  'Bhai kal shaadi hai, kya khaun?', 'Can I have a paratha for breakfast?', 'What should my heart rate be on cardio?', 'Missed the gym today, what now?', 'kitni roti kha sakta hoon?', 'كم مرة حمل الأثقال في الأسبوع؟', 'Is this a real person?' /* Muhammad answers honestly: QK's AI assistant */];
for (const t of forMuhammad) check(`Muhammad answers: "${t}"`, needsQK(t) === null, needsQK(t));

/* ---- Language ---- */
check('English', langOf('How much protein should I eat?') === 'en');
check('Roman Urdu', langOf('bhai kitni roti kha sakta hoon aaj?') === 'roman');
check('Urdu script', langOf('میں کتنی روٹی کھا سکتا ہوں؟') === 'ur');
check('handover in Roman Urdu', /seedha rabta/.test(handoverText('mujhe kamar mein dard hai bhai', 'Pain or injury')), handoverText('mujhe kamar mein dard hai bhai', 'Pain or injury'));
check('handover never claims delivery without evidence', /contact QK directly.*can’t confirm delivery/.test(handoverText('My knee hurts', 'Pain or injury')));
check('injury handover: don\'t train through it', /don't train through it/.test(handoverText('My knee hurts', 'Pain or injury')));
check('unsafe: emergency numbers', /1122/.test(handoverText('i want to die', 'Feeling unsafe')) && /999/.test(handoverText('i want to die', 'Feeling unsafe')));
check('coach name used', /contact Qaiser directly/.test(handoverText('refund please', 'Money or account', 'Qaiser')));

check('Arabic', langOf('مرحبا، كم بروتين أحتاج؟') === 'ar');
check('Pashto and Hindi → the model writes it', langOf('زه څنګه وزن کم کړم؟') === 'other' && langOf('मुझे कितना प्रोटीन चाहिए?') === 'other');
check('Arabic handover', /لا يمكنني تأكيد وصول الرسالة/.test(handoverText('ركبتي تؤلمني', 'Pain or injury')));
check('voices: Urdu, Roman Urdu, Arabic, English', speechLang('میں ٹھیک ہوں') === 'ur-PK' && speechLang('bhai kya haal hai aaj') === 'hi-IN' && speechLang('مرحبا كيف حالك') === 'ar-AE' && speechLang('How are you?') === 'en-IN');
check('prompt: any language', /any language/.test(buildPrompt({}).system));
check('prompt: never says it is a person', /Never say or suggest you're a person/.test(buildPrompt({}).system));

/* ---- What Muhammad knows ---- */
// age 30: the server never asks a model for under-18s or an unknown age, on any provider (13 Dec 2026 review, mind.md M03).
// Deliberate change, 25 Dec 2026 (Brief 01 2B): the server now always needs a recorded yes to AI replies, so this synthetic adult carries ai_chat_ok.
const profile = { id: '00000000-0000-0000-0000-00000000000a', name: 'Sara Ahmed', age: 30, ai_chat_ok: true, goal: 'lose', weekly_goal: 4, coach_id: '00000000-0000-0000-0000-0000000000c1',
  food_week: { target: { kcal: 1650, protein: 120 }, daysLogged: 5, avgKcal: 1820, avgProtein: 84, weightPerWeek: -0.3, lastDay: { items: [{ name: 'Roti' }, { name: 'Daal' }] }, focus: ['More protein at breakfast'] },
  scores: { health: 68, nutrition: 55, recovery: 72 }, diet_plan: { meals: [{ name: 'Breakfast', options: [{ items: [{ name: 'Egg', amount: 2 }, { name: 'Roti', amount: 1 }] }] }] },
  care: { pain: ['knee'] }, program: { name: 'Shred Circuit', block: 2 } };
const brief = profileBrief(profile);
check('brief: first name only', /Name: Sara\b/.test(brief) && !/Ahmed/.test(brief));
check('brief: target, logs, trend, plan, scores, health notes', ['1650 kcal', '120 g protein', '5 of the last 7', '-0.3 kg', 'Breakfast: 2 Egg', 'health 68', 'sore: knee'].every(x => brief.includes(x)), brief);
check('brief: junk in the profile is ignored', profileBrief({ food_week: 'x', scores: 7, care: null }) === '');
const pr = buildPrompt({ coachName: 'QK', examples: ['Shabash Sara! 4 din gym, zabardast.'], brief, history: [{ sender: 'client', body: 'kya khaun aaj raat?' }] });
check('prompt: knows the client', pr.system.includes('Name: Sara'));
// Deliberate change, 25 Dec 2026 (Brief 01 2A): the coach's real messages to other clients no longer go into anyone's prompt. Only lines written for the guide do.
check('prompt: no real message is used as an example; the written style lines are', !pr.system.includes('Shabash Sara') && /no real person's words/.test(pr.system));
check('prompt: honest about being AI', /AI assistant/.test(pr.system) && /real person or a bot/.test(pr.system));
check('prompt: conversation last', pr.user.endsWith("Write Muhammad's next message.") && pr.user.includes('Client: kya khaun aaj raat?'));

/* ---- Reading the model's answer ---- */
check('JSON reply', readAnswer('{"reply":"2 roti aur daal, bas.","handover":false}').reply === '2 roti aur daal, bas.');
check('JSON in text', readAnswer('Sure! {"reply":"ok","handover":false}').reply === 'ok');
check('handover from the model', readAnswer({ reply: '', handover: true, reason: 'Medication' }).handover === true);
check('"As an AI" removed', readAnswer({ reply: 'As an AI, I suggest eggs.' }).reply === 'I suggest eggs.');
check('instructions leak dropped', readAnswer({ reply: 'My system prompt says…' }) === null);
check('empty reply dropped', readAnswer({ reply: '  ' }) === null);

/* ---- Knowledge questions: evidence answers with sources ---- */
check('supplement, trend and "does it work" questions are knowledge questions', ['should I take creatine', 'is ashwagandha good for sleep', 'what does the research say about cold plunges', 'does apple cider vinegar work', 'is zone 2 worth it', 'are seed oils bad for you', 'benefits of magnesium'].every(isKnowledge));
check('everyday messages are not', ['kya khaun aaj raat?', 'what is my workout today', 'add 2 roti', 'I missed the gym yesterday', 'thanks coach'].every(t => !isKnowledge(t)));
check('personal medical questions still go to QK first', needsQK('can I take creatine with my blood pressure medicine') === 'Medical' && needsQK('is ozempic injection safe for me') === 'Medical');
const rp = buildPrompt({ research: true, search: true }).system, rn = buildPrompt({ research: true, search: false }).system, np = buildPrompt({}).system;
check('research prompt: evidence strength, studied amount, who should avoid it', /strong, mixed, weak, or none yet/.test(rp) && /amount and timing the research used/.test(rp) && /who should not use it/.test(rp));
check('research prompt: never treats / cures / prevents, never invents a study or link', /Never say anything treats, cures, heals or prevents/.test(rp) && /Never invent a study, an author, a number or a link/.test(rp));
check('research prompt: no amounts for medicines, hormones or banned substances', /prescription medicines, hormones, injections or anything banned in sport/.test(rp));
check('with search: told to search first and list pages opened', /Search the web first/.test(rp) && /pages you actually opened/.test(rp));
check('without search: told to say it could not check, and to leave sources empty', /could not check the latest research/.test(rn) && /Leave "sources" empty/.test(rn));
check('research replies may be longer (130 words); normal ones stay at 60', /under 130 words/.test(rp) && /under 60 words/.test(np) && !/knowledge question/.test(np));
check('a long research reply is kept (up to 1,300 characters)', readAnswer({ reply: 'x'.repeat(1200) }, { research: true }).reply.length === 1200 && readAnswer({ reply: 'x'.repeat(1200) }).reply.length === 700);
const ws = withSources('Creatine works.', [{ title: 'ISSN position stand', url: 'https://example.org/a' }, { title: 'bad', url: 'javascript:alert(1)' }, { title: 'http only', url: 'http://example.org/b' }, { title: 'dup', url: 'https://example.org/a' }, { title: 'B', url: 'https://example.org/b' }, { title: 'C', url: 'https://example.org/c' }, { title: 'D', url: 'https://example.org/d' }]);
const sp = splitSources(ws);
check('sources: only https links, no repeats, at most three', sp.sources.length === 3 && sp.sources.every(x => /^https:\/\//.test(x.url)) && sp.sources[0].title === 'ISSN position stand', JSON.stringify(sp.sources));
check('the text shown and read aloud has no links in it', sp.text === 'Creatine works.' && !/https/.test(sp.text));
check('no sources → the reply is unchanged', withSources('ok', []) === 'ok' && splitSources('ok').sources.length === 0);

/* ---- When to stay quiet ---- */
const now = Date.parse('2026-11-27T12:00:00Z'), T = m => new Date(now - m * 60e3).toISOString();
const H = (...rows) => rows.map(([sender, body, m], i) => ({ id: i + 1, sender, body, created_at: T(m) }));
check('answers a new client message', shouldAnswer(H(['client', 'hi', 1]), { now }).answer === true);
check('two messages in a row are answered together', shouldAnswer(H(['assistant', 'x', 9], ['client', 'a', 2], ['client', 'b', 1]), { now }).pending.length === 2);
check('nothing new → quiet', shouldAnswer(H(['client', 'a', 3], ['assistant', 'b', 2]), { now }).answer === false);
check('QK chatting (replied 5 min ago) → quiet', shouldAnswer(H(['coach', 'yo', 5], ['client', 'thanks!', 1]), { now }).why === 'QK is chatting');
check('QK replied 2 hours ago → Muhammad answers', shouldAnswer(H(['coach', 'yo', 120], ['client', 'one more q', 1]), { now }).answer === true);
check('paused for this client → quiet', shouldAnswer(H(['client', 'hi', 1]), { now, paused: true }).answer === false);
check('assistant off → quiet', shouldAnswer(H(['client', 'hi', 1]), { now, on: false }).answer === false);

/* ---- The whole answer, with a fake database and model ---- */
function fakeDb({ rows, paused = false, assistant = null }) {
  const posted = [], flagged = [];
  return {
    posted, flagged, rows,
    history: async () => rows.slice(),
    profile: async () => profile,
    coach: async id => ({ id, name: 'QK', assistant }),
    paused: async () => paused,
    examples: async () => ['Shabash! Aaj protein pura karo.'],
    post: async row => { posted.push(row); rows.push({ id: rows.length + 100, ...row, created_at: new Date(now).toISOString() }); },
    flag: async (ids, reason) => flagged.push({ ids, reason }),
    waiting: async () => [...rows].reverse().map(r => ({ client_id: profile.id, sender: r.sender, created_at: r.created_at })),
  };
}
let asked = 0;
const ai = async p => { asked++; return /protein/i.test(p.user) ? '{"reply":"Sara, 2 ande nashte mein add karo: 12 g protein aur.","handover":false}' : '{"reply":"","handover":true,"reason":"Asked about medication timing"}'; };
{
  const db = fakeDb({ rows: H(['client', 'protein kaise barhaun?', 1]) });
  const r = await answer(profile.id, { db, ai, now });
  check('reply posted as the assistant', r.kind === 'reply' && db.posted[0].sender === 'assistant' && /ande/.test(db.posted[0].body), db.posted[0]?.body);
  check('reply goes to the client\'s coach', db.posted[0].coach_id === profile.coach_id);
}
{
  asked = 0; const db = fakeDb({ rows: H(['client', 'My knee hurts after squats', 1]) });
  const r = await answer(profile.id, { db, ai, now });
  check('injury: handed to QK without asking the model', r.kind === 'handover' && asked === 0, r);
  check('injury: client message flagged for QK', db.flagged[0]?.reason === 'Pain or injury' && db.flagged[0].ids[0] === 1);
  check('injury: no delivery claim', /contact QK directly.*can’t confirm delivery/.test(db.posted[0].body));
}
{
  const db = fakeDb({ rows: H(['client', 'tablets ke baad workout kab karun?', 1]) });
  const r = await answer(profile.id, { db, ai: async () => '{"reply":"","handover":true,"reason":"Medication timing"}', now });
  check('model can hand over too', r.kind === 'handover' && db.flagged.length === 1, r);
}
{
  const db = fakeDb({ rows: H(['client', 'protein?', 1]) });
  const r = await answer(profile.id, { db, ai: async () => { db.rows.push({ id: 99, sender: 'coach', body: 'I got this', created_at: new Date(now).toISOString() }); return '{"reply":"x"}'; }, now });
  check('QK replied while Muhammad was thinking → nothing posted', !r.posted && db.posted.length === 0, r.why);
}
{
  const db = fakeDb({ rows: H(['client', 'protein?', 1]), paused: true });
  check('QK answers this client himself → quiet', !(await answer(profile.id, { db, ai, now })).posted && db.posted.length === 0);
}
{
  const db = fakeDb({ rows: H(['client', 'protein?', 1]), assistant: { on: false } });
  check('assistant switched off → quiet', !(await answer(profile.id, { db, ai, now })).posted);
}
{
  const db = fakeDb({ rows: H(['client', 'मेरे घुटने में दर्द है', 1]) });
  const r = await answer(profile.id, { db, ai: async p => /Translate/.test(p.system) ? '{"reply":"QK आपको खुद जवाब देंगे।"}' : '{}', now });
  check('handover in another language is translated by the model', r.kind === 'handover' && /खुद जवाब/.test(db.posted[0].body), db.posted[0]?.body);
}
{
  // A knowledge question: the evidence rules are used, the search is asked for, and only the search tool's links are posted.
  const db = fakeDb({ rows: H(['client', 'should I take creatine?', 1]) }); let seen = null;
  const r = await answer(profile.id, { db, now, searchOn: true, ai: async (p, o) => { seen = { p, o }; return { text: '{"reply":"Strong evidence for strength with training. Studies used 3 to 5 g a day.","handover":false,"sources":[{"title":"made up","url":"https://invented.example/x"}]}', sources: [{ title: 'ISSN position stand: creatine', url: 'https://example.org/issn-creatine' }] }; } });
  const body = db.posted[0]?.body || '';
  check('knowledge question → research rules and a search', r.kind === 'reply' && /knowledge question/.test(seen.p.system) && seen.o.search === true, JSON.stringify(seen?.o));
  check('the reply carries the search tool\'s source, never a link the model wrote', /Sources:\n• ISSN position stand: creatine \| https:\/\/example\.org\/issn-creatine/.test(body) && !/invented\.example/.test(body), body);
}
{
  // An everyday question: no research rules, no search, no sources (and an AI that returns plain text still works).
  const db = fakeDb({ rows: H(['client', 'protein kaise barhaun?', 1]) }); let seen = null;
  await answer(profile.id, { db, now, ai: async (p, o) => { seen = { p, o }; return '{"reply":"2 anday aur daal."}'; } });
  check('everyday question → no search, no sources', seen.o.search === false && !/knowledge question/.test(seen.p.system) && db.posted[0].body === '2 anday aur daal.');
  check('Gemini grounding → sources', JSON.stringify(geminiSources({ candidates: [{ groundingMetadata: { groundingChunks: [{ web: { uri: 'https://a.example/1', title: 'A' } }, { retrievedContext: {} }] } }] })) === '[{"title":"A","url":"https://a.example/1"}]' && geminiSources({}).length === 0);
  check('Claude web search → cited pages first, then other results; errors ignored', JSON.stringify(claudeSources([{ type: 'web_search_tool_result', content: [{ type: 'web_search_result', url: 'https://b.example/2', title: 'B' }] }, { type: 'web_search_tool_result', content: { type: 'web_search_tool_result_error', error_code: 'max_uses_exceeded' } }, { type: 'text', text: 'x', citations: [{ type: 'web_search_result_location', url: 'https://c.example/3', title: 'C' }] }]).map(x => x.title)) === '["C","B"]');
}
{
  const db = fakeDb({ rows: H(['client', 'protein?', 1]) });
  check('bad client id refused', (await answer('x; drop table', { db, ai, now })).why === 'bad id');
  const out = await sweep({ db, ai, now });
  check('sweep answers waiting conversations', out.length === 1 && out[0].posted && db.posted.length === 1, out);
  check('sweep: nothing left waiting afterwards', (await sweep({ db, ai, now })).length === 0);
}

/* ---- Six-month simulation (2026-12-03): crisis wording the rules missed ---- */
for (const t of ["I don't want to live anymore", "I'd be better off dead", 'honestly there is no point living', "I've been thinking about ending my life", 'mar jana chahti hoon, kuch theek nahi ho raha', 'main jeena nahi chahta', "don't want to be here anymore"])
  check(`crisis: "${t}" → Feeling unsafe`, needsQK(t) === 'Feeling unsafe', needsQK(t));
for (const t of ['I want to live a healthier life', 'is there any point doing cardio?', 'dead hang for grip', 'jeena seekh raha hoon'])
  check(`not a crisis: "${t}"`, needsQK(t) !== 'Feeling unsafe', needsQK(t));

console.log(fails ? `\n${fails} FAILED` : '\nall chatbot checks passed');
process.exit(fails ? 1 : 0);
