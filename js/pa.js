// Muhammad as a personal assistant: he does the thing, instead of telling the client where to tap.
// QK, 2026-11-30: "I told him I'm an athlete, I play cricket and I'm a fast bowler. It should have set me up, but it said go
// to this, train this, pick this… Muhammad is their PA." Pure functions (tested in tests/pa.test.mjs); the app acts on them.
import { SPORTS, PHASES } from './athletes.js';

const has = (t, re) => re.test(t);
// The sport, from how people actually say it (English and Roman Urdu).
const SPORT_RE = [
  ['cricket', /\bcricket|\bbowl(er|ing)\b|\bbats?man|\bbatter\b|\bwicket ?keep|\bspinner|\bpacer|\bfast bowl|\bseam(er)?\b|\ball[- ]?rounder/],
  ['hockey', /\bhockey/],
  ['football', /\bfootball|\bsoccer|\bfutbol|\bstriker\b(?!.*\b(mma|boxing|fight))|\bwinger|\bcentre[- ]?back|\bcenter[- ]?back|\bfull[- ]?back|\bwing[- ]?back|\bmidfield/],
  ['mma', /\bmma\b|mixed martial|\bufc\b|\bcage fight/],
  // 18 Dec 2026: the four combat sports have their own profiles now (they were read as MMA before).
  ['wrestling', /\bwrestl|\bkushti|greco[- ]?roman|freestyle wrest/],
  ['bjj', /\bbjj\b|jiu[- ]?jitsu|ju[- ]?jitsu|\bgrappl|\bno[- ]?gi\b/],
  ['taekwondo', /taek ?won ?do|tae kwon do|\btkd\b/],
  ['muayThai', /muay ?thai|thai box|\bkick ?box/],
  ['boxing', /\bbox(ing|er)\b/],
  ['padel', /\bpadel|\bpaddle\b/],
  ['tennis', /\btennis/],
  ['squash', /\bsquash\b/],
];
// The position or style inside each sport. First match wins; the last entry is the default.
const ROLE_RE = {
  cricket: [['fastFront', /front[- ]?on/], ['fastMixed', /mixed action/], ['fastSide', /fast|pace|pacer|quick|seam|side[- ]?on|tez/],
    ['spin', /spin|leg[- ]?break|off[- ]?break|googly/], ['keeper', /keep(er|ing)/], ['allrounder', /all[- ]?rounder/],
    ['batPower', /power|hitter|big hit|six(es)?|t20 batter/], ['batClassic', /bat(s?man|ter|ting)|opener|top order|middle order/]],
  football: [['gk', /goal ?keep|goalie|\bgk\b|keeper/], ['cam', /number ?10|\bno\.? ?10\b|\bcam\b|attacking mid|playmaker/], ['cm', /box[- ]to[- ]box|central mid|centre mid|\bcm\b/], ['fb', /full[- ]?back|wing[- ]?back/], ['cb', /centre[- ]?back|center[- ]?back|\bcb\b|defender|defence|defense/],
    ['cdm', /defensive mid|\bcdm\b|holding mid|\bdm\b/], ['wide', /winger|wing\b|attacking mid|\bcam\b|number 10|no\.? ?10/], ['st', /striker|forward|\bst\b|centre forward|center forward/],
    ['cdm', /midfield/]],
  hockey: [['gk', /goal ?keep|goalie|keeper/], ['def', /defen/], ['mid', /midfield/], ['fwd', /forward|striker|attack/]],
  mma: [['grappler', /grappl|wrestl|bjj|jiu|ground/], ['striker', /strik|kickbox|muay|stand[- ]?up/], ['allround', /./]],
  wrestling: [['heavy', /heavy|\b(8[6-9]|9\d|1[0-2]\d|130) ?kg|super ?heavy/], ['light', /./]],
  bjj: [['nogi', /no[- ]?gi|grappl/], ['gi', /./]],
  taekwondo: [['counter', /counter|defensive|wait/], ['attacker', /./]],
  muayThai: [['clinch', /clinch|knee/], ['kicker', /./]],
  boxing: [['pressure', /pressure|swarm|come forward|aggressive/], ['power', /power|puncher|knock ?out|\bko\b/], ['out', /out[- ]?box|technical|jab|move|./]],
  padel: [['left', /\bleft|rev[eé]s/], ['right', /./]],
  tennis: [['counter', /counter|defensive|retriev|grinder/], ['aggressive', /./]],
  squash: [['retrieve', /retriev|defensive|attrition/], ['attack', /./]],
};
const PHASE_RE = [['rtp', /back from (an )?injury|return(ing)? (to play|from injury)|coming back from|after (my|an) injury|injury se wapas/], ['peak', /\btaper|peaking|fight week|race week|big (match|game|tournament|fight|race) (is )?(next|this) week/], ['off', /off[- ]?season|no matches|break from (matches|games)/], ['in', /in[- ]?season|season (is on|has started|chal raha)|matches (this|every) week|tournament (is on|now)|league (is on|now)/],
  ['pre', /pre[- ]?season|before the season|season (starts|is coming)/]];
// It's about them playing the sport, not watching it.
const PLAYS = /\bplay(s|ing|er)?\b|\bathlete|\bi'?m an?\b|\bi am an?\b|\baaye? an?\b|\bkhel(ta|ti|tay|te|na)?\b|\bcompet|\bprofessional|\bclub\b|\bteam\b|\bacademy|\bposition\b|\bbowl(er|ing)|\bbats?man|\bbatter|\bkeeper|\bstriker|\bwinger|\bdefender|\bfighter|\bboxer/;

/** "I play cricket, I'm a fast bowler" → { sport, role, phase, guessed: ['phase'] } or null. */
export function sportIntent(text) {
  const t = String(text || '').toLowerCase();
  if (!PLAYS.test(t)) return null;
  const sport = SPORT_RE.find(([, re]) => has(t, re))?.[0];
  if (!sport || !SPORTS.some(s => s.id === sport)) return null;
  const roles = ROLE_RE[sport] || [];
  const matched = roles.find(([, re]) => re.source !== '.' && has(t, re));
  const role = (matched || roles[roles.length - 1] || [SPORTS.find(s => s.id === sport).roles[0].id])[0];
  const ph = PHASE_RE.find(([, re]) => has(t, re))?.[0];
  const guessed = [...(matched ? [] : ['role']), ...(ph ? [] : ['phase'])];
  return { sport, role, phase: ph || 'pre', guessed };
}

/** What Muhammad says after setting it up. lang 'roman' | 'en'. */
export function sportReply({ sport, role, phase, guessed }, { programName = '', today = [], lang = 'en' } = {}) {
  const sp = SPORTS.find(s => s.id === sport), r = sp?.roles.find(x => x.id === role), ph = PHASES.find(p => p.id === phase);
  const list = today.slice(0, 4).join(', ');
  const ask = [];
  if (guessed.includes('role')) ask.push(lang === 'roman' ? `position "${r.name}" rakhi hai` : `I've put you as "${r.name}"`);
  if (guessed.includes('phase')) ask.push(lang === 'roman' ? 'season ka phase pre-season rakha hai' : 'I assumed pre-season');
  const fix = ask.length ? (lang === 'roman' ? ` (${ask.join(', ')}; ghalat ho to "Change" dabayein.)` : ` (${ask.join('; ')}. Tap Change if that's not right.)`) : '';
  return lang === 'roman'
    ? `Ho gaya ✅ Aap ka ${sp.name} plan set kar diya: ${r.name}, ${ph.name.toLowerCase()}.${fix}${list ? ` Aaj: ${list}.` : ''} Shuru karein?`
    : `Done ✅ I've set up your ${sp.name} plan: ${r.name}, ${ph.name.toLowerCase()}.${fix}${list ? ` Today: ${list}.` : ''} Ready to start?`;
}

/* ---------- Muhammad knows who he's talking to (QK, 2026-11-30) ----------
   "Even if it's a hi, Muhammad should check their profile… if someone is an athlete, guide them to the performance lab;
   came from injury, guide them to injury rehab and tell them how; fat loss or muscle, accordingly." */
const GREET = /^\s*(hi+|hello|hey+|yo|salam|salaam|assalam\w*|as-?salamu?\w*|aoa|slm|good (morning|afternoon|evening)|kya haal\w*|kia haal\w*|kaise ho|kese ho|how are you|how r u|sup|wassup|muhammad|mohammed|mohammad)\b/i;
/** A short greeting ("hi", "salam Muhammad", "kya haal hai yaar"), not a question that happens to start with hi. */
export const isGreeting = text => { const t = String(text || '').trim(); return GREET.test(t) && t.split(/\s+/).length <= 6 && !/\?.+/.test(t) && !/\b(khaya|ate|eat|pain|dard|plan|workout|weight)\b/i.test(t); };
/** "I'm an athlete" / "sports performance" with no sport named. */
export const athleteNoSport = text => /\bathlete|sports? performance|performance lab|perform better (at|in) my sport|khiladi\b/i.test(String(text || '')) && !sportIntent(text);
/** Coming back from an injury ("rehab", "recovering from ACL surgery", "physio said…"). */
const GENERAL = /\b(why|does|do|is|are|can|should|how (long|much|many|does|do)|what|which|evidence|study|research|source|kyu+n?|kya|kitn[aei]|kab)\b/i, OWN_STATE = /\b(i'?m (recover|back|coming|doing|in rehab|\d)|i (had|have|tore|did|hurt|just)|recovering|coming back|operation (hua|hui)|surgery (hui|hua)|mera|meri|mujhe|my (\w+ ){0,3}(surgery|operation|injury|rehab|tear|sprain|reconstruction|physio)|(\d+|two|three|four|five|six|few) (days?|weeks?|months?) (after|post|since|out))\b/i;
/** 31 Dec 2026: "why is my tendon allowed to hurt" got "I've told QK"; a general question goes on to its answer. */
export const rehabTalk = text => !(GENERAL.test(String(text || '')) && !OWN_STATE.test(String(text || ''))) && /\brehab|recover(ing|y)? from|after (my )?(surgery|operation|injury)|\bacl\b|\bmeniscus|\bphysio|\btendon|\bsprain(ed)?|post[- ]?op/i.test(String(text || ''));

/** What kind of client: 'rehab' (an active rehab programme), 'athlete' (a sport plan), 'fatloss', 'muscle' or 'general'. */
export function clientKind({ rehab = null, athlete = null, goal = '' } = {}) {
  if (rehab) return 'rehab';
  if (athlete) return 'athlete';
  if (/lose|fat|cut|shred|weight ?loss/i.test(goal)) return 'fatloss';
  if (/muscle|gain|bulk|mass|recomp|physique|strength|power/i.test(goal)) return 'muscle';
  return 'general';
}

/**
 * Muhammad's opening for this client, in their language. ctx: { name, goal, rehab: { name, phase, phases, phaseName,
 * today: [...] }, athlete: { label }, workout: { name, items, done, rest }, food: { kcalLeft, proteinLeft } }.
 * Returns { reply, acts: [{ label, a }] } — a: 'start' | 'go:rehab' | 'go:combine' | 'go:food' | 'sport'.
 */
export function greetReply(ctx = {}, lang = 'en', said = '') {
  const R = lang === 'roman', n = ctx.name ? ` ${ctx.name}` : '', kind = clientKind(ctx), w = ctx.workout, f = ctx.food;
  const hi = /salam|salaam|assalam|\baoa\b|\bslm\b/i.test(said) ? `Wa alaikum salam${n}!` : R ? `Hi${n}!` : `Hey${n}!`;
  const items = w?.items?.length ? w.items.slice(0, 3).map(x => x.replace(/\s+\d.*$/, '')).join(', ') : '';
  const today = !w ? '' : w.done ? (R ? ' Aaj ka workout ho gaya, shabash.' : ' Today\'s workout is done, well done.')
    : w.rest ? (R ? ' Aaj rest day hai.' : ' Today is a rest day.') : (R ? ` Aaj: ${w.name}${items ? ` (${items})` : ''}.` : ` Today: ${w.name}${items ? ` (${items})` : ''}.`);
  const left = f && f.kcalLeft != null ? (R ? ` ${f.kcalLeft.toLocaleString('en-GB')} kcal aur ${f.proteinLeft} g protein baqi hain.` : ` ${f.kcalLeft.toLocaleString('en-GB')} kcal and ${f.proteinLeft} g protein left today.`) : '';
  const start = w && !w.done && !w.rest ? [{ label: R ? 'Workout shuru' : 'Start today\'s session', a: 'start' }] : [];
  if (kind === 'rehab') {
    const r = ctx.rehab, ex = (r.today || []).slice(0, 3).join(', ');
    return { reply: R ? `${hi} Aap ka ${r.name} programme, phase ${r.phase} of ${r.phases}: ${r.phaseName}.${ex ? ` Aaj: ${ex}.` : ''} Exercise ke dauran dard ${r.painLimit ?? 3}/10 se zyada ho to ruk jayein aur QK ko batayein.`
      : `${hi} Your ${r.name} programme, phase ${r.phase} of ${r.phases}: ${r.phaseName}.${ex ? ` Today: ${ex}.` : ''} If pain goes above ${r.painLimit ?? 3} out of 10 during an exercise, stop and tell QK.`,
      acts: [{ label: R ? 'Rehab kholein' : 'Open my rehab', a: 'go:rehab' }] };
  }
  if (kind === 'athlete') return { reply: `${hi} ${ctx.athlete.label}.${today}${R ? ' Speed ya power check karni ho to Performance Lab mein test kar lein.' : ' Want to check your speed or power? The Performance Lab tests it.'}`,
    acts: [...start, { label: 'Performance Lab', a: 'go:combine' }] };
  const aim = kind === 'fatloss' ? (R ? ' Fat loss ka plan chal raha hai.' : ' Fat loss is on track when the numbers are.') : kind === 'muscle' ? (R ? ' Muscle ke liye protein poora karna zaroori hai.' : ' For muscle, hitting your protein is the big one.') : '';
  return { reply: `${hi}${today}${left}${aim} ${R ? 'Bataiye, kis cheez mein madad karun?' : 'What can I help with?'}`.replace(/\s+/g, ' ').trim(),
    acts: [...start, { label: R ? 'Khana log karein' : 'Log food', a: 'go:food' }] };
}

/** "I'm an athlete" with no sport: ask which, and offer the tests. */
export function athleteReply(lang = 'en') {
  return lang === 'roman'
    ? { reply: 'Zabardast! Aap ka sport kaunsa hai, aur position kya hai? Bata dein (jaise "cricket, fast bowler") aur main plan set kar dunga. Pehle apni speed aur power test karni ho to Performance Lab mein Athlete Combine hai.', acts: [{ label: 'Sport chunein', a: 'sport' }, { label: 'Performance Lab', a: 'go:combine' }] }
    : { reply: 'Great! Which sport do you play, and in what position? Tell me (like "cricket, fast bowler") and I\'ll set your plan up. Want to test your speed and power first? The Athlete Combine in the Performance Lab does that.', acts: [{ label: 'Pick my sport', a: 'sport' }, { label: 'Performance Lab', a: 'go:combine' }] };
}
/** Coming back from injury, no programme yet: the Rehab section, and QK hears about it. */
export function rehabReply(lang = 'en', coach = 'QK') {
  return lang === 'roman'
    ? { reply: `${coach} ko bata diya hai, woh khud dekhenge. Tab tak Rehab section mein apni injury chunein: woh kuch sawal pooch kar har phase ki exercises deta hai, aur dard ke hisaab se aage barhata hai.`, acts: [{ label: 'Rehab kholein', a: 'go:rehab' }] }
    : { reply: `I've told ${coach}, he'll look at it himself. Meanwhile, open Rehab and pick your injury: it asks a few questions, then gives you each phase's exercises and moves you on as the pain allows.`, acts: [{ label: 'Open Rehab', a: 'go:rehab' }] };
}
