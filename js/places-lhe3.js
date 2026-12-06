// Lahore places, batch 3. Researched 30 Nov 2026 from Zameen.com blog guides (food streets, desi food, DHA, Bahria Town,
// Gulberg, Chinese, Japanese, buffet, hi-tea, cafés, Anarkali), Wanderlog Lahore / Punjab lists (cheap eats, fast food, lunch,
// outdoor dining, Chinese, sushi, fusion) and ProPakistani (the source for each place is in `url`). Each item is a QK estimate
// from the closest dish model unless it has `official` values. Places marked `check` were weakly sourced or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
export const LHE3_PLACES = [
  // Old City, Walled City, Anarkali, Lakshmi Chowk and street food
  P('lhe3-mamoo-siri-paye', 'Mamoo Siri Paaye', 'Lahore', 'Sultanpura', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Siri paye', 'paye', S), I('Khamiri naan', 'naan', S), I('Kulcha', 'kulcha', S), I('Doodh patti chai', 'chai')], { check: true }),
  P('lhe3-ilyas-dumba-karahi', 'Ilyas Dumba Karahi', 'Lahore', 'Lakshmi Chowk', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Dumba (lamb) karahi (per person)', 'mutton_karahi', { ...S, servings: 1.2 }), I('Mutton tikka', 'lamb_tikka', S),
    I('Tandoori naan', 'naan', S), I('Raita', 'raita')], { check: true }),
  P('lhe3-cafe-riaz', 'Café Riaz', 'Lahore', 'Samanabad', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Kata-kat (taka tak), per plate', 'mutton_rosh', { ...S, servings: 1.2 }), I('Kaleji', 'kaleji', S), I('Roghni naan', 'roghni_naan', S), I('Chai', 'chai')], { check: true }),
  P('lhe3-fort-view-hotel', 'Fort View Hotel', 'Lahore', 'Shahi Mohallah, Fort Road Food Street', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Taka tak', 'mutton_rosh', { ...S, servings: 1.2 }), I('Chicken karahi', 'chicken_karahi', S), I('Seekh kebab', 'seekh_kebab', S), I('Naan', 'naan', S)], { check: true }),
  P('lhe3-best-samosa-shop', 'Best Samosa Shop', 'Lahore', 'Ghalib Market, Gulberg III', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Samosa chaat', 'samosa_chaat', S), I('Aloo samosa', 'samosa', S), I('Qeema samosa', 'keema_samosa', S), I('Pakoray', 'pakora', S)], { check: true }),
  P('lhe3-grato-jalebi', 'Grato Jalebi', 'Lahore', 'Johar Town', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Grato (desi ghee) jalebi, 100 g', 'jalebi', S), I('Jalebi, 250 g', 'jalebi', { ...S, servings: 2.5 }), I('Samosa', 'samosa', S)], { check: true }),
  P('lhe3-jeela-chanay', 'Jeela Chanay Wala', 'Lahore', 'Shadbagh', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Murgh cholay', 'cholay', { ...S, servings: 1.3 }), I('Naan', 'naan', S), I('Kulcha', 'kulcha', S)], { check: true }),
  P('lhe3-latif-hotel', 'Latif Hotel', 'Lahore', 'Copper Road, near Lakshmi Chowk', 'https://www.zameen.com/blog/restaurants-best-desi-food-lahore.html', [
    I('Daal chawal', 'daal_mash', S), I('Plain rice', 'plain_rice'), I('Shami kebab', 'shami_kebab', S), I('Salad', 'salad')], { check: true }),
  P('lhe3-nishat-cafe', 'Nishat Café', 'Lahore', 'Lakshmi Chowk', 'https://www.zameen.com/blog/5-popular-food-streets-lahore.html', [
    I('Chicken karahi (per person)', 'chicken_karahi', S), I('Chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Naan', 'naan', S)], { check: true }),
  P('lhe3-riwaj', 'Riwaj Restaurant', 'Lahore', 'Food Street, Fort Road, Walled City', 'https://wanderlog.com/list/geoCategory/277012', [
    I('Chicken handi', 'chicken_handi', R), I('Malai boti', 'malai_boti', R), I('Seekh kebab', 'seekh_kebab', R),
    I('Chilli chicken', 'chilli_chicken', R), I('Egg fried rice', 'egg_fried_rice', R), I('Chai', 'chai')]),
  P('lhe3-quetta-namkeen', 'Quetta Namkeen Hotel', 'Lahore', 'Old Anarkali Food Street', 'https://www.zameen.com/blog/historic-food-streets-lahore.html', [
    I('Namkeen gosht (per person)', 'mutton_rosh', { ...S, servings: 1.2 }), I('Mutton karahi', 'mutton_karahi', S), I('Kehwa', 'kehwa'), I('Tandoori roti', 'tandoori_roti', S)], { check: true }),
  P('lhe3-new-islamabad-anarkali', 'New Islamabad Restaurant', 'Lahore', 'Anarkali', 'https://www.zameen.com/blog/anarkali-bazaar-centre-stage-lahore.html', [
    I('Chicken biryani', 'chicken_biryani', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken karahi', 'chicken_karahi', S), I('Naan', 'naan', S)]),
  P('lhe3-waris-tikka', 'Waris Tikka', 'Lahore', 'Anarkali', 'https://www.zameen.com/blog/anarkali-bazaar-centre-stage-lahore.html', [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Chicken tikka (chest)', 'chicken_tikka_chest', S), I('Seekh kebab', 'seekh_kebab', S), I('Naan', 'naan', S)]),
  P('lhe3-cafe-euphoria', 'Café Euphoria', 'Lahore', 'Near Anarkali', 'https://www.zameen.com/blog/anarkali-bazaar-centre-stage-lahore.html', [
    I('Chicken pasta', 'creamy_pasta', R), I('Club sandwich', 'club_sandwich', R), I('Chicken karahi', 'chicken_karahi', R), I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 })], { check: true }),
  P('lhe3-pak-tea-house', 'Pak Tea House', 'Lahore', 'Mall Road / Neela Gumbad, Anarkali', 'https://www.zameen.com/blog/anarkali-bazaar-centre-stage-lahore.html', [
    I('Doodh patti chai', 'chai'), I('Samosa', 'samosa', S), I('Pakoray', 'pakora', S), I('Bun kebab', 'bun_kebab', S)]),
  P('lhe3-ghulam-rasool-chanay', 'Ghulam Rasool Chanay Wala', 'Lahore', 'Nila Gumbad Road, Anarkali', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Chanay with mutton', 'cholay', { ...S, servings: 1.3 }), I('Chanay with egg', 'cholay', S), I('Mutton kofta chanay', 'cholay', { ...S, servings: 1.4 }),
    I('Mutton yakhni', 'yakhni', S), I('Khamiri roti', 'naan', S)]),
  P('lhe3-haaji-dera', 'Haaji Dera Restaurant', 'Lahore', 'Mushtaq Ahmed Gurmani Road, Gulberg II', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Samosa', 'samosa', S), I('Pakoray', 'pakora', S), I('Jalebi', 'jalebi', S), I('Chanay with sweet chutney', 'chana_chaat', S)]),
  P('lhe3-ahmad-dahi-bhallay', 'Ahmad Dahi Bhallay', 'Lahore', 'Nishat Colony Main Road', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Dahi bhallay', 'dahi_bhalla', S), I('Gol gappay', 'gol_gappay', S), I('Chicken shawarma', 'shawarma', S), I('Zinger burger', 'zinger_burger', S)]),
  P('lhe3-baboos-kabab-paratha', "Baboo's Karachi Kabab Paratha", 'Lahore', 'Gulshan-e-Ravi', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Kabab paratha roll', 'paratha_roll', S), I('Puri paratha', 'paratha', S), I('Chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S)], { check: true }),
  P('lhe3-malwari-paratha-kabab', 'Malwari Paratha Kabab', 'Lahore', 'Lahore', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Chicken makhni with paratha', 'butter_chicken', S), I('Paratha', 'paratha', S), I('Charcoal chicken (tikka)', 'chicken_tikka', S)], { check: true }),
  P('lhe3-sheefa-karahi', 'Sheefa Karahi', 'Lahore', 'McLeod Road', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.2 }), I('Chicken karahi', 'chicken_karahi', S), I('Naan', 'naan', S)], { check: true }),
  P('lhe3-bhatti-k-totkay', 'Bhatti K Totkay', 'Lahore', 'Township; Raiwind Road', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Desi chicken karahi', 'chicken_karahi', S), I('Mutton karahi', 'mutton_karahi', S), I('Batair (quail) karahi', 'batair', S), I('Naan', 'naan', S)], { check: true }),
  P('lhe3-food-architects', 'The Food Architects', 'Lahore', 'Lahore', 'https://propakistani.pk/lens/10-best-street-restaurants-in-lahore-you-must-try-out-pictures/', [
    I('Korean fried chicken', 'wings', { ...R, servings: 1.5 }), I('Fried ice cream', 'ice_cream', { servings: 1.5 }), I('Fries', 'fries')], { check: true }),
  P('lhe3-iceland-juice', 'Iceland Juice & Dry Fruits', 'Lahore', 'MM Alam Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Banana shake', 'milkshake'), I('Mango shake', 'milkshake', { servings: 1.1 }), I('Fresh orange juice', 'fresh_juice'), I('Dry fruit shake', 'milkshake', { servings: 1.3 })]),
  P('lhe3-waffles-alamgir', 'Waffles by Alamgir', 'Lahore', 'Main Market, Gulberg', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Waffle cone with ice cream and nuts', 'ice_cream', { servings: 1.6 }), I('Nutella waffle', 'waffles')]),
  P('lhe3-quetta-millat-cafe', 'Quetta Millat Café (Chai Paratha)', 'Lahore', 'Liberty Market Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Lachha paratha', 'lachha_paratha', S), I('Pizza paratha', 'paratha', { ...S, servings: 1.6 }), I('Chicken cheese paratha', 'paratha', { ...S, servings: 1.8 }),
    I('Omelette', 'omelette', S), I('Doodh patti chai', 'chai')]),
  P('lhe3-asad-meher', 'Asad Meher Restaurant & BBQ', 'Lahore', 'Gurumangat Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Chicken biryani', 'chicken_biryani', S), I('Halwa puri nashta', 'halwa_puri', S), I('Chicken tikka', 'chicken_tikka', S), I('Daal', 'daal_mash', S)]),
  P('lhe3-karak-khel', 'Karak Khel', 'Lahore', 'Bankers Town, Ring Road', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Karak chai', 'karak_chai'), I('Bun kebab', 'bun_kebab', S), I('Paratha roll', 'paratha_roll', S), I('Fries', 'fries')]),
  P('lhe3-sarak-pe-karak', 'Sarak pe Karak', 'Lahore', 'Block M, Model Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Karak chai', 'karak_chai'), I('Chicken burger', 'chicken_burger', S), I('Bun kebab', 'bun_kebab', S), I('Fries', 'fries')]),
  P('lhe3-what-a-paratha', 'What a Paratha', 'Lahore', 'Ashrafi Heights, Gulberg II; Johar Town', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Pizza paratha', 'paratha', { ...S, servings: 1.6 }), I('Mushroom paratha', 'paratha', { ...S, servings: 1.4 }), I('Butter chicken', 'butter_chicken', R),
    I('Saag deal', 'sarson_saag', S), I('Karak chai', 'karak_chai')]),
  P('lhe3-dervesh-food-souk', 'Dervesh Food Souk (Charsi Tikka, Tawa Chicken)', 'Lahore', 'Burki Road, opposite Paragon City', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Charsi tikka', 'chicken_tikka', { ...S, servings: 1.2 }), I('Tawa chicken', 'tawa_chicken', S), I('Gulab jamun (2)', 'gulab_jamun', { servings: 2 }),
    I('Chai', 'chai'), I('Margherita pizza (medium)', 'pizza_slice', { ...R, servings: 3 })], { check: true }),

  // Desi, BBQ and karahi restaurants
  P('lhe3-lal-qila', 'Lal Qila Restaurant', 'Lahore', 'Babar Block, Garden Town', 'https://wanderlog.com/list/geoCategory/206582/', [
    I('Buffet plate (desi mains + BBQ)', 'chicken_karahi', { ...R, servings: 2 }), I('Seekh kebab', 'seekh_kebab', R), I('Mutton biryani', 'mutton_biryani', R),
    I('Naan', 'naan', R), I('Kheer', 'kheer')]),
  P('lhe3-villa-grand-buffet', 'Villa – The Grand Buffet', 'Lahore', '67 MM Alam Road, Gulberg III', 'https://www.zameen.com/blog/top-buffet-restaurants-lahore.html', [
    I('Buffet plate (mixed mains)', 'grilled_chicken_meal', { ...R, servings: 2 }), I('Sushi roll', 'sushi_roll'), I('Chaat', 'chana_chaat', R), I('Dessert shots', 'cake_slice')], { check: true }),
  P('lhe3-la-atrium', 'La Atrium', 'Lahore', '92 Hali Road, Gulberg III', 'https://www.zameen.com/blog/restaurants-cafes-hi-tea-lahore.html', [
    I('Honey chilli wings', 'wings', R), I('Finger fish', 'fried_fish', R), I('Chicken biryani', 'chicken_biryani', R), I('Palak paneer', 'palak_paneer', R),
    I('Garlic naan', 'garlic_naan', R)], { check: true }),
  P('lhe3-dumpukht-pc', 'Dumpukht (Pearl Continental)', 'Lahore', 'Pearl Continental Hotel, Mall Road', 'https://www.zameen.com/blog/restaurants-with-live-music-lahore.html', [
    I('Mutton dum pukht', 'dampukht', R), I('Mutton karahi', 'mutton_karahi', R), I('Shami kebab', 'shami_kebab', R), I('Sheermal', 'sheermal', R)]),
  P('lhe3-mughal-court', 'The Mughal Court (Avari Lahore)', 'Lahore', 'Avari Hotel, Mall Road', 'https://wanderlog.com/list/geoCategory/375614', [
    I('Mutton chops (4)', 'mutton_chops', { ...R, servings: 4 }), I('Tandoori jheenga (prawns)', 'grilled_fish', R), I('Bukhara mutton pulao', 'beef_pulao', R),
    I('Roghan josh', 'mutton_qorma', R)]),
  P('lhe3-poet', 'The Poet Boutique Restaurant', 'Lahore', 'Greater Iqbal Park (Minar-e-Pakistan), Gate 3', 'https://www.zameen.com/blog/restaurants-with-live-music-lahore.html', [
    I('Ashoki kabab', 'seekh_kebab', R), I('Mughlai fried prawns', 'prawn_tempura', R), I('Mutton roast', 'mutton_rosh', R), I('Kabuli pulao', 'kabuli_pulao', R)], { check: true }),
  P('lhe3-banera-rooftop', 'Banera Rooftop Restaurant', 'Lahore', 'DHA EME Sector, Multan Road', 'https://wanderlog.com/list/geoCategory/375614', [
    I('Chicken karahi (per person)', 'chicken_karahi', R), I('BBQ platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }), I('Zinger burger', 'zinger_burger', R), I('Naan', 'naan', R)]),
  P('lhe3-heights-delights', 'Heights n Delights Rooftop', 'Lahore', 'Abu Bakr Block, Garden Town; MM Alam Road', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Chicken karahi', 'chicken_karahi', R), I('Malai boti', 'malai_boti', R), I('Chicken chow mein', 'chow_mein', R), I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('lhe3-lahori-bbq-rooftop', 'Lahori Barbecue Rooftop', 'Lahore', 'Off MM Alam Road, Block C2, Gulberg III', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Chicken tikka', 'chicken_tikka', R), I('Reshmi kebab', 'reshmi_kebab', R), I('Mutton chops (4)', 'mutton_chops', { ...R, servings: 4 }), I('Naan', 'naan', R)]),
  P('lhe3-skye', 'The Skye Restaurant (Indigo Heights)', 'Lahore', '3 Noor Jahan Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Cheese kebab', 'seekh_kebab', { ...R, servings: 1.2 }), I('Chicken reshmi handi', 'chicken_handi', R), I('Mutton biryani', 'mutton_biryani', R),
    I('Gajar ka halwa', 'gajar_halwa')]),
  P('lhe3-junoon', 'Junoon Restaurant', 'Lahore', 'Block C1, Gulberg III', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Chicken karahi', 'chicken_karahi', R), I('Seekh kebab', 'seekh_kebab', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Naan', 'naan', R)], { check: true }),
  P('lhe3-garden-spice', 'The Garden Spice', 'Lahore', 'Mohlanwal Road, next to Green Forts 2', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken tikka', 'chicken_tikka', R), I('Naan', 'naan', R)], { check: true }),
  P('lhe3-bonfire', 'BonFire', 'Lahore', 'College Block, Allama Iqbal Town', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Beef steak', 'steak', R), I('BBQ platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }), I('Chicken chow mein', 'chow_mein', R),
    I('Fettuccine Alfredo', 'creamy_pasta', R), I('Zinger burger', 'zinger_burger', R)]),
  P('lhe3-al-nakhal', 'Al-Nakhal Arabian Cuisine', 'Lahore', 'Johar Town, near Shaukat Khanum', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Chicken mandi', 'chicken_mandi', R), I('Lamb mandi', 'lamb_mandi', R), I('Mixed grill', 'mixed_grill', R), I('Hummus', 'hummus'), I('Chicken shawarma', 'shawarma', R)]),
  P('lhe3-bean-n-grain', 'Bean n Grain', 'Lahore', 'Kot Khawaja Saeed', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken chow mein', 'chow_mein', R), I('Beef burger', 'beef_burger', R), I('Cappuccino', 'cappuccino')]),
  P('lhe3-cafe-grand-bahria', 'Café Grand (Bahria Grand Hotel)', 'Lahore', 'Executive Lodges, Sector B, Bahria Town', 'https://www.zameen.com/blog/best-restaurants-bahria-town-lahore.html', [
    I('Chicken biryani', 'chicken_biryani', R), I('Chicken karahi', 'chicken_karahi', R), I('BBQ platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }),
    I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 })], { check: true }),
  P('lhe3-gourmet-grill', 'Gourmet Grill', 'Lahore', 'Z Block, DHA Phase 3', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Chicken tikka', 'chicken_tikka', R), I('Seekh kebab', 'seekh_kebab', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Naan', 'naan', R)], { check: true }),

  // Fast food, burgers, pizza, broast
  P('lhe3-ahmed-burger', 'Ahmed Burger', 'Lahore', 'New Chauburji Park', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Fish burger', 'chicken_burger', S), I('Afghani tikka pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Wings (6)', 'wings', R), I('Fries', 'fries')]),
  P('lhe3-dajaj-broast', 'Dajaj Broast', 'Lahore', 'Block R2, Johar Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Broast quarter (simple)', 'broast', S), I('Injected broast quarter', 'broast', { ...S, servings: 1.1 }), I('Fries', 'fries'), I('Garlic sauce', 'toum')]),
  P('lhe3-ny212', 'Ny212', 'Lahore', '9C Mall, Block C2, Gulberg III', 'https://wanderlog.com/list/geoCategory/488302', [
    I('NY special pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Spaghetti', 'spaghetti_bolognese', R), I('Lasagna', 'lasagna', R), I('Beef burger', 'beef_burger', R), I('Fries', 'fries')]),
  P('lhe3-cock-n-bull', 'Cock N Bull', 'Lahore', 'Main Boulevard, Johar Town', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Stuffed chicken breast', 'grilled_chicken_meal', { ...R, servings: 1.2 }), I('Americano steak', 'steak', R), I('Chicken chilli dry', 'chilli_chicken', R),
    I('Fried chicken', 'fried_chicken', R), I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 })]),
  P('lhe3-cheese-factor', 'The Cheese Factor', 'Lahore', 'Khayaban-e-Firdousi, Johar Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Deep-dish ranch pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3 }), I('Garlic herb deep-dish pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3 }), I('Garlic bread', 'garlic_bread')]),
  P('lhe3-pizza-online-shalamar', 'Pizza Online', 'Lahore', 'GT Road, Daroghawala (Shalamar)', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Chicken Supreme pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Zinger burger', 'zinger_burger', R), I('Wings (6)', 'wings', R)]),
  P('lhe3-juicy-chuck', 'Juicy Chuck', 'Lahore', 'Shadewal Road, Block R1, Johar Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Oklahoma beef burger', 'beef_burger', { ...R, servings: 1.2 }), I('Chicken Crisper burger', 'zinger_burger', R), I('Pulled Chuck', 'beef_burger', R),
    I('Alfredo pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3 }), I('Loaded fries', 'loaded_fries', R)]),
  P('lhe3-pizza-heart', 'Pizza Heart', 'Lahore', 'Defence Mor, Super Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Crown crust pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3.5 }), I('Zinger burger', 'zinger_burger', R), I('Chicken karahi', 'chicken_karahi', R)]),
  P('lhe3-melts-in-oven', 'Melts in Oven', 'Lahore', 'Block C3, Engineers Town', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Tex-Mex pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Classic beef burger', 'beef_burger', R), I('Fries', 'fries')], { check: true }),
  P('lhe3-simply-sufi-xprs', 'Simply Sufi XPRS', 'Lahore', 'Packages Mall, Walton Road', 'https://wanderlog.com/list/geoCategory/488302', [
    I('Krispy chicken burger', 'zinger_burger', R), I('Spicy nuggets (6)', 'nuggets', R), I('Fries', 'fries')]),
  P('lhe3-kings-queens-pizza', 'Kings & Queens Pizza Parlor', 'Lahore', 'Sector G, DHA Phase 1', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Meatza pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3 }), I('Pepperoni pizza (medium)', 'pizza_slice', { ...R, servings: 3 }),
    I('Alfredo pasta', 'creamy_pasta', R), I('Chicken shawarma', 'shawarma', R), I('Beef burger', 'beef_burger', R)]),
  P('lhe3-delish-pizza-bar', 'Delish Pizza Bar', 'Lahore', 'MM Alam Road, Block B1, Gulberg III', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Deep-pan pizza (medium)', 'cheesy_pizza_slice', { ...R, servings: 3 }), I('Thin-crust pizza (medium)', 'pizza_slice', { ...R, servings: 2.5 }), I('Garlic bread', 'garlic_bread')]),
  P('lhe3-my-pizza', 'My Pizza', 'Lahore', 'Gurumangat Road, Makkah Colony, Gulberg III', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Chicken tikka pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Fajita pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Wings (6)', 'wings', R)], { check: true }),
  P('lhe3-timmys', "Timmy's", 'Lahore', 'Executive Lodges, Sector B, Bahria Town', 'https://www.zameen.com/blog/best-restaurants-bahria-town-lahore.html', [
    I('Gourmet beef burger', 'beef_burger', { ...R, servings: 1.2 }), I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Chicken wrap', 'chicken_wrap', R),
    I('Fried chicken', 'fried_chicken', R), I('Shake', 'milkshake')], { check: true }),
  P('lhe3-eat-repeat', 'Eat & Repeat', 'Lahore', 'Sector C Commercial, Bahria Town', 'https://www.zameen.com/blog/best-restaurants-bahria-town-lahore.html', [
    I('Chicken doner kebab', 'doner_kebab', R), I('Chicken steak with sides', 'grilled_chicken_meal', R), I('Shawarma', 'shawarma', R),
    I('Chicken wings', 'wings', R), I('French fries', 'fries')], { check: true }),

  // Continental, steak and modern cafés
  P('lhe3-bon-vivant-palais', 'Bon Vivant Palais', 'Lahore', '54 D1 Sir Syed Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/465346', [
    I('Bagel sandwich', 'bagel_cream_cheese', R), I('Fried jumbo prawns', 'prawn_tempura', R), I('Beef tenderloin steak', 'steak', R), I('Tarragon chicken', 'grilled_chicken_meal', R)]),
  P('lhe3-veranda-bistro', 'Veranda Bistro', 'Lahore', 'DHA Phase 5', 'https://www.zameen.com/blog/best-restaurants-dha-lahore.html', [
    I('Steak', 'steak', R), I('Grilled fish', 'grilled_fish', R), I('Pasta', 'creamy_pasta', R), I('Antipasto salad', 'greek_salad', R)], { check: true }),
  P('lhe3-bovinoes', 'Bovinoes Steak House', 'Lahore', '254 Sector FF, DHA Phase 4', 'https://wanderlog.com/list/geoCategory/310400', [
    I('T-bone steak', 'steak', { ...R, servings: 1.4 }), I('Rib-eye steak', 'steak', { ...R, servings: 1.2 }), I('Portuguese chicken', 'peri_peri_chicken', R),
    I('Beef burger', 'beef_burger', R), I('Pasta', 'creamy_pasta', R)]),
  P('lhe3-balcony', 'The Balcony', 'Lahore', 'Block D1, Gulberg III', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Stuffed butter chicken', 'grilled_chicken_meal', { ...R, servings: 1.2 }), I('Thai ginger prawns', 'thai_green_curry', R), I('Grilled artichoke', 'salad')]),
  P('lhe3-ten-11', 'Ten 11 Lounge', 'Lahore', 'Barkat Market, Garden Town', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Cheese lava burger', 'beef_burger', { ...R, servings: 1.3 }), I('Malai boti wrap', 'chicken_wrap', R), I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 }),
    I('Hi-tea platter', 'club_sandwich', { ...R, servings: 1.5 })]),
  P('lhe3-urbn', 'URBN (Urban Kitchen)', 'Lahore', 'Opposite Mall 1, Main Boulevard, Gulberg', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Cordon bleu chicken', 'chicken_parmesan', R), I('Mac and cheese', 'mac_and_cheese', R), I('Tuscan chicken', 'grilled_chicken_meal', R),
    I('Penne pasta', 'creamy_pasta', R), I('BBQ pizza (medium)', 'pizza_slice', { ...R, servings: 3 })]),
  P('lhe3-rare', 'RARE', 'Lahore', 'Rooftop, Gulberg Galleria, Main Boulevard', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Steak', 'steak', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Pasta', 'creamy_pasta', R), I('Mint lemonade', 'mint_lemonade')], { check: true }),
  P('lhe3-goflour', 'GoFlour', 'Lahore', '51 MM Alam Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/277012', [
    I('Rotisserie chicken (quarter)', 'roast_chicken', R), I('Pizza (medium)', 'pizza_slice', { ...R, servings: 3 }), I('Burger', 'beef_burger', R),
    I('Salad', 'caesar_salad', R), I('Croissant', 'croissant')]),
  P('lhe3-contra-coffee', 'Contra Coffee Shop', 'Lahore', 'Sir Syed Road, Gulberg II', 'https://wanderlog.com/list/geoCategory/192496', [
    I('Smoothie bowl', 'granola_yogurt', { servings: 1.3 }), I('Banoffee pancakes', 'pancakes', R), I('Waffles', 'waffles', R), I('Scrambled eggs', 'scrambled_eggs', R),
    I('Latte', 'latte')]),
  P('lhe3-urban-cafe-yogilicious', 'The Urban Café / Yogilicious', 'Lahore', 'Ghalib Road, Gulberg III', 'https://www.zameen.com/blog/work-friendly-cafes-in-lahore.html', [
    I('Frozen yogurt', 'ice_cream', { servings: 1.2 }), I('Club sandwich', 'club_sandwich', R), I('Brownie', 'brownie'), I('Cappuccino', 'cappuccino')], { check: true }),
  P('lhe3-amavi', 'Amavi Patisserie', 'Lahore', 'Y Block, DHA Phase 3', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Pastry', 'pastry'), I('Croissant', 'croissant'), I('Cheesecake', 'cheesecake'), I('Latte', 'latte')], { check: true }),
  P('lhe3-thanda-garam', 'Thanda Garam', 'Lahore', 'Y Block, DHA Phase 3', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Hot chocolate', 'hot_chocolate'), I('Cold coffee', 'frappuccino'), I('Chai', 'chai'), I('Shake', 'milkshake')], { check: true }),
  P('lhe3-grab-your-meal', 'Grab Your Meal', 'Lahore', 'Y Block, DHA Phase 3', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Grilled chicken meal', 'grilled_chicken_meal', R), I('Chicken salad bowl', 'caesar_salad', R), I('Chicken wrap', 'chicken_wrap', R)], { check: true }),
  P('lhe3-uncle-tetsu', 'Uncle Tetsu', 'Lahore', 'Y Block, DHA Phase 3', 'https://www.zameen.com/blog/outdoor-dining-cafes-lahore.html', [
    I('Japanese cheesecake (slice)', 'cheesecake', { servings: 0.7 }), I('Cheesecake (whole, 6-inch)', 'cheesecake', { servings: 4 })], { check: true }),
  P('lhe3-hotpot', 'The Hotpot Restaurant', 'Lahore', 'Off MM Alam Road, Block B2, Gulberg III', 'https://wanderlog.com/list/geoCategory/310400', [
    I('Hot pot (per person, chicken/beef + noodles)', 'ramen', { ...R, servings: 1.5 }), I('Dumplings', 'dumplings', R), I('Egg fried rice', 'egg_fried_rice', R)]),

  // Chinese, Thai, Japanese, pan-Asian
  P('lhe3-x2', 'X2', 'Lahore', 'Block C2, near Hussain Chowk, Gulberg III', 'https://www.zameen.com/blog/13-best-chinese-restaurants-lahore.html', [
    I('Beef chilli dry', 'chilli_chicken', R), I('Egg fried rice', 'egg_fried_rice', R), I('Kung pao chicken', 'manchurian', R), I('Thai basil chicken', 'thai_green_curry', R)], { check: true }),
  P('lhe3-the-wok', 'The Wok', 'Lahore', 'Trade Centre, Johar Town; Mall 1, Gulberg; Sector FF, DHA', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Chicken in black pepper', 'manchurian', R), I('Kung pao chicken', 'manchurian', R), I('Special crispy beef', 'chilli_chicken', R),
    I('Chicken with cashew nuts', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R)]),
  P('lhe3-taipei', 'Taipei', 'Lahore', 'Javed Iqbal Road, Block L, Gulberg II', 'https://www.zameen.com/blog/13-best-chinese-restaurants-lahore.html', [
    I('Hot and sour soup', 'hot_sour_soup', R), I('Chicken chow mein', 'chow_mein', R), I('Chicken fried rice', 'egg_fried_rice', R)], { check: true }),
  P('lhe3-lung-fung', 'Lung Fung Chinese and Thai', 'Lahore', 'Downtown, Block M3A, Lake City', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Chicken Manchurian', 'manchurian', R), I('Chicken chow mein', 'chow_mein', R), I('Hot and sour soup', 'hot_sour_soup', R), I('Egg fried rice', 'egg_fried_rice', R)]),
  P('lhe3-novu', 'NOVU', 'Lahore', 'Central Avenue, Gulberg III; Falcon Downtown, Fazaia Housing', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Classic Volcano maki', 'sushi_roll', R), I('Dynamite prawns', 'dynamite_shrimp', R), I('Crispy honey beef', 'chilli_chicken', R),
    I('Cashew nut chicken with fried rice', 'egg_fried_rice', { ...R, servings: 1.4 }), I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('lhe3-china-town-packages', 'China Town (Packages Mall)', 'Lahore', 'Packages Mall, Walton Road', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Black pepper chicken', 'manchurian', R), I('Schezwan chicken', 'chilli_chicken', R), I('Chicken chow mein', 'chow_mein', R),
    I('Beef chilli dry', 'chilli_chicken', R), I('Chicken shashlik', 'manchurian', R)]),
  P('lhe3-chow-ming', 'Chow Ming', 'Lahore', 'Block K1, Valencia', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Chicken corn soup', 'corn_soup', R), I('Chicken Manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R)]),
  P('lhe3-wok-this-way', 'Wok This Way', 'Lahore', 'CCA, Block DD, DHA Phase 4', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Kung pao chicken', 'manchurian', R), I('Chicken chow mein', 'chow_mein', R), I('Egg fried rice', 'egg_fried_rice', R)], { check: true }),
  P('lhe3-musa-tawazo', 'Musa Tawazo Chinese Restaurant', 'Lahore', 'Ghazali Road, Samanabad', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Chicken Manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Fried fish', 'fried_fish', R), I('Pasta', 'creamy_pasta', R)], { check: true }),
  P('lhe3-chao', 'CHAO – Pan Asian Fusion', 'Lahore', 'Cavalry Ground', 'https://wanderlog.com/list/geoCategory/296314', [
    I('Cashew nut chicken', 'manchurian', R), I('Pad thai', 'pad_thai', R), I('Dumplings', 'dumplings', R), I('Egg fried rice', 'egg_fried_rice', R)]),
  P('lhe3-go-sushi', 'Go Sushi', 'Lahore', 'Mian Mehmood Ali Kasoori Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Custom sushi box (8 pcs)', 'sushi_roll', R), I('California roll', 'sushi_roll', R), I('Prawn tempura', 'prawn_tempura', R)]),
  P('lhe3-oka', 'OKA. Pan Asian and Sushi', 'Lahore', 'CCA, Sector C, DHA Phase 5', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Chicken gyoza', 'dumplings', R), I('Chicken teriyaki with black seed rice', 'teriyaki_chicken_rice', R),
    I('Sweet and sour chicken', 'manchurian', R), I('Sushi roll', 'sushi_roll', R)]),
  P('lhe3-asahi', 'Asahi Authentic Japanese Cuisine', 'Lahore', 'Amjad Bukhari Market, Ghazi Road, Cantt', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Sushi roll (8 pcs)', 'sushi_roll', R), I('Chicken teriyaki rice', 'teriyaki_chicken_rice', R), I('Ramen', 'ramen', R)], { check: true }),
  P('lhe3-gaia', "Gai'a Japanese Fusion", 'Lahore', 'CCA, Sector C, DHA Phase 5', 'https://www.zameen.com/blog/top-7-japanese-restaurants-lahore.html', [
    I('Rock shrimp tempura', 'prawn_tempura', R), I('Seared salmon tataki', 'grilled_fish', { ...R, servings: 0.7 }), I('Maki roll', 'sushi_roll', R),
    I('Miso black cod', 'grilled_fish', R), I('New York cheesecake', 'cheesecake')]),
  P('lhe3-sakura-pc', 'Sakura (Pearl Continental)', 'Lahore', 'Pearl Continental Hotel, Mall Road', 'https://www.zameen.com/blog/top-7-japanese-restaurants-lahore.html', [
    I('Chicken teriyaki', 'teriyaki_chicken_rice', R), I('Salmon teriyaki', 'grilled_fish', R), I('Yaki soba', 'chow_mein', R), I('Tempura', 'prawn_tempura', R),
    I('Maki roll', 'sushi_roll', R)]),
  P('lhe3-asian-aroma', 'Asian Aroma (Park Lane Hotel)', 'Lahore', '107 MM Alam Road, Block B3, Gulberg III', 'https://wanderlog.com/list/geoCategory/409002', [
    I('Prawn tempura', 'prawn_tempura', R), I('Nigiri platter', 'sushi_roll', { ...R, servings: 1.2 }), I('Teppanyaki chicken', 'teriyaki_chicken_rice', R), I('Maki roll', 'sushi_roll', R)]),
  P('lhe3-asian-wok', 'Asian Wok Lahore', 'Lahore', 'Defence Raya Golf Resort, DHA Phase 6', 'https://wanderlog.com/list/geoCategory/206582/', [
    I('Chicken Manchurian', 'manchurian', R), I('Chicken chow mein', 'chow_mein', R), I('Thai green curry', 'thai_green_curry', R), I('Mint margarita', 'mint_lemonade')]),

  // More from Wanderlog's Lahore outdoor-dining and dinner lists
  P('lhe3-maalga-afghan', 'Maalga Afghan Restaurant', 'Lahore', 'Khayaban-e-Firdousi, Block R1, Johar Town', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Dumba karahi (per person)', 'mutton_karahi', { ...S, servings: 1.2 }), I('Kabuli pulao', 'kabuli_pulao', S), I('Bolani', 'aloo_paratha', S),
    I('Seekh kebab', 'seekh_kebab', S), I('Malai boti', 'malai_boti', S), I('Fish tikka', 'grilled_fish', S), I('Afghani naan', 'naan', { ...S, servings: 1.5 })]),
  P('lhe3-spice-of-east', 'Spice of East', 'Lahore', 'Bankers Town, Ring Road', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Khadda gosht (per person)', 'mutton_rosh', { ...S, servings: 1.2 }), I('Dumba sajji (per person)', 'lamb_sajji', S), I('Dum pukht', 'dampukht', S), I('Matka chai', 'chai')]),
  P('lhe3-the-veranda-johar', 'The Veranda', 'Lahore', 'Block M, Phase 2, Johar Town', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Chicken stripes', 'nuggets', R), I('BBQ mix platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }), I('Chicken supreme pizza (medium)', 'pizza_slice', { ...R, servings: 3 }),
    I('Alfredo pasta', 'creamy_pasta', R), I('Molten lava cake', 'lava_cake')]),
  P('lhe3-loft-29', 'Loft 29', 'Lahore', 'Block D, Park View CHS', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Beef burger', 'beef_burger', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Pasta', 'creamy_pasta', R), I('Latte', 'latte')], { check: true }),
  P('lhe3-cup-shup', 'Cup Shup Café & Restaurant', 'Lahore', 'Block R1, Phase 2, Johar Town', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Doodh patti chai', 'chai'), I('Karak chai', 'karak_chai'), I('Club sandwich', 'club_sandwich', R), I('Fries', 'fries')]),
  P('lhe3-poet-rooftop-lake-city', 'Poet Rooftop Garden', 'Lahore', 'Block M1, Lake City', 'https://wanderlog.com/list/geoCategory/268142', [
    I('Mutton karahi (per person)', 'mutton_karahi', R), I('Mixed BBQ platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }), I('Seekh kebab', 'seekh_kebab', R),
    I('Karak chai', 'karak_chai')]),
  P('lhe3-hn-foods', 'HN Foods', 'Lahore', 'Block B2, Gulberg III, near MM Alam Road', 'https://wanderlog.com/list/geoCategory/375614', [
    I('Beef burger', 'beef_burger', R), I('Fried chicken', 'fried_chicken', R), I('BBQ platter (per person)', 'chicken_tikka', { ...R, servings: 1.5 }), I('Chicken wrap', 'chicken_wrap', R)]),
  P('lhe3-mad-italian', 'The Mad Italian', 'Lahore', '119/E-1 Hali Road, Gulberg III', 'https://wanderlog.com/list/geoCategory/375614', [
    I('Blackened chicken and feta pizza (whole)', 'pizza_slice', { ...R, servings: 3 }), I('Spinach & ricotta pizza (whole)', 'pizza_slice', { ...R, servings: 3 }),
    I('Bruschetta', 'garlic_bread', R), I('Penne arrabbiata', 'pasta_arrabbiata', R)]),
  P('lhe3-lahore-karahi-family', 'Lahore Karahi Family Restaurant', 'Lahore', 'Tufail Road, Saddar, Cantt', 'https://wanderlog.com/list/geoCategory/375614', [
    I('Chicken karahi (per person)', 'chicken_karahi', S), I('Mutton karahi (per person)', 'mutton_karahi', S), I('Makhni karahi', 'butter_chicken', S), I('Naan', 'naan', S)]),
];
