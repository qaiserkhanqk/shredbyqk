// One place for the crisis and emergency numbers the app shows when someone may be unsafe or very unwell.
// Before 2026-12-06 Mind said "998 in the UAE", the Sukoon support sheet said "998 ambulance, 999 police" and the chat
// said "UAE 999": three screens, three answers (docs/research/feature-flow-comparison-2026-12-06.md, Mind).
// In the UAE 998 is the ambulance and 999 is the police; in Pakistan 1122 is Rescue (ambulance) and 15 is the police.
// Both are always shown, each with its label, so nobody has to know which one to pick.
// Check these against the official sources before every release; never test-call emergency numbers.
// Pakistan 1122 covers all of Punjab but only parts of Sindh and other provinces (2026-12-06), so 15 is always shown too.

export const NUMBERS = Object.freeze({
  // 23 Dec 2026: three UAE and Pakistan mental-health lines were added from the operators' own pages on 22 Dec and
  // REMOVED the same day on QK's instruction ("Don't add these helplines"). Do not add a helpline here without QK's own
  // say-so and a phone check. The record of what was found is in docs/audit/2026-12-22/fixes-mind-cycle.md §2.
  uae: { ambulance: '998', police: '999' },
  pakistan: { ambulance: '1122', police: '15' },
  uk: { emergency: '999', samaritans: '116 123' },
  us: { crisis: '988', emergency: '911' },
  // Four more countries (added 13 Dec 2026, mind.md M02), each read on the official page named here on 2027-01-01. Saudi
  // Arabia, India and other countries without a checked number get a neutral "call your local emergency number" line
  // instead (js/helpnow.js countriesFor).
  // Canada: one number for police, fire and ambulance. Some areas have no 911 (the B.C. page says so).
  //   https://parks.canada.ca/voyage-travel/securite-safety/urgence-emergency (page dated 2026-11-10)
  //   https://www2.gov.bc.ca/gov/content/transportation/driving-and-cycling/traveller-information/in-case-of-emergency (2026-08-31)
  canada: { emergency: '911' },
  // Australia: one national number for police, fire and ambulance.
  //   https://www.healthdirect.gov.au/calling-triple-zero (reviewed August 2025)
  australia: { emergency: '000' },
  // Germany: 112 is ambulance and fire, 110 is the police, both nationwide.
  //   https://gesund.bund.de/en/emergency-numbers (as at 08.06.2022)
  //   https://www.bundesnetzagentur.de/DE/Fachthemen/Telekommunikation/Nummerierung/Notruf/artikel.html (no date shown)
  germany: { ambulance: '112', police: '110' },
  // Singapore: 995 is ambulance and fire, 999 is the police.
  //   https://www.scdf.gov.sg/ (updated 2026-12-21) and https://www.police.gov.sg/Contact-Us (no date shown)
  singapore: { ambulance: '995', police: '999' },
  // India: no number. The app showed 112 until 2027-01-01, unchecked. None of the official pages tried that day could be
  // read (112.gov.in, mha.gov.in, pib.gov.in, nhm.gov.in, cdac.gov.in, three state police sites: refused or timed out), so it is
  // left out until someone reads one: does 112 reach an ambulance in every state, or is it 108 or 102 in some?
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
