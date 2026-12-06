// Lahore, part 5: Gulberg (MM Alam Rd, Main Blvd, Liberty), Model Town, Garden Town, Faisal Town,
// Johar Town, Wapda Town, Township, Allama Iqbal Town, Cantt, DHA, Bahria Town, EME, Thokar Niaz Baig, Barki Rd.
// Sources: Wanderlog place pages (menu items named in reviews/menu lists), Zameen blog restaurant guides,
// foodpanda menu item names as shown in public search snippets. Items are only those a source names;
// portions follow the stated size where given, otherwise one standard serving.
// Entries with `extends` add items to a place that already exists elsewhere (same name + city).

const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true };
const S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const ZB = (slug) => `https://www.zameen.com/blog/${slug}.html`;
const FP = (code, slug) => `https://www.foodpanda.pk/restaurant/${code}/${slug}`;

const LHE = 'Lahore';

export const LHE5_PLACES = [
  // ───────────── Gulberg: desi ─────────────
  P('salt-n-pepper-village-lhe5', "Salt'n Pepper Village", LHE, '103-B2 MM Alam Road, Gulberg III (buffet)', W(2670162), [
    I('Palak mutton (katori)', 'palak_gosht', S),
    I('Finger fish (portion)', 'fried_fish', S),
    I('Fish fingers (portion)', 'fried_fish', R),
    I('Paye (plate, ~375 g)', 'paye', { ...S, servings: 1.5 }),
    I('Sarson ka saag (katori)', 'sarson_saag', S),
    I('Makai roti', 'makki_roti'),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Batair karahi (2 quail)', 'batair', S),
    I('BBQ mutton chops (piece)', 'mutton_chops', S),
    I('BBQ platter (tikka + seekh + boti, per person)', 'mixed_grill', S),
    I('Chapli kabab', 'chapli_kebab', S),
    I('Chicken haleem (bowl)', 'haleem', S),
    I('Daal (katori)', 'daal_mash', S),
    I('Tandoori roti', 'tandoori_roti'),
    I('Lassi (glass)', 'sweet_lassi'),
    I('Gol gappay (plate)', 'gol_gappay'),
    I('Kheer (katori)', 'kheer'),
    I('Falooda (glass)', 'falooda'),
    I('Ice cream (cup)', 'ice_cream'),
  ]),
  P('villa-grand-buffet-lhe5', 'Villa – The Grand Buffet', LHE, '67 MM Alam Road, Gulberg III', W(2924095), [
    I('Lo mein (plate)', 'chow_mein', R),
    I('Gol gappay (plate)', 'gol_gappay'),
    I('Gulab jamun (piece)', 'gulab_jamun'),
    I('Brownie (piece)', 'brownie'),
    I('Coffee (cup, milk + sugar)', 'coffee_cream_sugar'),
  ], { check: true }),
  P('nadeem-bbq-house-lhe5', 'Nadeem Tikka & BBQ House', LHE, '226-A3 Gulberg III', W(3499181), [
    I('Batair cooked over coals (2 quail)', 'batair', S),
    I('Sausage tikka (seekh)', 'chicken_boti', S), // TODO dish: sausage tikka / hot dog sausage
    I('Mutton tikka (plate)', 'lamb_tikka', S),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Seekh kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Naan', 'naan'),
  ], { check: true }),
  P('jashan-gulberg-lhe5', 'Jashan', LHE, 'Gulberg', FP('xqn9', 'jashan-gulberg'), [
    I('Jashan-e-Khas chicken karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Jashan-e-Khas chicken karahi (full, ~4 people)', 'chicken_karahi', { ...S, servings: 4 }),
    I('Chicken white karahi (half, ~2 people)', 'white_karahi', { ...S, servings: 1.6 }),
    I('Chicken Shinwari karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Hari bhari lemon chicken karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Pizza karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2.2 }), // TODO dish: pizza/cheese karahi
    I('Jashan-e-Khas mutton karahi (half, ~2 people)', 'mutton_karahi', { ...S, servings: 2 }),
    I('Beef seekh kabab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Chicken biryani (plate)', 'chicken_biryani', S),
    I('Naan', 'naan'),
  ]),
  P('al-khan-heritage-lhe5', 'Al Khan Heritage', LHE, 'Gulberg', FP('h7lf', 'al-khan-heritage'), [
    I('Mutton karahi (katori)', 'mutton_karahi', S),
    I('Chicken handi (katori)', 'chicken_handi', S),
    I('Chicken sajji (quarter)', 'sajji', S),
    I('Adana kabab (skewer)', 'koobideh_kebab', S),
    I('Chicken seekh kabab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Beef seekh kabab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Lamb Afghani pulao (plate)', 'kabuli_pulao', S),
    I('Dynamite prawns (plate)', 'dynamite_shrimp', R),
    I('Prawn tempura (plate)', 'prawn_tempura', R),
    I('Butterfly prawns (plate)', 'prawn_tempura', R),
    I('Fried drumsticks (2)', 'fried_chicken', { ...R, servings: 2 }),
    I('Crispy chicken strips (portion)', 'nuggets', { ...R, servings: 1.5 }),
    I('Honey wings (10 pc)', 'wings', { ...R, servings: 2 }),
    I('Spicy wings (10 pc)', 'wings', { ...R, servings: 2 }),
    I('Hummus (plate)', 'hummus', R),
    I('Fries (regular)', 'fries', R),
    I('Hot & sour soup (bowl)', 'hot_sour_soup', R),
    I('Chicken corn soup (bowl)', 'corn_soup', R),
    I('Cream of mushroom soup (bowl)', 'cream_soup', R),
  ]),
  P('ishaq-pulao-lhe5', 'Ishaq Pulao', LHE, 'Gulberg', FP('xz78', 'ishaq-pulao'), [
    I('Special Deal (pulao + 2 chicken pcs + 2 shami + raita)', 'chicken_pulao', { ...S, servings: 2 }),
    I('Super Deal (1 kg rice, 2 chicken, 2 shami, 2 raita, salad; ~3 people)', 'chicken_pulao', { ...S, servings: 3.5 }),
    I('Chicken yakhni pulao (plate)', 'chicken_pulao', S),
    I('Sada pulao (plate, no meat)', 'matar_pulao', { ...S, servings: 1.4 }), // TODO dish: plain yakhni pulao rice
    I('Chicken biryani (plate)', 'chicken_biryani', S),
    I('Shami kabab (1)', 'shami_kebab', S),
    I('Chicken tikka (leg)', 'chicken_tikka', S),
    I('Ishaq special chicken karahi (katori)', 'chicken_karahi', S),
    I('Raita', 'raita'),
  ]),
  P('shahenshah-dahi-bhallay-lhe5', 'Shahenshah Dahi Bhallay & Fruit Chaat', LHE, 'A-2 Gulberg III', W(11664864), [
    I('Dahi bhallay (plate)', 'dahi_bhalla'),
    I('Fruit chaat (plate)', 'fruit_chaat'),
    I('Cream chaat (plate)', 'fruit_chaat', { servings: 1.6 }), // TODO dish: cream fruit chaat
  ], { check: true }),
  P('liberty-garato-jalebi-lhe5', 'Liberty Garato Jalebi', LHE, '34 Liberty Market, Gulberg III', W(10618281), [
    I('Jalebi (100 g)', 'jalebi'),
    I('Jalebi (pao, 250 g)', 'jalebi', { servings: 2.5 }),
    I('Samosa', 'samosa'),
  ]),
  P('sabir-daal-chawal-lhe5', 'Sabir Daal Chawal', LHE, 'Sheraz Plaza, Main Market Gulberg', W(11664865), [
    I('Daal chawal (plate: daal + rice)', 'daal_mash', { ...S, servings: 1 }),
    I('Chawal (rice, with daal plate)', 'plain_rice', { servings: 1.5 }),
  ], { check: true }),

  // ───────────── Gulberg: cafés, upscale, fast food ─────────────
  P('bon-vivant-palais-lhe5', 'Bon Vivant Palais', LHE, '54 D1 Sir Syed Road, Gulberg III', ZB('10-most-popular-restaurants-gulberg-lahore'), [
    I('Bagel sandwich', 'bagel_cream_cheese', { servings: 1.4 }),
    I('Fried jumbo prawns (plate)', 'prawn_tempura', { ...R, servings: 1.3 }),
    I('Beef tenderloin steak (plate)', 'steak', R),
    I('Tarragon chicken (plate)', 'grilled_chicken_meal', R),
  ], { check: true }),
  P('hashery-cafe-grill-lhe5', 'Hashery Cafe & Grill', LHE, '102 MM Alam Road, Gulberg', W(3056557), [
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Seekh kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Club sandwich', 'club_sandwich'),
    I('Beef burger', 'beef_burger'),
    I('Steak (plate)', 'steak', R),
    I('Fries (regular)', 'fries'),
    I('Brownie (piece)', 'brownie'),
    I('Latte (cup)', 'latte'),
    I('Lassi (glass)', 'sweet_lassi'),
  ]),
  P('delish-pizza-bar-lhe5', 'Delish Pizza Bar', LHE, '98-A B1 MM Alam Road, Gulberg III', W(2924065), [
    I('Pepperoni pizza, deep pan (slice)', 'cheesy_pizza_slice'),
    I('Pepperoni pizza, thin crust (slice)', 'pizza_slice'),
    I('Pepperoni pizza, deep pan (medium, 6 slices)', 'cheesy_pizza_slice', { servings: 6 }),
  ], { check: true }),
  P('the-balcony-lhe5', 'The Balcony', LHE, '94-D1 Main Boulevard, Gulberg III', W(10600534), [
    I('Stuffed butter chicken (plate)', 'butter_chicken', { ...R, servings: 1.5 }),
    I('Grilled artichoke (plate)', 'greek_salad', R), // TODO dish: grilled vegetables
    I('Thai ginger prawns (plate)', 'thai_green_curry', R), // TODO dish: prawn stir-fry
    I('Fries (regular)', 'fries'),
  ], { check: true }),
  P('the-hotpot-restaurant-lhe5', 'The Hotpot Restaurant', LHE, '46-A B2 off MM Alam Road, Gulberg III', W(6829529), [
    I('Kung pao chicken (plate)', 'chilli_chicken', R),
    I('Sesame chicken (plate)', 'chilli_chicken', { ...R, servings: 1.1 }),
    I('Hot pot (bowl, per person)', 'ramen', R), // TODO dish: hot pot / Chinese soup bowl
    I('Samosa', 'samosa'),
  ], { check: true }),
  P('pret-brasserie-lhe5', 'Pret Brasserie', LHE, '98-B MM Alam Road, Gulberg III', W(18267026), [
    I('Chicken croissant sandwich', 'croissant', { servings: 2.2 }), // TODO dish: croissant sandwich
    I('Multigrain chicken sandwich', 'grilled_sandwich'),
    I('Chicken parm sandwich', 'panini', { servings: 1.2 }),
    I('White sauce pasta (plate)', 'creamy_pasta'),
    I('Pink sauce pasta (plate)', 'creamy_pasta', { servings: 0.95 }),
    I('Chicken Kiev (plate)', 'chicken_parmesan'),
    I('Peri peri chicken (quarter)', 'peri_peri_chicken'),
    I('Kunafa chocolate cake (slice)', 'cake_slice', { servings: 1.5 }),
    I('Fudge brownie (piece)', 'brownie'),
    I('Spanish latte (cup)', 'spanish_latte'),
    I('Cappuccino (cup)', 'cappuccino'),
    I('Iced coffee (cup)', 'iced_latte'),
  ]),
  P('goflour-lhe5', 'GoFlour', LHE, '51 MM Alam Road, Gulberg', W(3056568), [
    I('Sourdough toast (2 slices)', 'bread_slice', { servings: 3 }),
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Crosswich (croissant sandwich)', 'croissant', { servings: 2.2 }), // TODO dish: croissant sandwich
    I('Feta omelette', 'omelette', { servings: 1.2 }),
    I('Frittata (plate)', 'omelette', { servings: 1.5 }),
    I('Croissant', 'croissant'),
    I('Cake (slice)', 'cake_slice'),
    I('Brownie cake (slice)', 'brownie', { servings: 1.2 }),
    I('Ice cream (cup)', 'ice_cream'),
    I('Latte (cup)', 'latte'),
    I('Cappuccino (cup)', 'cappuccino'),
  ]),
  P('ganache-cafe-lhe5', 'Ganache Cafe', LHE, 'Mall 94, Main Boulevard, Gulberg', W(11140625), [
    I('Triple chocolate cake (slice)', 'cake_slice', { servings: 1.4 }),
    I('Coffee cake (slice)', 'cake_slice'),
    I('Espresso (shot)', 'espresso'),
    I('Breakfast plate (eggs, toast, sides)', 'english_breakfast', { servings: 0.8 }),
  ], { check: true }),
  P('giramondo-lhe5', 'Giramondo', LHE, '100 C2 Gulberg III', W(7445440), [
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Fries (regular)', 'fries'),
    I('Chicken biryani (plate)', 'chicken_biryani', R),
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Cashew chicken (plate)', 'chilli_chicken', R),
    I('Nachos (plate)', 'nachos'),
    I('Latte (cup)', 'latte'),
    I('Cortado (cup)', 'flat_white', { servings: 0.7 }), // TODO dish: cortado
  ]),
  P('ny212-lhe5', 'NY212', LHE, '9C Mall, MM Alam Road, Gulberg', W(7478415), [
    I('NY special pizza (slice)', 'cheesy_pizza_slice'),
    I('Spaghetti (plate)', 'spaghetti_bolognese'),
    I('Lasagna (portion)', 'lasagna'),
    I('Beef burger', 'beef_burger'),
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Fries (regular)', 'fries'),
  ]),
  P('northlandz-bakery-cafe-lhe5', 'Northlandz Bakery Cafe', LHE, 'Hafeez Kardar Road, Gulberg', W(10156859), [
    I('Croissant', 'croissant'),
    I('Molten lava cake', 'lava_cake'),
  ], { check: true }),
  P('robbiya-ice-cream-lhe5', 'Robbiya Ice Cream', LHE, 'Commercial Area, Gulberg III', W(14053485), [
    I('Thick cold coffee (glass)', 'milkshake', { servings: 1.1 }),
    I('Ice cream with brownie', 'sundae', { servings: 1.2 }),
    I('Oreo shake (glass)', 'milkshake', { servings: 1.2 }),
    I('Chocolate shake (glass)', 'milkshake', { servings: 1.1 }),
    I('Ice cream (cup)', 'ice_cream'),
  ]),
  P('baba-bakers-sweets-lhe5', 'Baba Bakers & Sweets', LHE, 'Primark Mall, MM Alam Road, Gulberg', W(10938862), [
    I('Mithai (piece)', 'mithai'),
    I('Cake (slice)', 'cake_slice'),
    I('Fully loaded pizza (slice)', 'cheesy_pizza_slice'),
  ], { check: true }),
  P('fries-bar-lhe5', 'Fries Bar', LHE, 'N Block, Gulberg III', W(11664900), [
    I('Poutine (regular)', 'loaded_fries'),
    I('Loaded chili cheese fries (regular)', 'loaded_fries', { servings: 1.1 }),
  ], { check: true }),

  // ───────────── Garden Town / Model Town / Faisal Town ─────────────
  P('lalqila-restaurant-lhe5', 'LalQila Restaurant', LHE, '12 Main Boulevard, Garden Town (buffet)', W(1990494), [
    I('Lahori chicken karahi (katori)', 'chicken_karahi', S),
    I('Mutton karahi (katori)', 'mutton_karahi', S),
    I('Mutton shorba (katori)', 'aloo_gosht', S), // TODO dish: mutton shorba
    I('Lamb chops (piece)', 'mutton_chops', S),
    I('Tandoori wings (serving)', 'wings', R),
    I('Seekh kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Chicken biryani (plate)', 'chicken_biryani', S),
    I('Spicy noodles (plate)', 'chow_mein', R),
    I('Greek platter (hummus + salad)', 'hummus', R),
    I('Naan', 'naan'),
    I('Kunafa (piece)', 'kunafa'),
    I('Gulab jamun (piece)', 'gulab_jamun'),
    I('Chocolate fountain (dipped fruit/marshmallow, small bowl)', 'brownie', { servings: 0.8 }), // TODO dish: chocolate fondue
    I('Mint margarita (glass)', 'mint_lemonade'),
  ]),
  P('pomys-lhe5', 'Pomys', LHE, '166 C Block, Model Town', W(10938813), [
    I('Ice cream (cup)', 'ice_cream'),
    I('Red velvet molten lava cake', 'lava_cake'),
  ], { check: true }),
  P('fri-chiks-faisal-town-lhe5', 'Fri-Chiks', LHE, '20 D Block, Faisal Town', W(11584486), [
    I('Fried chicken (piece)', 'fried_chicken'),
    I('Loaded burger', 'zinger_burger', { servings: 1.2 }),
    I('Fries (regular)', 'fries'),
    I('Nuggets (box)', 'nuggets'),
    I('Garlic bread (piece)', 'garlic_bread'),
    I('Coleslaw (small tub)', 'salad', { servings: 1 }), // TODO dish: coleslaw
  ]),
  P('cooknook-lhe5', 'CookNook', LHE, 'Moon Market, Faisal Town', W(11584464), [
    I('Chicken meal (fried chicken 2 pc + fries)', 'fried_chicken', { servings: 2 }),
    I('Margherita pizza (slice)', 'pizza_slice'),
    I('Meat Lovers pizza (slice)', 'cheesy_pizza_slice', { servings: 1.1 }),
    I('Burger', 'chicken_burger'),
    I('Fries (regular)', 'fries'),
  ], { check: true }),

  // ───────────── Johar Town ─────────────
  P('javed-nihari-johar-town-lhe5', 'Javed Nihari (Johar Town)', LHE, 'Johar Town', FP('quko', 'javed-nihari-johar-town'), [
    I('Nihari (plate)', 'nihari', S),
    I('Maghaz nihari (plate)', 'nihari', { ...S, servings: 1.25 }), // TODO dish: magaz nihari
    I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.2 }),
    I('Beef haleem (bowl)', 'haleem', S),
    I('Malai boti (plate)', 'malai_boti', S),
    I('Rajasthani boti (seekh)', 'behari_boti', { ...S, servings: 0.6 }),
    I('Banjara boti (seekh)', 'behari_boti', { ...S, servings: 0.6 }),
    I('Khameeri roti', 'khameer'),
    I('Doodh wali khameeri roti', 'khameer', { servings: 1.2 }),
    I('Rabri (katori)', 'rabri'),
    I('Pyala kheer (clay bowl)', 'kheer'),
  ]),
  P('karachi-silver-spoon-lhe5', 'Karachi Silver Spoon', LHE, 'Johar Town', FP('metl', 'karachi-silver-spoon'), [
    I('Chicken cheese paratha roll', 'paratha_roll', { servings: 1.15 }),
    I('Chicken red chili paratha roll', 'paratha_roll'),
    I('Special paratha roll', 'paratha_roll', { servings: 1.1 }),
    I('Beef bihari mayo paratha roll', 'paratha_roll', { servings: 1.1 }),
    I('Chicken breast piece (broast)', 'broast', { servings: 1 }),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
  ]),
  P('al-nakhal-arabian-lhe5', 'Al-Nakhal Arabian Cuisine', LHE, 'Khayaban-e-Firdousi, R1 Johar Town', W(3056559), [
    I('Chicken soup (bowl)', 'corn_soup'),
    I('Hot & sour soup (bowl)', 'hot_sour_soup'),
    I('Salad (plate)', 'salad'),
    I('Potato salad (plate)', 'mashed_potatoes', { servings: 0.8 }), // TODO dish: potato salad
    I('Kebab (skewer)', 'koobideh_kebab', R),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Chicken curry (katori)', 'chicken_salan', R),
    I('Fried rice (plate)', 'egg_fried_rice'),
    I('Seafood (fried fish portion)', 'fried_fish', R),
    I('Naan', 'naan'),
    I('Tea (cup)', 'chai'),
  ], { check: true }),
  P('maalga-afghan-lhe5', 'Maalga Afghan', LHE, '916 R1, Johar Town', W(3499214), [
    I('Meter-long kabab (whole, ~4 people)', 'seekh_kebab', { ...S, servings: 8 }), // TODO dish: Afghan meter kabab
    I('Seekh kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Malai boti (plate)', 'malai_boti', S),
    I('Fish tikka (plate)', 'grilled_fish', { ...R, servings: 0.7 }),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Kabuli pulao (plate)', 'kabuli_pulao', S),
    I('Bolani (1)', 'aloo_paratha', R), // TODO dish: bolani
    I('Naan', 'naan'),
    I('Afghan tea (cup)', 'kehwa'),
    I('Gulab jamun (piece)', 'gulab_jamun'),
  ]),
  P('caspian-sea-lhe5', 'Caspian Sea', LHE, '76 G-II, Canal Road, Johar Town (buffet)', W(96854), [
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Tandoori chicken (quarter)', 'chicken_tikka', S),
    I('Chicken biryani (plate)', 'chicken_biryani', S),
    I('Hot & sour soup (bowl)', 'hot_sour_soup'),
    I('Chicken soup (bowl)', 'corn_soup'),
    I('Salad bar (plate)', 'salad', { servings: 2 }),
  ], { check: true }),
  P('cock-n-bull-lhe5', 'Cock N Bull', LHE, 'Main Boulevard, L Block, Johar Town', W(10600445), [
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Burger', 'beef_burger'),
    I('Stuffed chicken breast (plate)', 'grilled_chicken_meal', { servings: 1.1 }),
    I('Fried chicken (piece)', 'fried_chicken'),
    I('Chicken chops (plate)', 'tawa_chicken', R),
    I('Chicken chilli dry (plate)', 'chilli_chicken'),
    I('Chicken with cashew nuts (plate)', 'chilli_chicken', { servings: 1.1 }),
    I('Americano steak (plate)', 'steak'),
    I('Hot & sour soup (bowl)', 'hot_sour_soup'),
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Fries (regular)', 'fries'),
  ]),
  P('godfather-burgers-lhe5', 'Godfather Burgers', LHE, '31 Main Boulevard, D2 Johar Town', W(10600547), [
    I('Double beef patty burger', 'beef_burger', { servings: 1.6 }),
    I('Pizza loaded fries (regular)', 'loaded_fries', { servings: 1.15 }),
  ], { check: true }),
  P('dajaj-broast-lhe5', 'Dajaj Broast', LHE, '256-B R2, Johar Town', W(7731314), [
    I('Simple broast (quarter)', 'broast'),
    I('Injected broast (quarter)', 'broast', { servings: 1.05 }),
    I('Chicken sandwich', 'chicken_burger'),
    I('Wings (serving)', 'wings'),
    I('Burger', 'zinger_burger'),
    I('Fries (regular)', 'fries'),
  ]),
  P('the-veranda-johar-town-lhe5', 'The Veranda', LHE, '166 M Block, Phase 2, Johar Town', W(12737157), [
    I('Chicken stripes (portion)', 'nuggets', { servings: 1.5 }),
    I('BBQ mix platter (per person)', 'mixed_grill', S),
    I('Chicken supreme pizza (slice)', 'cheesy_pizza_slice'),
    I('Alfredo pasta (plate)', 'creamy_pasta'),
    I('Shawarma', 'shawarma'),
    I('Tea (cup)', 'chai'),
  ]),
  P('cup-shup-lhe5', 'Cup Shup', LHE, '888 R1, Johar Town', W(3578460), [
    I('Tea (cup)', 'chai'),
    I('Cappuccino (cup)', 'cappuccino'),
    I('Pizza (slice)', 'pizza_slice'),
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Club sandwich', 'club_sandwich'),
    I('Fries (regular)', 'fries'),
  ]),
  P('steamin-momo-lhe5', "Steamin' Momo", LHE, '871 R1, Phase 2, Johar Town', W(13100432), [
    I('Momos (plate)', 'dumplings'),
    I('Shoyu ramen (bowl)', 'ramen'),
    I('Soba noodles (bowl)', 'ramen', { servings: 0.85 }), // TODO dish: soba
  ], { check: true }),
  P('suleman-sweets-bakers-lhe5', 'Suleman Sweets & Bakers', LHE, '2 R2, Johar Town', W(20343127), [
    I('Halwa (katori)', 'suji_halwa'),
    I('Mithai (piece)', 'mithai'),
    I('Desi breakfast (halwa puri plate)', 'halwa_puri', S),
    I('Grill sandwich', 'grilled_sandwich'),
    I('Russian salad (katori)', 'mashed_potatoes', { servings: 0.8 }), // TODO dish: Russian salad
  ], { check: true }),
  P('mini-treats-lhe5', 'Mini Treats', LHE, '123 Abdul Haque Road, Johar Town', W(7420162), [
    I('Cake (slice)', 'cake_slice'),
    I('Cupcake', 'cupcake'),
  ], { check: true }),
  P('melts-in-oven-lhe5', 'Melts in Oven', LHE, 'C3 Engineers Town (near Johar Town)', W(10917611), [
    I('Tex-Mex pizza (slice)', 'cheesy_pizza_slice'),
  ], { check: true }),

  // ───────────── Township / Allama Iqbal Town / Wapda Town ─────────────
  P('al-fazal-restaurant-bbq-lhe5', 'Al-Fazal Restaurant & BBQ', LHE, 'Sector B1 Township, near Barkat Chowk', W(11664835), [
    I('Halwa puri (plate: 2 puri, halwa, cholay)', 'halwa_puri', S),
    I('Murgh chana with egg (katori)', 'cholay', { ...S, servings: 1.3 }),
    I('Maghaz (katori)', 'qeema', S), // TODO dish: magaz masala
    I('Paye (plate, ~375 g)', 'paye', { ...S, servings: 1.5 }),
    I('Kachori', 'kachori', S),
    I('Paratha', 'paratha', S),
    I('Lassi (glass)', 'sweet_lassi'),
    I('Seekh kabab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Malai boti (plate)', 'malai_boti', S),
    I('Chicken tikka (leg)', 'chicken_tikka', S),
    I('Wings (serving)', 'wings', S),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Naan', 'naan'),
  ]),
  P('sheikh-gee-samosay-lhe5', 'Sheikh Gee Samosay Walay', LHE, 'Plot 501, Sector B-1 Township', W(14228287), [
    I('Samosa chaat plate (2 samosa, chanay, mint raita, imli chutney, salad)', 'samosa_chaat', { servings: 1.5 }),
    I('Samosa (1)', 'samosa', S),
  ]),
  P('bonfire-iqbal-town-lhe5', 'BonFire', LHE, '1 College Block, Allama Iqbal Town', W(6243035), [
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('BBQ chicken tikka (leg)', 'chicken_tikka', S),
    I('Chicken satay (skewer)', 'shish_tawook', R),
    I('Wings (serving)', 'wings'),
    I('Steak (plate)', 'steak'),
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Kung pao chicken (plate)', 'chilli_chicken'),
    I('Chow mein (plate)', 'chow_mein'),
    I('Fried rice (plate)', 'egg_fried_rice'),
    I('Hot & sour soup (bowl)', 'hot_sour_soup'),
    I('Chicken soup (bowl)', 'corn_soup'),
    I('Fries (regular)', 'fries'),
  ]),
  P('kashmiri-kitchen-wapda-town-lhe5', 'Kashmiri Kitchen', LHE, 'Wapda Town', FP('jok8', 'kashmiri-kitchen'), [
    I('Daal chawal (plate)', 'daal_mash', { ...S, servings: 1 }),
    I('Chawal with daal (rice portion)', 'plain_rice', { servings: 1.5 }),
    I('Chicken makhni handi (katori)', 'butter_chicken', S),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Camel keema tikki platter (per person)', 'shami_kebab', { ...S, servings: 2 }), // TODO dish: keema tikki
    I('BBQ tandoori chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.15 }),
    I('Special chicken biryani (plate)', 'chicken_biryani', S),
    I('Creamy chicken macaroni (plate)', 'mac_and_cheese'),
    I('Dahi bhallay (plate)', 'dahi_bhalla'),
    I('Paratha', 'paratha', S),
    I('Karak chai (cup)', 'karak_chai'),
  ]),
  P('sufi-biryani-house-lhe5', 'Sufi Biryani House', LHE, 'Wapda Town', FP('w1kl', 'sufi-biryani-house'), [
    I('Sufi biryani (regular plate)', 'chicken_biryani', S),
    I('Chicken biryani (single)', 'chicken_biryani', { ...S, servings: 0.8 }),
  ], { check: true }),

  // ───────────── Cantt / Fortress ─────────────
  P('khan-chappal-kebab-lhe5', 'Khan Chappal Kebab', LHE, 'RA Bazar, Lahore Cantt', W(14053483), [
    I('Chapli kebab (1)', 'chapli_kebab', S),
    I('Naan', 'naan'),
  ]),
  P('zaitoon-shawarma-bbq-lhe5', 'Zaitoon House of Shawarma and BBQ', LHE, 'Tufail Road, Lahore Cantt', W(14228304), [
    I('Chicken shawarma', 'shawarma'),
    I('Fries (regular)', 'fries'),
  ], { check: true }),
  P('jaidi-paan-biryani-lhe5', 'JAIDI Paan Shop & Biryani', LHE, 'Near Hyperstar, Fortress Stadium, Cantt', W(11664866), [
    I('Sweet paan', 'paan', { servings: 1.3 }),
    I('Chicken biryani (plate)', 'chicken_biryani', S),
  ], { check: true }),

  // ───────────── DHA / Bankers Town / EME / Thokar Niaz Baig / Barki Rd ─────────────
  P('kickstart-cafe-lhe5', 'Kickstart Cafe', LHE, '80 CCA, DHA Phase 6', W(10837225), [
    I('Crab dip (plate)', 'mozzarella_sticks', { servings: 0.7 }), // TODO dish: creamy dip with bread
    I('Chicken sandwich', 'grilled_sandwich'),
    I('Lasagna (portion)', 'lasagna'),
    I('Chicken parmesan (plate)', 'chicken_parmesan'),
    I('Sizzling brownie (with ice cream)', 'sundae', { servings: 1.4 }),
  ], { check: true }),
  P('kings-queens-pizza-lhe5', 'Kings & Queens Pizza Parlor', LHE, '52-G DHA Phase 1', W(3499289), [
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Steak (plate)', 'steak'),
    I('Alfredo pasta (plate)', 'creamy_pasta'),
    I('Chicken shawarma', 'shawarma'),
    I('Beef burger', 'beef_burger'),
    I('Fries (regular)', 'fries'),
  ]),
  P('veranda-bistro-dha-lhe5', 'Veranda Bistro', LHE, 'DHA Phase 5', ZB('best-restaurants-dha-lahore'), [
    I('Steak (plate)', 'steak'),
    I('Grilled fish (plate)', 'grilled_fish'),
    I('Pasta (plate)', 'pasta_arrabbiata'),
    I('Mussels saganaki (plate)', 'fish_curry', { servings: 1.2 }), // TODO dish: mussels in tomato-feta sauce
    I('Dolmades (6)', 'kibbeh', { servings: 2 }), // TODO dish: stuffed vine leaves
    I('Antipasto salad (plate)', 'greek_salad', { servings: 1.2 }),
  ], { check: true }),
  P('dessertery-lhe5', 'Dessertery', LHE, 'GG Block, DHA Phase 4', W(10938849), [
    I('Cake (slice)', 'cake_slice'),
  ], { check: true }),
  P('opulence-bakery-lhe5', 'Opulence Bakery', LHE, 'DHA Phase 8', W(11140621), [
    I('Cake (slice)', 'cake_slice'),
    I('Cupcake', 'cupcake'),
    I('Cookie', 'chocolate_chip_cookie'),
  ], { check: true }),
  P('redolence-lhe5', 'Redolence', LHE, 'X Block, DHA Phase 3', W(11140624), [
    I('Cake (slice)', 'cake_slice'),
  ], { check: true }),
  P('spice-of-east-lhe5', 'Spice of East', LHE, '20-A Bankers Town, Ring Road', W(3499212), [
    I('Khadda gosht (portion)', 'mutton_rosh', S), // TODO dish: khadda (pit-cooked) mutton
    I('Dumba sajji (portion)', 'lamb_sajji', S),
    I('Dum pukht (portion)', 'dampukht', S),
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Matka chai (cup)', 'chai', { servings: 1.3 }),
  ], { check: true }),
  P('karak-khel-lhe5', 'Karak Khel', LHE, 'Bankers Town', W(4999440), [
    I('Masala chai (cup)', 'karak_chai'),
    I('Hot chocolate (cup)', 'hot_chocolate'),
    I('Fries (regular)', 'fries'),
  ], { check: true }),
  P('banera-rooftop-lhe5', 'Banera Rooftop', LHE, 'H Block, DHA EME / Thokar Niaz Baig', W(3037611), [
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('BBQ chicken tikka (leg)', 'chicken_tikka', S),
    I('Kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Chow mein (plate)', 'chow_mein'),
    I('Lo mein (plate)', 'chow_mein'),
    I('Fried rice (plate)', 'egg_fried_rice'),
    I('Hot & sour soup (bowl)', 'hot_sour_soup'),
    I('Club sandwich', 'club_sandwich'),
    I('Cappuccino (cup)', 'cappuccino'),
  ]),
  P('mashallah-paratha-lhe5', 'Mashallah Paratha', LHE, 'Ali Town (Raiwind Road)', W(16210762), [
    I('Chicken paratha', 'paratha_roll', S),
    I('Cheese chicken paratha', 'paratha_roll', { ...S, servings: 1.2 }),
  ], { check: true }),
  P('butt-karahi-barki-road-lhe5', 'Butt Karahi Barki Road', LHE, 'Barki Road, opposite shooting gallery', W(11759395), [
    I('Chicken karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Chicken karahi (full, ~4 people)', 'chicken_karahi', { ...S, servings: 4 }),
    I('Mutton handi (katori)', 'mutton_karahi', S),
    I('Chicken tikka (leg)', 'chicken_tikka', S),
    I('Seekh kebab (1)', 'seekh_kebab', { ...S, servings: 0.8 }),
    I('Grilled fish (plate)', 'grilled_fish'),
    I('Naan', 'naan'),
    I('Kashmiri chai (cup)', 'chai', { servings: 1.6 }), // TODO dish: Kashmiri (pink) chai
  ]),

  // ───────────── Bahria Town ─────────────
  P('karachi-hot-n-spicy-bahria-lhe5', 'Karachi Hot N Spicy', LHE, '696 Eastern Avenue, Shaheen Block, Bahria Town', W(11584471), [
    I('Chicken karahi (katori)', 'chicken_karahi', S),
    I('Mutton brain masala (katori)', 'qeema', S), // TODO dish: magaz masala
    I('Chicken chow mein (plate)', 'chow_mein'),
    I('Chicken breast piece (broast)', 'broast'),
    I('Chicken leg piece (broast)', 'broast', { servings: 0.9 }),
    I('Cordon bleu burger', 'chicken_burger', { servings: 1.6 }),
    I('Burger', 'beef_burger'),
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Beef black pepper steak (plate)', 'steak'),
    I('Italian bistro steak (plate)', 'steak'),
    I('Cheese beef naan', 'cheese_naan', { servings: 1.3 }),
    I('Mutton naan (keema-stuffed)', 'naan', { servings: 1.5 }), // TODO dish: keema naan
    I('Sada paratha', 'paratha', S),
    I('Puri paratha', 'paratha', { ...S, servings: 1.3 }),
    I('Plain rice (cup)', 'plain_rice'),
  ], { check: true }), // foodpanda items from the 'Bahria Town' listing (s4hy); city not stated there
  P('max-fast-food-bahria-lhe5', 'Max Fast Food', LHE, '172-B Jasmine Block, Bahria Town', W(3635557), [
    I('Shawarma', 'shawarma'),
    I('Jumbo shawarma', 'shawarma', { servings: 1.5 }),
    I('Shawarma platter (plate)', 'doner_kebab', { servings: 1.2 }),
    I('Zinger burger', 'zinger_burger'),
    I('Malai boti pizza (slice)', 'cheesy_pizza_slice'),
  ]),
  P('eat-n-repeat-bahria-lhe5', 'Eat & Repeat', LHE, 'Plaza 207-B, Sector C, Bahria Town', ZB('best-restaurants-bahria-town-lahore'), [
    I('Chicken chorizo (plate)', 'tawa_chicken', R), // TODO dish: chorizo
    I('Chicken doner kebab', 'doner_kebab'),
    I('Chicken steak (plate)', 'grilled_chicken_meal'),
    I('Burger', 'beef_burger'),
    I('Wrap', 'chicken_wrap'),
    I('Shawarma', 'shawarma'),
    I('Pasta (plate)', 'creamy_pasta'),
  ], { check: true }),
  P('timmys-bahria-lhe5', "Timmy's", LHE, 'Canal Bank Road, Sector B, Bahria Town', ZB('best-restaurants-bahria-town-lahore'), [
    I('Pasta (plate)', 'creamy_pasta'),
    I('Wrap', 'chicken_wrap'),
    I('Pizza (slice)', 'cheesy_pizza_slice'),
    I('Fried chicken (piece)', 'fried_chicken'),
    I('Burger', 'zinger_burger'),
  ], { check: true }),
  P('bakisto-bahria-lhe5', 'Bakisto', LHE, 'Plaza 09, Sector D, Bahria Town', W(2958450), [
    I('Chocolate fudge cake (slice)', 'cake_slice', { servings: 1.3 }),
  ], { check: true }),

  // ───────────── Extensions of places already in the database ─────────────
  P('capri-restaurant-lhe5', 'Capri Restaurant', LHE, 'Liberty Market, Gulberg III', ZB('desi-breakfast-lahore'), [
    I('Murgh cholay (katori)', 'cholay', { ...S, servings: 1.2 }),
    I('Hareesa (bowl)', 'hareesa', S),
    I('Nihari (plate)', 'nihari', S),
  ], { extends: 'capri-restaurant-lahore' }),
  P('spice-bazaar-lhe5', 'Spice Bazaar', LHE, '1-T Gulberg (off MM Alam Road)', ZB('10-most-popular-restaurants-gulberg-lahore'), [
    I('Mutton nalli (plate)', 'nihari', { ...S, servings: 1.2 }), // TODO dish: nalli gosht
    I('Beef khoya kabab (1)', 'seekh_kebab', { ...S, servings: 1.3 }),
    I('Behari kabab (plate)', 'behari_boti', S),
    I('Mutton gola kabab (2)', 'gola_kebab', S),
  ], { extends: 'spice-bazaar-lhe' }),
  P('tabaq-restaurant-lhe5', 'Tabaq Restaurant', LHE, '67-A B-1 Gulberg III', ZB('10-most-popular-restaurants-gulberg-lahore'), [
    I('Lahori fried fish (portion)', 'fried_fish', S),
    I('Chicken hareesa (bowl)', 'hareesa', S),
    I('Mini pepper steak (plate)', 'steak', { servings: 0.7 }),
    I('Alfredo pasta (plate)', 'creamy_pasta'),
  ], { extends: 'tabaq-restaurant-lahore' }),
  P('yum-chinese-lhe5', 'Yum Chinese & Thai', LHE, '24 Sir Syed Road, D1 Gulberg III', ZB('10-most-popular-restaurants-gulberg-lahore'), [
    I('Lobster (plate)', 'grilled_fish', { servings: 0.8 }), // TODO dish: lobster
    I('Chicken in oyster sauce (plate)', 'chilli_chicken'),
    I('Prawns in hot sauce (plate)', 'chilli_chicken', { servings: 0.9 }), // TODO dish: prawn stir-fry
    I('Kung pao fish (plate)', 'chilli_chicken', { servings: 0.9 }),
  ], { extends: 'yum-chinese-lhe' }),
  P('yum-chinese-dha-lhe5', 'Yum Chinese & Thai', LHE, '72 Z, DHA Phase 3', ZB('best-restaurants-dha-lahore'), [
    I('Duck in BBQ sauce (plate)', 'chilli_chicken', { servings: 1.2 }), // TODO dish: duck stir-fry
    I('Duck in hot garlic sauce (plate)', 'chilli_chicken', { servings: 1.2 }), // TODO dish: duck stir-fry
    I('Mongolian duck (plate)', 'chilli_chicken', { servings: 1.2 }), // TODO dish: duck stir-fry
    I('Squid (plate)', 'fried_calamari'),
    I('Singapore noodles (plate)', 'chow_mein'),
    I('Thai green curry (plate)', 'thai_green_curry'),
  ], { extends: 'yum-chinese-lhe' }),
  P('sichuan-lhe5', 'Sichuan Chinese Restaurant', LHE, '28-L College Road, Gulberg', W(3499167), [
    I('Kung pao chicken (plate)', 'chilli_chicken'),
    I('Chicken cashew nuts (plate)', 'chilli_chicken', { servings: 1.1 }),
    I('Beef chilli dry (plate)', 'chilli_chicken', { servings: 1.05 }),
    I('Chicken Manchurian (plate)', 'manchurian'),
  ], { extends: 'sichuan-lhe-as' }),
  P('grill-n-bake-lhe5', "Grill n' Bake", LHE, '214-A L Block, Model Town', ZB('5-best-bbq-restaurants-lahore'), [
    I('Aseel murgh qorma (katori)', 'chicken_qorma', S),
    I('Patakha chicken (plate)', 'tawa_chicken', S),
    I('Kasturi boti (seekh)', 'chicken_boti', S),
    I('Lamb chops (piece)', 'mutton_chops', S),
    I('Meetha naan', 'roghni_naan', { servings: 1.2 }), // TODO dish: sweet naan
    I('Doodh patti (cup)', 'chai', { servings: 1.2 }),
  ], { extends: 'grill-n-bake-lahore' }),
  P('pyara-chargha-lhe5', 'Pyara Chargha', LHE, '', ZB('5-best-bbq-restaurants-lahore'), [
    I('Bihari kebab boti (plate)', 'behari_boti', S),
    I('Chicken boti (seekh)', 'chicken_boti', S),
    I('Chicken cheese boti (seekh)', 'chicken_boti', { ...S, servings: 1.3 }),
    I('Gola kebab (2)', 'gola_kebab', S),
    I('Shish touk (skewer)', 'shish_tawook', R),
  ], { extends: 'pyara-chargha-lahore', check: true }),
  P('baba-jamal-tikka-shop-lhe5', 'Baba Jamal Tikka Shop', LHE, 'Lahore Cantt (Tufail Road)', W(11759385), [
    I('Beef tikka (seekh)', 'chicken_boti', { ...S, servings: 1.2 }), // TODO dish: beef tikka boti
  ], { extends: 'baba-jamal-tikka-shop-lahore' }),
  P('rinas-kitchenette-lhe5', "Rina's Kitchenette", LHE, 'DHA Phase 3', ZB('best-restaurants-dha-lahore'), [
    I('Cheeseburger', 'beef_burger', { servings: 1.1 }),
    I('Butter fried chicken (2 pc)', 'fried_chicken', { servings: 2 }),
    I('Chicken pot pie (portion)', 'lasagna', { servings: 0.9 }), // TODO dish: chicken pot pie
    I('Sandwich', 'grilled_sandwich'),
    I('Gourmet pizza (slice)', 'cheesy_pizza_slice'),
    I('Salad (plate)', 'caesar_salad'),
  ], { extends: 'rinas-kitchenette-lahore', check: true }),
  P('byob-outpost-lhe5', 'BYOB Outpost', LHE, 'Ex Park View Society', ZB('best-burgers-lahore'), [
    I('Bacon Bleu Cheese burger (thick beef patty, turkey bacon, bleu cheese sauce)', 'beef_burger', { servings: 1.3 }),
    I('Peanut-butter Brioche burger (beef patty, cheese, peanut butter sauce)', 'beef_burger', { servings: 1.35 }),
  ], { extends: 'byob-outpost-lahore' }),
  P('bbq-tonight-lhe5', 'Bar.B.Q. Tonight', LHE, 'Mian Mehmood Ali Kasoori Rd, A-3 Gulberg III', ZB('5-best-bbq-restaurants-lahore'), [
    I('Chicken ginger (katori)', 'chicken_karahi', S), // named in Zameen "10 most popular restaurants in Gulberg"
    I('White karahi (portion)', 'white_karahi', S), // same source
    I('American steak (plate)', 'steak'), // same source
    I('Mutton ribs (plate)', 'mutton_chops', { ...S, servings: 3 }),
    I('Mutton leg roast (per person)', 'mutton_rosh', S),
  ], { extends: 'bbq-tonight-ch2' }),
];
