// "About the menstrual cycle" (QK, 29 Dec 2026: as much information as possible). Short general facts, plus her own
// figures where she has logged them. Pure: no storage, no DOM. No source is drawn on the page (QK's rule); each topic's
// sources are here and in docs/cycle-logic.md, section 7. It names no condition and gives no dose.
import { THRESHOLDS } from './doctorchecks.js';

export const LEARN_SOURCES = Object.freeze({
  bull2019: 'https://doi.org/10.1038/s41746-019-0152-7', faust2019: 'https://doi.org/10.1016/j.fertnstert.2019.05.008',
  wilcox1995: 'https://doi.org/10.1056/NEJM199512073332301', wilcox2000: 'https://doi.org/10.1136/bmj.321.7271.1259',
  johnson2018: 'https://doi.org/10.1080/03007995.2018.1475348', bouchard2026: 'https://doi.org/10.1016/j.rbmo.2026.105881',
  figo2018: 'https://doi.org/10.1002/ijgo.12666', acog651: 'https://pubmed.ncbi.nlm.nih.gov/26595586/',
  acogPmd: 'https://doi.org/10.1097/AOG.0000000000005426', mcnulty2020: 'https://doi.org/10.1007/s40279-020-01319-3',
  armour2019: 'https://doi.org/10.1002/14651858.CD004142.pub4', heat2018: 'https://doi.org/10.1038/s41598-018-34303-z',
  ng88: 'https://www.nice.org.uk/guidance/ng88', ng73: 'https://www.nice.org.uk/guidance/ng73',
});
export const PARTS = Object.freeze({ period: 'Period', before: 'Before ovulation', fertile: 'Fertile days', after: 'After ovulation' });

/**
 * @param o { adult, hideTopics, hormonal, fertile: her status allows estimated fertile days, midlife: perimenopause or menopause, own: { typical, min, max, period } from her logs, any of them null }
 * @returns {Array<{ id, title, open, lines: string[], sources: string[] }>} open: drawn unfolded (when to see a doctor)
 */
export function learnTopics({ adult = false, hideTopics = false, hormonal = false, midlife = false, fertile: allowed = false, own = {} } = {}) {
  const T = THRESHOLDS, fertile = adult && !hideTopics && allowed, timing = !hormonal && !midlife, mine = [];
  if (own.typical) mine.push(`Yours: about ${own.typical} days${own.min != null && own.max > own.min ? `, from ${own.min} to ${own.max}` : ''}.`);
  if (own.period) mine.push(`Your period: about ${own.period} day${own.period === 1 ? '' : 's'}.`);
  return [
    { id: 'parts', title: 'The four parts', sources: ['bull2019', 'faust2019', 'bouchard2026'], lines: [
      ...(hormonal ? ['Hormonal contraception changes this. On the pill, bleeds follow the pill. With an implant, injection or hormonal coil they can be irregular or stop.', 'Without it, a cycle has these parts:'] : []),
      'Period: the lining of the womb comes away. Day 1 is the first day of bleeding.',
      'Before ovulation: oestrogen rises, an egg gets ready and the lining grows again. This part varies the most.',
      'Ovulation: an egg is released. Some cycles have none.',
      `After ovulation: progesterone rises and you may feel a little warmer. ${hideTopics ? 'Then' : 'Without a pregnancy,'} both hormones fall and the next period starts.`] },
    { id: 'usual', title: 'What is usual', sources: ['figo2018', 'acog651', 'bull2019'], lines: [...mine,
      ...(midlife ? ['Around menopause, cycles often change and then stop.'] : []), ...(adult ? [`Adults: ${T.CYCLE_MIN_DAYS} to ${T.CYCLE_MAX_DAYS} days from one period to the next.`, 'A period usually lasts up to 8 days.', 'A few days of difference from cycle to cycle is common.', 'Cycles often get a little shorter from 25 to 45.']
        : ['In the first years, 21 to 45 days from one period to the next is common.', 'It often becomes more regular with time.'])] },
    ...(fertile ? [{ id: 'fertile', title: 'Fertile days', sources: ['wilcox1995', 'wilcox2000', 'faust2019', 'johnson2018'], lines: [
      'About six days: the five before ovulation and the day itself.', 'The chance of pregnancy is highest just before ovulation.',
      'They move, even with regular cycles. An app using dates alone finds the exact ovulation day about 1 time in 5 at best.',
      'Pregnancy can happen outside the days shown. Do not use them as contraception.'] }] : []),
    { id: 'feel', title: 'What you may notice', sources: ['faust2019', 'acogPmd'], lines: ['Period: cramps, a sore back or feeling tired.',
      `Around ovulation: clear, slippery discharge, a mild ache low in the tummy${fertile ? ', or a higher sex drive' : ''}.`, 'Before a period: tender breasts, bloating, or feeling low or irritable.', 'Many people notice little or nothing. That is fine too.'] },
    { id: 'train', title: 'Training and food', sources: ['mcnulty2020', 'armour2019', 'heat2018', 'ng88'], lines: ['You can train in every part of your cycle. On average, strength and stamina change very little.', 'Go by how you feel. An easier day is fine.',
      'Regular exercise may ease period pain. Heat can help too.', 'Heavy periods can lower your iron. Ask your doctor about a blood test.'] },
    { id: 'doctor', title: 'When to see a doctor', open: true, sources: ['figo2018', 'acog651', 'ng88', 'ng73', 'acogPmd'], lines: [...(!timing ? [] : ['No period for 3 months.']), ...(!timing ? [] : adult ? [`Cycles often shorter than ${T.CYCLE_MIN_DAYS} or longer than ${T.CYCLE_MAX_DAYS} days.`] : ['Cycles often shorter than 21 or longer than 45 days.', 'No first period by 15.']),
      'A period longer than 8 days.', adult ? 'Bleeding between periods, after sex or after menopause.' : 'Bleeding between periods.', 'Bleeding or pain that stops your normal day.', 'Very low mood before your period.'] },
  ];
}
