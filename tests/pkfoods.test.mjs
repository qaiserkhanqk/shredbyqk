// Pakistani regional foods (pk-foods research, 2026-12-10): every new dish has sane numbers and can be found by name.
// Run: node tests/pkfoods.test.mjs
import * as N from '../js/nutrition.js';
import { MISHEAR, AMBIGUOUS } from '../js/food-mishear.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const NEW = ["murgh_cholay", "chikar_cholay", "bong_paye", "kunna_gosht", "murgh_musallam", "daal_murgh", "chicken_lahori", "naan_haleem", "bhuna_gosht", "rara_gosht", "raan_roast", "saag_gosht", "daal_gosht", "achar_gosht", "karela_gosht", "shaljam_gosht", "arvi_gosht", "tinday_gosht", "lauki_gosht", "baingan_bharta", "jhal_chakian_daal", "khairpuri_daal", "varriyan", "kasuri_murgh", "sohbat", "sohanjna_qeema", "kachnar_gosht", "dal_bhat", "camel_pulao", "multani_biryani", "katta_pulao", "tinka_kebab", "bajra_roti", "malpura", "thandai", "gola_ganda", "gur_wale_chawal", "chirray", "camel_kebab", "fish_tikka", "chicken_pakora", "qeema_paratha", "gobhi_paratha", "bhatura", "missi_roti", "qatlama", "meethi_roti", "makhan_pera", "laddu_peethi", "shakarkandi", "gur_papri", "gulgulay", "pinni", "panjiri", "choori", "atte_ka_halwa", "dodha", "rewri", "patisa", "habshi_halwa", "balushahi", "kalakand", "doodh_jalebi", "khajla", "pheni", "makhan_malai", "firni", "gur", "doodh_soda", "kanji", "sattu", "shikanjvi", "aloo_bukhara_sharbat", "imli_pani", "makhni_doodh", "banta_soda", "sai_bhaji", "koki", "sindhi_kadhi", "seyal_mani", "bhugha_chawal", "aloo_tuk", "beeh_patata", "beeh_pakora", "dal_pakwan", "pallo_fry", "kok_pallo", "pallo_pulao", "seyal_machi", "machi_palli", "seyal_gosht", "seyal_murgh", "sindhi_pulao", "mitho_lolo", "busri", "kutti", "tahiri_sindhi", "kheer_kharkun", "mao_mehar", "karachi_halwa", "gheeyar", "ghotki_pera", "borindo", "sayun_patata", "thadal", "khumbhi_thari", "shikarpuri_achar", "sindhi_papad", "khichiya", "qeema_masoor_pulao", "memoni_dhokray", "bajra_pakora_memon", "memoni_lasan", "tala_hua_gosht", "bohri_palidu", "malida", "dabba_gosht", "lagan_ni_seekh", "bagharay_baingan", "khatti_dal", "dum_ka_qeema", "tamatar_ka_kut", "dalcha", "lukhmi", "shikampuri_kebab", "qubani_ka_meetha", "lab_e_shireen", "nalli_biryani", "mohabbat_ka_sharbat", "rooh_afza_sharbat", "goli_paratha", "baqla", "madar", "seiyo", "baphu", "chilla_prawn", "prawn_karahi", "prawn_biryani", "fish_biryani", "crab_karahi", "crab_lollipop", "crab_soup", "pomfret_fry", "dhansak", "patra_ni_machhi", "sali_boti", "lagan_nu_custard", "coffee_cake_hyderabad", "patta_tikka", "chana_mewa_pulao", "bannu_pulao", "damani_pulao", "beef_rosh", "kachalo_paira", "kachala_chukni", "bolani", "mantu", "aushak", "kaddu_borani", "badenjan_borani", "kichrei_qurut", "landi_pulao", "landi_gosht", "ghatay_wrejay", "warjalay", "talbaar", "pukhtay", "chopan_kabab", "shorwa", "peshawari_naan", "pai_halwa", "bannu_halwa", "bannu_doodh_halwa", "rajjar_mithai", "mardani_peera", "durbish", "sheer_yakh", "chapli_burger", "chicken_achar", "aush", "qurut", "mishi", "ghalmandi", "cheera_shapik", "shoshp", "sanabachi", "qalaibat", "pushur_tikki", "phenak_tikki", "pandir_tikki", "shaakh_mujhzi", "chitrali_tikki", "khista", "rishiki", "rondijhzu", "taaw_kahak", "taaw_machhi", "kalli_soup", "leganu", "lajhaik", "khhamalogh", "kawirogh", "trout_fry", "khaddi_kebab", "landi_palak", "sarai_karray", "tukuni_mutton", "tukuni_bread", "kaak", "afghani_naan", "tinni", "kopta", "shordhu", "tasapi", "bakery_kulcha", "mastung_cake", "walnut_cake", "sweet_paratha", "mayg_o_bhat", "fish_cutlet_gwadar", "fried_sardines_gwadar", "makran_fish_palm_leaf", "makran_fish_sajji", "fish_head_stew", "sheelanch", "qurut_baingan", "tereeth", "dalda_hazara", "qabardagh", "hazara_paicha", "halwa_samanak", "gwadari_halwa", "mosh_rice_sweet", "gazaki", "sheerag", "shir_rogho", "sulemani_chai", "quetta_clay_pot_chai", "chapshuro", "phitti", "diram_phitti", "giyaling", "burutz_berikutz", "hoilo_garma", "molida", "batering_dawdo", "dawdo", "qurut_dawdo", "girgir_aloo", "hosarye_hoi", "baloganze_pitchu", "burum_hanik", "hunza_shuro", "sultan_qoq", "chamus", "balingi_chai", "gb_butter_tea", "arzoq", "chilpindook", "sherk", "shopen", "kisir", "prapu", "muskut", "marzan", "rdung_balay", "tras_balay", "tras_pa", "cha_balay", "beingaz", "khurba", "apricot_cake", "walnut_chapati", "yak_burger", "yak_karahi", "rista", "kashmiri_dum_aloo", "kofta_curry", "kofta_chanay", "tinday", "lauki_chana_daal", "aloo_anday", "makhan_chanay", "aloo_naan", "chicken_naan", "mooli_paratha", "pizza_paratha", "zinger_paratha_roll", "behari_roll", "zinger_shawarma", "shawarma_platter", "pizza_fries", "garlic_mayo_fries", "bread_pakora", "chicken_spring_roll", "russian_salad", "desi_macaroni", "instant_noodles_egg", "bread_omelette", "egg_soup", "steam_roast", "rabri_doodh", "doodh_rooh_afza", "badam_doodh", "imarti", "anday_ka_halwa", "muzaffar", "gajak"];

check(`all ${NEW.length} regional dishes are in the food list`, NEW.every(id => N.DISH[id]), NEW.filter(id => !N.DISH[id]).join(', '));
// Positive calories, and a plausible amount for one serving: a cup of tea up to a shared shaadi plate.
const badK = [];
for (const id of NEW) for (const style of ['home', 'restaurant', 'shaadi']) {
  const e = N.estimateDish(N.DISH[id], { style });
  if (!(e.kcal > 0) || e.kcal < 15 || e.kcal > 1600) badK.push(`${id} ${style} ${Math.round(e.kcal)}`);
}
check('every regional dish: positive kcal, 15-1600 kcal a serving', !badK.length, badK.join('; '));
// Per 100 g, curries and rice sit in the range cooked food really has.
const dens = NEW.filter(id => ['curry', 'rice'].includes(N.DISH[id].kind)).map(id => [id, N.estimateDish(N.DISH[id]).kcal / N.DISH[id].cooked * 100]).filter(([, k]) => k < 40 || k > 330);
check('regional curries and rice: 40-330 kcal/100 g at home', !dens.length, dens.map(([i, k]) => `${i} ${Math.round(k)}`).join('; '));
// The main spellings resolve through the app's text food search: the display name and the first alias.
const top = (q, id) => N.search(q, 5).slice(0, 3).some(h => h.ref.t === 'dish' && h.ref.id === id);
const clean = s => s.replace(/\(.*?\)/g, ' ').split(' / ')[0].trim();
const miss = [];
for (const id of NEW) {
  const d = N.DISH[id], first = d.alias.split(/\s+/).slice(0, 2).join(' ');
  if (!top(clean(d.name), id)) miss.push(`name "${clean(d.name)}" (${id})`);
  if (!top(id.replace(/_/g, ' '), id)) miss.push(`id words "${id.replace(/_/g, ' ')}"`);
}
check('each regional dish is found by its name and id words (top 3)', !miss.length, miss.join('; '));
check('spellings: "kunna" → kunna gosht, "bolani" → bolani, "chapli burger" → chapli burger, "patta tikka" → patta tikka',
  top('kunna', 'kunna_gosht') && top('bolani', 'bolani') && top('chapli burger', 'chapli_burger') && top('patta tikka', 'patta_tikka'));
check('Urdu script resolves: "بولانی" → bolani', N.search('بولانی', 3).some(h => h.ref.id === 'bolani'));
// Regional ingredients exist and obey Atwater (4/4/9, fibre 2) within 12%.
const ING_NEW = ['gur', 'qurut', 'buckwheat', 'barley', 'apricotDried', 'tamarind', 'turnip', 'bajra', 'toor', 'lauki', 'tinda', 'karela', 'arvi', 'lotusStem', 'crab', 'pumpkin', 'sweetPotato', 'radish', 'pineNuts'];
const badI = ING_NEW.filter(k => { const r = N.ING[k]; if (!r) return true; const a = r[2] * 4 + (r[3] - r[5]) * 4 + r[5] * 2 + r[4] * 9; return r[1] > 50 && Math.abs(a - r[1]) / r[1] > 0.12; });
check('new ingredient keys exist and pass Atwater (energy-dense ones; watery veg use USDA specific factors)', !badI.length, badI.join(', '));
// Mishearings point at real foods; ambiguous ones name at least two.
const badM = Object.entries(MISHEAR).filter(([h, id]) => !(id.startsWith('ing:') ? N.ING[id.slice(4)] : N.DISH[id]) || h !== h.toLowerCase());
check(`mishearing map: ${Object.keys(MISHEAR).length} entries, all point at a food`, !badM.length, badM.slice(0, 5).join('; '));
check('"nearly" → nihari, "pillow" → pallo fry; "cookie" is ambiguous, not mapped',
  MISHEAR.nearly === 'nihari' && MISHEAR.pillow === 'pallo_fry' && !MISHEAR.cookie && AMBIGUOUS.some(a => a.heard === 'cookie' && a.candidates.includes('koki')));
check('ambiguous entries list two or more candidates and are not also mapped', AMBIGUOUS.every(a => a.candidates.length >= 2 && !MISHEAR[a.heard]));

console.log(fails ? `\n${fails} FAILED` : '\nall regional food checks passed');
process.exit(fails ? 1 : 0);
