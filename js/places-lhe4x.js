// Lahore old and central city (round 4): Androon Shehr (Taxali, Lohari, Mochi, Bhati gates, Shah Alami), Fort Road,
// Gawalmandi and Nisbat Road, Lakshmi Chowk and McLeod Road, Anarkali and Neela Gumbad, Mall Road, Mozang and Temple
// Road, Chauburji, Ichhra, Samanabad, Garhi Shahu, Sultanpura, Shadbagh, Shalimar and Sabzi Mandi. Researched Dec 2026
// from Dawn (Eating Out, Epicurious, Sunday Magazine, Images), The Friday Times, Daily Times, Express Tribune food
// guides, Mangobaaz, ProPakistani, Zameen blog, visitlahore.com, migrationology.com and Wanderlog place pages (the
// Google reviews they quote). Menu items are dishes these sources actually name. None of these places publishes
// nutrition figures, so every item is a QK estimate from the closest dish model. Places marked `check` were weakly
// sourced (only one or two dishes named, an old article, or a stall known by a nickname).
// Entries with `extends` add items to a place already in the database (same name and city), so its menu gets fuller.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const DAWN = (id) => `https://www.dawn.com/news/${id}`;
const IMG = (id) => `https://images.dawn.com/news/${id}`;
const MB = 'https://www.mangobaaz.com/?p=116472';
const VL = 'https://visitlahore.com/?p=11511';
const TRIB = 'https://food.tribune.com.pk/en/blog/the-most-iconic-food-in-lahore-you-have-to-try';
const ZDESI = 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html';
const TFT = 'https://thefridaytimes.com/05-Oct-2023/an-evocative-bazaar-i';

export const LHE4X_PLACES = [
  // ---------------- Walled City: Taxali Gate, Heera Mandi and Fort Road ----------------
  P('arif-chatkhara-lhe4', 'Arif Chatkhara', 'Lahore', 'Taxali Gate Rd, Heera Mandi, Shahi Mohallah, Walled City', DAWN(1653630), [
    I('Tawa chicken piece, desi ghee (1 piece)', 'tawa_chicken', S), I('Tawa chicken piece, butter (1 piece)', 'tawa_chicken', { ...S, servings: 1.05 }),
    I('Boneless tawa piece', 'tawa_chicken', { ...S, servings: 0.9 }), I('Rumali roti', 'chapati_thin', { ...R, servings: 2 }),
    I('Raita', 'raita', R), I('Daal-anda tikki (smashed lentil patty with egg)', 'shami_kebab', { ...S, servings: 1.6 }), // TODO dish: daal anda tikki
    I('Qeema in desi ghee', 'qeema', S), I('Daal', 'daal_chana', S), I('Daal makhni', 'daal_makhani', S),
    I('Pota-kaleji', 'kaleji', S), I('Kulcha', 'kulcha', R)]),
  P('chand-shahab-sweets-lhe4', 'Chand Shahab Sweets', 'Lahore', 'Taxali Gate, a lane from Taj Mahal Sweets (chappal street)', IMG(1173976), [
    I('Halwa puri plate (2 puri, halwa, chanay, achaar)', 'halwa_puri', S), I('Extra puri', 'puri', S),
    I('Mutton tikki', 'shami_kebab', S), // TODO dish: mutton tikki
    I('Mithai (piece)', 'mithai', R)], { check: true }),
  P('fort-view-hotel-lhe4', 'Fort View Hotel', 'Lahore', 'Shahi Mohallah food street (Fort Road), Walled City', ZDESI, [
    I('Taka tak (plate)', 'takatak', S), // TODO dish: takatak
    I('Naan', 'naan', R)], { check: true }),

  // ---------------- Walled City: Lohari, Mochi, Bhati gates and Shah Alami ----------------
  P('saeen-shahi-kabab-lhe4', 'Saeen Shahi Kabab', 'Lahore', 'Mochi Gate (Mohalla Shian), Walled City', W(11664826), [
    I('Beef seekh kabab (1 seekh)', 'seekh_kebab', S), I('Beef seekh kababs (plate of 4)', 'seekh_kebab', { ...S, servings: 4 }),
    I('Chicken tikka chest piece', 'chicken_tikka_chest', S), I('Chicken tikka leg piece', 'chicken_tikka', S),
    I('Malai boti (1 seekh)', 'chicken_boti', S), I('Maghaz katakat (plate)', 'takatak', { ...S, servings: 0.9 }), // TODO dish: magaz takatak
    I('Takatak (plate)', 'takatak', S), // TODO dish: takatak
    I('Beef tawa qeema', 'qeema', S), I('Naan', 'naan', R)]),
  P('qalandari-parathay-lhe4', 'Qalandari Parathay', 'Lahore', 'Circular Rd, Mohalla Chiri Maran, Walled City', W(9913147), [
    I('Aloo paratha with fresh butter', 'aloo_paratha', { ...S, servings: 1.15 }), I('Mooli paratha', 'aloo_paratha', S),
    I('Fried egg (on paratha)', 'anda_fry', S), I('Saag (side)', 'sarson_saag', { ...S, servings: 0.5 })]),
  P('ibrar-chaska-paaye-lhe4', 'Ibrar Chaska Paaye', 'Lahore', 'Lohari Gate Bus Stop, Lohari Gate Bazar, Walled City', 'https://wanderlog.com/list/geoCategory/563948/street-food', [
    I('Paaye (plate)', 'paye', { ...S, servings: 1.5 }), I('Paaye (half plate)', 'paye', { ...S, servings: 0.8 }),
    I('Roghni naan', 'roghni_naan', R)], { check: true }),
  P('abid-pathooray-lhe4', 'Abid Ali Pathooray (Chandu)', 'Lahore', 'Sayd Mitha Bazaar, past Saithan Wali Gali, inside Lohari Gate', DAWN(1195053), [
    I('Pathoora (1)', 'puri', { ...S, servings: 1.8 }), // TODO dish: bhatura
    I('Channa curry (with pathooray)', 'cholay', { ...S, servings: 0.7 }), I('Samosa', 'samosa', S),
    I('Qeema kachori (Lahori)', 'kachori', S)], { check: true }),
  P('haji-sahib-kulfa-lhe4', 'Haji Sahib Kulfa & Firni', 'Lahore', 'Shah Alam Bazaar, near Pappar Mandi, Walled City', DAWN(1401686), [
    I('Kulfa with lachhay in rose water', 'falooda', { ...R, servings: 0.8 }),
    I('Firni (pair of clay plates)', 'kheer', { ...R, servings: 1.4 })], { check: true }),
  P('baba-kulfi-shah-alami-lhe4', 'Baba Kulfi Wala (Shah Alami)', 'Lahore', 'Shah Alami market, Walled City', 'https://migrationology.com/best-street-food-lahore/', [
    I('Khoya kulfi', 'kulfi', R), I('Khoya kulfi (large)', 'kulfi', { ...R, servings: 1.5 })], { check: true }),

  // ---------------- Gawalmandi and Nisbat Road ----------------
  P('kashmiri-hareesa-baba-alam-lhe4', 'Kashmiri Hareesa (Baba Alam)', 'Lahore', 'Nisbat Rd, Gawalmandi', W(14053484), [
    I('Mutton hareesa with desi ghee (plate)', 'hareesa', S), I('Beef hareesa with desi ghee (plate)', 'hareesa', S),
    I('Small beef kababs (4)', 'seekh_kebab', { ...S, servings: 1.5 }), I('Desi ghee and ginger tarka (extra)', 'hareesa', { ...S, servings: 0.25 }),
    I('Naan', 'naan', R), I('Coke (can)', 'cola', R)]),

  // ---------------- Lakshmi Chowk, McLeod Road and Abbott Road ----------------
  P('kaka-gurda-champ-lhe4', 'Kaka Gurda Champ', 'Lahore', 'Lakshmi Chowk, McLeod Rd, Royal Park', W(8946365), [
    I('Gurda chanp (kidneys and chops, plate)', 'mutton_chops', { ...S, servings: 3.5 }), // TODO dish: gurda kapoora
    I('Lamb chops (4)', 'mutton_chops', { ...S, servings: 4 }), I('Gurday kaporay (plate)', 'gurda_kapura', S), // TODO dish: gurda kapoora
    I('Maghaz (plate)', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Taka tak (plate)', 'takatak', S), // TODO dish: takatak
    I('Dil-qeema mix (plate)', 'qeema', { ...S, servings: 1.2 }), I('Qeema naan', 'naan', { ...R, servings: 1.4 }), // TODO dish: qeema naan
    I('Mutton karahi (per person)', 'mutton_karahi', S), I('Chicken sajji (quarter)', 'sajji', S),
    I('Naan', 'naan', R), I('Tandoori roti', 'tandoori_roti', R)]),
  P('pakasia-lhe4', 'Pakasia Restaurant', 'Lahore', '107 McLeod Rd, Lakshmi Chowk, Royal Park', W(4086293), [
    I('Desi chicken karahi, cooked live (per person)', 'chicken_karahi', S), I('Desi chicken karahi (full, ~4 people)', 'chicken_karahi', { ...S, servings: 4 }),
    I('Mutton karahi (per person)', 'mutton_karahi', S), I('Raita', 'raita', R), I('Salad', 'salad', R),
    I('Naan', 'naan', R), I('Kahwa', 'kehwa', R), I('Chai', 'chai', R)]),
  P('nishat-taka-tak-lhe4', 'Nishat Taka Tak', 'Lahore', 'Abbott Rd, across the crossing from Lakshmi Chowk', DAWN(1252594), [
    I('Mutton chops (4)', 'mutton_chops', { ...S, servings: 4 }), I('Taka tak (plate)', 'takatak', S), // TODO dish: takatak
    I('Naan', 'naan', R)], { check: true }),
  P('latif-hotel-lhe4', 'Latif Hotel', 'Lahore', 'Copper Rd, near Lakshmi Chowk', MB, [
    I('Daal mash (plate)', 'daal_mash', S), I('Daal chawal (daal with plain rice)', 'daal_chana', { ...S, servings: 0.8 }),
    I('Plain rice (with daal)', 'plain_rice', R), I('Roti', 'tandoori_roti', R)], { check: true }),
  P('sheefa-karahi-lhe4', 'Sheefa Karahi', 'Lahore', 'McLeod Rd', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Mutton karahi, meat chopped to order (per person)', 'mutton_karahi', S),
    I('Mutton karahi with extra butter (per person)', 'mutton_karahi', { ...S, servings: 1.2 }), I('Naan', 'naan', R)], { check: true }),
  P('kozi-haleem-lhe4', 'Kozi Haleem', 'Lahore', 'Regal Chowk (The Mall) and McLeod Rd', VL, [
    I('Chicken haleem (plate)', 'haleem', S), I('Beef haleem (plate)', 'haleem', S),
    I('Kalonji naan', 'naan', R), I('Naan', 'naan', R), I('Chana chaat', 'chana_chaat', R), I('Dahi bhalla', 'dahi_bhalla', R)], { check: true }),

  // ---------------- Anarkali, Neela Gumbad and The Mall ----------------
  P('ghulam-rasool-chanay-lhe4', 'Ghulam Rasool Chanay Wala', 'Lahore', 'Nila Gumbad Rd, Anarkali Bazaar (since 1948)', W(10600438), [
    I('Mutton chanay (plate)', 'cholay', { ...S, servings: 1.3 }), I('Anda chanay (with boiled egg)', 'cholay', S),
    I('Boiled egg (with chanay)', 'boiled_egg', R), I('Kofta chanay (plate)', 'cholay', { ...S, servings: 1.25 }),
    I('Mutton yakhni (bowl)', 'yakhni', { ...R, servings: 1.5 }), I('Khamiri roti', 'kulcha', R),
    I('Naan', 'naan', R), I('Raita', 'raita', R), I('Salad', 'salad', R)]),
  P('riaz-halwa-puri-lhe4', 'Riaz Halwa Puri', 'Lahore', 'Tourist St, Old Anarkali Food Street (near LTH)', W(10618280), [
    I('Halwa puri plate (2 puri, halwa, chanay, achaar)', 'halwa_puri', S), I('Extra puri', 'puri', S),
    I('Chole bhature', 'cholay', { ...S, servings: 1.8 }), // TODO dish: bhatura
    I('Naan chanay', 'cholay', S), I('Naan (with chanay)', 'naan', R)]),
  P('karachi-sweet-shop-lhe4', 'Karachi Sweet Shop', 'Lahore', 'Mouth of Old Anarkali food street (from The Mall), no signboard', IMG(1173976), [
    I('Halwa puri plate', 'halwa_puri', S), I('Tikki (cutlet)', 'shami_kebab', S), I('Poora (sweet cake)', 'pakora', R), // TODO dish: poora
    I('Jalebi (100 g)', 'jalebi', S), I('Sweet pakoray (100 g)', 'pakora', R), I('Shakarparay (handful)', 'nimko', { ...R, servings: 1.2 })], { check: true }),
  P('new-islamabad-restaurant-lhe4', 'New Islamabad Restaurant (NIR)', 'Lahore', 'Old Anarkali, opposite Waris Tikka', TFT, [
    I('BBQ chicken piece (leg)', 'chicken_tikka', S), I('Tawa chicken with extra gravy', 'tawa_chicken', { ...S, servings: 1.15 }),
    I('Chicken karahi (per person)', 'chicken_karahi', S), I('Naan', 'naan', R)], { check: true }),
  P('gul-khan-tea-lhe4', 'Gul Khan Tea Stall', 'Lahore', 'Old Anarkali food street', TFT, [
    I('Karak chai (cup)', 'karak_chai', R)], { check: true }),
  P('pak-tea-house-lhe4', 'Pak Tea House', 'Lahore', 'Aabkari Rd, near YMCA Hall, Neela Gumbad, New Anarkali', W(7669617), [
    I('Cardamom chai (cup)', 'chai', R), I('Sandwich', 'grilled_sandwich', { ...R, servings: 0.8 }),
    I('Burger', 'chicken_burger', R), I('Fries', 'fries', R), I('Samosa', 'samosa', R)]),
  P('mohkam-ud-din-bakers-lhe4', 'S. Mohkam-ud-Din & Sons Bakers', 'Lahore', 'Just before the New Anarkali gate', 'https://www.thefridaytimes.com/28-May-2025/exploring-old-anarkali-food-eateries', [
    I('Biscuits (3)', 'biscuits', R)], { check: true }),
  P('rangeela-burger-lhe4', 'Rangeela Burger', 'Lahore', 'Main Mall Road, near Naqi Market', TRIB, [
    I('Anda shami burger', 'anda_shami_burger', S), I('Double anda shami burger', 'anda_shami_burger', { ...S, servings: 1.5 })], { check: true }),

  // ---------------- Mozang, Temple Road and Chauburji ----------------
  P('mujahid-taj-din-naan-lhe4', 'Mujahid Taj Din Naan Bakers', 'Lahore', 'Mozang Bazaar (pre-Partition tandoor)', DAWN(1592993), [
    I('Roghni naan', 'roghni_naan', R), I('Beef qeema naan', 'naan', { ...R, servings: 1.45 }), // TODO dish: qeema naan
    I('Chicken qeema naan', 'naan', { ...R, servings: 1.35 }), // TODO dish: qeema naan
    I('Mutton qeema naan', 'naan', { ...R, servings: 1.45 }), // TODO dish: qeema naan
    I('Aloo naan', 'aloo_paratha', R), I('Besan naan', 'naan', { ...R, servings: 1.15 }),
    I('Khashkhash (poppy seed) sweet naan', 'sheermal', R), I('Gulbahar naan (dried fruit, murabba)', 'sheermal', { ...R, servings: 1.3 })]),
  P('heera-chargha-lhe4', 'Heera Chargha', 'Lahore', 'Shop 2, Temple Rd, Park Lane, Mozang Chungi', W(11759392), [
    I('Chargha (half chicken)', 'chargha', S), I('Chargha (full chicken)', 'chargha', { ...S, servings: 2 }),
    I('Chicken sajji (quarter)', 'sajji', S), I('Chicken karahi (per person)', 'chicken_karahi', S), I('Naan', 'naan', R)]),
  P('goonga-yaqoo-chai-lhe4', 'Goonga Yaqoo Chai Wala', 'Lahore', 'Temple Rd, Mozang (also serves Abid Market)', 'https://dailytimes.com.pk/242248/the-best-tea-dhaba-in-lahore/amp', [
    I('Doodh patti (glass)', 'chai', { ...R, servings: 1.2 })]),
  P('cafe-hameed-lhe4', 'Cafe Hameed', 'Lahore', 'Sanda Road (near Chauburji)', MB, [
    I('French toast', 'french_toast', R), I('Chai', 'chai', R)], { check: true }),

  // ---------------- Ichhra, Samanabad and Gulshan-e-Ravi ----------------
  P('sanam-murgh-haleem-lhe4', 'Sanam Murgh Haleem', 'Lahore', '136 Lahore–Kasur Rd, Ichhra', W(10719147), [
    I('Murgh haleem (plate)', 'haleem', S), I('Roghni naan', 'roghni_naan', R),
    I('Chicken white qorma', 'white_karahi', { ...S, servings: 0.8 }), I('Chicken ginger', 'chicken_karahi', { ...S, servings: 0.9 }),
    I('Naan chana', 'cholay', S)]),
  P('lahore-broast-ichhra-lhe4', 'Lahore Broast', 'Lahore', 'Lahore–Kasur Rd, Ichhra', W(11664895), [
    I('Broast (quarter)', 'broast', S), I('Broast big piece (1)', 'fried_chicken', { ...S, servings: 1.6 }),
    I('Deggi chicken', 'chicken_qorma', S), I('Daigee chargha (half)', 'chargha', S), I('Fries', 'fries', S)]),
  P('al-rizwan-paratha-lhe4', 'Al Rizwan Paratha', 'Lahore', 'Ichhra Bazaar (original); Samanabad Morr branch, Multan Rd', W(12152060), [
    I('Aloo paratha', 'aloo_paratha', S), I('Chicken paratha', 'aloo_paratha', { ...S, servings: 1.15 }),
    I('Mooli paratha', 'aloo_paratha', S), I('Aloo cheese paratha', 'aloo_paratha', { ...S, servings: 1.25 }),
    I('Baldar paratha with achar', 'lachha_paratha', { ...S, servings: 1.2 }), I('Chapli kabab', 'chapli_kebab', S),
    I('Gur wali chai', 'chai', { ...R, servings: 1.1 })]),
  P('kims-snack-bar-lhe4', "Kim's Snack Bar", 'Lahore', '384 Roundabout, Samanabad Town', W(2670176), [
    I('Jumbo shawarma', 'shawarma', { ...S, servings: 1.5 }), I('Shawarma with white chutney', 'shawarma', S)]),
  P('al-riaz-cafe-lhe4', 'Al Riaz Cafe', 'Lahore', 'Mini Market, Samanabad (near Central Model School)', W(11664892), [
    I('Taka tak (brain, kidney and vegetables, plate)', 'takatak', S), // TODO dish: takatak
    I('Brain masala', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Chaanp masala', 'mutton_chops', { ...S, servings: 4 }), I('Naan', 'naan', R)]),
  P('lahore-shahi-pathoray-lhe4', 'Lahore Shahi Pathoray', 'Lahore', 'Ichhra Bazaar', VL, [
    I('Pathoray (2) with chollay', 'puri', { ...S, servings: 3.6 }), // TODO dish: bhatura
    I('Chollay (extra)', 'cholay', S)], { check: true }),
  P('baboo-karachi-kabab-paratha-lhe4', "Baboo's Karachi Kabab Paratha", 'Lahore', 'Gulshan-e-Ravi', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Puri paratha', 'paratha', { ...S, servings: 1.2 }), I('Beef kabab (1 seekh)', 'seekh_kebab', S),
    I('Chicken tikka boti (1 seekh)', 'chicken_boti', S)], { check: true }),

  // ---------------- Sultanpura, Shadbagh, Shalimar and Sabzi Mandi ----------------
  P('manoo-siri-paaye-lhe4', 'Manoo Siri Paaye', 'Lahore', 'Sultanpura', MB, [
    I('Siri paaye (plate)', 'paye', { ...S, servings: 1.5 }), // TODO dish: siri paye
    I('Roghni naan', 'roghni_naan', R), I('Meethi lassi', 'sweet_lassi', R)], { check: true }),
  P('jeela-chanay-lhe4', 'Jeela Butt Chanay Wala', 'Lahore', 'Amir Rd, Shadbagh', 'https://dailytimes.com.pk/196463/best-desi-breakfast-lahore/', [
    I('Plain chanay in mutton broth (plate)', 'cholay', S), I('Murgh chanay (plate)', 'cholay', { ...S, servings: 1.3 }),
    I('Mutton chanay (plate)', 'cholay', { ...S, servings: 1.35 }), I('Naan', 'naan', R)]),
  P('riyaz-chanay-ayaz-naan-lhe4', 'Riyaz Chanay Wala & Ayaz Naan Shop', 'Lahore', 'Dhobi Ghat, Daras Rd, Shalimar', W(14053471), [
    I('Qeema wala naan', 'naan', { ...R, servings: 1.45 }), // TODO dish: qeema naan
    I('Chanay (plate)', 'cholay', S)], { check: true }),
  P('ilyas-dumba-karahi-lhe4', 'Ilyas Dumba Karahi', 'Lahore', 'Truck Adda, Sabzi Mandi (Ravi Road side)', TRIB, [
    I('Dumba karahi (per person, ~250 g)', 'mutton_karahi', { ...S, servings: 1.2 }),
    I('Dumba karahi (1 kg, ~4-5 people)', 'mutton_karahi', { ...S, servings: 5 }), I('Qeema', 'qeema', S),
    I('Naan', 'naan', R), I('Tandoori roti', 'tandoori_roti', R)], { check: true }),

  // ======================= Fuller menus for places already in the database =======================
  P('phajja-x-lhe4', 'Phajja Siri Paye', 'Lahore', 'Kali Beri Bazaar, Walled City', W(10618269), [
    I('Siri paye (full plate)', 'paye', { ...S, servings: 1.6 }), I('Siri paye (half plate)', 'paye', { ...S, servings: 0.8 }),
    I('Bong paye', 'nihari', { ...S, servings: 0.9 }), I('Lal boti', 'qeema', { ...S, servings: 1.1 }),
    I('Brain masala', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Naan', 'naan', R), I('Chai', 'chai', R), I('Lassi', 'sweet_lassi', R),
    I('Halwa puri nashta (2 puri, bhujia, chanay, halwa)', 'halwa_puri', S), I('Sada chanay', 'cholay', S),
    I('Anda chanay', 'cholay', { ...S, servings: 1.2 }), I('Chicken koozi haleem', 'haleem', S),
    I('Chicken nihari', 'nihari', { ...S, servings: 0.85 }), I('Mutton paye', 'paye', { ...S, servings: 1.4 })], { extends: 'phajja' }),
  P('muhammadi-nihari-x-lhe4', 'Muhammadi Nihari', 'Lahore', 'Bahawalpur Rd, Saadi Park, Mozang Chungi', W(7126734), [
    I('Beef nihari (half plate)', 'nihari', { ...S, servings: 0.7 }), I('Mutton nihari', 'nihari', S),
    I('Fried beef nihari', 'nihari', { ...S, servings: 1.15 }), I('Fried maghaz nihari', 'nihari', { ...S, servings: 1.25 }),
    I('Fried chicken nihari', 'nihari', { ...S, servings: 1 }), I('Sheermal', 'sheermal', R), I('Naan', 'naan', R), I('Roti', 'tandoori_roti', R)], { extends: 'muhammadi-nihari' }),
  P('amritsari-hareesa-x-lhe4', 'Amritsari Hareesa', 'Lahore', '33-A / 37 Nisbat Rd, Gawalmandi', W(10618273), [
    I('Chicken hareesa (plate)', 'hareesa', { ...S, servings: 0.95 }), I('Beef hareesa (plate)', 'hareesa', S),
    I('Mutton hareesa (plate)', 'hareesa', { ...S, servings: 1.05 }), I('Small beef kababs (4)', 'seekh_kebab', { ...S, servings: 1.5 }),
    I('Khamiri roti', 'kulcha', R), I('Naan', 'naan', R)], { extends: 'amritsari-hareesa' }),
  P('taj-mahal-sweets-x-lhe4', 'Taj Mahal Sweets', 'Lahore', '4 Fort Rd, near Ali Park, Taxali Gate', W(3852366), [
    I('Poora halwa (khoya halwa, side)', 'suji_halwa', { ...R, servings: 1.1 }), I('Chicken tikki', 'shami_kebab', S),
    I('Qeema tikki', 'shami_kebab', S), I('Ras malai (2)', 'ras_malai', { ...R, servings: 2 }),
    I('Gajar halwa', 'gajar_halwa', R), I('Daal halwa', 'gajar_halwa', R), I('Samosa', 'samosa', S)], { extends: 'taj-mahal-sweets' }),
  P('butt-sweets-x-lhe4', 'Butt Sweets', 'Lahore', 'Aslam Arcade, 16 McLeod Rd, Lakshmi Chowk', W(3007922), [
    I('Extra puri', 'puri', S), I('Poora', 'pakora', R), // TODO dish: poora
    I('Paitha (piece)', 'mithai', R), I('Gajar ka halwa', 'gajar_halwa', R), I('Pumpkin halwa', 'gajar_halwa', R),
    I('Gulab jamun', 'gulab_jamun', R), I('Kheer', 'kheer', R), I('Rabri doodh (glass)', 'rabri', { ...R, servings: 1.5 }),
    I('Chicken kachori', 'kachori', S), I('Chana samosa', 'samosa', S)], { extends: 'butt-sweets' }),
  P('feeka-lassi-x-lhe4', 'Feeka Lassi', 'Lahore', 'G-10 Railway Rd, Gawalmandi', W(10618274), [
    I('Dahi wali meethi lassi', 'sweet_lassi', R), I('Namkeen lassi', 'salted_lassi', R),
    I('Milk (glass)', 'milk_glass', R), I('Dahi (bowl)', 'dahi', R)], { extends: 'feeka-lassi' }),
  P('yousaf-falooda-x-lhe4', 'Yousaf Falooda', 'Lahore', 'Old Anarkali Food Street', W(7548917), [
    I('Double falooda', 'falooda', { ...R, servings: 1.8 }), I('Classic falooda', 'falooda', { ...R, servings: 0.85 }),
    I('Rabri milk (glass)', 'rabri', { ...R, servings: 1.5 }), I('Khoya kulfi', 'kulfi', R), I('Rabri (plate)', 'rabri', R),
    I('Fried fish (winter, per pao)', 'fried_fish', { ...S, servings: 1.9 })], { extends: 'yousaf-falooda' }),
  P('sadiq-halwa-puri-x-lhe4', 'Sadiq Halwa Puri', 'Lahore', 'Railway Rd; Ferozepur Rd opposite Shama, Ichhra', IMG(1173976), [
    I('Aloo bhujia (side)', 'aloo_sabzi', S), I('Poora', 'pakora', R), // TODO dish: poora
    I('Chicken cutlet', 'shami_kebab', S), I('Mutton cutlet', 'shami_kebab', S), I('Doodh patti chai', 'chai', R)], { extends: 'sadiq-halwa-puri' }),
  P('khalifa-x-lhe4', 'Khalifa Bakers', 'Lahore', 'Mochi Gate, Walled City (since 1925)', MB, [
    I('Almond nan khatai', 'nankhatai', { ...R, servings: 1.2 }), I('Cake rusk (2)', 'cake_rusk', R)], { extends: 'khalifa' }),
  P('tabaq-x-lhe4', 'Tabaq Restaurant', 'Lahore', '1 Abbot Rd, McLeod Rd, Lakshmi Chowk', W(8946402), [
    I('Chicken chargha (full)', 'chargha', { ...S, servings: 2 }), I('Lahori fried fish (per pao)', 'fried_fish', { ...S, servings: 1.9 }),
    I('Grilled fish (whole)', 'grilled_fish', R), I('Mutton kunna', 'mutton_qorma', S), I('Daal mash', 'daal_mash', S),
    I('Chicken handi', 'chicken_handi', R), I('Roghni naan', 'roghni_naan', R), I('Gulab jamun in clay pot (2)', 'gulab_jamun', { ...R, servings: 2 })], { extends: 'tabaq-restaurant-lahore' }),
  P('kashmiri-daal-chawal-x-lhe4', 'Kashmiri Daal Chawal', 'Lahore', 'Lakshmi Chowk', VL, [
    I('Kebab (with daal chawal, 1)', 'shami_kebab', S)], { extends: 'kashmiri-daal-chawal-lahore' }),
  P('khalifa-sajji-x-lhe4', 'Khalifa Sajji', 'Lahore', 'Shop 37, Main Bazar, Mughalpura Rd, Garhi Shahu', W(10808460), [
    I('Quarter chicken sajji', 'sajji', S), I('Mutton sajji', 'lamb_sajji', S), I('Sajji rice (kachi basmati)', 'chicken_pulao', { ...S, servings: 0.8 }),
    I('Biryani', 'chicken_biryani', S), I('Chicken tikka boti (1 seekh)', 'chicken_boti', S), I('Chicken malai boti (1 seekh)', 'chicken_boti', { ...S, servings: 1.1 }),
    I('Chicken kabab (1 seekh)', 'seekh_kebab', S), I('Beef kabab (1 seekh)', 'seekh_kebab', S),
    I('Achari karahi (per person)', 'chicken_karahi', S), I('Grilled fish', 'grilled_fish', S), I('Roti', 'tandoori_roti', R)], { extends: 'khalifa-sajji-lhe2' }),
  P('siddique-fish-x-lhe4', 'Siddique Fish Corner', 'Lahore', '86 Allama Iqbal Rd, Garhi Shahu (across Railway Colony)', 'https://migrationology.com/best-street-food-lahore/', [
    I('Fried Ravi river fish (plate)', 'fried_fish', { ...S, servings: 1.6 })], { extends: 'siddique-fish-corner-lahore' }),
  P('waqas-biryani-x-lhe4', 'Waqas Biryani', 'Lahore', 'G-6 Feroz Deen Center, Hall Rd', W(8946377), [
    I('Chicken biryani with shami kabab, salad and raita', 'chicken_biryani', { ...S, servings: 1.1 }),
    I('Sada biryani', 'chicken_biryani', { ...S, servings: 0.85 }), I('Shami kabab', 'shami_kebab', S), I('Salad', 'salad', R)], { extends: 'waqas-biryani-lahore' }),
  P('khan-baba-x-lhe4', 'Khan Baba Restaurant', 'Lahore', 'Chauburji Chowk, Sanda', W(3258682), [
    I('Qeema naan', 'naan', { ...R, servings: 1.45 }), // TODO dish: qeema naan
    I('Mutton palak', 'palak_gosht', S), I('Chicken karahi (per person)', 'chicken_karahi', S),
    I('Chicken seekh kebab (1)', 'seekh_kebab', S), I('Chicken tikka boti (1 seekh)', 'chicken_boti', S),
    I('Daal chana', 'daal_chana', S), I('Roti', 'tandoori_roti', R), I('Raita', 'raita', R), I('Salad', 'salad', R),
    I('Zarda', 'zarda', R), I('Sweet lassi', 'sweet_lassi', R), I('Gur tea', 'chai', { ...R, servings: 1.1 })], { extends: 'khan-baba-lhe2' }),
  P('haveli-x-lhe4', 'Haveli Restaurant', 'Lahore', '2170 Food St, Fort Rd, Walled City', W(2670137), [
    I('Mixed BBQ platter (per person)', 'mixed_grill', { ...S, servings: 0.6 }), I('Boneless chicken handi', 'chicken_handi', R),
    I('Malai boti handi', 'chicken_handi', { ...R, servings: 1.05 }), I('Chicken achari handi', 'chicken_handi', R),
    I('Mutton qorma', 'mutton_qorma', R), I('Garlic naan', 'garlic_naan', R), I('Kalonji naan', 'naan', R),
    I('Chicken chow mein', 'chow_mein', R), I('Chicken biryani', 'chicken_biryani', R), I('Chapati', 'roti', R),
    I('Chai', 'chai', R), I('Kulfi', 'kulfi', R), I('Gulab jamun (2)', 'gulab_jamun', { ...R, servings: 2 })], { extends: 'haveli-restaurant-lahore' }),
  P('andaaz-x-lhe4', 'Andaaz Restaurant', 'Lahore', '2189-A Fort Rd, Walled City', W(2670149), [
    I('Chooza makhni (full handi, ~4 people)', 'butter_chicken', { ...R, servings: 4 }), I('Chicken cashew', 'chicken_qorma', R),
    I('Murgh nizami', 'chicken_qorma', R), I('Hari mirch karahi (per person)', 'chicken_karahi', R),
    I('Khatti daal', 'daal_masoor', R), I('Mint margarita', 'mint_lemonade', R)], { extends: 'andaaz-restaurant-lahore' }),
  P('amritsari-dahi-bhallay-x-lhe4', 'Amritsari Dahi Bhallay', 'Lahore', 'Lakshmi Chowk (founded 1948 in Gawalmandi)', IMG(1188468), [
    I('Mutton bhallay (winter, 1)', 'dahi_bhalla', { ...R, servings: 1.2 }), I('Fruit chaat', 'fruit_chaat', R),
    I('Aloo channay', 'chana_chaat', R), I('Cream chaat', 'fruit_chaat', { ...R, servings: 1.6 }),
    I('Ice cream chaat', 'fruit_chaat', { ...R, servings: 1.8 })], { extends: 'amritsari-dahi-bhallay-lahore' }),
  P('nalli-pur-x-lhe4', 'Nalli Pur Biryani and Pulao', 'Lahore', 'Abbott Rd, Lakshmi Chowk', W(17356074), [
    I('Special beef biryani', 'mutton_biryani', { ...S, servings: 1.1 }), I('Pulao (plate)', 'beef_pulao', S)], { extends: 'nalli-pur-biryani-pulao-lahore' }),
  P('kaka-taka-tak-x-lhe4', "Kaka's Taka Tak", 'Lahore', 'Lakshmi Chowk', DAWN(1252594), [
    I('Gurda-kapoora in butter (plate)', 'gurda_kapura', { ...S, servings: 1.05 })], { extends: 'kaka-taka-tak-lhe2' }), // TODO dish: gurda kapoora
  P('hafiz-juice-x-lhe4', 'Hafiz Fruit & Juice Corner', 'Lahore', 'End of Old Anarkali Bazaar', TFT, [
    I('Shake with free half glass', 'milkshake', { ...R, servings: 1.5 }), I('Pani puri (plate of 6)', 'gol_gappay', R),
    I('Chana chaat', 'chana_chaat', R), I('Khatta pani (glass)', 'iced_tea', { ...R, servings: 0.5 })], { extends: 'hafiz-juice-lhe2' }),
];
