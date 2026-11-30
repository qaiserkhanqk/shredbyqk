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
  ['mma', /\bmma\b|mixed martial|\bufc\b|\bgrappl|\bbjj\b|jiu[- ]?jitsu|\bwrestl|\bcage fight/],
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
  football: [['gk', /goal ?keep|goalie|\bgk\b|keeper/], ['fb', /full[- ]?back|wing[- ]?back/], ['cb', /centre[- ]?back|center[- ]?back|\bcb\b|defender|defence|defense/],
    ['cdm', /defensive mid|\bcdm\b|holding mid|\bdm\b/], ['wide', /winger|wing\b|attacking mid|\bcam\b|number 10|no\.? ?10/], ['st', /striker|forward|\bst\b|centre forward|center forward/],
    ['cdm', /midfield/]],
  hockey: [['gk', /goal ?keep|goalie|keeper/], ['def', /defen/], ['mid', /midfield/], ['fwd', /forward|striker|attack/]],
  mma: [['grappler', /grappl|wrestl|bjj|jiu|ground/], ['striker', /strik|kickbox|muay|stand[- ]?up/], ['allround', /./]],
  boxing: [['pressure', /pressure|swarm|come forward|aggressive/], ['power', /power|puncher|knock ?out|\bko\b/], ['out', /out[- ]?box|technical|jab|move|./]],
  padel: [['left', /\bleft|rev[eé]s/], ['right', /./]],
  tennis: [['counter', /counter|defensive|retriev|grinder/], ['aggressive', /./]],
  squash: [['retrieve', /retriev|defensive|attrition/], ['attack', /./]],
};
const PHASE_RE = [['off', /off[- ]?season|no matches|break from (matches|games)/], ['in', /in[- ]?season|season (is on|has started|chal raha)|matches (this|every) week|tournament (is on|now)|league (is on|now)/],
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
