// One place for the crisis and emergency numbers the app shows when someone may be unsafe or very unwell.
// Before 2026-12-06 Mind said "998 in the UAE", the Sukoon support sheet said "998 ambulance, 999 police" and the chat
// said "UAE 999": three screens, three answers (docs/research/feature-flow-comparison-2026-12-06.md, Mind).
// In the UAE 998 is the ambulance and 999 is the police; in Pakistan 1122 is Rescue (ambulance) and 15 is the police.
// Both are always shown, each with its label, so nobody has to know which one to pick.
// Check these against the official sources before every release; never test-call emergency numbers.
// Pakistan 1122 covers all of Punjab but only parts of Sindh and other provinces (2026-12-06), so 15 is always shown too.

export const NUMBERS = Object.freeze({
  // Mental-health lines (23 Dec 2026 audit, fixes-mind-cycle.md §2). Each was read on the operator's own page on the
  // date given. None has been phoned. QK MUST PHONE-CHECK EACH ONE BEFORE LAUNCH, and again every three months [J].
  //   uae.mentalHealth  800 725462 (800-SAKINA), 24 hours, Arabic and English. Department of Health, Abu Dhabi, news
  //     page dated 3 Mar 2026, opened 22 Dec 2026:
  //     https://www.doh.gov.ae/en/news/doh-activates-247-mental-health-support-hotline-800-sakina-(725462)
  //     An Abu Dhabi authority's line; the page does not say whether it serves callers in other emirates. Ask when phoning.
  //   pakistan.mentalHealth  +92 316 827 5336, Taskeen Health Initiative (a Pakistani mental-health non-profit). Shown
  //     as "Our Helpline" in the header of https://taskeen.org/ , opened 22 Dec 2026. Hours are not on that page.
  //   pakistan.counselling  0304 111 1741, Rozan Counseling Helpline. Shown in the header of https://rozan.org/ , opened
  //     22 Dec 2026. Hours are not on that page.
  // NOT added, because no official page stating it could be opened on 22 Dec 2026 (search results and news only):
  //   UAE 800 4673 (800-HOPE; hope.hw.gov.ae did not resolve, u.ae's mental-health page does not list it),
  //   Pakistan 1166 (federal health helpline) and Umang (its site returned only a bot check).
  uae: { ambulance: '998', police: '999', mentalHealth: '800 725462' },
  pakistan: { ambulance: '1122', police: '15', mentalHealth: '+92 316 827 5336', counselling: '0304 111 1741' },
  uk: { emergency: '999', samaritans: '116 123' },
  us: { crisis: '988', emergency: '911' },
  // Single national emergency numbers, widely published (added 13 Dec 2026 review, mind.md M02, so a profile that says
  // "Canada" or "Germany" no longer falls back to the UAE/Pakistan pair). Not yet checked against the official sources
  // like the four above: do that before release. Saudi Arabia and other countries without a checked number get a neutral
  // "call your local emergency number" line instead (js/helpnow.js countriesFor).
  canada: { emergency: '911' },
  australia: { emergency: '000' },
  germany: { emergency: '112' },
  india: { emergency: '112' },
  singapore: { ambulance: '995' },
  helplines: 'findahelpline.com',
});

const N = NUMBERS;

/** The short UAE + Pakistan line, in the person's language: used inside a sentence. */
export const CRISIS_LINE = Object.freeze({
  en: `UAE ${N.uae.ambulance} for an ambulance or ${N.uae.police} for police; Pakistan ${N.pakistan.ambulance} for an ambulance or ${N.pakistan.police} for police`,
  roman: `UAE mein ambulance ke liye ${N.uae.ambulance} ya police ke liye ${N.uae.police}; Pakistan mein ambulance ke liye ${N.pakistan.ambulance} ya police ke liye ${N.pakistan.police}`,
  ur: `یو اے ای میں ایمبولینس کے لیے ${N.uae.ambulance} یا پولیس کے لیے ${N.uae.police}، پاکستان میں ایمبولینس کے لیے ${N.pakistan.ambulance} یا پولیس کے لیے ${N.pakistan.police}`,
  ar: `في الإمارات ${N.uae.ambulance} للإسعاف أو ${N.uae.police} للشرطة، وفي باكستان ${N.pakistan.ambulance} للإسعاف أو ${N.pakistan.police} للشرطة`,
});

/** The short line for a physical emergency (sudden or severe symptoms): the ambulance numbers only. */
export const AMBULANCE_LINE = Object.freeze({
  en: `UAE ${N.uae.ambulance}, Pakistan ${N.pakistan.ambulance}`,
  roman: `UAE ${N.uae.ambulance}, Pakistan ${N.pakistan.ambulance}`,
  ur: `یو اے ای ${N.uae.ambulance}، پاکستان ${N.pakistan.ambulance}`,
  ar: `الإمارات ${N.uae.ambulance}، باكستان ${N.pakistan.ambulance}`,
});

export const crisisLine = (lang = 'en') => CRISIS_LINE[lang] || CRISIS_LINE.en;
export const ambulanceLine = (lang = 'en') => AMBULANCE_LINE[lang] || AMBULANCE_LINE.en;

/** The full list for the support sheet: every country the app's users are likely to be in, plus a finder. */
export const CRISIS_FULL = `UAE: ${N.uae.ambulance} for an ambulance, ${N.uae.police} for police. Pakistan: ${N.pakistan.ambulance} for an ambulance, ${N.pakistan.police} for police. UK: ${N.uk.emergency}, or Samaritans on ${N.uk.samaritans} (free, 24/7). US: ${N.us.emergency} for emergencies, or call or text ${N.us.crisis}. Anywhere else: find a free helpline at ${N.helplines}.`;
