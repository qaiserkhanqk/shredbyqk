// Cycle settings with fewer words (1 Jan 2027). Explanations go; a sentence about privacy, consent, contraception, safety or
// what has not been checked stays, word for word. Pure: no DOM. tests/page-trim.test.mjs reads every line through it.
const STAYS = /urgent|medical|emergency|maternity|not a period|inferred|sensor|no calories|does not change|contracept|diagnos|clinician|unvalidated|not validated|synthetic|nothing is|on this phone|this phone only|encrypted|never|you choose/i;
/** The sentences that must stay, untouched and in order; '' when there are none. */
export const mustStay = text => String(text || '').split(/(?<=[.!?])\s+/).filter(s => STAYS.test(s)).join(' ');
/** A switch's text: research and experimental ones keep all of theirs, because that text is what she agrees to. */
export const flagText = d => (/\((research|experimental)\)/i.test(d.label) ? d.desc : mustStay(d.desc));
