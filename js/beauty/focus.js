// "Today's focus" for hair and skin (14 Dec 2026 5/5 work (skin and hair)). The care plan (js/hair.js plan(),
// js/skinroutine.js) is built from what the person told us once; this adds the part that changes day to day, from the
// app's own logs: sleep, Body stress, food, water, sun and heat, where she is in her cycle (her phone only, only when
// she switched it on), and blood results already saved here.
//
// Rules
//  • Unknown stays unknown: an input that is missing makes NO card and is listed in `unknown`. Never treated as bad.
//  • Every card carries its evidence level (js/beauty/evidence.js LEVELS), its source and a basis: 'R' research-cited,
//    'C' convention, 'J' our judgement. Evidence and limits: docs/research/hair-skin-evidence-2026-12-14.md.
//  • Blood results: "ask your doctor" only. Never iron tablets, never a dose. Under 18: no blood or supplement cards.
//  • Cosmetic guidance: nothing here names a condition or promises a result. Where studies found nothing, it says so.
//  • Nothing here is synced or sent to a coach. Pure (no DOM); tests/beauty-focus.test.mjs.
import { everyFood } from '../hair.js';
import { LEVELS } from './evidence.js';
import { lifestyleDays, dayKey } from './patterns.js';

const DAY = 864e5;
export const SRC = Object.freeze({
  guo: 'Guo 2017, diet and hair loss, review (PMID 28243487, doi:10.5826/dpc.0701a01)',
  ironHair: 'Treister-Goltzman 2022, iron and hair loss in women, meta-analysis (PMID 35415182, doi:10.1159/000519952); Olsen 2010 found no link (PMID 20947203, doi:10.1016/j.jaad.2009.12.006)',
  almohanna: 'Almohanna 2019, vitamins and minerals in hair loss, review (PMID 30547302, doi:10.1007/s13555-018-0278-6)',
  zincHair: 'Kil 2013, zinc in the blood and hair loss (PMID 24371385, doi:10.5021/ad.2013.25.4.405)',
  thyroidHair: 'Vincent 2013, hair loss patterns and the thyroid (PMID 23960405, doi:10.4103/0974-7753.114701)',
  stressHair: 'Hadshiew 2004, stress and hair loss (PMID 15304082, doi:10.1111/j.0022-202X.2004.23237.x); Malkud 2015, shedding after a trigger, review (PMID 26500992, doi:10.7860/JCDR/2015/15219.6492)',
  uvHair: 'Sebetić 2008, UV damage of the hair (PMID 19138021)',
  season: 'Kunz 2009, seasons and hair shedding (PMID 19407435, doi:10.1159/000216832)',
  sunscreen: 'Hughes 2013, daily sunscreen and skin ageing, randomised trial (PMID 23732711, doi:10.7326/0003-4819-158-11-201306040-00002); Green 2011, sunscreen trial follow-up (PMID 21135266, doi:10.1200/JCO.2010.28.7078)',
  uvBands: 'World Health Organization UV index bands (convention)',
  gl: 'Smith 2007, low-glycaemic-load diet and acne, randomised trial (PMID 17616769, doi:10.1093/ajcn/86.1.107)',
  dairy: 'Juhl 2018, dairy and acne, meta-analysis of observational studies (PMID 30096883, doi:10.3390/nu10081049)',
  water: 'Akdeniz 2018, fluid intake and skin, systematic review (PMID 29392767, doi:10.1111/srt.12454)',
  sleepSkin: 'Sundelin 2013, sleep loss and how the face looks (PMID 23997369, doi:10.5665/sleep.2964)',
  stressSkin: 'Chiu 2003, acne and exam stress (PMID 12873885, doi:10.1001/archderm.139.7.897)',
  cycleSkin: 'Stoll 2001, the menstrual cycle and acne (PMID 11712049, doi:10.1067/mjd.2001.117382); Geller 2014, flare before a period (PMID 25161758)',
  zincSkin: 'Yee 2020, zinc in the blood and acne, meta-analysis (PMID 32860489, doi:10.1111/dth.14252)',
  judgement: 'Our judgement: no study found for this. A dermatologist reviews this line.',
});

/** Cut-offs. All are OUR JUDGEMENT [J] except the UV bands (WHO convention [C]); a clinician reviews them. */
export const CUT = Object.freeze({
  uvHigh: 6, uvVeryHigh: 8,       // [C] WHO UV index: 6–7 high, 8+ very high
  hotC: 35,                        // [J] "hot day" for sweat and scalp advice
  sleepQPoor: 5, sleepHShort: 6,   // [J] morning check-in: quality 5–7 of 7 (7 = awful), or under 6 hours
  sleepDays: 3,                    // [J] a check-in from the last 3 days
  stressDays: 5, stressHigh: 3,    // the Body stress "3 of 5 days" rule (js/bodyload.js BL.run)
  waterMin: 7, waterLow: 0.6,      // [J] yesterday under 60% of the person's own usual (median of 7+ logged days)
  foodMin: 10, foodHigh: 1.3,      // [J] last 3 days 30% above the person's own median (10+ logged days)
  bloodMaxDays: 365,               // the same "old result" line as the bloods plan (js/bloodsplan.js STALE_DAYS)
  max: 4,
});

const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const fmt = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Reads the app's own logs into plain inputs. Anything it cannot tell is null (unknown), never false.
 * opts: { N (js/nutrition.js, for food), now, uv (number|null), bloods: rows from js/bloods.js latestAll() }
 * @returns { sleepPoor, stress: 'run'|'high'|'ok'|null, waterLow, glycaemicHigh, dairyHigh, uv, tempC, bloods }
 */
export function gather(S = {}, { N = null, now = Date.now(), uv = null, bloods = [] } = {}) {
  const today = dayKey(now), out = { sleepPoor: null, stress: null, waterLow: null, glycaemicHigh: null, dairyHigh: null, uv: Number.isFinite(uv) ? uv : null, tempC: null, bloods: [] };
  const r = [...(S.readiness || [])].filter(x => Number.isFinite(x?.at) && now - x.at <= CUT.sleepDays * DAY && x.at <= now).sort((a, b) => b.at - a.at)[0];
  if (r && (Number.isFinite(r.sleepQ) || Number.isFinite(r.sleepH))) out.sleepPoor = (Number.isFinite(r.sleepQ) && r.sleepQ >= CUT.sleepQPoor) || (Number.isFinite(r.sleepH) && r.sleepH > 0 && r.sleepH < CUT.sleepHShort);
  // Body stress (js/bodyload.js keeps S.dayBrain.bodyLoad.days). The module may not exist: then the check-in is used.
  const days = S.dayBrain?.bodyLoad?.days;
  if (days && typeof days === 'object') {
    const last = [...Array(CUT.stressDays)].map((_, i) => days[dayKey(now - i * DAY)]?.l).filter(Boolean), high = last.filter(l => l === 'high' || l === 'very high').length;
    if (last.length) out.stress = high >= CUT.stressHigh ? 'run' : (days[today]?.l === 'high' || days[today]?.l === 'very high') ? 'high' : 'ok';
  }
  if (out.stress == null && r && Number.isFinite(r.stress)) out.stress = r.stress >= 5 ? 'high' : 'ok';
  const water = S.food?.water || {}, wk = Object.keys(water).filter(k => k < today && Number.isFinite(+water[k])).sort().slice(-28), yest = dayKey(now - DAY);
  if (wk.length >= CUT.waterMin && Number.isFinite(+water[yest])) { const m = median(wk.map(k => +water[k])); if (m > 0) out.waterLow = +water[yest] < CUT.waterLow * m; }
  if (N && S.food?.log?.length) {
    try {
      const keys = [...Array(28)].map((_, i) => dayKey(now - (i + 1) * DAY)), life = lifestyleDays(S, N, keys);
      for (const [f, key] of [['glycaemic', 'glycaemicHigh'], ['dairy', 'dairyHigh']]) {
        const all = keys.map(k => life[k]?.[f]).filter(v => v != null), recent = keys.slice(0, 3).map(k => life[k]?.[f]).filter(v => v != null);
        if (all.length >= CUT.foodMin && recent.length >= 2) { const m = median(all); out[key] = m > 0 ? mean(recent) > CUT.foodHigh * m : false; }
      }
    } catch { /* food data unreadable: stays unknown */ }
  }
  const fc = S.weather;
  if (fc?.hours && now - (fc.fetchedAt || 0) <= 180 * 60e3) { const d = new Date(now), h = fc.hours[`${today}T${String(d.getHours()).padStart(2, '0')}:00`]; if (h && Number.isFinite(h.t)) out.tempC = Number.isFinite(h.feels) ? h.feels : h.t; }
  out.bloods = (bloods || []).filter(b => ['ferritin', 'vitd', 'tsh', 'zinc'].includes(b?.entry?.id) && !b.invalid)
    .map(b => ({ id: b.entry.id, name: b.marker?.name || b.entry.id, at: b.entry.at, where: b.where || null, range: b.rangeSource || 'none', old: now - b.entry.at > CUT.bloodMaxDays * DAY }));
  return out;
}

const card = (id, title, text, level, source, basis, x = {}) => ({ id, title, text, level, levelLabel: LEVELS[level]?.label || '', source, basis, weight: 0, ...x });
const BLOOD_NAME = { ferritin: 'ferritin (iron stores)', vitd: 'vitamin D', tsh: 'TSH (thyroid)', zinc: 'zinc' };
const BLOOD_SRC = { hair: { ferritin: SRC.ironHair, vitd: SRC.almohanna, tsh: SRC.thyroidHair, zinc: SRC.zincHair }, skin: { zinc: SRC.zincSkin } };

function bloodCards(kind, bloods = []) {
  const out = [];
  for (const b of bloods) {
    const src = BLOOD_SRC[kind][b.id]; if (!src || b.old) continue;
    const side = b.where === 'below' ? 'below' : b.where === 'above' ? 'above' : null; if (!side) continue; // in range, or no range: nothing to say
    const range = b.range === 'lab' ? 'your lab\'s range' : 'the typical adult range (labs differ)';
    const extra = b.id === 'ferritin' ? ' Do not start iron tablets yourself: too much iron can harm you. Iron-rich food is fine.' : b.id === 'zinc' || b.id === 'vitd' ? ' Ask before taking a supplement for it.' : '';
    out.push(card(`blood-${b.id}`, `Ask your doctor about your ${BLOOD_NAME[b.id]}`, `Your result from ${fmt(b.at)} was ${side} ${range}. In studies, people with ${kind === 'hair' ? 'hair loss' : 'acne'} more often had results like this, but that does not show it is the reason for yours. Your doctor can say what it means for you.${extra}`,
      'limited', src, 'R', { doctor: true, weight: 10 }));
  }
  return out;
}

/** What the app cannot tell today, in plain words (shown small under the cards). */
function unknowns(kind, i) {
  const u = [];
  if (i.sleepPoor == null) u.push('sleep (no check-in in the last 3 days)');
  if (i.stress == null) u.push('stress');
  if (kind === 'skin' && i.uv == null) u.push('UV (pick your city in Me > Profile)');
  if (kind === 'skin' && i.glycaemicHigh == null) u.push('food (not enough logged days)');
  if (kind === 'hair' && i.foodLow == null) u.push('food (not enough fully logged days)');
  if (i.cycle === undefined) { /* not asked: men, or cycle link off */ } else if (i.cycle == null) u.push('cycle (no dates available)');
  return u;
}
export const HONEST = Object.freeze({
  hair: ['No study shows that drinking more water changes hair growth or shedding.', 'No study shows that the phase of your cycle changes how much hair you shed.', 'Vitamin and mineral tablets have not been shown to help hair unless a blood test shows you are low.'],
  skin: ['Evidence that drinking extra water changes skin is weak.', 'No study shows that exercise "cleanses" pores.', 'Links between food and skin come mostly from studies of acne; they may not apply to you.'],
});

/**
 * Today's focus. kind: 'hair' | 'skin'.
 * inputs: gather() output plus { minor, foodLow (hair: true|false|null), losing (hair: shedding or thinning is a
 *   concern), acne (skin: breakouts are a concern), cycle: undefined (not used) | null (unknown) |
 *   { day: n|null, daysToNext: n|null }, trainedToday }
 * @returns { cards: [{ id, title, text, level, levelLabel, source, basis, doctor? }], unknown: [string], honest: [string] }
 */
export function focus(kind, inputs = {}) {
  const i = inputs, c = [], minor = !!i.minor, name = i.name || everyFood; // name: js/hair-foods.js foodWords
  if (!minor) c.push(...bloodCards(kind, i.bloods));
  const period = i.cycle && Number.isFinite(i.cycle.day) && i.cycle.day >= 1 && i.cycle.day <= 7;
  const before = i.cycle && Number.isFinite(i.cycle.daysToNext) && i.cycle.daysToNext >= 0 && i.cycle.daysToNext <= 7;
  if (kind === 'hair') {
    if (i.stress === 'run' || i.stress === 'high') c.push(card('stress', i.stress === 'run' ? 'A demanding few days' : 'A demanding day', 'Extra shedding can follow a hard stretch by about 3 months, and for many people it settles by itself. Nothing to change in your hair care: be gentle with it, and rest where you can.', 'limited', SRC.stressHair, 'R', { weight: i.stress === 'run' ? 6 : 4 }));
    if (i.foodLow === true) c.push(card('eat', 'Eat enough this week', minor ? 'Your food log has been well under your targets. Regular meals with some protein at each one matter for hair.' : 'Your food log has been well under your targets on most days. Very low-calorie or low-protein eating is linked with more shedding: have protein at each meal (' + name([['eggs', 'egg'], ['daal'], ['chicken', 'chicken'], ['fish', 'fish'], ['dahi', 'dairy']]) + ').', 'limited', SRC.guo, 'R', { weight: 7 }));
    if ((period || i.losing) && i.foodLow !== true) c.push(card('ironFood', 'Iron-rich food', `${period ? 'You are in the first week of your cycle. ' : ''}Have an iron-rich dish today: ${name([['palak gosht', 'meat'], ['qeema', 'meat'], ['cholay'], ['daal']])}, with lemon or fruit on the side. Studies of iron and hair disagree, so this is ordinary good eating, not a fix. No iron tablets without a doctor.`, 'limited', SRC.ironHair, period && !i.losing ? 'J' : 'R', { weight: 3 }));
    if (i.uv != null && i.uv >= CUT.uvHigh) c.push(card('sun', 'Cover your hair in the midday sun', `UV is about ${i.uv} now (${i.uv >= CUT.uvVeryHigh ? 'very high' : 'high'}). Strong sun dries the hair shaft and fades colour: a hat or scarf is enough.`, 'limited', `${SRC.uvHair}; ${SRC.uvBands}`, 'R', { weight: i.uv >= CUT.uvVeryHigh ? 5 : 2 }));
    if (i.tempC != null && i.tempC >= CUT.hotC) c.push(card('heat', 'A hot day', `It feels like about ${Math.round(i.tempC)}°C. If your scalp is sweaty, washing it today is fine: wash as often as your scalp needs.`, 'guidance', SRC.judgement, 'J', { weight: 1 }));
    if (i.sleepPoor === true) c.push(card('sleep', 'A short or poor night', 'No study shows that one bad night changes your hair. Poor sleep and stress often go together, so an early night is worth it for other reasons.', 'none', SRC.judgement, 'J', { weight: 1 }));
  } else {
    if (i.uv != null && i.uv >= 3) c.push(card('sun', i.uv >= CUT.uvVeryHigh ? 'SPF 50, hat and shade' : 'Sunscreen today', `UV is about ${i.uv} now. ${i.uv >= CUT.uvVeryHigh ? 'SPF 50, a hat and shade, and stay out of long midday sun.' : i.uv >= CUT.uvHigh ? 'SPF 30 or more, again every 2 hours outside, and shade around midday.' : 'SPF 30 or more if you are outside for more than a few minutes.'} In a 4-year trial, daily sunscreen slowed visible skin ageing.`, 'strong', `${SRC.sunscreen}; ${SRC.uvBands}`, 'R', { weight: i.uv >= CUT.uvVeryHigh ? 9 : 6 }));
    if (before) c.push(card('cycle', 'The week before your period', 'Many women with breakouts notice more of them in the week before a period. Keep your routine steady and leave new products for another week.', 'limited', SRC.cycleSkin, 'R', { weight: 5 }));
    if (i.acne && i.glycaemicHigh === true) c.push(card('gl', 'Fewer sweet and refined foods', 'Your last few days had more refined grains and sugar than your usual. In a 12-week trial, a lower-glycaemic diet went with fewer breakouts. Swap one sweet drink or white-flour item today.', 'moderate', SRC.gl, 'R', { weight: 4 }));
    if (i.acne && i.dairyHigh === true) c.push(card('dairy', 'A lot of dairy lately', 'Your last few days had more milk and dairy than your usual. Studies link milk with breakouts in some people, but they only observed people and cannot show cause. No need to cut it out: see whether your own records show a pattern.', 'limited', SRC.dairy, 'R', { weight: 2 }));
    if (i.sleepPoor === true) c.push(card('sleep', 'A short or poor night', 'After lost sleep, faces look more tired in studies (paler skin, darker under the eyes). It passes with sleep. Keep tonight\'s routine short and get to bed.', 'limited', SRC.sleepSkin, 'R', { weight: 3 }));
    if (i.stress === 'run' || i.stress === 'high') c.push(card('stress', 'A demanding stretch', 'In one study, students\' breakouts were worse around exams. Keep to your usual routine, and do not add new products to make up for it.', 'limited', SRC.stressSkin, 'R', { weight: 3 }));
    if ((i.tempC != null && i.tempC >= CUT.hotC) || i.trainedToday) c.push(card('sweat', i.trainedToday ? 'After training' : 'A hot day', 'Rinse sweat off with water or a gentle cleanser when you can, then moisturise. Sweat itself does not clean the skin.', 'guidance', SRC.judgement, 'J', { weight: 1 }));
    if (i.waterLow === true) c.push(card('water', 'Less water than your usual yesterday', 'Drinking enough is good for you in general. Evidence that extra water changes skin is weak, so no promises here.', 'limited', SRC.water, 'R', { weight: 0 }));
  }
  const rank = x => (x.doctor ? 100 : 0) + x.weight * 2 + (LEVELS[x.level]?.rank ?? 0);
  let cards = c.sort((a, b) => rank(b) - rank(a)).slice(0, CUT.max).map(({ weight, ...x }) => x);
  if (minor) cards = cards.filter(x => !x.doctor);
  return { cards, unknown: unknowns(kind, i), honest: HONEST[kind] };
}

/* ---------- Red flags: what each "see a dermatologist" line rests on ---------- */
// The lines themselves live in js/hair.js DOCTOR_LINES, js/skin.js SEE_A_DOCTOR and js/skinroutine.js RED_FLAGS. They
// describe what the person sees; none names a condition. basis 'C' = standard clinical advice with no single study.
export const SEE_WHO = 'See a dermatologist, or your own doctor first if that is easier. This app cannot tell you what it is.';
export const RED_FLAG_SOURCES = Object.freeze({
  hair: {
    patches: { basis: 'R', source: 'Strazzulla 2018, patchy hair loss, review (PMID 29241771, doi:10.1016/j.jaad.2017.04.1141)' },
    sudden: { basis: 'R', source: 'Malkud 2015, sudden shedding, review (PMID 26500992, doi:10.7860/JCDR/2015/15219.6492)' },
    scalpSore: { basis: 'C', source: 'Standard dermatology advice (convention): a sore, red or scaling scalp with hair loss needs to be looked at.' },
    brows: { basis: 'R', source: 'Vincent 2013, hair loss patterns and the thyroid (PMID 23960405, doi:10.4103/0974-7753.114701); Strazzulla 2018 (PMID 29241771)' },
    hairline: { basis: 'C', source: 'Standard dermatology advice (convention): pattern thinning is assessed by a doctor.' },
    hormone: { basis: 'R', source: '2023 international PCOS guideline (PMID 37589624, doi:10.1016/j.fertnstert.2023.07.025)' },
    long: { basis: 'R', source: 'Malkud 2015: shedding that lasts beyond a few months is assessed (PMID 26500992)' },
    counts: { basis: 'J', source: 'Our judgement, built on Malkud 2015 (PMID 26500992): the comb count is the person\'s own measure.' },
  },
  skin: {
    mole: { basis: 'R', source: 'Abbasi 2004, the ABCDE signs including a changing mole (PMID 15585738, doi:10.1001/jama.292.22.2771); Grob 1998, the mole that looks unlike the others (PMID 9449921, doi:10.1001/archderm.134.1.103-a)' },
    acne: { basis: 'R', source: 'American Academy of Dermatology acne guideline 2016 (PMID 26897386, doi:10.1016/j.jaad.2015.12.037)' },
    rash: { basis: 'C', source: 'Standard medical advice (convention): a spreading or blistering rash, or one with fever, needs a doctor promptly.' },
    itch: { basis: 'C', source: 'Standard medical advice (convention).' },
    product: { basis: 'C', source: 'Standard dermatology advice (convention): stop a product that burns or swells the skin.' },
  },
});
