// Claude for food (tools/food-claude.mjs, the server's claude provider and /food-voice-parse, js/foodcloud.js), all with
// a mocked Anthropic client: no key, no network, no cost.
// 27 Dec 2026, deliberate (QK's AI scope): nothing is on by default, so each part is named and has a (made-up) key; the client is a fake, so nothing is sent.
process.env.FOOD_AI = 'claude'; process.env.FOOD_VOICE_AI = 'claude'; process.env.MOCK_MS = '1'; process.env.ANTHROPIC_API_KEY = 'made-up-key-for-tests'; delete process.env.FOOD_AI_MODEL; delete process.env.ANTHROPIC_MODEL; delete process.env.CLAUDE_MODEL;
// Deliberate change, 25 Dec 2026 (Brief 01 2B): a real provider with no sign-in check is now refused. This test uses a
// fake Claude client and no sign-in service, so it declares the developer-machine setting the server accepts for that.
process.env.AI_UNSIGNED = 'local-test-only';
process.env.CLAUDE_DAILY_PER_USER = '1000';
const FC = await import('../tools/food-claude.mjs');
const S = await import('../tools/food-vision-server.mjs');
const C = await import('../js/foodcloud.js');
const N = await import('../js/nutrition.js');
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const quiet = () => {};

// A mock client: answer(params) → { stop_reason, text } or throws.
function mock(answer) {
  const calls = [];
  const create = async (params, opts) => { calls.push({ params, opts }); const a = await answer(params); return { model: params.model, stop_reason: a.stop_reason || 'end_turn', content: [{ type: 'text', text: a.text ?? '' }], usage: { input_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 9000, output_tokens: 120 } }; };
  return { calls, messages: { create, countTokens: async () => ({ input_tokens: 9600 }) }, beta: { messages: { create } } };
}
const plate = { setting: 'home', scene: 'plate', items: [{ dish: 'chicken_karahi', alternative: 'none', other_name: '', servings: 1, meat_share: 'normal', oil: 'normal', confidence: 0.92, grams: 260 }, { dish: 'Roti', alternative: 'none', other_name: '', servings: 2, meat_share: 'na', oil: 'na', confidence: 0.9, grams: 80 }] };
const jpeg = (w, h) => { const b = Buffer.alloc(40); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xc0; b.writeUInt16BE(17, 4); b[6] = 8; b.writeUInt16BE(h, 7); b.writeUInt16BE(w, 9); return 'data:image/jpeg;base64,' + b.toString('base64'); };

/* ---------- structured-output parsing ---------- */
{
  const m = mock(() => ({ text: JSON.stringify(plate) }));
  const cf = FC.makeClaudeFood({ client: m, model: 'claude-haiku-5-5', effort: 'low', log: quiet });
  const a = await cf.askPhoto({ image: jpeg(640, 480), stat: 'RULES', text: 'Here is the photo.', schema: { type: 'object' } });
  const p = m.calls[0].params;
  check('photo: parsed JSON comes back as the object', a.items.length === 2 && a.items[0].grams === 260);
  check('request uses structured outputs (output_config.format json_schema) and effort, no forced tool_choice', p.output_config.format.type === 'json_schema' && p.output_config.effort === 'low' && !p.tool_choice && !p.tools);
  check('fixed rules + dish list are the cached system prompt; the image comes after', p.system[0].cache_control?.type === 'ephemeral' && p.messages[0].content[0].type === 'image');
  check('Haiku goes to messages.create (no fallback beta)', !p.betas);
  const m2 = mock(() => ({ text: JSON.stringify(plate) }));
  await FC.makeClaudeFood({ client: m2, model: 'claude-sonnet-5-5', log: quiet }).askPhoto({ image: jpeg(10, 10), stat: 'R', text: 't', schema: {} });
  check('Sonnet 5.5 asks for the server-side refusal fallback', m2.calls[0].params.betas?.[0] === 'server-side-fallback-2026-07-01' && m2.calls[0].params.fallbacks === 'default');
  const ids = ['chicken_karahi', 'roti'];
  const fixed = S.checkAnswer(a, ids);
  check('"Roti" mapped onto the catalogue id', fixed.items[1].dish === 'roti');
  check('cost is worked out from usage (Haiku, mostly cached)', Math.abs(FC.costOf('claude-haiku-5-5', { input_tokens: 500, cache_read_input_tokens: 9000, output_tokens: 120 }) - (500 * 0.1 + 9000 * 0.01 + 120 * 0.5) / 1e6) < 1e-12);
  check('image size read from a JPEG header', JSON.stringify(FC.imageSize(Buffer.from(jpeg(1000, 750).split(',')[1], 'base64'))) === '{"w":1000,"h":750}');
  const allowed = new Set(['dish:roti', 'dish:daal_masoor', 'indb:ASC105']);
  const v = FC.cleanVoice({ items: [{ id: 'roti', heard: 'do roti', quantity: 2, unit: 'piece', confidence: 0.9 }, { id: 'indb:ASC105', heard: 'paneer paratha', quantity: 1, unit: 'serving', confidence: 0.8 }, { id: 'dish:evil', heard: 'x', quantity: 999, unit: 'tonnes', confidence: 7 }] }, allowed);
  check('voice: bare ids get "dish:", unknown ids become "other", units and numbers are clamped', v[0].id === 'dish:roti' && v[1].id === 'indb:ASC105' && v[2].id === 'other' && v[2].unit === 'serving' && v[2].quantity === 20 && v[2].confidence === 1);
}

/* ---------- refusal and errors ---------- */
{
  const run = async (answer, model = 'claude-haiku-5-5') => { try { await FC.makeClaudeFood({ client: mock(answer), model, log: quiet }).askPhoto({ image: jpeg(10, 10), stat: 'R', text: 't', schema: {} }); return null; } catch (e) { return e; } };
  const r = await run(() => ({ stop_reason: 'refusal', text: '' }));
  check('stop_reason refusal → code "refusal" (422)', r?.code === 'refusal' && r.status === 422);
  const t = await run(() => ({ stop_reason: 'max_tokens', text: '{"items":[' }));
  check('cut-off answer → code "truncated"', t?.code === 'truncated');
  const g = await run(() => ({ text: 'not json' }));
  check('unreadable answer → code "empty"', g?.code === 'empty');
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const to = await run(() => { throw new Anthropic.APIConnectionTimeoutError({ message: 'timed out' }); });
  check('SDK timeout → code "timeout" (504)', to?.code === 'timeout' && to.status === 504);
  const rl = await run(() => { const e = new Error('rate'); e.status = 429; throw e; });
  check('API 429 keeps its status for the server', rl?.status === 429);
  const bad = await FC.makeClaudeFood({ client: mock(() => ({ text: '{}' })), log: quiet }).askPhoto({ image: 'data:text/plain;base64,AAAA', stat: 'R', text: 't', schema: {} }).catch(e => e);
  check('not an image → bad request, nothing sent', bad?.status === 400);
  check('server: every failure says "search instead" and never echoes provider text', ['timeout', 'refusal'].every(code => S.failure(new FC.ClaudeFoodError(code, 1, 'secret provider text'))[1].fallback === 'search') && !JSON.stringify(S.failure(new Error('secret provider text'))).includes('secret'));
}

/* ---------- the server end to end, claude provider with a mock ---------- */
const answers = { photo: () => ({ text: JSON.stringify(plate) }) };
const server = mock(p => p.messages[0].content.some(c => c.type === 'image') ? answers.photo() : { text: JSON.stringify({ items: [{ id: 'dish:roti', heard: 'do roti', quantity: 2, unit: 'piece', confidence: 0.9 }, { id: 'dish:kadhi_pakora', heard: 'kadhi', quantity: 1, unit: 'plate', confidence: 0.85 }] }) });
S.setClaudeClient(server);
await new Promise(r => S.server.listen(0, r));
const base = `http://localhost:${S.server.address().port}`;
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
{
  const r = await post('/food-vision', { image: jpeg(640, 480), samples: 'fast' }), j = await r.json();
  check('server: photo answered by the claude provider', r.status === 200 && j.samples?.[0]?.items?.[0]?.dish === 'chicken_karahi', JSON.stringify(j));
  check('server: the photo is not kept (cache holds answers only)', !S.cacheHoldsImages());
  const big = await post('/food-vision', { image: jpeg(4000, 3000), samples: 'fast' });
  check('server: a huge image is refused before any AI call', big.status === 400);
  answers.photo = () => ({ stop_reason: 'refusal', text: '' });
  const ref = await post('/food-vision', { image: jpeg(641, 480), samples: 'fast' }), rj = await ref.json();
  check('server: refusal → 422 with fallback to manual search', ref.status === 422 && rj.fallback === 'search', `${ref.status} ${JSON.stringify(rj)}`);
  answers.photo = () => { throw new (class extends Error { name = 'APIConnectionTimeoutError'; })('t'); };
  const slow = await post('/food-vision', { image: jpeg(642, 480), samples: 'fast' }), sj = await slow.json();
  check('server: timeout → 504 with fallback to manual search', slow.status === 504 && sj.fallback === 'search', `${slow.status} ${JSON.stringify(sj)}`);
  const v = await post('/food-voice-parse', { text: 'do roti aur kadhi', shortlist: ['dish:roti', 'indb:ASC105', 'dish:<script>', 'evil:1'] }), vj = await v.json();
  check('voice parse: items with ids, quantities and units', v.status === 200 && vj.items[0].id === 'dish:roti' && vj.items[0].quantity === 2 && vj.items[1].unit === 'plate', JSON.stringify(vj));
  const sent = server.calls.at(-1).params;
  check('voice parse: Haiku at low effort; shortlist names come from the app\'s data, junk keys dropped', sent.model === 'claude-haiku-5-5' && sent.output_config.effort === 'low' && /indb:ASC105: Paneer parantha/.test(sent.messages[0].content[0].text) && !/script|evil/.test(sent.messages[0].content[0].text));
  const none = await post('/food-voice-parse', { text: '' });
  check('voice parse: empty text → 400', none.status === 400);
  const h = await (await fetch(base + '/health')).json();
  check('health: provider claude, voice model and a cost from real usage', h.provider === 'claude' && h.voiceParse === 'claude-haiku-5-5' && h.estCostUsd > 0, JSON.stringify(h));
  // 27 Dec 2026, deliberate (QK's AI scope): food photos are Haiku 5.5. The earlier default here was Sonnet 5.5 (QK, 10 Dec 2026), which disagreed with the policy.
  check('photo model is Haiku 5.5 when no model is named (QK, 27 Dec 2026)', h.model === 'claude-haiku-5-5', h.model);
}
S.server.close();

/* ---------- rate limits ---------- */
{
  const t = 1e12;
  let ok = 0; for (let i = 0; i < 25; i++) if (S.allow('11111111-2222-3333-4444-555555555555', t + i)) ok++;
  check('per-minute limit per signed-in client (20)', ok === 20);
  check('per-minute window slides', S.allow('11111111-2222-3333-4444-555555555555', t + 61e3));
  let d = 0; for (let i = 0; i < 5; i++) if (S.dailyAllow('u1', t, 3)) d++;
  check('daily Claude cap per client', d === 3);
  check('daily cap resets the next day', S.dailyAllow('u1', t + 864e5, 3));
}

/* ---------- consent and the minors gate (js/foodcloud.js) ---------- */
const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
{
  const ls = store(); let asked = 0;
  check('under 18 (or age unknown): not allowed, never asked', !C.askCloudConsent({ ls, ask: () => { asked++; return true; }, adult: false }) && asked === 0);
  check('adult: asked once with the consent line', C.askCloudConsent({ ls, ask: q => { asked++; return q.startsWith(C.CLOUD_FOOD_CONSENT); }, adult: true }) && asked === 1);
  check('adult: not asked again', C.askCloudConsent({ ls, ask: () => { asked++; return false; }, adult: true }) && asked === 1);
  C.setCloudFood(false, ls);
  check('switched off in settings: nothing allowed', !C.cloudFoodAllowed({ ls, adult: true }) && !C.askCloudConsent({ ls, ask: () => true, adult: true }));
  const ls2 = store();
  check('"no" to the question → off, nothing sent', !C.askCloudConsent({ ls: ls2, ask: () => false, adult: true }) && C.cloudFoodState(ls2).off);
  const { aiConsent } = await import('../js/foodphoto.js');
  const ls3 = store(); ls3.setItem('shred_ai_food_ok_v1', '1');
  // 20 Dec 2026 (pre-launch brief §5, consent belongs to the account): the earlier phone-wide yes has no account on it,
  // so it is "unconfirmed" and the person is asked again (asked, said no → nothing sent). The off switch still wins.
  // Before this date the assertion was "an earlier yes still counts", which QK's brief reverses on purpose.
  let asked3 = 0;
  check('photo consent: an earlier phone-wide yes is unconfirmed (asked again); the off switch wins', !aiConsent(ls3, () => { asked3++; return false; }) && asked3 === 1 && (C.setCloudFood(true, ls3), C.setCloudFood(false, ls3), !aiConsent(ls3, () => true)));
}

/* ---------- the voice fallback, phone side ---------- */
{
  const parse = (await import('../js/foodtext.js')).parseMeal;
  const sure = parse('do roti aur chicken karahi'), unsure = parse('do roti aur zzkadhi qqpakora wala salan');
  check('matcher sure → no cloud call', !C.needsCloud(sure));
  check('matcher unsure or found nothing → cloud', C.needsCloud(unsure) && C.needsCloud({ items: [], unknown: ['x'] }));
  // Voice: the matcher's own verdict (voiceFoodInfo().sure) decides, not the confidence number.
  const one = { items: [{ ref: { t: 'dish', id: 'roti' }, said: 'roti' }], unknown: [], confidence: 0.3 };
  check('voice sure:false → cloud even when every word was placed', C.needsCloud({ ...one, confidence: 1 }, undefined, false));
  check('voice sure:true and every word placed → no cloud, whatever the confidence number', !C.needsCloud(one, undefined, true));
  check('voice sure:true but a food it does not know ("anda kari") → cloud', C.needsCloud({ ...one, unknown: ['anda kari'] }, undefined, true));
  check('voice sure:true but nothing found → cloud', C.needsCloud({ items: [], unknown: [] }, undefined, true));
  const V = await import('../js/voicefood.js');
  check('voiceFoodInfo gives a sure flag the app passes on', typeof V.voiceFoodInfo('2 roti aur dal').sure === 'boolean');
  {
    let asked = 0; const fetchFn = async () => { asked++; return { ok: true, json: async () => ({ items: [] }) }; };
    const lsMem = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = String(v); } };
    const base = { transcript: 'roti', local: one, search: () => [], lookup: () => null, ls: lsMem, ask: () => true, adult: true, online: true, endpoint: 'https://x/food-voice-parse', fetchFn };
    await C.voiceFallback({ ...base, sure: true }); const afterSure = asked;
    await C.voiceFallback({ ...base, sure: false });
    check('voiceFallback: sure → no server call; unsure → one call', afterSure === 0 && asked === 1, `sure ${afterSure}, total ${asked}`);
  }
  check('matcher\'s own confidence is used when given', C.matcherConfidence({ items: [1], unknown: [], confidence: 0.3 }) === 0.3);
  const sl = C.shortlistFor(parse('paneer paratha aur xyz'), N.search);
  check('shortlist: the matcher\'s finds first, as "t:id" keys', sl.length > 0 && sl.every(k => /^(dish|indb|ing):/.test(k)));
  let fetched = 0;
  const fetchFn = async (url, init) => { fetched++; JSON.parse(init.body); return { ok: true, json: async () => ({ items: [{ id: 'dish:kadhi_pakora', heard: 'kadhi', quantity: 1, unit: 'plate', confidence: 0.9 }, { id: 'dish:roti', quantity: 2, unit: 'piece', confidence: 0.9 }, { id: 'other', quantity: 1, unit: 'serving', confidence: 0.9 }, { id: 'dish:biryani', quantity: 300, unit: 'g', confidence: 0.2 }] }) }; };
  const deps = { search: N.search, lookup: N.lookup, endpoint: 'http://x/food-voice-parse', fetchFn, ask: () => true, online: true };
  const got = await C.voiceFallback({ transcript: 'do roti aur zzkadhi', local: unsure, adult: true, ls: store(), ...deps });
  check('fallback: only what the phone missed, known ids, confident ones', got?.length === 1 && got[0].ref.id === 'kadhi_pakora' && got[0].opts.servings === 1 && got[0].cloud, JSON.stringify(got));
  const before = fetched;
  check('fallback: minors get nothing and nothing is sent', await C.voiceFallback({ transcript: 'kadhi', local: unsure, adult: false, ls: store(), ...deps }) === null && fetched === before);
  check('fallback: offline → nothing sent', await C.voiceFallback({ transcript: 'kadhi', local: unsure, adult: true, ls: store(), ...deps, online: false }) === null && fetched === before);
  check('fallback: matcher sure → nothing sent', await C.voiceFallback({ transcript: 'do roti', local: sure, adult: true, ls: store(), ...deps }) === null && fetched === before);
  const offLs = store(); C.setCloudFood(false, offLs);
  check('fallback: switched off → nothing sent', await C.voiceFallback({ transcript: 'kadhi', local: unsure, adult: true, ls: offLs, ...deps }) === null && fetched === before);
  const down = await C.voiceFallback({ transcript: 'kadhi', local: unsure, adult: true, ls: store(), ...deps, fetchFn: async () => ({ ok: false, status: 504 }) });
  check('fallback: server timeout/error → null (the app carries on as offline)', down === null);
  const g = C.toMealItems([{ id: 'dish:chicken_biryani', quantity: 350, unit: 'g', confidence: 0.9 }], N.lookup);
  check('grams → servings of the dish', g.length === 1 && g[0].opts.servings > 0, JSON.stringify(g));
}

console.log(fails ? `\n${fails} failed` : '\nall food Claude checks pass');
process.exit(fails ? 1 : 0);
