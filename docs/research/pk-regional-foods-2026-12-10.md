# Pakistani regional foods added to the food list (10 Dec 2026)

Source: agent web research, one agent per region (`.claude/worktrees/pk-foods/<REGION>.json`, brief `pk-foods/BRIEF.md`).
Every dish line in `js/nutrition.js` carries its first source URL in a comment.

**All serving grams and ingredient grams are estimates** scaled by the researchers from recipes and descriptions, not
weighed. Shaadi/dhaba fat is set to restaurant fat + 20% (an estimate; the research gave home and restaurant only).
**QK should review the grams** before these numbers are presented as anything firmer than "about".

## Counts

| Region | New dishes in research | Aliases for existing dishes | Places |
|---|---|---|---|
| Punjab | 78 | 30 | 48 |
| Sindh | 83 | 24 | 46 |
| KPK | 57 | 22 | 30 |
| Balochistan | 55 | 19 | 31 |
| Gilgit-Baltistan (+ AJK items) | 49 | 10 | 31 |
| Islamabad / Rawalpindi | 67 | 18 | 18 |
| **Total** | **389** | **123** | **204** |

- After merging cross-region duplicates: 321 distinct foods.
- **Added to `DISHES`: 308** (dish list 384 → 692). 57 of them merge 2-4 regional entries (below).
- Mapped to ingredients instead of dishes: dried Hunza apricots → `apricotDried`, chilgoza → `pineNuts`,
  moongphali → `peanuts` (name now "Peanuts (moongphali, mungphali)").
- Skipped: 10 (below).
- Aliases merged into existing dishes: 211 new spellings on 60 dishes. Spellings dropped on purpose: ones that are
  already another dish, plain respellings of words the app already knows (they made the voice reader less sure), very
  short words, and everyday words (e.g. "pai", "ghar", "ke").
- Mishearings: `js/food-mishear.js` — 1,063 heard phrase → food, plus 68 `AMBIGUOUS` (phrase is also a real food in
  the app, e.g. "cookie" = koki or a cookie; or two dishes share it). Not wired in; the voicelayers helper consumes it.
- Places: all 204 written to `docs/research/pk-regional-places-2026-12-10.json` (no duplicates across regions found by
  name + city). Not added to `js/places-*.js`.

## Merged across regions

- `murgh_cholay` ← PUNJAB:murgh_cholay, ISLAMABAD:murgh_cholay
- `kunna_gosht` ← PUNJAB:kunna_gosht, ISLAMABAD:kunna_gosht
- `karela_gosht` ← PUNJAB:karela_gosht, ISLAMABAD:karela_gosht
- `shaljam_gosht` ← PUNJAB:shaljam_gosht, ISLAMABAD:shaljam_gosht
- `arvi_gosht` ← PUNJAB:arvi_gosht, ISLAMABAD:arvi_gosht
- `lauki_gosht` ← PUNJAB:lauki_gosht, ISLAMABAD:kaddu_gosht
- `baingan_bharta` ← PUNJAB:baingan_bharta, ISLAMABAD:baingan_bharta
- `sohbat` ← PUNJAB:sohbat, KPK:painda
- `bajra_roti` ← PUNJAB:bajra_roti, SINDH:bajra_roti_thari
- `thandai` ← PUNJAB:thandai, ISLAMABAD:sardai
- `gola_ganda` ← PUNJAB:gola_ganda, SINDH:gola_ganda, ISLAMABAD:gola_ganda
- `fish_tikka` ← PUNJAB:fish_tikka, SINDH:fish_tikka
- `qeema_paratha` ← PUNJAB:qeema_paratha, ISLAMABAD:qeema_paratha
- `gobhi_paratha` ← PUNJAB:gobhi_paratha, ISLAMABAD:gobi_paratha
- `bhatura` ← PUNJAB:bhatura, ISLAMABAD:pathooray
- `missi_roti` ← PUNJAB:missi_roti, ISLAMABAD:besan_roti
- `qatlama` ← PUNJAB:lahori_katlama, ISLAMABAD:qatlama
- `shakarkandi` ← PUNJAB:shakarkandi, SINDH:shakarkandi_masala, ISLAMABAD:shakarkandi
- `pinni` ← PUNJAB:pinni, ISLAMABAD:pinni
- `rewri` ← PUNJAB:rewri, ISLAMABAD:rewri
- `patisa` ← PUNJAB:patisa, ISLAMABAD:patisa
- `habshi_halwa` ← PUNJAB:habshi_halwa, ISLAMABAD:habshi_halwa
- `balushahi` ← PUNJAB:balushahi, ISLAMABAD:balushahi
- `doodh_jalebi` ← PUNJAB:doodh_jalebi, ISLAMABAD:doodh_jalebi
- `khajla` ← PUNJAB:khajla, SINDH:khajla
- `pheni` ← PUNJAB:pheni, SINDH:pheni_milk, BALOCHISTAN:pheni
- `firni` ← PUNJAB:firni, ISLAMABAD:phirni
- `doodh_soda` ← PUNJAB:doodh_soda, SINDH:doodh_soda, ISLAMABAD:doodh_soda
- `sattu` ← PUNJAB:sattu, ISLAMABAD:sattu_sharbat
- `shikanjvi` ← PUNJAB:shikanjvi, ISLAMABAD:shikanjvi
- `malida` ← SINDH:malida, BALOCHISTAN:malida_changali
- `lab_e_shireen` ← SINDH:lab_e_shireen, ISLAMABAD:lab_e_shireen
- `baqla` ← SINDH:lyari_baqla, BALOCHISTAN:banklek
- `madar` ← SINDH:madar, BALOCHISTAN:madar_date_halwa
- `seiyo` ← SINDH:seiyo, BALOCHISTAN:seiyo
- `baphu` ← SINDH:baphu, BALOCHISTAN:baphu
- `chilla_prawn` ← SINDH:chilla_prawn_kebab, BALOCHISTAN:chilla_prawn
- `prawn_karahi` ← SINDH:prawn_karahi, BALOCHISTAN:prawn_karahi
- `fish_biryani` ← SINDH:fish_biryani, BALOCHISTAN:gwadari_fish_biryani
- `pomfret_fry` ← SINDH:pomfret_fry, BALOCHISTAN:surmai_fry
- `bolani` ← KPK:bolani, KPK:bolani_gandana, BALOCHISTAN:bolani, ISLAMABAD:bolani
- `mantu` ← KPK:mantu, BALOCHISTAN:mantu
- `aushak` ← KPK:aushak, BALOCHISTAN:ashak, ISLAMABAD:ashak
- `kaddu_borani` ← KPK:kaddu_borani, BALOCHISTAN:kaddo_borani
- `badenjan_borani` ← KPK:badenjan_borani, BALOCHISTAN:badenjan_pashtun
- `landi_pulao` ← KPK:landi_pulao, BALOCHISTAN:landi_pulao
- `landi_gosht` ← KPK:landi_gosht, BALOCHISTAN:landi
- `chapli_burger` ← KPK:chapli_burger, ISLAMABAD:chapli_burger
- `aush` ← KPK:aush, BALOCHISTAN:aash_hazara
- `qurut` ← KPK:qurut, BALOCHISTAN:kurut_sauce
- `ghalmandi` ← KPK:ghalmandi, GB:brus_shapik
- `khista` ← KPK:khesta, GB:qista
- `trout_fry` ← KPK:swat_trout_fry, GB:gb_trout
- `afghani_naan` ← BALOCHISTAN:afghani_naan_quetta, ISLAMABAD:kandahari_naan
- `bakery_kulcha` ← BALOCHISTAN:afghani_kulcha_biscuit, GB:kashmiri_kulcha, ISLAMABAD:kashmiri_kulcha
- `walnut_cake` ← BALOCHISTAN:quetta_walnut_cake, GB:hunza_walnut_cake
- `sweet_paratha` ← BALOCHISTAN:sweet_paratha_quetta, ISLAMABAD:nutella_paratha

## Skipped (data too weak, or already covered)

- `daal_chawal` (Punjab, Islamabad): a plate of daal and rice: the app already logs it as two existing dishes (daal masoor + plain rice)
- `qeema_naan` (Punjab, Islamabad): the meal reader logs "keema naan" as naan + qeema (tested behaviour); a separate stuffed-naan dish would override that
- `ugham_halwo` (Sindh): ugham seeds (main ingredient) have no composition data and no grams
- `singhrian_jo_raabro` (Sindh): singhri (dried desert beans, ~40 g) have no composition source
- `ker_sangri` (Sindh): ker berries and sangri pods (main ingredient) have no key or composition source
- `sukhi_machli` (Sindh, Balochistan): dried fish: no dried-fish key; fresh-fish proxy would undercount ~3x
- `tumuro_chai` (GB): no ingredient with energy in the research (wild-thyme tea, ~0 kcal); log as tea
- `gittey` (GB): intestine casing and buckwheat filling: grams too uncertain
- `qanda` (GB): mulberry syrup: no mulberry key, quantity of reduction unknown
- `dried_mulberries` (GB): no mulberry key and only one ingredient; left out rather than proxy

## Ingredient keys added to `ING` (per 100 g)

gur (jaggery, IFCT 2017), qurut (dried yoghurt — **estimate**, no FDC/IFCT/CoFID row; mid of published kurut/kashk
analyses), buckwheat (SR 20011), barley/sattu (SR 20005), apricotDried (SR 9032), tamarind (SR 9322), turnip (SR 11564),
bajra (IFCT 2017 pearl millet), toor (SR 16101), lauki (SR 11211), tinda (IFCT 2017), karela (SR 11024), arvi (SR 11518),
lotusStem (SR 11574), crab (SR 15136), pumpkin (SR 11422), sweetPotato (SR 11507), radish (SR 11429), pineNuts (SR 12147).
SR = USDA FoodData Central SR Legacy. New keys also sit in the weekly report's food groups (veg, fruit, legumes, fish,
whole grain, sugar).

## Modelling choices to review

- Research fat type "other" (tail or caul fat) → ghee (9 dishes; noted in each comment).
- Proxies (noted per dish): camel and yak meat as lean beef; sparrows as quail; leaves, buds and herbs (moringa,
  kachnar, gandana, palli, methi, suva) as mixed vegetables; cornflour/custard powder/nishasta as maize flour; raisins,
  dried plums and mulberries as dates; poppy/melon seeds and gond as nuts; watermelon as orange; instant-noodle block as
  dry pasta + its own frying fat.
- 8 dense sweets have their serving weight raised to the sum of their ingredients (little water). 6 dishes are genuinely
  520-600 kcal/100 g (pinni, panjiri, patisa, khajla, tasapi, muskut) and are listed in `tests/nutrition.test.mjs` `DENSE`.
- Kept the meal reader's tested behaviour: "daal chawal" and "keema naan" stay two foods; "fish fry" stays Lahori fried
  fish. Bohri dal chawal palidu is `bohri_palidu` for that reason.
- Not checked against lab values: none of these dishes has a Pakistani lab analysis in the app yet.
