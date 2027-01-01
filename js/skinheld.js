// Two skin-scan readings that no member is shown (1 Jan 2027): dark spots and uneven tone.
// On real pictures 306 of 309 faces were told they have pigmentation. Nine ways of measuring it were tried on 462 labelled
// close-ups; the best put a labelled pigment problem above healthy-looking skin 62 times in 100 (50 is a coin toss, the pass
// mark set beforehand was 65), so there is no result for anyone.
// The readings are hidden where they are read. Saved scans are the member's own record: nothing here, or anywhere, may
// change or delete a number in them. What a member says about their own skin is an answer, not a reading, and still counts.
// To bring a reading back: take it out of HELD once it has passed for light, medium and dark skin apart.
export const HELD = Object.freeze(['spots', 'tone']);
export const isHeld = sign => HELD.includes(sign);
/** One zone's score for a sign, or null when it was not read or is not shown. */
export const scoreOf = (zone, sign) => (isHeld(sign) ? null : zone?.scores?.[sign] ?? null);
/** The routine rule that rested on them. A change a member already accepted stays; only the photo re-check of it goes. */
export const HELD_RULE = 'pigment';
export const HELD_REVIEW = 'The camera does not check dark marks any more. Keep this step if it suits you.';
