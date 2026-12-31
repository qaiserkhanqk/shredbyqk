// Foods the NHS says to avoid or take care with in pregnancy, said beside the food when she looks it up (user test, 30 Dec
// 2026: raw fish and soft cheese came up with no word). Source: NHS "Foods to avoid in pregnancy", nhs.uk/pregnancy/
// keeping-well/foods-to-avoid, last reviewed 15 June 2026, opened 30 Dec 2026. The page is about pregnancy only, so nothing
// is said while breastfeeding. Each rule names the page's line; words marked [J] are this app's reading of it (kaleji = liver).
// Not yet checked by a clinician (docs/clinical-review/life-stage.md). It never blocks or removes a food. Pure.
// Names that only look alike (oyster sauce, cocktail samosa) are taken out first, so they never hide a real hit in the same name.
// Tests: tests/preg-food.test.mjs.
const AVOID = 'The NHS says to avoid this in pregnancy. Ask your doctor or midwife.', COOK = 'In pregnancy the NHS says to eat this only cooked until steaming hot. Ask your doctor or midwife.';
const RAW = 'In pregnancy the NHS says to avoid this if any of it is raw. Ask your doctor or midwife.', EGG = 'In pregnancy, eat eggs cooked until firm. The NHS allows runny ones only with a UK safety mark. Ask your doctor or midwife.';
const TUNA = 'In pregnancy the NHS says to limit tuna to 4 cans or 2 steaks a week. Ask your doctor or midwife.', OILY = 'In pregnancy the NHS says to limit oily fish to 2 portions a week. Ask your doctor or midwife.';
const CAFF = 'In pregnancy the NHS says to limit caffeine to 200 mg a day. Ask your doctor or midwife.';
const ALIKE = /\b(cod liver oil|(fish|chicken|paneer) (taka ?-?tak|kata ?-?kat)|oyster (sauce|mushrooms?)|tartare? sauce|sauce tartare|(fruit|juice|prawn|shrimp) cocktail|cocktail (samosas?|sausages?|onions?|sticks?|kebabs?)|wine (gums?|vinegar)|(white|red|cider|malt|rice|champagne|sherry) (wine )?vinegar|sushi rice|(vegetable|veg|veggie|avocado|cucumber) (sushi|maki|roll)( roll)?|monster (burger|munch|shake)|(lava|cookie|brownie|milk) monster( shake)?|(beer|lager|wine|cider) 0([.,]0)?%?|ginger ale|ginger beer|root beer|rum (raisin|flavou?r\w*)|goose ?berr\w*|(non[- ]?alcoholic|alcohol[- ]free|0\.0%?) \w+|\w+ \((non[- ]?alcoholic|alcohol[- ]free)\)|(unpasteuri[sz]ed|raw milk) (parmesan|cheddar|gruy[eè]re|manchego|pecorino))\b/gi;
const RULES = [
  // liver and liver products [J: the Urdu and Arabic names, and takatak, which this app's own recipe makes with liver]
  [/\b(livers?|kalej(i|ee)|kaleeji|ke?i?bda|foie gras|liverwurst)\b/i, AVOID],
  [/\b(taka ?-?tak|kata ?-?kat)\b/i, AVOID, /\b(brain|kidneys?|heart|gur?rda|kapoora|maghz|maghaz|champ|chops?)\b/i], // a plate that names its parts, and no liver
  // shark, swordfish, marlin; game
  [/\b(shark|swordfish|marlin|venison|pheasant|partridge|goose)\b/i, AVOID],
  // unpasteurised milk and what is made from it; raw milk [J: kacha doodh]
  [/\b(unpasteuri[sz]ed|raw milk|kach(ch)?a (doodh|dudh))\b/i, AVOID],
  // raw or undercooked meat, fish, shellfish and egg
  [/\b(sashimi|nigiri|ceviche|carpaccio|tartare|nayy?eh|(medium[- ])?rare (beef |sirloin |ribeye |fillet )?steak|steak,? \(?(medium[- ])?rare|raw (fish|salmon|tuna|meat|beef|lamb|kibbeh|prawns?|shrimps?|oysters?|shellfish|eggs?))\b/i, AVOID],
  [/\b(sushi|maki|temari|tataki|poke bowl|(tuna|salmon) poke|oysters?)\b/i, RAW],
  // alcohol
  [/\b(alcohol|beer|lager|cider|wine|whisk(e)?y|vodka|gin|rum|brandy|tequila|arak|sake|champagne|prosecco|baileys|cocktails?)\b/i, AVOID],
  // liquorice root [J: mulethi]
  [/\b(liquorice|licorice|mulethi|mulaithi)\b/i, AVOID],
  // mould-ripened and soft blue cheese; cold-smoked and cured fish; cold cured meat
  [/\b(brie|camembert|ch[eè]vre|gorgonzola|roquefort|stilton|danish blue|blue cheese|salami|chorizo|prosciutto|pepperoni|parma ham|bresaola)\b/i, COOK, /\b(pizza|baked|deep[- ]?fried|soup)\b/i],
  [/\b(smoked (salmon|trout|mackerel|fish)|gravlax)\b/i, COOK, /\b(baked|soup)\b/i],
  // hen's eggs without the UK mark
  [/\b((runny|half[- ]?(fried|boiled|fry)|soft[- ]?boiled|poached) (eggs?|anda)|eggs?,? \(?(runny|poached|soft[- ]?boiled)|half[- ]?fry|sunny side up|eggs? (benedict|royale|florentine))\b/i, EGG],
  // tuna, oily fish, caffeine
  [/\btuna\b/i, TUNA],
  [/\b(salmon|mackerel|sardines?|herring|trout)\b/i, OILY],
  [/\b(energy drinks?|red bull|monster)\b/i, CAFF],
];
/** One line, or ''. pregnant: her own answer; without it nothing is ever said. The first (strictest) rule that fits speaks. */
export function pregCaution(name, { pregnant = false } = {}) {
  if (!pregnant || !name) return '';
  const t = String(name).replace(ALIKE, ' ');
  for (const [re, say, not] of RULES) if (re.test(t) && !(not && not.test(t))) return say;
  return '';
}
