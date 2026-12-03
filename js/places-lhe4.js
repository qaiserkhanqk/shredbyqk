// Lahore places, batch 4. Researched 30 Nov 2026 from Wanderlog Lahore lists (cheap eats, breakfast, seafood, coffee, Italian,
// desserts, cake shops, bakeries, fast food, family, street food, dinner, diners, Chinese, Asian, Japanese, vegetarian, drinks),
// Lovin Pakistan "50 Exotic Places to Eat in Lahore", Dawn Images (nihari and halwa puri taste tests), The News TNS (healthy
// food in Lahore) and Body By Butter's own site (the source for each place is in `url`). Each item is a QK estimate from the
// closest dish model unless it has `official` values. Where only kcal was published, macros are the dish model scaled to that
// kcal (said in the source text). Places marked `check` were weakly sourced, few reviews, or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const WL = id => `https://wanderlog.com/list/geoCategory/${id}`;
const LOVIN = 'https://lovinpakistan.com/places-to-eat-in-lahore/';
const BBB = 'https://bodybybutter.pk/', BBB_SRC = 'Body By Butter website (bodybybutter.pk), read Nov 2026; carbs are net carbs (NC) as printed';
const GH = 'https://www.thenews.pk/tns/detail/562210-greenhouse-effect', GH_SRC = 'GreenHouse menu figures quoted by The News on Sunday (TNS)';
const TNS = 'https://www.thenews.com.pk/tns/detail/568379-lahores-new-health-food-drive';
export const LHE4_PLACES = [
  // Healthy and calorie-counted kitchens (published values first)
  P('lhe4-body-by-butter', 'Body By Butter', 'Lahore', 'MM Alam Road (delivery)', BBB, [
    I('Crunchy Chicken Broccoli Salad with Yogurt Dressing', 'caesar_salad', R, O(451, 31, 21, 27, BBB_SRC, BBB)),
    I('Viral Thai Cucumber Chicken Salad', 'caesar_salad', R, O(390, 36, 3, 26, BBB_SRC, BBB)),
    I('Sheila Inspired Salad with Sesame Dressing', 'caesar_salad', R, O(480, 33, 15, 32, BBB_SRC, BBB)),
    I('Bran Pita BBQ Sandwich with BBQ Sauce', 'chicken_wrap', R, O(443, 32, 45, 15, BBB_SRC, BBB)),
    I('Grilled Chicken BBQ Chaffel Sandwich', 'club_sandwich', R, O(515, 45, 5, 35, BBB_SRC, BBB)),
    I('Fajita Chicken Sourdough Sandwich with Salsa Dip', 'panini', R, O(536, 34, 55, 20, BBB_SRC, BBB)),
    I('Mocha Greek Yogurt', 'greek_yogurt', R, O(221, 20, 15, 9, BBB_SRC, BBB)),
    I('Chocolate Brownie (keto)', 'brownie', R, O(344, 9, 5, 32, BBB_SRC, BBB))]),
  P('lhe4-greenhouse-dha', 'GreenHouse', 'Lahore', 'DHA (DD Block)', GH, [
    I('Quinoa Chicken Salad', 'caesar_salad', R, O(260, 23, 6, 9, GH_SRC, GH)),
    I('Thai Lemongrass Soup', 'tom_yum', R, O(62, 6.7, 4.2, 2.2, GH_SRC + ' (kcal; macros scaled from QK dish model)', GH)),
    I('Tandoori Chicken Bowl', 'grilled_chicken_meal', R), I('Roast Beef Sandwich', 'club_sandwich', R), I('Daal Burger', 'chicken_burger', R)], { check: true }),
  P('lhe4-diet-by-design', 'Diet by Design', 'Lahore', 'Citywide (clinic, Esajees)', TNS, [
    I('Brownie', 'brownie', { ...R, servings: 0.5 }, O(97, 1, 13.8, 4.7, 'Diet by Design figure quoted by The News on Sunday, 2019 (kcal; macros scaled from QK dish model)', TNS)),
    I('Sajji and rice (diet portion)', 'sajji', { ...R, servings: 0.5 }), I('Grilled chicken meal', 'grilled_chicken_meal', R)], { check: true }),
  P('lhe4-nutriflex', 'Nutriflex', 'Lahore', 'Citywide (delivery)', 'https://www.nutriflex.pk/', [
    I('Quinoa Salad', 'greek_salad', R), I('Chicken Drumettes with Veggies', 'grilled_chicken_meal', R),
    I('Fajita Rice with Seekh Kebab', 'grilled_chicken_meal', R), I('Meatballs with Spaghetti', 'spaghetti_bolognese', R)]),

  // Walled City, Anarkali, Gawalmandi, Lohari and Taxali gates, street food
  P('lhe4-arif-chatkhara', 'Arif Chatkhara House', 'Lahore', 'Taxali Gate', WL(563948), [
    I('Tawa chicken', 'tawa_chicken', S), I('Daal with fried egg (anda daal)', 'daal_chana', S), I('Rumali roti', 'chapati_thin', S),
    I('Kata-kat', 'kaleji', S)]),
  P('lhe4-qalandari-parathay', 'Qalandari Parathay', 'Lahore', 'Circular Road, Walled City', WL(563948), [
    I('Aloo paratha with makhan', 'aloo_paratha', S), I('Saag', 'sarson_saag', S), I('Lassi', 'sweet_lassi'), I('Chai', 'chai')]),
  P('lhe4-kashmiri-hareesa-baba-alam', 'Kashmiri Hareesa (Baba Alam)', 'Lahore', 'Nisbat Road, Anarkali', WL(563948), [
    I('Hareesa (per plate)', 'hareesa', S), I('Kulcha', 'kulcha', S), I('Khameeri roti', 'naan', S)]),
  P('lhe4-ibrar-chaska-paaye', 'Ibrar Chaska Paaye', 'Lahore', 'Lohari Gate', WL(563948), [
    I('Paaye', 'paye', S), I('Roghni naan', 'roghni_naan', S), I('Salad', 'salad')], { check: true }),
  P('lhe4-chit-chaat', 'Chit Chaat', 'Lahore', 'Fort Road, Walled City', WL(366744), [
    I('Chana chaat', 'chana_chaat', S), I('Golgappay', 'gol_gappay', S), I('Seekh kebab', 'seekh_kebab', S), I('Dahi bhallay', 'dahi_bhalla', S),
    I('Halwa puri brunch', 'halwa_puri', S)]),
  P('lhe4-karachi-sweet-shop', 'Karachi Sweet Shop', 'Lahore', 'Old Anarkali', 'https://images.dawn.com/news/1173976', [
    I('Halwa puri', 'halwa_puri', S), I('Chanay', 'cholay', S), I('Jalebi', 'jalebi', S), I('Aloo tikki', 'aloo_tikki', S)], { check: true }),
  P('lhe4-chand-shahab-sweets', 'Chand Shahab Sweets (Shaabu)', 'Lahore', 'Taxali Gate', 'https://images.dawn.com/news/1173976', [
    I('Halwa puri', 'halwa_puri', S), I('Chanay', 'cholay', S), I('Lassi', 'sweet_lassi')], { check: true }),
  P('lhe4-rafiq-sweet-house', 'Rafiq Sweet House', 'Lahore', 'Lal Khoo Bazar, Walled City', WL(437174), [
    I('Mithai (barfi, chamcham)', 'mithai', S), I('Gulab jamun', 'gulab_jamun', S), I('Laddu', 'laddu', S), I('Nankhatai', 'nankhatai', S)]),
  P('lhe4-riyaz-chanay-ayaz-naan', 'Riyaz Chanay Wala Ayaz Naan Shop', 'Lahore', 'Daras Road, Shalimar', WL(563948), [
    I('Qeema wala naan', 'naan', { ...S, servings: 1.6 }), I('Chanay', 'cholay', S), I('Raita', 'raita')], { check: true }),

  // Mozang, Ichhra, Samanabad, Shadman, Krishan Nagar
  P('lhe4-sanam-murgh-haleem', 'Sanam Murgh Haleem', 'Lahore', 'Ichhra', WL(563948), [
    I('Murgh haleem', 'haleem', S), I('Naan', 'naan', S), I('Kheer', 'kheer', S)]),
  P('lhe4-lahore-broast', 'Lahore Broast', 'Lahore', 'Ichhra', WL(563948), [
    I('Broast (quarter)', 'broast', S), I('Broast (big piece)', 'fried_chicken', { ...S, servings: 1.5 }), I('Fries', 'fries', S), I('Bun', 'bread_slice', S)]),
  P('lhe4-al-riaz-cafe', 'Al Riaz Cafe', 'Lahore', 'Samanabad', WL(366744), [
    I('Taka tak (brain and kidney)', 'kaleji', S), I('Mutton taka tak', 'mutton_karahi', S), I('Naan', 'naan', S), I('Salad', 'salad')]),
  P('lhe4-kims-snack-bar', "Kim's Snack Bar", 'Lahore', 'Samanabad', WL(535776), [
    I('Chicken shawarma', 'shawarma', S), I('Zinger burger', 'zinger_burger', S), I('Fries', 'fries', S)]),
  P('lhe4-zestoo-foods', 'Zestoo Foods', 'Lahore', 'Krishan Nagar', WL(183626), [
    I('Paratha Burger (smash patty)', 'beef_burger', R), I('Smash burger', 'beef_burger', R), I('Loaded fries', 'loaded_fries', R)]),

  // Gulberg, MM Alam Road, Liberty, Main Market
  P('lhe4-haji-khan-baba-fish', 'Haji Khan Baba Fish & Chapli Kabab', 'Lahore', 'Gulberg Main Market', WL(254056), [
    I('Fried fish (per 250 g)', 'fried_fish', S), I('Chapli kabab', 'chapli_kebab', S), I('Pakoray', 'pakora', S),
    I('Chicken leg piece (fried)', 'fried_chicken', S), I('Kehwa', 'kehwa')]),
  P('lhe4-sabir-daal-chawal', 'Sabir Daal Chawal', 'Lahore', 'Gulberg Main Market', WL(563948), [
    I('Daal chawal', 'daal_masoor', S), I('Plain rice', 'plain_rice', { ...S, servings: 1.5 }), I('Raita', 'raita'), I('Salad', 'salad')]),
  P('lhe4-shahenshah-dahi-bhallay', 'Shahenshah Dahi Bhallay & Fruit Chaat', 'Lahore', 'Gulberg III', WL(563948), [
    I('Dahi bhallay', 'dahi_bhalla', S), I('Fruit chaat', 'fruit_chaat', S), I('Cream chaat', 'fruit_chaat', { ...S, servings: 1.3 })]),
  P('lhe4-baber-gol-gappay', 'Baber Gol Gappay', 'Lahore', 'Liberty Market', WL(563948), [
    I('Gol gappay (6)', 'gol_gappay', S), I('Dahi gol gappay', 'gol_gappay', { ...S, servings: 1.3 })], { check: true }),
  P('lhe4-robbiya-ice-cream', 'Robbiya Ice Cream', 'Lahore', 'Gulberg III', WL(183626), [
    I('Cold coffee (thick)', 'milkshake', R), I('Ice cream with brownie', 'sundae', R), I('Oreo shake', 'milkshake', R),
    I('Chocolate shake', 'milkshake', R)]),
  P('lhe4-fries-bar', 'Fries Bar', 'Lahore', 'Gulberg III', WL(563948), [
    I('Loaded chilli cheese fries', 'loaded_fries', R), I('Poutine', 'loaded_fries', R), I('Classic fries', 'fries', R)], { check: true }),
  P('lhe4-giramondo', 'Giramondo', 'Lahore', 'Gulberg III', WL(225884), [
    I('Breakfast platter', 'english_breakfast', R), I('Eggs Benedict', 'eggs_benedict', R), I('Asian bowl', 'teriyaki_chicken_rice', R),
    I('Steak', 'steak', R), I('Cappuccino', 'cappuccino', R)]),
  P('lhe4-tajine-ramada', 'Tajine Restaurant (Ramada Lahore)', 'Lahore', 'Gulberg II', WL(225884), [
    I('Chicken tagine', 'chicken_qorma', R), I('Breakfast buffet (plate)', 'english_breakfast', R), I('Hi-tea plate', 'club_sandwich', R),
    I('Lamb mandi', 'lamb_mandi', R)]),
  P('lhe4-lamessa-indigo', 'Lamessa (Indigo Heights)', 'Lahore', 'Gulberg III', WL(225884), [
    I('Hi-tea buffet: pizza slice', 'pizza_slice', R), I('Panini', 'panini', R), I('Chicken wings', 'wings', R),
    I('Breakfast buffet (plate)', 'english_breakfast', R), I('Mint margarita', 'mint_lemonade', R)]),
  P('lhe4-northlandz', 'Northlandz Bakery Cafe', 'Lahore', 'Gulberg III (Qaddafi Stadium)', WL(225884), [
    I('Croissant', 'croissant', R), I('Pastry', 'pastry', R), I('Cheesecake', 'cheesecake', R), I('Latte', 'latte', R),
    I('Club sandwich', 'club_sandwich', R)]),
  P('lhe4-tenerife-cafe', 'Tenerife Café', 'Lahore', 'Jail Road, Gulberg', WL(282228), [
    I('All-day hi-tea platter (per person)', 'club_sandwich', { ...R, servings: 1.5 }), I('Creamy chicken pasta', 'creamy_pasta', R),
    I('Beef burger', 'beef_burger', R), I('Chicken karahi', 'chicken_karahi', R), I('Cappuccino', 'cappuccino', R)]),
  P('lhe4-mashallah-paratha', 'Mashallah Paratha', 'Lahore', 'Jail Road (Qartaba Chowk)', WL(225884), [
    I('Chicken paratha', 'paratha_roll', S), I('Cheese chicken paratha', 'paratha_roll', { ...S, servings: 1.3 }),
    I('Anda paratha', 'anda_paratha', S), I('Chai', 'chai')]),
  P('lhe4-tattle-teahouse', 'Tattle Teahouse', 'Lahore', 'Main Boulevard Gulberg', WL(479432), [
    I('Original boba tea', 'bubble_tea', R), I('Iced latte', 'iced_latte', R), I('Matcha latte', 'matcha_latte', R)]),
  P('lhe4-papa-jees', "Papa-Jee's Fast Food", 'Lahore', 'Gulberg Road (Sherpao Bridge)', WL(479432), [
    I('Fried chicken piece', 'fried_chicken', R), I('Zinger burger', 'zinger_burger', R), I('Fries', 'fries', R), I('Wings', 'wings', R)]),
  P('lhe4-fri-chiks', 'Fri-Chiks', 'Lahore', 'Gulberg Main Market, Faisal Town', WL(479432), [
    I('Chicken tikka pizza (slice)', 'cheesy_pizza_slice', R), I('Hot wings', 'wings', R), I('Broast (quarter)', 'broast', R),
    I('Zinger burger', 'zinger_burger', R)]),
  P('lhe4-pret-brasserie', 'Pret Brasserie', 'Lahore', 'MM Alam Road', WL(197712), [
    I('European breakfast', 'english_breakfast', R), I('French toast', 'french_toast', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Steak', 'steak', R), I('Latte', 'latte', R)]),
  P('lhe4-hashery', 'Hashery Cafe & Grill', 'Lahore', 'MM Alam Road', WL(507604), [
    I('Shish tawook', 'shish_tawook', R), I('Fattoush', 'fattoush', R), I('Chicken shawarma', 'shawarma', R), I('Hummus', 'hummus', R),
    I('Mixed grill', 'mixed_grill', R)]),
  P('lhe4-sonora-community-cafe', 'Sonora Community Cafe', 'Lahore', 'Ghalib Road, Gulberg III', WL(239970), [
    I('Cappuccino', 'cappuccino', R), I('Iced latte', 'iced_latte', R), I('Croissant', 'croissant', R), I('Grilled sandwich', 'grilled_sandwich', R)], { check: true }),
  P('lhe4-tofu-chinese-thai', 'Tofu Chinese & Thai Food', 'Lahore', 'Ghalib Market, Gulberg III', WL(423088), [
    I('Szechwan Chicken Noodle', 'chow_mein', R), I('Thai Green Curry', 'thai_green_curry', R), I('Crunchy Sweet & Sour Chicken', 'manchurian', R),
    I('Egg fried rice', 'egg_fried_rice', R)]),
  P('lhe4-mala-pan-asian', 'Mala Pan Asian Cuisine', 'Lahore', 'College Road, Gulberg II', WL(423088), [
    I('Chilli chicken', 'chilli_chicken', R), I('Pad thai', 'pad_thai', R), I('Dumplings', 'dumplings', R), I('Ramen', 'ramen', R)], { check: true }),
  P('lhe4-manderin-chinese', 'Manderin Chinese Restaurant (since 1989)', 'Lahore', 'Gulberg Centre, Main Boulevard', WL(296314), [
    I('Chicken manchurian', 'manchurian', R), I('Chicken chow mein', 'chow_mein', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('lhe4-tree-lounge', 'Tree Lounge', 'Lahore', 'Liberty (WB Mall)', WL(465346), [
    I('Brownie with ice cream', 'sundae', R), I('Chicken pasta', 'creamy_pasta', R), I('Beef burger', 'beef_burger', R),
    I('Chilli chicken', 'chilli_chicken', R)]),
  P('lhe4-cafe-de-como', 'Cafe de Como', 'Lahore', 'Ghalib Road, Gulberg III (Como Museum)', WL(465346), [
    I('Beef chilli burger', 'beef_burger', R), I('Charred chicken', 'grilled_chicken_meal', R), I('Cappuccino', 'cappuccino', R)]),
  P('lhe4-carnival-buffet', 'The Carnival All Day Buffet', 'Lahore', 'MM Alam Road', WL(465346), [
    I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: biryani', 'chicken_biryani', R), I('Buffet: chicken tikka', 'chicken_tikka', R),
    I('Buffet: chow mein', 'chow_mein', R), I('Buffet: dessert', 'kheer', R)]),
  P('lhe4-ganache-cafe', 'Ganache Cafe', 'Lahore', 'Main Boulevard Gulberg (Mall 94)', WL(380830), [
    I('Triple chocolate cake', 'cake_slice', R), I('Breakfast plate', 'english_breakfast', R), I('Latte', 'latte', R)]),
  P('lhe4-baba-bakers', 'Baba Bakers & Sweets', 'Lahore', 'MM Alam Road (Primark Mall)', WL(352658), [
    I('Mithai', 'mithai', R), I('Fully loaded pizza (slice)', 'cheesy_pizza_slice', R), I('Chicken patties', 'patties', R),
    I('Cake slice', 'cake_slice', R)]),
  P('lhe4-pinch-of-spice', 'Pinch of Spice', 'Lahore', 'MM Alam Road', LOVIN, [
    I('HotPot (per person)', 'ramen', { ...R, servings: 1.3 }), I('Hi-tea: chicken tikka', 'chicken_tikka', R), I('Hi-tea: chow mein', 'chow_mein', R),
    I('Hi-tea: dessert', 'pastry', R)], { check: true }),
  P('lhe4-mastani', 'Mastani', 'Lahore', 'MM Alam Road', LOVIN, [
    I('Karak chai', 'karak_chai', R), I('Raj kachori', 'kachori', R), I('Bun kebab', 'bun_kebab', R), I('Zinger burger', 'zinger_burger', R),
    I('Pani puri', 'gol_gappay', R)], { check: true }),
  P('lhe4-aladdin-lounge', 'Aladdin Lounge', 'Lahore', 'MM Alam Road', LOVIN, [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken chow mein', 'chow_mein', R), I('Grilled chicken', 'grilled_chicken_meal', R)], { check: true }),
  P('lhe4-otus-rooftop', 'The Otus Rooftop', 'Lahore', 'Gulberg', LOVIN, [
    I('Dinner buffet: BBQ', 'chicken_tikka', R), I('Buffet: karahi', 'chicken_karahi', R), I('Buffet: pasta', 'creamy_pasta', R),
    I('Buffet: dessert', 'pastry', R)], { check: true }),

  // Cantt, Garden Town, Model Town, Faisal Town, Township, Wapda Town, Johar Town, Bahria Town, DHA
  P('lhe4-babu-fish-corner', 'Babu Fish Corner', 'Lahore', 'Saddar (Tufail Road)', WL(254056), [
    I('Fish fry (rahu, per 250 g)', 'fried_fish', S), I('Fish tandoori', 'grilled_fish', S), I('Fish tikka', 'fried_fish', S),
    I('Fish curry', 'fish_curry', S), I('Fried aloo ball / mirch', 'pakora', S)]),
  P('lhe4-khan-chappal-kebab', 'Khan Chappal Kebab Restaurant', 'Lahore', 'RA Bazar, Cantt', WL(563948), [
    I('Chapli kebab', 'chapli_kebab', S), I('Naan', 'naan', S), I('Raita', 'raita'), I('Kehwa', 'kehwa')]),
  P('lhe4-zaitoon-house', 'Zaitoon House of Shawarma and BBQ', 'Lahore', 'Tufail Road, Cantt', WL(563948), [
    I('Chicken shawarma', 'shawarma', R), I('Shawarma platter', 'doner_kebab', R), I('Chicken tikka', 'chicken_tikka', R)]),
  P('lhe4-taxali-gates-special', 'Taxali – The Gates Special', 'Lahore', 'Girja Chowk, Cantt', WL(563948), [
    I('Tawa piece', 'tawa_chicken', S), I('Kebab', 'seekh_kebab', S), I('Daal chawal', 'daal_masoor', S), I('Naan', 'naan', S)]),
  P('lhe4-baked-cantt', 'Baked', 'Lahore', 'PAF Market, Cantt', WL(352658), [
    I('Doughnut', 'donut', R), I('Turkish eggs', 'shakshuka', R), I('Korean burger', 'chicken_burger', R), I('Latte', 'latte', R)]),
  P('lhe4-khan-baba-tawa-piece', 'Khan Baba Tawa Piece', 'Lahore', 'Barkat Market, Garden Town', WL(563948), [
    I('Tawa piece', 'tawa_chicken', S), I('Black pepper chicken karahi', 'chicken_karahi', S), I('Naan', 'naan', S), I('Raita', 'raita')]),
  P('lhe4-pomys', 'Pomys', 'Lahore', 'Model Town (C Block)', WL(352658), [
    I('Ice cream (2 scoops)', 'ice_cream', R), I('Red velvet molten lava cake', 'lava_cake', R), I('Milkshake', 'milkshake', R)]),
  P('lhe4-luong-wah', 'Luong Wah Pan Asian', 'Lahore', 'Model Town (C Block)', WL(296314), [
    I('Chicken chow mein', 'chow_mein', R), I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Chicken corn soup', 'corn_soup', R)]),
  P('lhe4-ghosia-fish-corner', 'Ghosia Fish Corner', 'Lahore', 'Model Town', WL(254056), [
    I('Fried fish (per 250 g)', 'fried_fish', S), I('Grilled fish', 'grilled_fish', S)], { check: true }),
  P('lhe4-shahid-nihari', 'Shahid Nihari House', 'Lahore', 'Faisal Town', 'https://images.dawn.com/news/1173766', [
    I('Nihari', 'nihari', S), I('Kata-kat', 'kaleji', S), I('Chicken biryani', 'chicken_biryani', S), I('Achar gosht', 'mutton_qorma', S),
    I('Khameeri roti', 'naan', S)], { check: true }),
  P('lhe4-madni-muhammadi-nihari', 'Madni Muhammadi Nihari House', 'Lahore', 'Johar Town (near Shaukat Khanum)', 'https://images.dawn.com/news/1173766', [
    I('Nihari', 'nihari', S), I('Nalli nihari', 'nihari', { ...S, servings: 1.2 }), I('Khameeri roti', 'naan', S)], { check: true }),
  P('lhe4-sheikh-gee-samosay', 'Sheikh Gee Samosay Walay', 'Lahore', 'Township', WL(563948), [
    I('Aloo samosa', 'samosa', S), I('Qeema samosa', 'keema_samosa', S), I('Samosa chaat', 'samosa_chaat', S), I('Pakoray', 'pakora', S)]),
  P('lhe4-lanis-kitchen', "Lani's Kitchen Chinese Restaurant", 'Lahore', 'Wapda Town', WL(296314), [
    I('Chicken chilli dry', 'chilli_chicken', R), I('Chicken chow mein', 'chow_mein', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('lhe4-forks-n-knives', 'Forks N Knives Pizza Kitchen (Second Slice)', 'Lahore', 'Johar Town (Abdul Haque Road)', WL(338572), [
    I('Super King pizza (slice)', 'cheesy_pizza_slice', R), I('Kebab Stuffer pizza (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.2 }),
    I('Crown Crust pizza (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.2 }), I('FNK Platter', 'wings', R)]),
  P('lhe4-godfather-burgers', 'Godfather Burgers', 'Lahore', 'Johar Town (Civic Centre)', WL(479432), [
    I('Double beef patty burger', 'beef_burger', R), I('Pizza loaded fries', 'loaded_fries', R), I('Zinger burger', 'zinger_burger', R)]),
  P('lhe4-steamin', "Steamin' – Momo, Dumplings and Noodles", 'Lahore', 'Johar Town (R1 Block)', WL(183626), [
    I('Momos (6)', 'dumplings', R), I('Shoyu ramen', 'ramen', R), I('Chilli noodles', 'chow_mein', R)]),
  P('lhe4-caspian-sea', 'Caspian Sea', 'Lahore', 'Johar Town (Canal Road)', WL(507604), [
    I('Chicken karahi', 'chicken_karahi', R), I('Mixed BBQ platter', 'mixed_grill', R), I('Creamy chicken pasta', 'creamy_pasta', R),
    I('Beef burger', 'beef_burger', R)]),
  P('lhe4-mini-treats', 'Mini Treats', 'Lahore', 'Johar Town', WL(352658), [
    I('Cupcake', 'cupcake', R), I('Cake slice', 'cake_slice', R), I('Brownie', 'brownie', R), I('Cookie', 'chocolate_chip_cookie', R)]),
  P('lhe4-crumbs-the-bakers', 'Crumbs The Bakers', 'Lahore', 'Johar Town (B1 Block)', WL(352658), [
    I('Sourdough bread (slice)', 'bread_slice', { ...R, servings: 1.5 }), I('Croissant', 'croissant', R), I('Banana bread', 'banana_bread', R)]),
  P('lhe4-suleman-sweets', 'Suleman Sweets & Bakers', 'Lahore', 'Johar Town (R2 Block)', WL(437174), [
    I('Halwa puri', 'halwa_puri', S), I('Pathuray chanay', 'cholay', S), I('Mithai', 'mithai', S), I('Nankhatai', 'nankhatai', S),
    I('Biscuits', 'biscuits', S)]),
  P('lhe4-cake-feasta', 'Cake Feasta', 'Lahore', 'Johar Town (BOR Society)', WL(380830), [
    I('Cake slice', 'cake_slice', R), I('Cupcake', 'cupcake', R)], { check: true }),
  P('lhe4-arabian-delights', 'Arabian Delights', 'Lahore', 'Kasur Road (Fazlia Colony)', WL(352658), [
    I('Baklawa (2 pieces)', 'kunafa', { ...R, servings: 0.8 }), I('Kunafa', 'kunafa', R), I('Mithai', 'mithai', R)]),
  P('lhe4-spice-arena', 'Spice Arena', 'Lahore', 'Kasur Road (near Palm City)', WL(549862), [
    I('Chicken karahi', 'chicken_karahi', R), I('Mixed BBQ', 'mixed_grill', R), I('Chicken tikka', 'chicken_tikka', R), I('Naan', 'naan', R)]),
  P('lhe4-molu-fish', 'Afzal urf Molu Fish Restaurant', 'Lahore', 'Sanda', WL(254056), [
    I('Rahu fish fry (per 250 g)', 'fried_fish', S), I('Naan', 'naan', S), I('Chutney salad', 'salad')]),
  P('lhe4-karachi-fish-corner', 'Karachi Fish Corner', 'Lahore', 'Baghbanpura (GT Road)', WL(254056), [
    I('Pan-fried fish', 'fried_fish', S), I('Grilled fish', 'grilled_fish', S), I('Tawa fish', 'fried_fish', S), I('Boneless fish', 'fried_fish', S)]),
  P('lhe4-alaska-desserts', 'Alaska Desserts & Pastry Shop', 'Lahore', 'Qadri Colony', WL(437174), [
    I('Pastry', 'pastry', R), I('Cake slice', 'cake_slice', R), I('Ice cream', 'ice_cream', R)], { check: true }),
  P('lhe4-chai-station', 'Chai Station', 'Lahore', 'Yousuf Town (University of Lahore)', WL(282228), [
    I('Doodh patti chai', 'chai', R), I('Karak chai', 'karak_chai', R), I('Samosa', 'samosa', R), I('Club sandwich', 'club_sandwich', R)]),
  P('lhe4-butter-scoops', 'Butter Scoops', 'Lahore', 'PIA Housing Scheme', WL(183626), [
    I('Ice cream (2 scoops)', 'ice_cream', R), I('Sundae', 'sundae', R), I('Milkshake', 'milkshake', R)], { check: true }),
  P('lhe4-alkhas-zaitoon', 'Alkhas Foods (Zaitoon Shawarma and Burger)', 'Lahore', 'Lahore', WL(183626), [
    I('Chicken shawarma', 'shawarma', S), I('Zinger burger', 'zinger_burger', S), I('Fries', 'fries', S)], { check: true }),
  P('lhe4-burger-wala', 'Burger Wala', 'Lahore', 'Raiwind Road (Judicial Colony)', WL(563948), [
    I('Anday wala burger', 'anda_shami_burger', S), I('Chicken burger', 'chicken_burger', S)], { check: true }),
  P('lhe4-multani-gol-gappay', 'Multani Gol Gappy', 'Lahore', 'Lawrence Road (Jinnah Town)', WL(563948), [
    I('Gol gappay (6)', 'gol_gappay', S), I('Chana chaat', 'chana_chaat', S)], { check: true }),
  P('lhe4-sufi-halwa-puri', 'Sufi Halwa Puri & Samosa Kachori', 'Lahore', 'Kot Khawaja Saeed', WL(563948), [
    I('Halwa puri', 'halwa_puri', S), I('Kachori', 'kachori', S), I('Samosa', 'samosa', S), I('Lassi', 'sweet_lassi')], { check: true }),
  P('lhe4-padel-cafe', 'Padel Cafe', 'Lahore', 'Bedian Road (near PKLI)', WL(225884), [
    I('Grilled chicken', 'grilled_chicken_meal', R), I('Club sandwich', 'club_sandwich', R), I('Fresh juice', 'fresh_juice', R),
    I('Cappuccino', 'cappuccino', R)]),
  P('lhe4-kickstart-cafe', 'Kickstart Cafe', 'Lahore', 'DHA Phase 6 (CCA)', WL(282228), [
    I('Club sandwich', 'club_sandwich', R), I('Chicken pasta', 'creamy_pasta', R), I('Latte', 'latte', R), I('Brownie', 'brownie', R)]),
  P('lhe4-napoli-dha', 'Napoli', 'Lahore', 'DHA Phase 5 (CCA)', WL(338572), [
    I('Margherita pizza (slice)', 'pizza_slice', R), I('Penne arrabbiata', 'pasta_arrabbiata', R), I('Lasagna', 'lasagna', R),
    I('Chicken parmesan', 'chicken_parmesan', R)], { check: true }),
  P('lhe4-punjab-grill', 'Punjab Grill', 'Lahore', 'DHA Phase 1 (H Block)', WL(479432), [
    I('Bihari boti', 'behari_boti', R), I('Chicken kebab', 'seekh_kebab', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Chicken manchurian', 'manchurian', R), I('Naan', 'naan', R)]),
  P('lhe4-dessertery', 'The Dessertery', 'Lahore', 'DHA Phase 4 (GG)', WL(437174), [
    I('Cake slice', 'cake_slice', R), I('Cupcake', 'cupcake', R), I('Brownie', 'brownie', R)]),
  P('lhe4-opulence-bakery', 'Opulence Bakery', 'Lahore', 'DHA Phase 8 (Air Avenue)', WL(437174), [
    I('Cake slice', 'cake_slice', R), I('Cookie', 'chocolate_chip_cookie', R), I('Cupcake', 'cupcake', R)]),
  P('lhe4-redolence', 'Redolence by R & F', 'Lahore', 'DHA Phase 3 (X Block)', WL(380830), [
    I('Caramel fondant cake (slice)', 'cake_slice', R), I('Cupcake', 'cupcake', R)], { check: true }),
  P('lhe4-cake-monster', 'Cake Monster', 'Lahore', 'DHA Phase 1 (K Block)', WL(437174), [
    I('Custom cake slice', 'cake_slice', R), I('Cupcake', 'cupcake', R)], { check: true }),
  P('lhe4-gaia-japanese', 'Gaia Japanese Fusion', 'Lahore', 'DHA', LOVIN, [
    I('Sushi roll (8 pc)', 'sushi_roll', R), I('Miso soup', 'miso_soup', R), I('Teriyaki chicken', 'teriyaki_chicken_rice', R),
    I('Prawn tempura', 'prawn_tempura', R)], { check: true }),
  P('lhe4-timmys-bahria', "Timmy's", 'Lahore', 'Bahria Town (Shershah Commercial)', WL(183626), [
    I('Brown crust malai boti pizza (slice)', 'cheesy_pizza_slice', R), I('Arabian pizza (slice)', 'cheesy_pizza_slice', R),
    I('Zinger burger', 'zinger_burger', R), I('Fries', 'fries', R)]),
  P('lhe4-max-fast-food', 'Max Fast Food', 'Lahore', 'Bahria Town (Jasmine Block)', WL(183626), [
    I('Zinger burger', 'zinger_burger', R), I('Pizza slice', 'cheesy_pizza_slice', R), I('Broast (quarter)', 'broast', R), I('Fries', 'fries', R)], { check: true }),
  P('lhe4-bakisto', 'Bakisto – the cake company', 'Lahore', 'Bahria Town (Sector D)', WL(352658), [
    I('Chocolate fudge cake (slice)', 'cake_slice', R), I('Cupcake', 'cupcake', R)]),
  P('lhe4-nadeem-tikka', 'Nadeem Tikka', 'Lahore', 'Bahria Town', LOVIN, [
    I('Chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken karahi', 'chicken_karahi', S), I('Naan', 'naan', S),
    I('Zinger burger', 'zinger_burger', R)], { check: true }),
  P('lhe4-dars-delighto', "Dar's Delighto", 'Lahore', 'Johar Town, Bahria Town', LOVIN, [
    I('Chicken karahi', 'chicken_karahi', R), I('Mutton karahi', 'mutton_karahi', R), I('Chicken tikka', 'chicken_tikka', R),
    I('Chicken chow mein', 'chow_mein', R), I('Kabuli pulao', 'kabuli_pulao', R)], { check: true }),
  P('lhe4-the-clove', 'The Clove', 'Lahore', 'Bahria Town', LOVIN, [
    I('Grilled chicken', 'grilled_chicken_meal', R), I('Chicken karahi', 'chicken_karahi', R), I('Thai green curry', 'thai_green_curry', R)], { check: true }),
  P('lhe4-chhintalia', 'Chhintalia', 'Lahore', 'Johar Town', LOVIN, [
    I('Beef burger', 'beef_burger', R), I('Chicken karahi', 'chicken_karahi', R), I('Creamy chicken pasta', 'creamy_pasta', R),
    I('Chilli chicken', 'chilli_chicken', R)], { check: true }),

  // Fortress Stadium, Mall Road hotels, Qaddafi Stadium, Garden Town
  P('lhe4-eedon', 'Eedon', 'Lahore', 'Fortress Stadium', LOVIN, [
    I('Mixed BBQ', 'mixed_grill', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Hummus', 'hummus', R)], { check: true }),
  P('lhe4-habibi', 'Habibi Restaurant', 'Lahore', 'Fortress Stadium', LOVIN, [
    I('Kabuli pulao', 'kabuli_pulao', R), I('Chicken handi', 'chicken_handi', R), I('Chapli kebab', 'chapli_kebab', R), I('Naan', 'naan', R)], { check: true }),
  P('lhe4-gujis-steakhouse', "Guji's Steakhouse", 'Lahore', 'Fortress Stadium', LOVIN, [
    I('Steak', 'steak', R), I('Beef burger', 'beef_burger', R), I('Mashed potatoes', 'mashed_potatoes', R), I('Creamy pasta', 'creamy_pasta', R)], { check: true }),
  P('lhe4-covo-pc', 'Covo (Pearl Continental)', 'Lahore', 'Mall Road', LOVIN, [
    I('Pizza (slice)', 'pizza_slice', R), I('Risotto', 'risotto', R), I('Lasagna', 'lasagna', R), I('Tiramisu', 'tiramisu', R)], { check: true }),
  P('lhe4-lakhnavi-avari', 'The Lakhnavi (Avari Lahore)', 'Lahore', 'Mall Road', LOVIN, [
    I('Mutton qorma', 'mutton_qorma', R), I('Gola kebab', 'gola_kebab', R), I('Dampukht', 'dampukht', R), I('Sheermal', 'sheermal', R),
    I('Mutton biryani', 'mutton_biryani', R)], { check: true }),
  P('lhe4-koyla', 'Koyla', 'Lahore', 'Mall Road', LOVIN, [
    I('Mixed BBQ', 'mixed_grill', R), I('Chicken tikka', 'chicken_tikka', R), I('Mutton karahi', 'mutton_karahi', R), I('Naan', 'naan', R)], { check: true }),
  P('lhe4-nadeems-buffet', "Nadeem's Buffet", 'Lahore', 'Qaddafi Stadium', 'https://www.lamudi.pk/blog/8-best-buffets-in-lahore-prices-timings-more-2023/', [
    I('Buffet: chicken karahi', 'chicken_karahi', R), I('Buffet: BBQ tikka', 'chicken_tikka', R), I('Buffet: fried fish', 'fried_fish', R),
    I('Buffet: biryani', 'chicken_biryani', R), I('Buffet: chow mein', 'chow_mein', R)], { check: true }),
  P('lhe4-mattam-makkah', 'Mattam Makkah Restaurant', 'Lahore', 'Qaddafi Stadium', LOVIN, [
    I('Chicken mandi', 'chicken_mandi', R), I('Chicken karahi', 'chicken_karahi', R), I('Mixed grill', 'mixed_grill', R)], { check: true }),
  P('lhe4-al-nafoura', 'Al Nafoura Restaurant', 'Lahore', 'Garden Town / Johar Town', LOVIN, [
    I('Shish tawook', 'shish_tawook', R), I('Hummus', 'hummus', R), I('Chicken shawarma', 'shawarma', R), I('Cheese lava burger', 'beef_burger', R)], { check: true }),
];
