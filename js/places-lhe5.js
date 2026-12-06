// Lahore places, batch 5. Researched 3 Dec 2026 to fill gaps after batches 1-4: Lovin Pakistan Lahore lists (biryani,
// haleem, gol gappay, halwa puri, mithai, nan channay, nihari, street food, buffets, cake bakers, rooftops, Thai, Turkish,
// Chinese, birthday venues), visitlahore.com's Lahore food guide, Images (Dawn) Eid sweets guide, and Wanderlog Lahore
// category lists (open/closed status read from each list; closed places were left out). The source for each place is in
// `url`. Menu items are the dishes those pages name, filled out with the place's core menu where pages name few. Each item
// is a QK estimate from the closest dish model (no place here publishes nutrition). Places marked `check` were weakly
// sourced (older blog list with no address, few details, or no Google status) or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/list/geoCategory/${id}`;
const CHECK = { check: true };
const LP = (slug) => `https://lovinpakistan.com/${slug}/`;
const BIR = LP('biryani-spots-in-lahore'), HAL = LP('check-out-the-best-haleem-places-in-lahore'), GG = LP('gol-gappa-places-in-lahore');
const HP = LP('halwa-puri-places-in-lahore'), MIT = LP('mithai-shops-in-lahore'), NC = LP('nan-channay-points-in-lahore');
const NIH = LP('nihari-in-lahore'), STR = LP('street-food-places-in-lahore'), BUF = LP('buffet-lahore'), CAKE = LP('cake-bakers-in-lahore');
const ROOF = LP('rooftop-restaurants-in-lahore'), THAI = LP('thai-restaurants-in-lahore'), TURK = LP('turkish-restaurants-in-lahore');
const CHN = LP('chinese-restaurants-in-lahore'), BDAY = LP('best-places-to-celebrate-birthday-in-lahore');
const VL = 'https://visitlahore.com/?p=11511';
const IMG_EID = 'https://images.dawn.com/news/1180275';

export const LHE5_PLACES = [
  // ---------- Biryani ----------
  P('lhe5-biryani-express', 'Biryani Express', 'Lahore', 'Allah Hoo Chowk, Johar Town (many outlets)', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Raita', 'raita'), I('Salad', 'salad'), I('Soft drink', 'cola')]),
  P('lhe5-karachi-biryani-barkat', 'Karachi Biryani', 'Lahore', 'Barkat Market, Garden Town', BIR, [
    I('Sindhi chicken biryani', 'chicken_biryani', S), I('Raita', 'raita'), I('Shami kebab', 'shami_kebab', S)]),
  P('lhe5-nova-biryani', 'Nova Biryani', 'Lahore', 'Abdul Haque Road, Johar Town', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Mutton biryani', 'mutton_biryani', S), I('Raita', 'raita')]),
  P('lhe5-rizwan-biryani', 'Rizwan Biryani', 'Lahore', 'Main Market, Block B, FCC', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Chicken pulao', 'chicken_pulao', S), I('Daal chawal', 'daal_mash', S),
    I('Shami kebab', 'shami_kebab', S), I('Raita', 'raita')]),
  P('lhe5-lazzat-kadh', 'Lazzat Kadh', 'Lahore', 'Block A-2, Gulberg III', BIR, [
    I('Palak mutton biryani', 'mutton_biryani', S), I('Chicken biryani', 'chicken_biryani', S), I('Raita', 'raita')], CHECK),
  P('lhe5-biryani-hut', 'Biryani Hut (Jumbo)', 'Lahore', '174 Main Boulevard, Gulberg III', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Beef biryani', 'mutton_biryani', S), I('Plain biryani rice', 'chicken_biryani', { ...S, servings: 0.8 }),
    I('Chicken tikka', 'chicken_tikka', R)]),
  P('lhe5-biryani-plus', 'Biryani Plus', 'Lahore', 'Ejaz Centre, Main Boulevard Gulberg', BIR, [
    I('Sindhi biryani', 'chicken_biryani', S), I('Chutney and salad', 'salad'), I('Raita', 'raita')]),
  P('lhe5-matka-biryani-patakha', 'Matka Biryani by Patakha', 'Lahore', 'CC Commercial, DHA Phase 4', BIR, [
    I('Beef matka biryani', 'mutton_biryani', { ...S, servings: 1.3 }), I('Raita', 'raita'), I('Salad', 'salad')], CHECK),
  P('lhe5-daleem-e-khas', 'Daleem e Khas', 'Lahore', 'Raja Centre, Main Market, Gulberg II', BIR, [
    I('Matka biryani', 'chicken_biryani', S), I('Daleem (haleem)', 'haleem', S), I('Naan', 'naan', R)], CHECK),
  P('lhe5-butt-biryani', 'Butt Biryani', 'Lahore', 'Karim Block, Allama Iqbal Town', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Malai boti', 'malai_boti', R), I('Chicken tikka', 'chicken_tikka', R)]),
  P('lhe5-lasani-biryani', 'Lasani Biryani', 'Lahore', 'Firdous Market, Gulberg III', BIR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Zeera rice', 'zeera_rice', R), I('Chapli kebab', 'chapli_kebab', S)]),
  P('lhe5-dhaka-bhaiya-biryani', 'Dhaka Bhaiya Biryani', 'Lahore', 'Allama Iqbal Road, Garhi Shahu', STR, [
    I('Chicken biryani', 'chicken_biryani', S), I('Raita', 'raita'), I('Salad', 'salad')]),
  P('lhe5-nawab-biryani', 'Nawab Biryani', 'Lahore', 'Lahore (area not stated)', VL, [
    I('Chicken biryani', 'chicken_biryani', S), I('Raita', 'raita')], CHECK),
  P('lhe5-jaidi-paan-biryani', 'Jaidi Paan Shop & Biryani', 'Lahore', 'Near Hyperstar, Fortress / Saddar', W(563948), [
    I('Chicken biryani', 'chicken_biryani', S), I('Sweet paan', 'paan'), I('Raita', 'raita')]),

  // ---------- Haleem ----------
  P('lhe5-kozi-haleem', 'Kozi Haleem', 'Lahore', 'Regal Chowk, Lakshmi Chowk (McLeod Rd), Township, Punjab Secretariat', HAL, [
    I('Beef haleem', 'haleem', S), I('Chicken haleem', 'haleem', S), I('Roghni naan', 'roghni_naan', S), I('Lassi', 'sweet_lassi')]),
  P('lhe5-shafique-haleem', 'Shafique Haleem Hotel', 'Lahore', 'Walton Road', HAL, [
    I('Chicken haleem', 'haleem', S), I('Tandoori naan', 'naan', R), I('Roti', 'tandoori_roti')]),
  P('lhe5-delhi-nihari-house', 'Delhi Nihari House', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Nihari', 'nihari', S), I('Haleem', 'haleem', S), I('Naan', 'naan', R)], CHECK),
  P('lhe5-haji-sultan-ahmed-haleem', 'Haji Sultan Ahmed Haleem', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Haleem', 'haleem', S), I('Nihari', 'nihari', S), I('Roti', 'tandoori_roti'), I('Raita', 'raita'), I('Salad', 'salad')]),
  P('lhe5-ashiq-channay-haleem', 'Ashiq Channay & Haleem', 'Lahore', 'Sadar Bazaar, Cantt', HAL, [
    I('Haleem', 'haleem', S), I('Chanay', 'cholay', S), I('Naan', 'naan', R)]),
  P('lhe5-nawab-haleem', 'Nawab Haleem', 'Lahore', 'Model Town', HAL, [
    I('Chicken haleem', 'haleem', S), I('Kofta', 'chicken_salan', S), I('Naan chanay', 'cholay', S), I('Naan', 'naan', R)]),
  P('lhe5-desi-khabay', 'Desi Khabay (Hareesa & Haleem)', 'Lahore', 'Lahore (delivery via Foodpanda)', HAL, [
    I('Haleem', 'haleem', S), I('Hareesa', 'hareesa', S), I('Naan', 'naan', R)], CHECK),
  P('lhe5-bombay-gardens', 'Bombay Gardens', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Haleem', 'haleem', R), I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: biryani', 'chicken_biryani', R)], CHECK),
  P('lhe5-hospitality-inn', 'Hospitality Inn', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Haleem', 'haleem', R), I('Naan', 'naan', R), I('Chicken karahi', 'chicken_karahi', R)], CHECK),
  P('lhe5-haleem-kinara', 'Haleem Kinara', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Beef haleem', 'haleem', S), I('Chicken haleem', 'haleem', S), I('Nihari', 'nihari', S), I('Naan', 'naan', R)], CHECK),
  P('lhe5-rakha-khoy', 'Rakha Khoy Chanay & Haleem', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Chicken haleem', 'haleem', S), I('Chanay', 'cholay', S), I('Fresh naan', 'naan', R)], CHECK),
  P('lhe5-al-madina-murgh-haleem', 'Al-Madina Murgh Chanay & Haleem', 'Lahore', 'Lahore (area not stated)', HAL, [
    I('Chicken haleem', 'haleem', S), I('Naan chanay', 'cholay', S), I('Naan', 'naan', R), I('Raita', 'raita')], CHECK),

  // ---------- Nihari, nan chanay, halwa puri ----------
  P('lhe5-malik-nihari', 'Malik Nihari', 'Lahore', 'Anarkali Bazaar', NIH, [
    I('Nihari with desi tarka', 'nihari', S), I('Naan', 'naan', R), I('Chicken tikka (live BBQ)', 'chicken_tikka', R)]),
  P('lhe5-haji-sahib-nihari-jail-road', 'Haji Sahib Nihari', 'Lahore', 'Jail Road, Jubilee Town', STR, [
    I('Nihari', 'nihari', S), I('Taftan', 'taftan'), I('Naan', 'naan', R)]),
  P('lhe5-madina-murgh-channay', 'Madina Murgh Channay & Restaurant', 'Lahore', 'Block E1, Johar Town', NC, [
    I('Murgh channay', 'cholay', { ...S, servings: 1.2 }), I('Naan', 'naan', R), I('Raita', 'raita')]),
  P('lhe5-saleem-butt-mutton-chaney', 'Saleem Butt Mutton Chaney', 'Lahore', 'Ganpat Road, Anarkali', NC, [
    I('Mutton chanay', 'cholay', { ...S, servings: 1.3 }), I('Naan', 'naan', R)]),
  P('lhe5-chacha-cheeka', 'Chacha Cheeka Desi Murgh Chanay', 'Lahore', 'Township Block 7', NC, [
    I('Desi murgh chanay', 'cholay', { ...S, servings: 1.2 }), I('Anda chanay', 'anda_curry', S), I('Chicken kofta chanay', 'chicken_salan', S),
    I('Kulcha', 'kulcha', S)]),
  P('lhe5-hafiz-mutton-chanay', 'Hafiz Mutton Chanay', 'Lahore', 'Lohari Gate, Walled City', NC, [
    I('Mutton chanay', 'cholay', { ...S, servings: 1.3 }), I('Naan', 'naan', R), I('Lassi', 'sweet_lassi')]),
  P('lhe5-chacha-bassa-halwa-puri', 'Chacha Bassa Halwa Puri', 'Lahore', 'Lahore (area not stated)', HP, [
    I('Halwa puri', 'halwa_puri', S), I('Aloo chana', 'cholay', S), I('Aloo tikki', 'aloo_tikki', S)], CHECK),
  P('lhe5-sarwar-halwa-puri', 'Sarwar Halwa Puri', 'Lahore', 'Lahore (area not stated)', HP, [
    I('Halwa puri (whole-grain puri)', 'halwa_puri', S), I('Chanay', 'cholay', S), I('Lassi', 'sweet_lassi')], CHECK),
  P('lhe5-aslam-halwa-puri', 'Aslam Halwa Puri', 'Lahore', 'Lahore (area not stated)', HP, [
    I('Halwa puri', 'halwa_puri', S), I('Chanay', 'cholay', S), I('Samosa', 'samosa', S), I('Meethi tikki', 'aloo_tikki', S)], CHECK),
  P('lhe5-kaka-pathoray', 'Kaka Pathoray Wala', 'Lahore', 'Anarkali, Old Lahore', VL, [
    I('Pathoray', 'puri', { ...S, servings: 2 }), I('Chanay', 'cholay', S), I('Lassi', 'sweet_lassi')]),
  P('lhe5-lahore-shahi-pathoray', 'Lahore Shahi Pathoray', 'Lahore', 'Ichhra Bazaar', VL, [
    I('Pathoray', 'puri', { ...S, servings: 2 }), I('Chanay', 'cholay', S), I('Raita', 'raita')]),
  P('lhe5-mujahid-taj-din-nan', 'Mujahid Taj Din Nan Bakers', 'Lahore', 'Mozang Bazaar', VL, [
    I('Qeema wala naan', 'naan', { ...S, servings: 1.6 }), I('Raita', 'raita')]),
  P('lhe5-5-star-nan-shop', '5 Star Nan Shop', 'Lahore', 'Ferozepur Road', VL, [
    I('Qeema wala naan', 'naan', { ...S, servings: 1.6 }), I('Raita', 'raita')], CHECK),
  P('lhe5-daas-kulcha', 'Daas Kulcha (behind Khalifa Bakery)', 'Lahore', 'Chowk Nawab Sahib, inside Mochi Gate', STR, [
    I('Daas kulcha', 'kulcha', S), I('Aloo tikki', 'aloo_tikki', S), I('Chanay', 'cholay', S)]),

  // ---------- Street food: gol gappay, chaat, kebab, tikka, sajji ----------
  P('lhe5-molvi-sahab-gol-gappay', 'Molvi Sahab Gol Gappay Walay', 'Lahore', 'McLeod Road (behind Shobra Hotel)', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Dahi bhallay', 'dahi_bhalla', S), I('Chana chaat', 'chana_chaat', S)]),
  P('lhe5-lahori-gol-gappay-moon-market', 'Lahori Gol Gappay', 'Lahore', 'Moon Market, Faisal Town', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Dahi bhallay', 'dahi_bhalla', S)]),
  P('lhe5-tufail-bhai-gol-gappay', 'Tufail Bhai Gol Gappay', 'Lahore', 'Allama Iqbal Road, Mustafabad', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Chana chaat', 'chana_chaat', S)]),
  P('lhe5-pani-puri-king', 'The Pani Puri King', 'Lahore', 'Ferozepur Road, Shershah Colony', GG, [
    I('Pani puri (plate)', 'gol_gappay', S), I('Dahi bhallay', 'dahi_bhalla', S)], CHECK),
  P('lhe5-wah-ji-wah-gol-gappay', 'Wah Ji Wah Gol Gappay Corner', 'Lahore', 'College Road, Township', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S)]),
  P('lhe5-lawrence-road-gol-gappay', 'Lawrence Road Gol Gappay', 'Lahore', 'Lawrence Road (Bagh-e-Jinnah gate)', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Chana chaat', 'chana_chaat', S)]),
  P('lhe5-ice-food', 'Ice Food', 'Lahore', 'Bank Square Market, Model Town', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Pocket shawarma', 'shawarma', S), I('Fresh juice', 'fresh_juice')]),
  P('lhe5-decent-lahori-gol-gappay', 'Decent Lahori Gol Gappay', 'Lahore', 'Block E, PIA Housing Scheme', GG, [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Dahi bhallay', 'dahi_bhalla', S)]),
  P('lhe5-azam-gol-gappay', 'Azam Gol Gappay', 'Lahore', 'Sewak Ram Building, McLeod Road', GG, [
    I('Gol gappay with bhallay (plate)', 'gol_gappay', { ...S, servings: 1.3 }), I('Dahi bhallay', 'dahi_bhalla', S)]),
  P('lhe5-usman-golgappa', 'Usman Golgappa and Soup Yakhni', 'Lahore', 'Nizampura, Sheikhupura Road', W(563948), [
    I('Gol gappay (plate)', 'gol_gappay', S), I('Yakhni soup', 'yakhni')], CHECK),
  P('lhe5-nafees-dahi-bhallay', 'Nafees Dahi Bhallay', 'Lahore', 'Model Town', STR, [
    I('Dahi bhallay', 'dahi_bhalla', S), I('Fruit chaat', 'fruit_chaat'), I('Aloo chanay', 'chana_chaat', S)]),
  P('lhe5-saeen-shahi-kabab', 'Saeen Shahi Kabab', 'Lahore', 'Mochi Gate, Walled City', STR, [
    I('Seekh kebab (4 pcs)', 'seekh_kebab', S), I('Naan', 'naan', R), I('Raita', 'raita')]),
  P('lhe5-shafi-tikka', 'Shafi Tikka Shop', 'Lahore', 'Sarwar Road, Bazaz Mohalla', STR, [
    I('Beef kabab with khoya', 'seekh_kebab', { ...S, servings: 1.2 }), I('Chicken piece (tikka)', 'chicken_tikka', S),
    I('Chicken kabab', 'seekh_kebab', S), I('Naan', 'naan', R)]),
  P('lhe5-gujranwala-tikka-shop', 'Gujranwala Tikka Shop', 'Lahore', 'Shadbagh', VL, [
    I('Mutton tikka', 'lamb_tikka', S), I('Chicken tikka', 'chicken_tikka', S), I('Naan', 'naan', R)]),
  P('lhe5-sabir-saji-house', 'Sabir Saji House', 'Lahore', 'Umar Block, Allama Iqbal Town', STR, [
    I('Chicken sajji (quarter)', 'sajji', S), I('Kabuli rice', 'kabuli_pulao', S), I('Raita', 'raita')]),
  P('lhe5-rangila-burger', 'Rangila Burger', 'Lahore', 'Mall Road, Mozang Chungi', STR, [
    I('Anda shami burger', 'anda_shami_burger', S), I('Double anda shami burger', 'anda_shami_burger', { ...S, servings: 1.5 })]),
  P('lhe5-coffeety', 'Coffeety', 'Lahore', 'MM Ali Kasoori Road, Gulberg III', STR, [
    I('Cappuccino', 'cappuccino'), I('Latte', 'latte'), I('Chai', 'chai')]),
  P('lhe5-goonga-chai-wala', 'Goonga Chai Wala', 'Lahore', 'Temple Road', VL, [
    I('Doodh patti chai', 'chai'), I('Rusk', 'cake_rusk')], CHECK),
  P('lhe5-sarhad-restaurant', 'Sarhad Restaurant', 'Lahore', 'Gurumangat Road, Gulberg', VL, [
    I('Dumba karahi (per person)', 'mutton_karahi', S), I('Long naan', 'naan', { ...R, servings: 1.5 }), I('Salad', 'salad')]),

  // ---------- Mithai, kulfi, desserts ----------
  P('lhe5-fazal-sweets', 'Fazal Sweets & Bakers', 'Lahore', 'Lahore (since 1930)', MIT, [
    I('Badam barfi', 'mithai', S), I('Balushahi', 'mithai', S), I('Ras malai', 'ras_malai', S), I('Gajar halwa', 'gajar_halwa', S),
    I('Daal pinni', 'laddu', S)]),
  P('lhe5-mehar-sweets', 'Mehar Sweets', 'Lahore', 'Lahore (area not stated)', MIT, [
    I('Badami gulab jamun', 'gulab_jamun', S), I('Mithai (barfi)', 'mithai', S)], CHECK),
  P('lhe5-qasr-e-shireen', 'Qasr-e-Shireen Sweets', 'Lahore', 'Lahore (area not stated)', MIT, [
    I('Khoya barfi', 'mithai', S), I('Gulab jamun', 'gulab_jamun', S), I('Gajar ka halwa', 'gajar_halwa', S), I('Daal halwa', 'suji_halwa', S)], CHECK),
  P('lhe5-ahmed-sweets', 'Ahmed Sweets & Bakers', 'Lahore', 'Lahore (area not stated)', MIT, [
    I('Sharaqpuri gulab jamun (clay pot)', 'gulab_jamun', S), I('Mithai (barfi)', 'mithai', S)], CHECK),
  P('lhe5-chashni-lahore', 'Chashni – The Sweet House', 'Lahore', 'Model Town Link Road; DHA', MIT, [
    I('Gulab jamun', 'gulab_jamun', S), I('Barfi', 'mithai', S), I('Laddu', 'laddu', S), I('Falooda', 'falooda'),
    I('Halwa puri platter', 'halwa_puri', S)]),
  P('lhe5-salman-sweets', 'Salman Sweets', 'Lahore', 'Ferozepur Road, near Mozang Chungi', IMG_EID, [
    I('Mithai (barfi)', 'mithai', S), I('Gulab jamun', 'gulab_jamun', S), I('Laddu', 'laddu', S)], CHECK),
  P('lhe5-haji-sahib-kheer-gawalmandi', 'Haji Sahib (Kheer & Firni)', 'Lahore', 'Gawalmandi crossing', IMG_EID, [
    I('Kheer', 'kheer', S), I('Firni', 'kheer', S)], CHECK),
  P('lhe5-royal-kulfi', 'Royal Kulfi', 'Lahore', 'Several outlets', VL, [
    I('Kulfi', 'kulfi'), I('Kulfi falooda', 'falooda')], CHECK),
  P('lhe5-cold-stone-creamery', 'Cold Stone Creamery', 'Lahore', 'Gulberg Galleria, Main Gulberg', W(352658), [
    I('Ice cream (Like It size)', 'ice_cream', R), I('Ice cream (Love It size)', 'ice_cream', { ...R, servings: 1.5 }), I('Shake', 'milkshake'),
    I('Sundae', 'sundae')]),

  // ---------- Bakeries and cake shops ----------
  P('lhe5-la-patisserie', 'La Patisserie', 'Lahore', 'Y Block, DHA', CAKE, [
    I('Toffee coffee cake (slice)', 'cake_slice', R), I('Eclair', 'cream_roll', R), I('Cheesecake', 'cheesecake', R),
    I('French toast', 'french_toast', R), I('Cheesy croissant', 'croissant', R)], CHECK),
  P('lhe5-cake-valley', 'Cake Valley', 'Lahore', 'Al-Hafeez Tower, MM Alam Road', CAKE, [
    I('Caramel cake (slice)', 'cake_slice', R), I('Cupcake', 'cupcake', R), I('Muffin', 'muffin', R), I('Macarons (3)', 'macarons', R),
    I('Cookie', 'chocolate_chip_cookie', R)]),
  P('lhe5-sweet-rack', 'The Sweet Rack', 'Lahore', 'Tipu Block, New Garden Town (pick-up)', CAKE, [
    I('New York cheesecake', 'cheesecake', R), I('Tres leches (slice)', 'cake_slice', R), I('Chocolate malt cake (slice)', 'cake_slice', R),
    I('Chocolate tart', 'pastry', R), I('Kunafa', 'kunafa', R)]),
  P('lhe5-iqwees-bakery', "Iqwee's Bakery", 'Lahore', 'Lahore (Instagram bakery)', CAKE, [
    I('Donut', 'donut', R), I('Cruffin', 'croissant', R), I('Cake (slice)', 'cake_slice', R)], CHECK),
  P('lhe5-waffle-on-bakery', 'Waffle On Bakery', 'Lahore', 'Valencia Town', CAKE, [
    I('Custom cake (slice)', 'cake_slice', R), I('Waffle', 'waffles', R)], CHECK),
  P('lhe5-entourage-french-bakery', 'Entourage – The French Bakery', 'Lahore', 'Gurumangat Road, Gulberg II; DHA', W(324486), [
    I('French toast', 'french_toast', R), I('Croissant', 'croissant', R), I('Pastry', 'pastry', R), I('Cappuccino', 'cappuccino')]),
  P('lhe5-bay-bakery', 'Bay Bakery', 'Lahore', 'Ghazali Road, Samanabad', W(352658), [
    I('Mini cream puffs', 'cream_roll', R), I('Chocolate croissant', 'croissant', R), I('Cream roll', 'cream_roll', R),
    I('Pizza (slice)', 'pizza_slice', R), I('Cake (slice)', 'cake_slice', R)]),
  P('lhe5-big-fat-rolls', 'Big Fat Rolls', 'Lahore', 'Sultan Park, Qasimpura (Cantt)', W(380830), [
    I('Cinnamon roll (frosted)', 'cinnamon_roll', R), I('Cinnamon roll (loaded topping)', 'cinnamon_roll', { ...R, servings: 1.3 })]),
  P('lhe5-burning-brownie', 'Burning Brownie', 'Lahore', 'Y Block, DHA Phase 3', W(380830), [
    I('Cheesecake (slice)', 'cheesecake', R), I('Brownie', 'brownie', R), I('Cheesecake shake', 'milkshake'), I('Pastry', 'pastry', R)]),
  P('lhe5-tehzeeb-bakers', 'Tehzeeb Bakers', 'Lahore', 'MM Alam Road, Gulberg III', W(437174), [
    I('Chicken patties', 'patties', R), I('Cream roll', 'cream_roll', R), I('Pastry', 'pastry', R), I('Samosa', 'samosa', R),
    I('Mithai', 'mithai', S)]),

  // ---------- Buffets and hotel restaurants ----------
  P('lhe5-soul-kitchen', 'Soul Kitchen and Cafe', 'Lahore', 'Javed Iqbal Road, Gulberg III', BUF, [
    I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: biryani', 'chicken_biryani', R), I('Buffet: pasta', 'creamy_pasta', R),
    I('Buffet dessert', 'cake_slice', R)], CHECK),
  P('lhe5-khiva', 'Khiva Restaurant', 'Lahore', 'Tipu Road, off MM Alam Road', BUF, [
    I('Buffet: mutton karahi', 'mutton_karahi', R), I('Buffet: chicken handi', 'chicken_handi', R), I('Buffet: pulao', 'chicken_pulao', R),
    I('Buffet: seekh kebab', 'seekh_kebab', R)], CHECK),
  P('lhe5-the-spot-park-lane', 'The Spot (Park Lane Hotel)', 'Lahore', '107 MM Alam Road, Gulberg III', BUF, [
    I('Breakfast buffet: omelette', 'omelette', R), I('Breakfast buffet: paratha', 'paratha', R), I('Lunch buffet: chicken karahi', 'chicken_karahi', R),
    I('Lunch buffet: biryani', 'chicken_biryani', R)]),
  P('lhe5-kims-avari', "Kim's Restaurant (Avari Lahore)", 'Lahore', 'Shahrah-e-Quaid-e-Azam (The Mall)', BUF, [
    I('Mughlai buffet: mutton qorma', 'mutton_qorma', R), I('Mughlai buffet: biryani', 'mutton_biryani', R), I('Mughlai buffet: naan', 'naan', R),
    I('Mughlai buffet: kheer', 'kheer', R)]),
  P('lhe5-bistro-201', 'Bistro 201', 'Lahore', 'Shahrah-e-Quaid-e-Azam, Upper Mall', BUF, [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken chow mein', 'chow_mein', R), I('Grilled chicken', 'grilled_chicken_meal', R)], CHECK),
  P('lhe5-falettis-restaurant', "Faletti's Hotel Restaurant", 'Lahore', '24 Egerton Road', BUF, [
    I('Breakfast buffet: eggs and toast', 'english_breakfast', R), I('Lunch buffet: chicken karahi', 'chicken_karahi', R),
    I('Lunch buffet: biryani', 'chicken_biryani', R), I('Buffet dessert', 'cake_slice', R)]),
  P('lhe5-lahore-gates-cafe', 'Lahore Gates Cafe', 'Lahore', '25 Egerton Road', BUF, [
    I('Breakfast buffet: halwa puri', 'halwa_puri', R), I('Lunch buffet: mutton qorma', 'mutton_qorma', R), I('Lunch buffet: biryani', 'chicken_biryani', R),
    I('Hi-tea: chicken sandwich', 'club_sandwich', R)], CHECK),
  P('lhe5-stoners-family-restaurant', "Stoner's Family Restaurant", 'Lahore', 'N Block, Main Boulevard, Johar Town', BUF, [
    I('Buffet: mutton karahi', 'mutton_karahi', R), I('Buffet: chicken handi', 'chicken_handi', R), I('Steak', 'steak', R), I('Hot and sour soup', 'hot_sour_soup', R)], CHECK),
  P('lhe5-bistro-nishat-hotel', 'Bistro (The Nishat Hotel)', 'Lahore', 'Next to Emporium Mall, Johar Town', BUF, [
    I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: grilled fish', 'grilled_fish', R), I('Buffet: pasta', 'creamy_pasta', R),
    I('Buffet dessert', 'cake_slice', R)]),
  P('lhe5-east-chinese-thai', 'EAST Chinese & Thai', 'Lahore', 'Gulberg', CHN, [
    I('Chicken chow mein', 'chow_mein', R), I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Thai green curry', 'thai_green_curry', R), I('Hot and sour soup', 'hot_sour_soup', R)], CHECK),
  P('lhe5-east-and-west', 'East and West', 'Lahore', 'Block P, Gulberg II', W(183626), [
    I('Black pepper steak', 'steak', R), I('Kung pao chicken', 'chilli_chicken', R), I('Chicken tempura', 'prawn_tempura', R),
    I('Hot and sour soup', 'hot_sour_soup', R), I('Egg fried rice', 'egg_fried_rice', R)]),

  // ---------- Chinese, Thai, Turkish, Lebanese ----------
  P('lhe5-changsho', 'Changsho Restaurant', 'Lahore', 'Lahore (area not stated)', CHN, [
    I('Chicken chow mein', 'chow_mein', R), I('Chilli chicken', 'chilli_chicken', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Hot and sour soup', 'hot_sour_soup', R)], CHECK),
  P('lhe5-royal-chopstix', 'Royal Chopstix', 'Lahore', 'Johar Town', CHN, [
    I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Chicken corn soup', 'corn_soup', R)], CHECK),
  P('lhe5-wok-and-co', 'Wok and Co', 'Lahore', 'Lahore (area not stated)', THAI, [
    I('Pad thai', 'pad_thai', R), I('Thai green curry', 'thai_green_curry', R), I('Tom yum soup', 'tom_yum', R), I('Chicken chow mein', 'chow_mein', R)], CHECK),
  P('lhe5-yuzu-pan-asian', 'YUZU Pan Asian', 'Lahore', 'Lahore (area not stated)', THAI, [
    I('Pad thai', 'pad_thai', R), I('Thai green curry', 'thai_green_curry', R), I('Sushi roll', 'sushi_roll', R)], CHECK),
  P('lhe5-cathay-kitchen', 'Cathay Kitchen', 'Lahore', 'Lahore (area not stated)', THAI, [
    I('Thai red curry with rice', 'thai_green_curry', R), I('Pad thai', 'pad_thai', R), I('Chilli chicken', 'chilli_chicken', R)], CHECK),
  P('lhe5-orchid-chinese-thai', 'Orchid Chinese and Thai Restaurant', 'Lahore', 'Lahore (area not stated)', THAI, [
    I('Tom yum soup', 'tom_yum', R), I('Pad thai', 'pad_thai', R), I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R)], CHECK),
  P('lhe5-sofra-turkish', 'Sofra Turkish Restaurant', 'Lahore', 'Lahore (area not stated)', TURK, [
    I('Adana kebab', 'seekh_kebab', R), I('Chicken shish', 'shish_tawook', R), I('Hummus', 'hummus', R), I('Pide', 'pide', R), I('Kunafa', 'kunafa', R)], CHECK),
  P('lhe5-lokanta-nisa-sultan', 'Lokanta by Nisa Sultan', 'Lahore', 'Lahore (area not stated)', TURK, [
    I('Iskender kebab', 'doner_kebab', R), I('Chicken shish', 'shish_tawook', R), I('Turkish rice pilaf', 'plain_rice', R), I('Kunafa', 'kunafa', R)], CHECK),
  P('lhe5-turkish-kebabary', 'Turkish Kebabary', 'Lahore', 'Lahore (area not stated)', TURK, [
    I('Iskender kebab', 'doner_kebab', R), I('Pide', 'pide', R), I('Gozleme', 'pide', { ...R, servings: 0.8 }), I('Baklava', 'kunafa', { ...R, servings: 0.6 }),
    I('Turkish tea', 'chai_no_sugar')], CHECK),
  P('lhe5-lezzet', 'Lezzet', 'Lahore', 'Lahore (rooftop)', TURK, [
    I('Chicken doner platter', 'doner_kebab', R), I('Adana kebab', 'seekh_kebab', R), I('Hummus', 'hummus', R)], CHECK),
  P('lhe5-turkish-kitchen-tk786', 'Turkish Kitchen TK 786', 'Lahore', 'Lahore (area not stated)', TURK, [
    I('Turkish doner', 'doner_kebab', R), I('Turkish lasagna', 'lasagna', R), I('Pizza (slice)', 'pizza_slice', R)], CHECK),
  P('lhe5-bir-istasyon', 'Bir Istasyon', 'Lahore', 'Lahore (area not stated)', TURK, [
    I('Turkish steak', 'steak', R), I('Doner wrap', 'doner_kebab', R), I('Mixed grill platter', 'mixed_grill', R)], CHECK),
  P('lhe5-kuchi', 'Kuchi Cuisine', 'Lahore', 'DHA (rooftop)', TURK, [
    I('Kabuli pulao', 'kabuli_pulao', R), I('Chapli kebab', 'chapli_kebab', R), I('Turkish doner platter', 'doner_kebab', R), I('Mixed grill', 'mixed_grill', R)], CHECK),
  P('lhe5-cafe-beirut', 'Cafe Beirut', 'Lahore', 'Gulberg (rooftop)', ROOF, [
    I('Hummus with meat', 'hummus', { ...R, servings: 1.3 }), I('Tabbouleh', 'tabbouleh', R), I('Cheese kellage', 'manakish_cheese', R),
    I('Shish tawook', 'shish_tawook', R)], CHECK),
  P('lhe5-baithak-khaas', 'Baithak Khaas', 'Lahore', 'Johar Town (rooftop)', ROOF, [
    I('Chicken karahi', 'chicken_karahi', R), I('Seekh kebab', 'seekh_kebab', R), I('Chicken tikka', 'chicken_tikka', R), I('Naan', 'naan', R)], CHECK),
  P('lhe5-penthouse-lahore', 'The Penthouse', 'Lahore', 'Gulberg (rooftop)', ROOF, [
    I('Beef burger', 'beef_burger', R), I('Chicken chow mein', 'chow_mein', R), I('Grilled chicken', 'grilled_chicken_meal', R)], CHECK),

  // ---------- Cafés and casual dining ----------
  P('lhe5-cafe-baran', 'Café Baran', 'Lahore', 'B Block, Johar Town', BDAY, [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken tikka', 'chicken_tikka', R), I('Cake (slice)', 'cake_slice', R), I('Chai', 'chai')], CHECK),
  P('lhe5-antique-cafe', 'Antique Café', 'Lahore', 'Ali Trade Center, MM Alam Road', BDAY, [
    I('Club sandwich', 'club_sandwich', R), I('Creamy pasta', 'creamy_pasta', R), I('Fresh cream cake (slice)', 'cake_slice', R),
    I('Cappuccino', 'cappuccino')], CHECK),
  P('lhe5-options-cafe', 'Options Café', 'Lahore', 'Aibak Block, Garden Town', BDAY, [
    I('Chelo kebab', 'chelo_rice', R), I('Shish tawook', 'shish_tawook', R), I('Chicken karahi', 'chicken_karahi', R), I('Chicken chow mein', 'chow_mein', R)]),
  P('lhe5-uptown-la', 'Uptown L.A. (bowling and restaurant)', 'Lahore', 'Lalik Chowk, DHA Phase 2', BDAY, [
    I('Beef burger', 'beef_burger', R), I('Club sandwich', 'club_sandwich', R), I('Pizza (slice)', 'pizza_slice', R), I('Fries', 'fries', R)]),
  P('lhe5-jammin-java', 'Jammin Java Café', 'Lahore', 'MM Alam Road, Gulberg III', W(225884), [
    I('New York cheese fries', 'loaded_fries', R), I('Club sandwich', 'club_sandwich', R), I('Cappuccino', 'cappuccino')], CHECK),
  P('lhe5-sarpinos-wayback', 'Sarpinos Pizzeria and Wayback Burgers', 'Lahore', 'Johar Town; Canal Gardens (near Bahria Town)', W(338572), [
    I('Pizza (slice)', 'pizza_slice', R), I('Wayback beef burger', 'beef_burger', R), I('Fries', 'fries', R), I('Milkshake', 'milkshake')]),
  P('lhe5-cooknook', 'CookNook', 'Lahore', 'Moon Market, Faisal Town', W(479432), [
    I('Fried chicken (2 pcs)', 'fried_chicken', R), I('Zinger burger', 'zinger_burger', R), I('Margherita pizza (slice)', 'pizza_slice', R),
    I('Fries', 'fries', R)]),
  P('lhe5-la-downtown', 'La Downtown', 'Lahore', 'H Block Market, DHA Phase 1', W(239970), [
    I('Deep dish pizza (slice)', 'pizza_slice', { ...R, servings: 1.3 }), I('Zinger burger', 'zinger_burger', R), I('Beef burger', 'beef_burger', R),
    I('Alfredo pasta', 'creamy_pasta', R)]),
  P('lhe5-lion-soda-bar', 'Lion Soda Bar', 'Lahore', 'Faiz Road, Muslim Town', W(239970), [
    I('Mint margarita', 'mint_lemonade'), I('Fresh juice', 'fresh_juice')]),
  P('lhe5-vintage-cafe', 'Vintage Bar & Café', 'Lahore', 'K Block Commercial, DHA Phase 1', W(239970), [
    I('Pizza (slice)', 'pizza_slice', R), I('Mocktail', 'mint_lemonade'), I('Club sandwich', 'club_sandwich', R)]),
  P('lhe5-marhaba-dha', 'Marhaba Family Restaurant', 'Lahore', 'Bedian Road, DHA Phase 6', W(423088), [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken tikka', 'chicken_tikka', R), I('Seekh kebab', 'seekh_kebab', R), I('Naan', 'naan', R)]),
];
