// Islamabad and Rawalpindi places, batch 3. Researched 30 Nov 2026 from Wanderlog place and list pages (open/closed
// status read from each page; places marked closed were left out), Dawn and Images (Dawn), Zameen blog, BlogPakistan
// and DESIblitz. Menu items are the dishes those pages name, filled out with the place's core menu where pages name few.
// Each item is a QK estimate from the closest dish model unless it has `official` values. Places marked `check` were
// weakly sourced (old press article, blog-only or hidden listing) or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const CHECK = { check: true };
const DAWN_NIHARI = 'https://www.dawn.com/news/1136501/its-time-for-nihari';
const DAWN_PINDI_BREAKFAST = 'https://www.dawn.com/news/amp/1317235';
const DESIBLITZ_CHAI = 'https://www.desiblitz.com/content/5-places-to-go-for-chai-in-rawalpindi';
const BP_SHAWARMA = 'https://blogpakistan.pk/best-shawarmas-in-islamabad';
const BP_TURKISH = 'https://blogpakistan.pk/turkish-restaurants-in-islamabad';

export const ISB3_PLACES = [
  // ---------- Islamabad: desi, BBQ and karahi ----------
  P('isb3-mirchi-360', 'Mirchi 360', 'Islamabad', 'Main Service Rd East, F-10/3 Markaz', W(9714939), [
    I('Matka biryani', 'chicken_biryani', { ...R, servings: 1.2 }), I('Chicken makhni handi', 'butter_chicken', R),
    I('Chicken karahi', 'chicken_karahi', R), I('Naan', 'naan', R), I('Raita', 'raita')]),
  P('isb3-khiva-f7', 'Khiva Restaurant', 'Islamabad', 'Khan Markaz, Jinnah Super, F-7 Markaz', W(94389), [
    I('Kabuli / Uzbek pulao', 'kabuli_pulao', R), I('Lamb (roast, buffet)', 'lamb_mandi', R),
    I('Mutton karahi', 'mutton_karahi', R), I('Seekh kebab', 'seekh_kebab', R), I('Naan', 'naan', R),
    I('Yogurt / raita', 'raita')], CHECK),
  P('isb3-rewayat-g11', 'Rewayat', 'Islamabad', 'Al Hameed Mall, Warsak Rd, G-11 Markaz', W(3064120), [
    I('Chicken karahi', 'chicken_karahi', R), I('BBQ platter (mixed)', 'mixed_grill', R),
    I('Shahi chicken tikka', 'chicken_tikka', R), I('Chicken corn soup', 'corn_soup', R), I('Cheese naan', 'cheese_naan', R)]),
  P('isb3-dawat-g8', 'Dawat', 'Islamabad', 'G-8 Markaz', W(9620421), [
    I('Shinwari karahi (mutton)', 'mutton_karahi', R), I('Tawa tali machli (pan-fried fish)', 'fried_fish', R),
    I('Chicken handi', 'chicken_handi', R), I('Seekh kebab', 'seekh_kebab', R), I('Tandoori roti', 'tandoori_roti', R)]),
  P('isb3-dera-daari', 'Dera Daari Restaurant, Cafe & Events', 'Islamabad', 'Service Rd North, D-12', W(8335148), [
    I('Mutton karahi', 'mutton_karahi', R), I('Chicken karahi', 'chicken_karahi', R), I('Seekh kebab', 'seekh_kebab', R),
    I('Chicken tikka', 'chicken_tikka', R), I('Naan', 'naan', R)]),
  P('isb3-tlt-last-tribe', 'TLT - The Last Tribe', 'Islamabad', 'Level 5, The Olympus, F-11 Markaz', W(9880102), [
    I('Kabli pulao', 'kabuli_pulao', R), I('Namkeen karahi (lamb)', 'mutton_karahi', R),
    I('Dum pukht', 'dampukht', R), I('Chapli kebab', 'chapli_kebab', R), I('Kehwa', 'kehwa')]),
  P('isb3-isloo-grill', 'Isloo Grill', 'Islamabad', 'Pir Sohawa Road, Margalla Hills', W(3260460), [
    I('BBQ platter', 'mixed_grill', R), I('Chicken tikka', 'chicken_tikka', R), I('Seekh kebab', 'seekh_kebab', R),
    I('Chicken karahi', 'chicken_karahi', R), I('Naan', 'naan', R)]),
  P('isb3-lahori-tikka', 'Lahori Tikka', 'Islamabad', 'Johar Rd, F-8 Markaz', W(11759789), [
    I('Chicken karahi', 'chicken_karahi', S), I('Beef seekh kebab', 'seekh_kebab', S), I('Chicken malai boti', 'malai_boti', S),
    I('Rahu fried fish', 'fried_fish', S), I('Tandoori roti', 'tandoori_roti', S)]),
  P('isb3-zaviya', 'Zaviya Restaurant', 'Islamabad', 'Malik Haroon St, opp. NUST Gate 2, H-13', W(11759803), [
    I('Mutton / lamb BBQ', 'lamb_tikka', R), I('Shinwari karahi (mutton)', 'mutton_karahi', R),
    I('Afghani beef tikka', 'seekh_kebab', { ...R, servings: 1.5 }), I('Dumba aloo rosh', 'mutton_rosh', R),
    I('Fried fish', 'fried_fish', R), I('Chicken corn soup', 'corn_soup', R)]),
  P('isb3-gb-bbq-tonight', 'GB BAR-B-Q Tonight', 'Islamabad', 'Street 9, Meherban Colony, Chatta Bakhtawar', W(11759801), [
    I('BBQ platter', 'mixed_grill', S), I('Chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S),
    I('Chicken karahi', 'chicken_karahi', S), I('Tandoori roti', 'tandoori_roti', S)]),
  P('isb3-baradari-serena', 'Baradari Pakistani BBQ (Serena Hotel)', 'Islamabad', 'Serena Hotel, G-5/1', W(13933243), [
    I('BBQ platter', 'mixed_grill', R), I('Mutton karahi', 'mutton_karahi', R), I('Chicken biryani', 'chicken_biryani', R),
    I('Reshmi kebab', 'reshmi_kebab', R), I('Naan', 'naan', R), I('Gulab jamun', 'gulab_jamun')]),
  P('isb3-punjabi-foods', 'Punjabi Foods', 'Islamabad', 'Burma Town (Lehtrar Rd)', W(10719094), [
    I('Chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken karahi', 'chicken_karahi', S),
    I('Daal mash', 'daal_mash', S), I('Tandoori roti', 'tandoori_roti', S)]),
  P('isb3-terrace-bbq-dha', 'Terrace Bar B Que', 'Islamabad', 'Jacaranda Club, Sector E, DHA Phase II', W(4088563), [
    I('BBQ platter', 'mixed_grill', R), I('Chicken malai boti', 'malai_boti', R), I('Mutton chops', 'mutton_chops', R),
    I('Chicken karahi', 'chicken_karahi', R), I('Naan', 'naan', R)]),
  P('isb3-malangi-rooftop', 'Malangi Rooftop', 'Islamabad', 'Rooftop, Giga Downtown, DHA Phase II', W(10659815), [
    I('BBQ platter', 'mixed_grill', R), I('Fire handi (chicken)', 'chicken_handi', R), I('Chicken biryani', 'chicken_biryani', R),
    I('Beef burger', 'beef_burger', R), I('Fries', 'fries', R)]),
  P('isb3-khan-restaurant-f11', 'Khan Restaurant', 'Islamabad', 'Street 73, F-11/1 Markaz', W(8650210), [
    I('Mutton karahi (kurri)', 'mutton_karahi', S), I('Chicken biryani', 'chicken_biryani', S), I('Mutton rosh', 'mutton_rosh', S),
    I('Kabuli pulao', 'kabuli_pulao', S), I('Chapli kebab', 'chapli_kebab', S), I('Mix vegetables', 'mix_sabzi', S)]),
  P('isb3-mehboob-cuisine', 'Mehboob Cuisine', 'Islamabad', 'Blue Area (Jinnah Avenue)', 'https://images.dawn.com/news/1178154', [
    I('Dhaga kebab', 'seekh_kebab', R), I('Fry kebab', 'fry_kebab', R), I('Sindhi biryani', 'chicken_biryani', R),
    I('Nihari', 'nihari', R), I('Sheermal', 'sheermal', R), I('Taftan', 'taftan', R)], CHECK),
  P('isb3-mishar-f7', 'Mishar', 'Islamabad', 'Bhittai Rd, F-7 Markaz', 'https://www.dawn.com/news/1420293', [
    I('Tawa qeema', 'qeema', R), I('Qeema karela with paratha', 'paratha', R), I('Halwa puri', 'halwa_puri', R),
    I('Chicken tornedos (stuffed chicken, mash)', 'grilled_chicken_meal', R), I('Fish salad', 'grilled_fish', { ...R, servings: 0.8 }),
    I('Special masala chai', 'chai')], CHECK),
  P('isb3-desi-bite', 'Desi Bite', 'Islamabad', 'Ehsan Plaza, Sector A, Bahria Enclave', W(11686535), [
    I('Shahjahani handi', 'chicken_handi', R), I('Patiala handi', 'chicken_handi', R), I('Rajasthani handi', 'chicken_handi', R),
    I('Murgh makhni', 'butter_chicken', R), I('Naan', 'naan', R)]),

  // ---------- Islamabad: street food, fast food, burgers, shawarma ----------
  P('isb3-bismillah-fast-food', 'Bismillah Fast Food', 'Islamabad', 'Madina Market, F-8/2', W(11665594), [
    I('Chicken chow mein', 'chow_mein', S), I('French fries', 'fries', S), I('Zinger burger', 'zinger_burger', S),
    I('Chicken roll paratha', 'paratha_roll', S)]),
  P('isb3-sohail-fast-food', 'Sohail Fast Food (French Fries)', 'Islamabad', 'Gilani Market, G-8/1', W(10619542), [
    I('French fries with homemade mayo & chutney', 'fries', { ...S, servings: 1.3 }), I('Chicken burger', 'chicken_burger', S),
    I('Anda shami burger', 'anda_shami_burger', S), I('Chicken roll', 'paratha_roll', S)]),
  P('isb3-dainty-fast-food', 'Dainty Fast Food', 'Islamabad', 'Kashif Plaza, F-8 Markaz', W(7624388), [
    I('Beef burger', 'beef_burger', S), I('Chicken burger', 'chicken_burger', S), I('Chicken chow mein', 'chow_mein', S),
    I('Chicken tikka', 'chicken_tikka', S), I('Fries', 'fries', S)]),
  P('isb3-eatstreet-f6', 'Eatstreet', 'Islamabad', 'Super Market, Block D, F-6 Markaz', 'https://wanderlog.com/list/geoCategory/564142/best-street-food-in-islamabad', [
    I('Bun kebab', 'bun_kebab', S), I('Grilled chicken patty burger', 'chicken_burger', S), I('Cheesy fries', 'loaded_fries', S),
    I('Chicken shawarma', 'shawarma', S), I('Samosa', 'samosa', S), I('Chaat', 'chana_chaat', S)], CHECK),
  P('isb3-juice-land-f7', 'Juice Land', 'Islamabad', 'Jinnah Super Market, F-7 Markaz', W(5980694), [
    I('Mango shake', 'milkshake'), I('Fresh juice', 'fresh_juice'), I('Kulfi', 'kulfi'), I('Falooda', 'falooda'),
    I('Chana chaat', 'chana_chaat', S), I('Gol gappay', 'gol_gappay', S)]),
  P('isb3-chai-oclock', "Chai O'Clock", 'Islamabad', 'Opp. Flower Market, F-7 Markaz', W(3064101), [
    I('Doodh patti chai', 'chai'), I('Kashmiri chai', 'chai', { servings: 1.2 }), I('Samosa', 'samosa', S),
    I('Paratha roll', 'paratha_roll', S), I('Pakoray', 'pakora', S)]),
  P('isb3-the-guy-who-cooks', 'The Guy Who Cooks', 'Islamabad', 'Paris Plaza, F-11 Markaz', W(6291595), [
    I('Divine Beast (beef burger)', 'beef_burger', { ...R, servings: 1.2 }), I('Crispy chicken burger', 'zinger_burger', R),
    I('Loaded fries', 'loaded_fries', R), I('Fries', 'fries', R)]),
  P('isb3-bait-shawarma', 'Bait Shawarma', 'Islamabad', 'F-10/3 Markaz', BP_SHAWARMA, [
    I('Chicken shawarma', 'shawarma', R), I('Lamb shawarma', 'shawarma', { ...R, servings: 1.2 }),
    I('Jumbo chicken shawarma', 'shawarma', { ...R, servings: 1.6 }), I('Falafel', 'falafel', R), I('Fries', 'fries', R)]),
  P('isb3-turkish-doner-shawarma', 'Turkish Doner and Shawarma', 'Islamabad', 'F-10 Markaz', BP_SHAWARMA, [
    I('Chicken doner wrap', 'doner_kebab', S), I('Beef doner wrap', 'doner_kebab', { ...S, servings: 1.1 }),
    I('Chicken doner platter', 'doner_kebab', { ...S, servings: 1.5 }), I('Shish tauq BBQ', 'shish_tawook', S)], CHECK),
  P('isb3-syrian-shawarma-guys', 'The Syrian Shawarma Guys', 'Islamabad', 'F-8 Markaz (moved from F-7)', BP_SHAWARMA, [
    I('Syrian shawarma sarookh', 'shawarma', { ...R, servings: 1.2 }), I('Sheesh touq shawarma', 'shawarma', R),
    I('Syrian veal shawarma', 'shawarma', R), I('Fries', 'fries', R)], CHECK),
  P('isb3-wraplab-i8', 'Wraplab', 'Islamabad', 'Pakland Vista, I-8 Markaz', W(11597375), [
    I('Shawarma Al Arab', 'shawarma', R), I('Shawarma Al Arab (beef)', 'shawarma', { ...R, servings: 1.1 }),
    I('Chicken tortilla wrap', 'chicken_wrap', R), I('Garlic sauce fries', 'fries', R)]),
  P('isb3-xingxung-mobile-kitchen', 'XingXung Mobile Kitchen', 'Islamabad', 'Hamza Rd, near Olympus Mall, F-11 Markaz', W(10884025), [
    I('Chicken chow mein', 'chow_mein', { ...S, servings: 1.3 }), I('Egg fried rice with chicken gravy', 'egg_fried_rice', { ...S, servings: 1.3 }),
    I('Chicken manchurian', 'manchurian', S), I('Chicken corn soup', 'corn_soup', S)]),
  P('isb3-baltit-bowl', 'Baltit Bowl (Chinese Mobile Cuisine)', 'Islamabad', 'Tariq Market, F-10/2', W(13282337), [
    I('Chow mein', 'chow_mein', S), I('Kung pao gravy with fried rice', 'egg_fried_rice', { ...S, servings: 1.3 }),
    I('Hot and sour soup', 'hot_sour_soup', S), I('Chicken corn soup', 'corn_soup', S)]),
  P('isb3-bfc-balti-fried-chicken', 'BFC (Balti Fried Chicken & Chinese)', 'Islamabad', 'Islamabad Homes Rd, Rehman Town, Jhangi Sayedan', W(13282335), [
    I('Zinger burger', 'zinger_burger', S), I('Paratha roll', 'paratha_roll', S), I('Mamtu (Balti meat dumplings)', 'dumplings', S),
    I('Balti fries', 'fries', S), I('Fried chicken piece', 'fried_chicken', S)]),
  P('isb3-mr-pizza-ghauri', 'Mr. Pizza', 'Islamabad', 'Kalma Chowk, Ghauri Town Phase 4-A', W(13282336), [
    I('Chicken tikka pizza (slice)', 'cheesy_pizza_slice', R), I('Fajita pizza (slice)', 'cheesy_pizza_slice', R),
    I('Zinger burger', 'zinger_burger', R), I('Wings', 'wings', R), I('Fries', 'fries', R)]),
  P('isb3-bowl-n-buns', 'Bowl n Buns', 'Islamabad', 'Al Ghaffar Mall, G-11 Markaz', W(10884024), [
    I('Beef burger', 'beef_burger', R), I('Chicken burger', 'chicken_burger', R), I('Rice bowl (chicken)', 'teriyaki_chicken_rice', R),
    I('Fries', 'fries', R)]),
  P('isb3-gb-dragons', 'GB Dragons Chinese & Fast Food', 'Islamabad', 'Rose Apartments, H-13', W(13269955), [
    I('Chicken manchurian', 'manchurian', S), I('Black pepper chicken', 'chilli_chicken', S), I('Special rice', 'egg_fried_rice', S),
    I('Chow mein', 'chow_mein', S), I('Zinger burger', 'zinger_burger', S)]),

  // ---------- Islamabad: restaurants, cafés and grills ----------
  P('isb3-la-terrazza', 'La Terrazza Cafe & Restaurant', 'Islamabad', 'Centaurus Mall (3rd floor), F-8/4', W(2925815), [
    I('Chili garlic prawns', 'dynamite_shrimp', R), I('Prawn fra diavolo pasta', 'pasta_arrabbiata', R),
    I('Rib eye / T-bone steak', 'steak', { ...R, servings: 1.2 }), I('Fettuccine alfredo', 'creamy_pasta', R),
    I('Beef chili (dry)', 'chilli_chicken', R)]),
  P('isb3-district-6', 'District 6', 'Islamabad', 'Block C, F-6 Markaz', W(3064122), [
    I('Tacos', 'tacos', R), I('Mongolian noodles', 'chow_mein', R), I('Beef burger', 'beef_burger', R),
    I('Chicken steak', 'grilled_chicken_meal', R), I('Fries', 'fries', R)]),
  P('isb3-koffee-net', 'Koffee Net', 'Islamabad', 'Union Gold Mall (4th floor), F-7 Markaz', W(5980708), [
    I('Pasta', 'creamy_pasta', R), I('Beef chilli dry', 'chilli_chicken', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Crunchy finger fish', 'fried_fish', R), I('Cappuccino', 'cappuccino'), I('Cake (slice)', 'cake_slice')]),
  P('isb3-eatly-rooftop', 'Eatly Rooftop', 'Islamabad', 'Sharoon Plaza, Jinnah Super, F-7 Markaz', W(4772637), [
    I('Chicken fire line steak', 'grilled_chicken_meal', R), I('Chicken supreme', 'grilled_chicken_meal', R),
    I('Beef steak', 'steak', R), I('Beef burger', 'beef_burger', R), I('Mint margarita', 'mint_lemonade')]),
  P('isb3-mouthful', 'Mouthful', 'Islamabad', 'Rooftop, Union Gold Mall, F-7 Markaz', W(3460162), [
    I('Crown Burger (herb crusted)', 'beef_burger', R), I('Philly cheese steak sandwich', 'grilled_sandwich', { ...R, servings: 1.3 }),
    I('Tandoori burger', 'chicken_burger', R), I('Alfredo pasta', 'creamy_pasta', R), I('Lasagne', 'lasagna', R),
    I('Molten lava cake', 'lava_cake')]),
  P('isb3-burn-out', 'Burn Out Restaurant & Cafe', 'Islamabad', 'Ammar Centre (3rd floor), F-7 Markaz', W(3501528), [
    I('Beef burger', 'beef_burger', R), I('Chicken steak', 'grilled_chicken_meal', R), I('Alfredo pasta', 'creamy_pasta', R),
    I('Loaded fries', 'loaded_fries', R), I('Mint margarita', 'mint_lemonade')]),
  P('isb3-jungle-lounge', 'The Jungle Lounge', 'Islamabad', 'Khalid Bin Waleed Rd, E-11/2', W(10908044), [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken steak', 'grilled_chicken_meal', R), I('Club sandwich', 'club_sandwich', R),
    I('Fries', 'fries', R), I('Mint margarita', 'mint_lemonade')]),
  P('isb3-havana-terraces', 'Havana Terraces', 'Islamabad', 'Grand Islamabad Hotel (5th floor), E-11/1', W(9336846), [
    I('Turkish pizza (pide)', 'pide', R), I('Beef mandi', 'lamb_mandi', R), I('BBQ platter', 'mixed_grill', R),
    I('Chicken karahi', 'chicken_karahi', R)]),
  P('isb3-the-dome', 'The Dome', 'Islamabad', 'View Point, Daman-e-Koh Rd, E-7', W(12802194), [
    I('Tacos', 'tacos', R), I('Chicken drumsticks', 'fried_chicken', { ...R, servings: 2 }), I('Alfredo pasta', 'creamy_pasta', R),
    I('Chai', 'chai')]),
  P('isb3-polo-lounge-saidpur', 'Polo Lounge', 'Islamabad', 'Saidpur Village', W(10619588), [
    I('Chicken karahi', 'chicken_karahi', R), I('Beef burger', 'beef_burger', R), I('Chicken steak', 'grilled_chicken_meal', R),
    I('Fries', 'fries', R), I('Kashmiri chai', 'chai', { servings: 1.2 })]),
  P('isb3-black-rock-cafe', 'Black Rock Cafe', 'Islamabad', 'Street 88, FECHS E-11/2', W(3385823), [
    I('Thai green curry', 'thai_green_curry', R), I('Beef steak', 'steak', R), I('Alfredo pasta', 'creamy_pasta', R),
    I('Beef burger', 'beef_burger', R), I('Brownie with ice cream', 'brownie', { servings: 1.6 })]),
  P('isb3-shandez', 'Shandez Restaurant', 'Islamabad', 'Main Margalla Rd, E-11/4', W(10601151), [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken handi', 'chicken_handi', R), I('Chicken chow mein', 'chow_mein', R),
    I('Beef burger', 'beef_burger', R), I('Pasta', 'creamy_pasta', R)]),
  P('isb3-courtyard-cafe-e11', 'The Courtyard Cafe', 'Islamabad', 'Taha Arcade, MPCHS E-11/3', W(7624198), [
    I('Steak', 'steak', R), I('Nachos', 'nachos', R), I('Chicken burger', 'chicken_burger', R), I('Mint margarita', 'mint_lemonade')]),
  P('isb3-american-steak-house', 'American Steak House', 'Islamabad', 'Super Market (1st floor), School Rd, F-6 Markaz', W(11585166), [
    I('Beef steak (mushroom sauce)', 'steak', R), I('Chicken steak', 'grilled_chicken_meal', R),
    I('Mashed potatoes', 'mashed_potatoes', R), I('Fries', 'fries', R)]),
  P('isb3-zanjabeel', 'ZanJabeel', 'Islamabad', 'Kings Arcade Plaza, F-7 Markaz', W(13331379), [
    I('Chicken chow mein', 'chow_mein', R), I('Pasta', 'creamy_pasta', R), I('Thai green curry', 'thai_green_curry', R),
    I('Chicken tagine (Moroccan)', 'grilled_chicken_meal', R), I('Quesadilla', 'quesadilla', R)]),
  P('isb3-rubys-f8', "Ruby's", 'Islamabad', 'F-8', 'https://images.dawn.com/news/1193245', [
    I('Roasted tomato soup', 'tomato_soup', R), I('Lemon butter honey prawns', 'dynamite_shrimp', R),
    I('Fish and chips', 'fish_and_chips', R), I("Ruby's sandwich", 'grilled_sandwich', R),
    I('Smashed beef burger', 'beef_burger', R), I('Sticky date pudding', 'cake_slice', { servings: 1.2 })]),

  // ---------- Islamabad: Turkish and Middle Eastern ----------
  P('isb3-istanbul-restaurant-f6', 'Istanbul Restaurant', 'Islamabad', 'F-6 Markaz', BP_TURKISH, [
    I('Turkish doner', 'doner_kebab', R), I('BBQ platter', 'mixed_grill', R), I('Lentil soup', 'daal_masoor', R),
    I('Baklawa', 'kunafa', { servings: 0.6 }), I('Turkish tea', 'chai_no_sugar')], CHECK),
  P('isb3-mardo-cafe', 'Mardo Cafè', 'Islamabad', 'Olympus Mall (ground floor), F-11 Markaz', BP_TURKISH, [
    I('Schnitzel', 'chicken_parmesan', R), I('Beef burger', 'beef_burger', R), I('Baba ganoush', 'mutabbal', R),
    I('Ice cream (2 scoops)', 'ice_cream')], CHECK),
  P('isb3-ottoman-pide', 'Ottoman Pide', 'Islamabad', 'Faisal Market, F-7/1', BP_TURKISH, [
    I('Cheese pide', 'pide', R), I('Spinach pide', 'pide', { ...R, servings: 0.9 }), I('Qeema pide', 'pide', { ...R, servings: 1.1 }),
    I('Turkish tea', 'chai_no_sugar')], CHECK),
  P('isb3-turkish-grill-i10', 'Turkish Grill', 'Islamabad', 'Ahmed Plaza, I-10 Markaz', BP_TURKISH, [
    I('Turkish pizza', 'pide', R), I('Bolani', 'aloo_paratha', R), I('Macaroni / pasta', 'creamy_pasta', R),
    I('Doner wrap', 'doner_kebab', R)], CHECK),
  P('isb3-turkiya-cuisine', 'Turkiya Cuisine', 'Islamabad', 'F-7 Markaz (near Haroons)', BP_TURKISH, [
    I('Meze (hummus)', 'hummus', R), I('Shawarma', 'shawarma', R), I('Fattoush salad', 'fattoush', R),
    I('Mixed grill', 'mixed_grill', R)], CHECK),

  // ---------- Islamabad: Chinese, Asian and Japanese ----------
  P('isb3-yum-jumbo', 'Yum Jumbo Chinese Restaurant', 'Islamabad', 'PWD Housing Society, Sector C', W(10691809), [
    I('Dumplings', 'dumplings', R), I('Beef mumto', 'dumplings', { ...R, servings: 1.3 }), I('Chicken chow mein', 'chow_mein', R),
    I('Egg fried rice', 'egg_fried_rice', R), I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('isb3-mandarin-box', 'Mandarin Box', 'Islamabad', 'I & T Center, G-9/4', W(10884010), [
    I('Chicken chow mein', 'chow_mein', R), I('Mongolian chicken with rice', 'teriyaki_chicken_rice', R),
    I('Chicken corn soup', 'corn_soup', R), I('Chicken manchurian', 'manchurian', R)]),
  P('isb3-lavita-i8', 'Lavita Cafe & Restaurant', 'Islamabad', 'Pakeeza Market, I-8/4', 'https://wanderlog.com/list/geoCategory/465540/best-asian-food-in-islamabad', [
    I('Sweet chili chicken', 'chilli_chicken', R), I('Chicken chow mein', 'chow_mein', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Chicken karahi', 'chicken_karahi', R)], CHECK),
  P('isb3-sakura-kitchen-pwd', 'Sakura Kitchen', 'Islamabad', 'Main PWD Road, Police Foundation', 'https://wanderlog.com/list/geoCategory/423282/', [
    I('Sushi roll (8 pc)', 'sushi_roll', R), I('Prawn tempura', 'prawn_tempura', R), I('Hotpot (chicken)', 'ramen', { ...R, servings: 1.3 }),
    I('Udon noodles', 'ramen', R), I('Chicken teppanyaki with rice', 'teriyaki_chicken_rice', R)]),

  // ---------- Islamabad: pizza ----------
  P('isb3-pizza-originale', 'Pizza Originale', 'Islamabad', 'F-11 Markaz', W(10918249), [
    I('Thin-crust pizza (slice)', 'pizza_slice', R), I('Margherita (slice)', 'pizza_slice', { ...R, servings: 0.9 }),
    I('Garlic bread', 'garlic_bread', R)]),
  P('isb3-round-house-pizza', 'Round House Pizza', 'Islamabad', 'Safa Gold Mall area, F-7 Markaz', W(2925817), [
    I('Pizza (slice)', 'cheesy_pizza_slice', R), I('Chicken wings', 'wings', R), I('Fries', 'fries', R)]),
  P('isb3-street-pizza', 'Street Pizza', 'Islamabad', 'Plot 15, F-7 Markaz', W(10918248), [
    I('Creamy Chicken Delight pizza (slice)', 'cheesy_pizza_slice', R), I('Hot Chicken Mughlai pizza (slice)', 'cheesy_pizza_slice', R),
    I('Wings', 'wings', R)]),
  P('isb3-pizza-party', 'Pizza Party', 'Islamabad', 'Ammar Plaza, College Rd, F-7 Markaz', W(2674160), [
    I('Thin-crust wood-fired pizza (slice)', 'pizza_slice', R), I('Garlic bread', 'garlic_bread', R), I('Pasta', 'creamy_pasta', R)]),
  P('isb3-quatro-uno', 'Quatro Uno', 'Islamabad', 'Street 14, E-7', W(13318999), [
    I('Neapolitan pizza (slice)', 'pizza_slice', R), I('Neapolitan margherita (whole, 8 slices)', 'pizza_slice', { ...R, servings: 6 }),
    I('Tiramisu', 'tiramisu')]),
  P('isb3-kapacious', 'Kapacious', 'Islamabad', 'Megazone Entertainment Hub, Park Ave, F-9', W(10619530), [
    I('Pasta', 'creamy_pasta', R), I('Pizza (slice)', 'cheesy_pizza_slice', R), I('Beef burger', 'beef_burger', R),
    I('Fries', 'fries', R)]),
  P('isb3-tayto-cafe', 'Tayto Cafe', 'Islamabad', 'Pak Mall, G-9 Markaz (also Bahria Phase 7 Food Street)', W(10126187), [
    I('Tayto nachos', 'nachos', R), I('Parmesan chicken', 'chicken_parmesan', R), I('French fries', 'fries', R),
    I('Loaded fries', 'loaded_fries', R)]),
  P('isb3-pinabu', 'PiNaBu (Pizza, Naan, Burger)', 'Islamabad', 'M1 Malot Rd, Park View City', W(13968672), [
    I('Pizza (slice)', 'cheesy_pizza_slice', R), I('Naan', 'naan', R), I('Beef burger', 'beef_burger', R), I('Fries', 'fries', R)]),

  // ---------- Islamabad: sweets, bakeries, desserts ----------
  P('isb3-siddique-sweets', 'Siddique Sweets and Bakers', 'Islamabad', 'Rana Market, Street 20, F-7/2', W(10601138), [
    I('Barfi', 'mithai'), I('Ras malai', 'ras_malai'), I('Gulab jamun', 'gulab_jamun'), I('Samosa', 'samosa', S),
    I('Chicken patties', 'patties')]),
  P('isb3-freshco-sweets', 'Freshco Sweets & Bakers', 'Islamabad', 'Korang Rd, I-10 Markaz', W(10937839), [
    I('Cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Mithai', 'mithai'), I('Chicken patties', 'patties'),
    I('Cream roll', 'cream_roll')]),
  P('isb3-nawab-baker', 'Nawab Baker and Sweet', 'Islamabad', 'Lehtrar Rd, Taramri, Tarlai Kalan', W(11141190), [
    I('Chocolate cream cake (slice)', 'cake_slice'), I('Chocolate croissant', 'croissant', { servings: 1.2 }),
    I('Pizza sandwich', 'grilled_sandwich'), I('Mithai', 'mithai')]),
  P('isb3-multan-sweets-tarnol', 'Multan Sweets & Bakers', 'Islamabad', 'Fateh Jang Rd, Tarnol', W(11141188), [
    I('Sohan halwa', 'sohan_halwa'), I('Mithai', 'mithai'), I('Gulab jamun', 'gulab_jamun'), I('Cake rusk', 'cake_rusk'),
    I('Samosa', 'samosa', S)]),
  P('isb3-baketown-inc', 'The Baketown Inc', 'Islamabad', 'Street 75A, MPCHS E-11/3', W(19798581), [
    I('Belgian chocolate cake (slice)', 'cake_slice', { servings: 1.2 }), I('Brownie', 'brownie'), I('Cupcake', 'cupcake')]),
  P('isb3-cake-talk-g13', 'Cake Talk Bakery & Confectionery', 'Islamabad', 'Friends Arcade, G-13/1', W(13901329), [
    I('Cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Mithai', 'mithai'), I('Chicken patties', 'patties')]),
  P('isb3-houbb', 'HOUBB', 'Islamabad', 'BiOrganic and Wholefoods, F-6 Markaz', W(2959448), [
    I('Gluten-free burger', 'beef_burger', R), I('Sugar-free cake (slice)', 'cake_slice', { servings: 0.8 }),
    I('Gluten-free cake (slice)', 'cake_slice')]),
  P('isb3-sugar-rush-e7', 'Sugar Rush', 'Islamabad', 'Shaheen Market, E-7', W(10937833), [
    I('Pistachio ice cream (waffle cone)', 'ice_cream', { servings: 1.2 }), I('Chocolate ice cream', 'ice_cream'),
    I('Sundae', 'sundae'), I('Milkshake', 'milkshake')]),
  P('isb3-mamas-ice-cream', "Mama's Ice Cream", 'Islamabad', 'Khyber Plaza, G-7/2 Blue Area', W(10937824), [
    I('Ice cream (2 scoops)', 'ice_cream'), I('Sundae', 'sundae'), I('Milkshake', 'milkshake')]),
];

const ISB3_PINDI = [
  // ---------- Rawalpindi: old city, Saddar, Satellite Town ----------
  P('isb3-aseel-shinwari', 'Aseel Shinwari Restaurant', 'Rawalpindi', 'Kashmir Rd, Saddar', W(3661795), [
    I('Lamb namkeen tikka', 'lamb_tikka', S), I('Dumba karahi', 'mutton_karahi', { ...S, servings: 1.1 }),
    I('Mutton karahi', 'mutton_karahi', S), I('Mutton chops', 'mutton_chops', S), I('Naan', 'naan', S)]),
  P('isb3-pehalwan-nihari', 'Pehalwan Nihari', 'Rawalpindi', 'Kashmiri Bazaar', DAWN_NIHARI, [
    I('Nihari', 'nihari', S), I('Nalli nihari', 'nihari', { ...S, servings: 1.2 }), I('Naan', 'naan', S)], CHECK),
  P('isb3-khurram-nihari', 'Khurram Nihari', 'Rawalpindi', 'Khayaban-e-Sir Syed', DAWN_NIHARI, [
    I('Nihari', 'nihari', S), I('Maghaz nihari', 'nihari', { ...S, servings: 1.2 }), I('Naan', 'naan', S)], CHECK),
  P('isb3-saddiq-sweet-shop', 'Saddiq Sweet Shop', 'Rawalpindi', 'Kashmiri Bazaar', DAWN_PINDI_BREAKFAST, [
    I('Halwa puri plate', 'halwa_puri', S), I('Extra puri', 'puri', S), I('Cholay', 'cholay', S), I('Lassi', 'sweet_lassi')], CHECK),
  P('isb3-sufi-restaurant', 'Sufi Restaurant', 'Rawalpindi', 'Kartarpura', DAWN_PINDI_BREAKFAST, [
    I('Halwa puri plate', 'halwa_puri', S), I('Nihari', 'nihari', S), I('Siri paye', 'paye', S),
    I('Qeema naan', 'naan', { ...S, servings: 1.6 }), I('Chai', 'chai')], CHECK),
  P('isb3-tab-e-dar-matka', 'Tab-E-Dar Matka Junction', 'Rawalpindi', '42 Haider Rd, Saddar', DESIBLITZ_CHAI, [
    I('Matka karak chai', 'karak_chai'), I('Matka doodh patti', 'chai'), I('Hot wings', 'wings', S),
    I('Zinger roll paratha', 'paratha_roll', S), I('Burger', 'zinger_burger', S)], CHECK),
  P('isb3-atrio-cafe-pindi', 'Atrio Cafe', 'Rawalpindi', 'Iron Bridge', W(10838295), [
    I('Steak', 'steak', R), I('Chicken Caesar salad', 'caesar_salad', R), I('Chocolate dessert (brownie)', 'brownie'),
    I('Cappuccino', 'cappuccino')]),
  P('isb3-front-page-cafe', 'The Front Page Cafe', 'Rawalpindi', 'Saddar / Mall Rd area', W(3308572), [
    I('Club sandwich', 'club_sandwich', R), I('Chicken steak with mushroom sauce', 'grilled_chicken_meal', R),
    I('Fresh juice', 'fresh_juice'), I('Ice cream', 'ice_cream'), I('Cold coffee', 'iced_latte')]),
  P('isb3-quetta-chai-khana', 'Quetta Chai Khana Cafe', 'Rawalpindi', 'North Star Plaza, Murree Rd, Satellite Town', W(10937846), [
    I('Doodh patti chai', 'chai'), I('French toast', 'french_toast', S), I('Signature bread (paratha)', 'paratha', S),
    I('Anda paratha', 'anda_paratha', S)]),
  P('isb3-de-patisserie-club', 'De Patisserie Club', 'Rawalpindi', 'Fifth Rd, D Block, Satellite Town', W(7952084), [
    I('Cake (slice)', 'cake_slice'), I('Doughnut', 'donut'), I('Eclair / pastry', 'pastry'), I('Lemon tart', 'pastry'),
    I('Steak', 'steak', R), I('Cream of chicken soup', 'cream_soup', R), I('Cold coffee', 'iced_latte')]),
  P('isb3-al-safa-bakers', "Al Safa Baker's and Sweets", 'Rawalpindi', 'Satellite Town', 'https://wanderlog.com/list/geoCategory/389771', [
    I('Cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Chicken grill burger', 'chicken_burger', R),
    I('Pizza (slice)', 'cheesy_pizza_slice', R), I('Drumsticks', 'fried_chicken', R), I('Ice cream shake', 'milkshake'),
    I('Fresh juice', 'fresh_juice')], CHECK),
  P('isb3-baketown-lalkurti', 'Baketown', 'Rawalpindi', 'Rafi Rd, Lalkurti', W(19798591), [
    I('Cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Chicken patties', 'patties'), I('Cream roll', 'cream_roll')]),
  P('isb3-bread-n-cakes-shamsabad', 'Bread n Cakes Bakery', 'Rawalpindi', 'Farooq-e-Azam Rd, Shamsabad', W(18471814), [
    I('Chocolate mud cake (slice)', 'cake_slice', { servings: 1.2 }), I('Fruit cocktail cake (slice)', 'cake_slice'),
    I('Lotus cake (slice)', 'cake_slice', { servings: 1.2 }), I('Pizza (slice)', 'cheesy_pizza_slice', R)]),
  P('isb3-quetta-hotspot', 'Quetta Hotspot', 'Rawalpindi', 'Food Street, Shamsabad (Double Road)', W(10918265), [
    I('Quetta chai', 'chai', { servings: 1.2 }), I('Paratha', 'paratha', S), I('Anda paratha', 'anda_paratha', S),
    I('Omelette', 'omelette', S)]),
  P('isb3-zahids-gol-gappay', "Zahid's Gol Gappay", 'Rawalpindi', 'National Park Rd, Ayub National Park', 'https://wanderlog.com/list/geoCategory/564142/best-street-food-in-islamabad', [
    I('Gol gappay (plate of 6)', 'gol_gappay', S), I('Gol gappay (double plate)', 'gol_gappay', { ...S, servings: 2 }),
    I('Chana chaat', 'chana_chaat', S)], CHECK),
  P('isb3-gb-dragons-pindi', 'GB Dragons Chinese', 'Rawalpindi', 'Model Bazar, Peshawar Rd', W(19243446), [
    I('Chicken manchurian', 'manchurian', S), I('Chicken chow mein', 'chow_mein', S), I('Egg fried rice', 'egg_fried_rice', S),
    I('Chicken corn soup', 'corn_soup', S)]),

  // ---------- Rawalpindi: Bahria Town and Safari Valley ----------
  P('isb3-shinwari-bbq-safari', 'Shinwari BBQ', 'Rawalpindi', 'Commercial Block, Bahria Safari Valley', W(11759802), [
    I('Namkeen dumba tikka', 'lamb_tikka', S), I('Mutton chops namkeen', 'mutton_chops', S), I('Namkeen rosh', 'mutton_rosh', S),
    I('Shinwari karahi', 'mutton_karahi', S), I('Naan', 'naan', S)]),
  P('isb3-skydine', 'Skydine Revolving Restaurant', 'Rawalpindi', 'STS Mall, Civic Center, Bahria Town Phase 4', W(10795920), [
    I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: BBQ (tikka, boti)', 'mixed_grill', R),
    I('Buffet: chicken biryani', 'chicken_biryani', R), I('Buffet: pasta', 'creamy_pasta', R), I('Buffet: dessert (kheer)', 'kheer')]),
  P('isb3-bull-steakhouse', 'Bull Steakhouse', 'Rawalpindi', 'Marina Commercial, Bahria Town Phase 4', W(3203830), [
    I('Grilled chicken steak', 'grilled_chicken_meal', R), I('Twin steak', 'steak', { ...R, servings: 1.4 }),
    I('Mushroom steak', 'steak', R), I('Pasta', 'creamy_pasta', R)]),
  P('isb3-rumba-meat-factory', 'Rumba - The Meat Factory', 'Rawalpindi', 'Marina Commercial, Bahria Town Phase 4', W(11609025), [
    I('Mexico tacos', 'tacos', R), I('Mushroom sauce steak', 'steak', R), I('Beef burger', 'beef_burger', R),
    I('Nachos', 'nachos', R)]),
  P('isb3-adelante-steak-house', 'Adelante Steak House', 'Rawalpindi', 'Civic Center, Bahria Town', W(11609016), [
    I('Beef steak', 'steak', R), I('Chicken steak', 'grilled_chicken_meal', R), I('Mashed potatoes', 'mashed_potatoes', R),
    I('Pasta', 'creamy_pasta', R)]),
  P('isb3-downtown-slice', 'Downtown Slice', 'Rawalpindi', 'Civic Center, Bahria Town Phase 5', W(3501541), [
    I('All the Meat pizza (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.2 }), I('Stuffed crust pizza (slice)', 'cheesy_pizza_slice', R),
    I('Honey mustard wings', 'wings', R), I('Cheesy lasagna', 'lasagna', R), I('Garlic bread', 'garlic_bread', R)]),
  P('isb3-burger-in-town', 'Burger In Town', 'Rawalpindi', 'Plaza 68, Civic Center, Bahria Town', W(8014182), [
    I('Beef burger (cheese sauce, jalapeños)', 'beef_burger', R), I('Double beef burger', 'beef_burger', { ...R, servings: 1.5 }),
    I('Fries', 'fries', R), I('Loaded fries', 'loaded_fries', R)]),
  P('isb3-manolo-gelato', 'Manolo Gelato', 'Rawalpindi', 'Civic Center, Bahria Town (opp. Ginyaki)', W(3064080), [
    I('Fruit gelato (2 scoops)', 'ice_cream', { servings: 0.9 }), I('Chocolate gelato (2 scoops)', 'ice_cream'), I('Sundae', 'sundae')]),
  P('isb3-rasheed-sweets-bahria', 'Rasheed Sweets', 'Rawalpindi', 'Bahria Expressway, Bahria Town Phase 7', W(11141192), [
    I('Mithai', 'mithai'), I('Gulab jamun', 'gulab_jamun'), I('Ras malai', 'ras_malai'), I('Cake (slice)', 'cake_slice'),
    I('Samosa', 'samosa', S)]),
  P('isb3-amus-bakeshop', "AMU'S Bakeshop", 'Rawalpindi', 'Plaza 32, Civic Center, Bahria Town Phase 4', W(10717978), [
    I('Cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Croissant', 'croissant'), I('Bread (slice)', 'bread_slice')]),
  P('isb3-chikachino-bahria', 'Chikachino', 'Rawalpindi', 'Bahria Town Phase 4 (next to Arena cinema)', DESIBLITZ_CHAI, [
    I('Chikachino chai', 'chai', { servings: 1.2 }), I('Karak chai', 'karak_chai'), I('Filled paratha', 'aloo_paratha', S),
    I('Paratha roll', 'paratha_roll', S), I('Jalebi', 'jalebi'), I('Gulab jamun', 'gulab_jamun')], CHECK),
  P('isb3-grand-truck', 'The Grand Truck', 'Rawalpindi', 'Bahria Town Phase 7', DESIBLITZ_CHAI, [
    I('Pink / karak chai', 'karak_chai'), I('Pakoray', 'pakora', S), I('Ami Ji Kay Bhallay (dahi bhallay)', 'dahi_bhalla', S),
    I('Chicken tikka cheese samosa', 'keema_samosa', S), I('Halwa puri platter', 'halwa_puri', S)], CHECK),
  P('isb3-chai-junction', 'Chai Junction', 'Rawalpindi', 'Riveria Food Court, Bahria Town Phase 4', DESIBLITZ_CHAI, [
    I('Special matka chai', 'chai', { servings: 1.2 }), I('Kashmiri chai', 'chai', { servings: 1.2 }), I('Samosa', 'samosa', S),
    I('Pakoray', 'pakora', S), I('Roll paratha', 'paratha_roll', S), I('Lassi', 'sweet_lassi')], CHECK),
];

// One export, as the other batches use. Rawalpindi entries are kept in their own block above for readability.
ISB3_PLACES.push(...ISB3_PINDI);
