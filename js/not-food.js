// A message that mentions bleeding, chest pressure, trouble breathing or a collapse is never a meal, whatever food is named beside it (QK's main chat,
// 1 Jan 2027: "swallowing blood" after a tonsil operation was read as "1 orange"). Asked before any words are read as food, in chat, typing and voice.
// It only stops a food log; it says nothing about how serious it is (js/alarm-words.js does). Pure, no imports.
const OTHER_BLOOD = /\bblood[ -]?(?:oranges?|sugars?|tests?|work|pressure|groups?|types?|results?|reports?|pudding|sausages?)\b|\bkhoon (?:ka |ke |ki )?(?:tests?|report)\b|خون (?:کا |کے |کی )?(?:ٹیسٹ|رپورٹ)/gi;
const BODY = new RegExp([
  String.raw`\bblood\w*\b|\bbleed\w*\b|\bbled\b|\bkh?oo?n\b|خون`,
  String.raw`\b(?:chest|ch+h?a+ti|s(?:ee|i)n(?:a+y?|e+y?))\b.{0,30}\b(?:pain\w*|hurt\w*|ach\w*|tight\w*|press\w*|heav\w*|squeez\w*|crush\w*|burn\w*|dard|dabb?a\w*|wa[zj]an|bo[jg]h\w*|bhari|jakr\w*|jalan|pathar)\b`,
  String.raw`\b(?:pain|pressure|tightness|heaviness|weight|dard|bo[jg]h)\b.{0,15}\b(?:chest|ch+h?a+ti|s(?:ee|i)n(?:a+y?|e+y?))\b`, '(?:سین[ےہ]|چھاتی).{0,25}(?:درد|دباؤ|بوجھ|وزن|جکڑ|جلن|بھاری)',
  String.raw`\b(?:faint(?:ed|ing|s)?|pass(?:ed|ing)? out|black(?:ed|ing)? out|unconscious|be ?hosh|seizures?)\b|\bcollaps(?:ed|es|ing|e)\b(?! (?:cake|souffl\w*|slice|pie|bread|burger|sandwich|tray|chair|table))|بے ?ہوش`,
  String.raw`\b(?:can'?t|cannot|cant|couldn'?t|trouble|struggling to|hard to) (?:breathe?|breathing)\b|\bsaa?ns nah\w+\b|سانس نہیں`,
].join('|'), 'i');
/** True when the words are about the body in trouble, so nothing in them is logged as food. */
export const notFood = text => BODY.test(String(text || '').replace(/[\u2018\u2019\u0060]/g, "'").replace(OTHER_BLOOD, ' '));
