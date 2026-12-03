// Islamabad and Rawalpindi places, batch 4. Researched 3 Dec 2026 from Wanderlog place and list pages (open/closed
// status read from each page; places marked closed were left out) and the Wanderlog Rawalpindi geo page, foodpanda.pk
// restaurant pages (address and menu as listed), Dawn and Images (Dawn), The News (TNS) and BlogPakistan.
// Menu items are the dishes those pages name, filled out with the place's core menu where pages name few.
// Each item is a QK estimate from the closest dish model unless it has `official` values. Places marked `check` were
// weakly sourced (old press article, blog-only or hidden listing) or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const FP = (path) => `https://www.foodpanda.pk/restaurant/${path}`;
const CHECK = { check: true };
const DAWN_ANDAAZ = 'https://images.dawn.com/news/1174937';
const DAWN_TOMMASINI = 'https://images.dawn.com/news/1192882';
const DAWN_KOH = 'https://images.dawn.com/news/1193389';
const TNS_WINTER = 'https://www.thenews.com.pk/tns/detail/576104-the-ultimate-guide-to-winter-eats-in-islamabad';
const BP_HALWA_PURI = 'https://blogpakistan.pk/halwa-puri-in-islamabad';
const BP_RESTAURANTS = 'https://blogpakistan.pk/restaurants-in-islamabad/';

export const ISB4_PLACES = [
  // ---------- Islamabad: famous names missing from earlier batches ----------
  P('isb4-andaaz', 'Andaaz', 'Islamabad', 'Saidpur Village, F-6', DAWN_ANDAAZ, [
    I('Cheese chicken kebab', 'reshmi_kebab', R), I('Tandoori jheengay (prawns)', 'grilled_fish', R),
    I('Jheenga karahi', 'chicken_karahi', R), I('Daal makhni', 'daal_makhani', R), I('Naan', 'naan', R),
    I('Gulab jaman', 'gulab_jamun')], CHECK),
  P('isb4-table-talk', 'Table Talk', 'Islamabad', 'Shop 3, Kohsar Market, F-6/3', W(2674165), [
    I('Thali: qeema', 'qeema', R), I('Thali: aloo bhujia', 'aloo_sabzi', R), I('Thali: channay', 'cholay', R),
    I('Puri / paratha', 'paratha', R), I('English breakfast', 'english_breakfast', R), I('Coffee', 'cappuccino')]),
  P('isb4-nukar-pe-tukar', 'Nukar Pe Tukar', 'Islamabad', 'F-7 Markaz', TNS_WINTER, [
    I('Karak chai', 'karak_chai'), I('Aloo paratha', 'aloo_paratha', R), I('Samosa', 'samosa', S),
    I('Pakoray', 'pakora', S), I('Gulab jamun', 'gulab_jamun'), I('Jalebi', 'jalebi')], CHECK),
  P('isb4-steaks-by-cfu', 'Steaks by CFU', 'Islamabad', 'F-7', TNS_WINTER, [
    I('Beef steak', 'steak', R), I('Truffle potatoes', 'fries', R), I('Creamed spinach', 'palak_paneer', R),
    I('Mushrooms (side)', 'mix_sabzi', R)], CHECK),
  P('isb4-pasticceria-tommasini', 'Pasticceria Tommasini', 'Islamabad', 'F-7 Markaz', DAWN_TOMMASINI, [
    I('Melanzane parmigiana', 'lasagna', R), I('Margherita pizza (slice)', 'pizza_slice', R),
    I('Tagliata di carne', 'steak', R), I('Tiramisu', 'tiramisu'), I('Hazelnut mousse', 'cheesecake'),
    I('Espresso', 'espresso')], CHECK),
  P('isb4-koh-movenpick', 'Koh (Mövenpick Hotel)', 'Islamabad', 'Mövenpick Hotel, Club Rd', DAWN_KOH, [
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Sushi roll', 'sushi_roll', R), I('Korean wings', 'wings', R),
    I('Lamb ouzi', 'lamb_mandi', R), I('Kabsa', 'chicken_kabsa', R), I('Pakistani BBQ', 'chicken_tikka', R)], CHECK),
  P('isb4-fuoco', 'Fuoco', 'Islamabad', '1 Agha Khan Rd, F-6 Markaz', W(2925895), [
    I('Wagyu steak', 'steak', R), I('Pastrami pizza (slice)', 'cheesy_pizza_slice', R),
    I('Creamy pasta', 'creamy_pasta', R), I('Risotto', 'risotto', R), I('Tiramisu', 'tiramisu')]),
  P('isb4-nadia-marriott', 'Nadia (Marriott)', 'Islamabad', 'Marriott Hotel, Agha Khan Rd, F-5/1', W(10700586), [
    I('Breakfast buffet: omelette', 'omelette', R), I('Halwa puri', 'halwa_puri', S), I('Croissant', 'croissant'),
    I('Pancakes', 'pancakes', R), I('Fresh juice', 'fresh_juice')]),
  P('isb4-bonsai', 'Bonsai Pan Asian Kitchen by Tandoori', 'Islamabad', 'Khursheed Market, F-10/1', W(10158022), [
    I('Sushi roll', 'sushi_roll', R), I('Ramen', 'ramen', R), I('Dumplings', 'dumplings', R),
    I('Chilli chicken', 'chilli_chicken', R), I('Egg fried rice', 'egg_fried_rice', R)]),
  P('isb4-saddle-room', 'Saddle Room (Islamabad Club)', 'Islamabad', 'Islamabad Club, Murree Rd, Shakar Parian', W(11575351), [
    I('Chinese: chow mein', 'chow_mein', R), I('Chilli chicken', 'chilli_chicken', R),
    I('Thai: teriyaki-style chicken rice', 'teriyaki_chicken_rice', R), I('Hot & sour soup', 'hot_sour_soup', R)]),
  P('isb4-albaik', 'Albaik Pakistan', 'Islamabad', 'Lower Ground, Phantom Plaza, I-8 Markaz', W(10233566), [
    I('Fried chicken (4 pcs)', 'broast', { ...R, servings: 1.3 }), I('Chicken nuggets', 'nuggets', R),
    I('Fries', 'fries', R), I('Garlic sauce bun / chicken burger', 'chicken_burger', R)]),
  P('isb4-coffee-planet-airport', 'Coffee Planet (Islamabad Airport)', 'Islamabad', 'Islamabad International Airport', W(10350590), [
    I('Cappuccino', 'cappuccino'), I('Latte', 'latte'), I('Americano', 'americano'), I('Croissant', 'croissant'),
    I('Club sandwich', 'club_sandwich', R)]),
  P('isb4-fresco-sweets', 'Fresco Sweets', 'Islamabad', 'Hill View Plaza, Jinnah Ave, G-7/3 Blue Area (also F-10, PWD, DHA)', W(9648959), [
    I('Mithai (assorted)', 'mithai'), I('Gulab jamun', 'gulab_jamun'), I('Kulfi falooda', 'falooda'),
    I('Samosa', 'samosa', S), I('Cake rusk', 'cake_rusk')]),
  P('isb4-heatbox-pizza', 'HeatBox Pizza', 'Islamabad', 'Ground Floor, Vista, I-8 Markaz', W(15909633), [
    I('Diamond Crust pizza (slice)', 'cheesy_pizza_slice', R), I('Pizza (slice)', 'pizza_slice', R),
    I('Wings', 'wings', R), I('Fries', 'fries', R)]),
  P('isb4-marble-stone', 'Marble Stone Ice Creamery', 'Islamabad', 'College Rd, F-7/2', W(3731329), [
    I('Ice cream (2 scoops, cone)', 'ice_cream'), I('Sundae', 'sundae'), I('Brownie', 'brownie'),
    I('Milkshake', 'milkshake')]),
  P('isb4-dj-cafe', 'DJ Cafe and Restaurant', 'Islamabad', 'Plot 5B, F-6 Super Market', W(8671412), [
    I('Club sandwich', 'club_sandwich', R), I('Chicken burger', 'chicken_burger', R), I('Fries', 'fries', R),
    I('Cappuccino', 'cappuccino'), I('Milkshake', 'milkshake')]),
  P('isb4-dahlia', 'Dahlia (Nursery + Cafe)', 'Islamabad', '1 Agha Khan Rd, F-6/3', W(10117073), [
    I('Button mushroom starter', 'mix_sabzi', R), I('Creamy pasta', 'creamy_pasta', R),
    I('Club sandwich', 'club_sandwich', R), I('Latte', 'latte'), I('Cake slice', 'cake_slice')]),
  P('isb4-topnotch', 'TopNotch Cafe & Restaurant', 'Islamabad', 'Rooftop, F-7 Markaz', W(16066639), [
    I('Beef burger', 'beef_burger', R), I('Steak', 'steak', R), I('Creamy pasta', 'creamy_pasta', R),
    I('Fries', 'fries', R), I('Mint margarita / juice', 'fresh_juice')]),
  P('isb4-kurtos', '#Kurtos', 'Islamabad', 'Mosaic District, I-8 Markaz', W(16779352), [
    I('Chimney cake, cinnamon sugar', 'pastry'), I('Chimney cake with Nutella & ice cream', 'crepe'),
    I('Breakfast: eggs', 'omelette', R), I('Sandwich', 'grilled_sandwich', R), I('Coffee', 'cappuccino')]),
  P('isb4-polka-dots', 'Polka Dots Cakes and Desserts', 'Islamabad', 'Street 24, F-8/2', W(20384035), [
    I('Custom cake (slice)', 'cake_slice'), I('Cupcake', 'cupcake'), I('Brownie', 'brownie'),
    I('Cheesecake', 'cheesecake')]),
  P('isb4-cups-and-cakes', 'Cups and Cakes', 'Islamabad', 'St 39, I-8/2 (home bakery, order ahead)', W(11141210), [
    I('Cake (slice)', 'cake_slice'), I('Cupcake', 'cupcake'), I('Brownie', 'brownie')]),
  P('isb4-pepes-piri-piri', "Pepe's Piri Piri", 'Islamabad', 'Food court, Centaurus Mall, F-8/4', W(15834939), [
    I('Chicken espetada with rice', 'peri_peri_chicken', { ...R, servings: 1.3 }), I('Peri bites', 'nuggets', R),
    I('Chicken wrap', 'chicken_wrap', R), I('Peri fries', 'fries', R)]),
  P('isb4-bait-al-mandi', 'Bait al Mandi (بیت المندی)', 'Islamabad', 'Block C, PWD', W(3064071), [
    I('Mutton mandi', 'lamb_mandi', { ...R, servings: 1.3 }), I('Chicken mandi', 'chicken_mandi', R),
    I('Salad', 'salad'), I('Kehwa', 'kehwa')]),
  P('isb4-enchanto', 'Enchanto Restaurant', 'Islamabad', 'Plot 8 Street 3, Sector C, DHA Phase 1', W(7939241), [
    I('Shinwari karahi', 'mutton_karahi', R), I('BBQ: chicken tikka', 'chicken_tikka', R),
    I('Seekh kebab', 'seekh_kebab', R), I('Naan', 'naan', R), I('Tea', 'chai'), I('Pastry', 'pastry')]),
  P('isb4-salar-baba', 'Salar Baba Restaurant', 'Islamabad', 'Plaza D, Iqbal Boulevard, Sector D, DHA Phase 2', W(3731297), [
    I('Crispy burger with hash brown', 'zinger_burger', R), I('Fries', 'fries', R), I('Beef burger', 'beef_burger', R)]),
  P('isb4-chitalian-pizza', 'Chitalian Pizza', 'Islamabad', 'Block D, Naval Anchorage', W(3625524), [
    I("'Spicy Italian' pizza (slice)", 'pizza_slice', R), I("'Veggie Delight' pizza (slice)", 'pizza_slice', R),
    I('Wings', 'wings', R), I('Fries', 'fries', R)]),
  P('isb4-engineer-cafe', 'Engineer Cafe', 'Islamabad', 'Hostel City, Meherban Colony', W(10838294), [
    I('Tea', 'chai'), I('Malai wala paratha', 'paratha', S), I('Omelette', 'omelette', R), I('Anda fry', 'anda_fry', R)]),
  P('isb4-noor-bannu-beef-pulao', 'Noor Bannu Beef Pulao', 'Islamabad', 'GT Rd (Islamabad Highway side)', W(8052895), [
    I('Beef pulao', 'beef_pulao', { ...R, servings: 1.2 }), I('Raita', 'raita'), I('Salad', 'salad'),
    I('Tea', 'chai')], CHECK),
  P('isb4-tgb', 'TGB (The Great Burger)', 'Islamabad', 'Shop 11, Khyber St 4, G-15 Markaz', W(10884026), [
    I('Chicken grilled burger', 'chicken_burger', R), I('Beef smash burger', 'beef_burger', R),
    I('Fries', 'fries', R), I('Chow mein', 'chow_mein', R)]),
  P('isb4-quetta-khan-kakkar', 'Quetta Khan Kakkar Tea Cafe', 'Islamabad', 'Akbar Arcade, Business Square, Gulberg Greens Block A', W(16235047), [
    I('Chicken qorma', 'chicken_qorma', R), I('Roti', 'tandoori_roti', R), I('Aloo wala paratha', 'aloo_paratha', R),
    I('Quetta chai', 'karak_chai')]),
  P('isb4-hapi-chinese', 'HaPi Chinese Cuisine', 'Islamabad', 'Liberty Square Plaza, F-11 Markaz', W(10728476), [
    I('Chicken corn soup', 'corn_soup', R), I('Chicken manchurian', 'manchurian', R),
    I('Egg fried rice', 'egg_fried_rice', R), I('Chicken chow mein', 'chow_mein', R)]),
  P('isb4-hangout-cafe-dha', 'Hangout Cafe', 'Islamabad', 'Sector H, DHA Phase 2', W(10795917), [
    I('Sweet & sour prawns', 'prawn_tempura', R), I('Cajun shrimp pasta', 'creamy_pasta', R),
    I('Coffee', 'cappuccino')], CHECK),
  P('isb4-siddique-samosa-g15', 'Siddique Samosa and Refreshment Center', 'Islamabad', 'G-15 Markaz', BP_HALWA_PURI, [
    I('Halwa puri', 'halwa_puri', S), I('Chanay', 'cholay', S), I('Samosa', 'samosa', S), I('Chai', 'chai')], CHECK),
  P('isb4-vibe-and-dine', 'Vibe & Dine', 'Islamabad', 'Gulberg Greens Block B', BP_RESTAURANTS, [
    I('Pizza (slice)', 'pizza_slice', R), I('Burger', 'beef_burger', R), I('Pasta', 'creamy_pasta', R),
    I('Club sandwich', 'club_sandwich', R)], CHECK),

  P('isb4-presto-dha2', 'Presto Steakhouse & Cafe', 'Islamabad', '9-A Central Park, Sector E, DHA Phase 2', W(11637737), [
    I('Shakshuka', 'scrambled_eggs', R), I('Steak', 'steak', R), I('Chicken panini', 'panini', R), I('Coffee', 'cappuccino'),
    I('Fresh juice', 'fresh_juice')]),

  P('isb4-pakistan-restaurant-golra', 'Pakistan Restaurant', 'Islamabad', 'Golra More, Peshawar Rd, H-13', W(20537877), [
    I('Chana', 'cholay', S), I('Paratha', 'paratha', S), I('Eggs', 'anda_fry', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Roti', 'tandoori_roti', R), I('Tea', 'chai')]),
  P('isb4-chick-fillet-golra', 'Chick Fillet (Golra Mor)', 'Islamabad', 'Jahangir Multiplex, H-13', W(20568990), [
    I('Chicken burger', 'chicken_burger', R), I('Grilled chicken', 'grilled_chicken_meal', R),
    I('Fried rice', 'egg_fried_rice', R), I('Loaded fries', 'loaded_fries', R)]),
  P('isb4-cafe-usman', 'Cafe Usman (Flavours of Karachi)', 'Islamabad', '342-L, Block A, Police Foundation', W(20607843), [
    I('BBQ: chicken tikka', 'chicken_tikka', R), I('Fish', 'fried_fish', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Mutton namkeen dumpukht', 'dampukht', R), I('Paratha', 'paratha', R)]),
  P('isb4-quetta-chinar-gulberg', 'Quetta Chinar Restaurant', 'Islamabad', 'Premium Square, Gulberg Greens Block B', W(20673580), [
    I('Paratha', 'paratha', S), I('Omelette', 'omelette', R), I('Channay', 'cholay', R), I('Chicken karahi', 'chicken_karahi', R),
    I('Karak chai', 'karak_chai')]),
  P('isb4-fig-and-olive', 'Fig & Olive Restaurant', 'Islamabad', 'One Piccadilly, Business Square, Gulberg Greens', W(19680389), [
    I('Hummus', 'hummus', R), I('Greek salad', 'greek_salad', R), I('Shish tawook', 'shish_tawook', R),
    I('Creamy pasta', 'creamy_pasta', R), I('Steak', 'steak', R)], CHECK),
  P('isb4-marios-pizza-ghauri', "Mario's Pizza & Grill", 'Islamabad', 'Mian Plaza, Ghauri Town Phase 4-A', W(13968667), [
    I('Malai boti pizza (slice)', 'cheesy_pizza_slice', R), I('Pizza (slice)', 'pizza_slice', R), I('Wings', 'wings', R),
    I('Fries', 'fries', R)]),

  // ---------- Islamabad: local desi layer (foodpanda menus) ----------
  P('isb4-brothers-afghani-nan', 'Brothers Afghani Nan Center & Melma Dost Chapli Kabab', 'Islamabad', 'Irfan Mansion, Shop 16, F-10 Markaz',
    FP('ocbm/brothers-afghani-nan-center-and-melma-dost-chapli-kabab'), [
      I('Chapli kabab', 'chapli_kebab', S), I('Afghani naan', 'naan', { ...R, servings: 1.3 }), I('Afghani roghni naan', 'roghni_naan', R),
      I('Afghani paratha', 'paratha', R), I('Raita', 'raita')]),
  P('isb4-peshawari-soan-garden', 'Peshawari Restaurant', 'Islamabad', 'Block B, Soan Garden', FP('pxet/peshawari-restaurant-pxet'), [
    I('Special chicken karahi', 'chicken_karahi', R), I('Chicken white karahi', 'white_karahi', R),
    I('Balochi sajji', 'sajji', R), I('Grilled chargha', 'chargha', R), I('Chapli kabab', 'chapli_kebab', S),
    I('Daal maash', 'daal_mash', R)]),
  P('isb4-special-lahori-nashta-g13', 'Special Lahori Nashta Centre', 'Islamabad', 'Basement, Madina Arcade, G-13/1', FP('p65h/special-lahori-nashta-centre-p65h'), [
    I('Halwa puri', 'halwa_puri', S), I('Lahori chanay', 'cholay', S), I('Aloo bhujia', 'aloo_sabzi', R),
    I('Chicken haleem', 'haleem', R), I('Desi paratha', 'paratha', S), I('Gur wali chai', 'chai')]),
  P('isb4-lahori-nashta-g9', 'Lahori Nashta Center (G-9)', 'Islamabad', 'Street 55, G-9/4', FP('ynq0/lahori-nashta-center-g-9'), [
    I('Lahori chanay', 'cholay', S), I('Kulcha', 'kulcha', R), I('Sada paratha', 'paratha', S),
    I('Omelette', 'omelette', R), I('Lassi', 'sweet_lassi'), I('Chai', 'chai')]),
  P('isb4-taus-desi', "Tau's Desi", 'Islamabad', '16 LG, Beverly Centre, Blue Area', FP('r8ce/taus-desi-beverly-centre'), [
    I('Halwa puri platter', 'halwa_puri', S), I('Chicken tikka', 'chicken_tikka', R), I('Malai boti', 'malai_boti', R),
    I('Reshmi kabab', 'reshmi_kebab', R), I('Aloo paratha', 'aloo_paratha', R), I('Zeera raita', 'raita')]),
  P('isb4-jhal-chakian-daal', 'Jhal Chakian ki Mashoor Daal', 'Islamabad', 'G-11', FP('qlj4/jhal-chakian-ki-mashoor-daal-g11-qlj4'), [
    I('Desi ghee daal', 'daal_mash', S), I('Halwa puri nashta', 'halwa_puri', S), I('Special chanay', 'cholay', R),
    I('Chicken white karahi', 'white_karahi', R), I('Sarson ka saag', 'mix_sabzi', S), I('Tandoori paratha', 'paratha', R)]),
  P('isb4-hn-foods', 'HN Foods', 'Islamabad', 'Plot 18, F-6 Markaz', FP('ppyc/hn-foods-islamabad'), [
    I('Paye', 'paye', S), I('Beef nihari', 'nihari', S), I('Beef kaleji', 'kaleji', R),
    I('Halwa puri nashta', 'halwa_puri', S), I('Afghani rosh (bakra)', 'mutton_rosh', R), I('Shinwari mutton karahi', 'mutton_karahi', R)]),
  P('isb4-peshawar-shinwari-f10', 'Peshawar Shinwari Restaurant', 'Islamabad', 'F-10 Markaz', FP('oq69/peshawar-shinwari-restaurant-oq69'), [
    I('Chicken sajji', 'sajji', R), I('Kabuli pulao', 'kabuli_pulao', R), I('Dumba namkeen karahi', 'mutton_karahi', R),
    I('Peshawari chapli kabab', 'chapli_kebab', S), I('Dum pukht', 'dampukht', R), I('Rosh', 'mutton_rosh', R)]),
  P('isb4-lahori-chaska-e11', 'Lahori Chaska Ziaqa Restaurant & Biryani Center', 'Islamabad', 'Plaza 15, E-11/3 Markaz',
    FP('p6sb/lahori-chaska-ziaqa-restaurant-and-biryani-center'), [
      I('Beef nihari', 'nihari', S), I('Lahori chanay', 'cholay', S), I('Dahi bhallay', 'dahi_bhalla'),
      I('Chana chaat', 'chana_chaat'), I('Anda shami burger', 'anda_shami_burger', S), I('Chicken roll paratha', 'paratha_roll', S)]),
  P('isb4-new-dalan-i10', 'New Dalan Restaurant', 'Islamabad', 'Shop 9-10, I-10 Markaz', FP('mag4/new-dalan-restaurant-mag4'), [
    I('Chicken haleem', 'haleem', R), I('Shahi daal mash', 'daal_mash', R), I('Chicken biryani', 'chicken_biryani', R),
    I('Chicken pulao', 'chicken_pulao', R), I('Chicken karahi', 'chicken_karahi', R), I('Naan', 'naan', R)]),

  // ---------- Rawalpindi (incl. Bahria Town, Saddar, Satellite Town, Kartarpura) ----------
  P('isb4-quetta-commercial', 'Quetta Commercial Cafe', 'Rawalpindi', 'B-Block, Satellite Town', W(13143882), [
    I('Channa', 'cholay', R), I('Paratha', 'paratha', S), I('Omelette', 'omelette', R), I('Quetta chai', 'karak_chai')]),
  P('isb4-tai-pan', 'Tai-Pan', 'Rawalpindi', 'Cantt / Saddar (H3Q4+GM7)', W(14224659), [
    I('Chicken corn soup', 'corn_soup', R), I('Chicken chow mein', 'chow_mein', R), I('Chicken manchurian', 'manchurian', R),
    I('Egg fried rice', 'egg_fried_rice', R), I('Chilli chicken', 'chilli_chicken', R)]),
  P('isb4-international-burger', 'International Burger', 'Rawalpindi', 'Saddar', W(3203676), [
    I('Egg shami burger', 'anda_shami_burger', S), I('Shami burger', 'bun_kebab', S), I('Fries', 'fries', S)]),
  P('isb4-rahnuma-foods', 'Rahnuma Foods', 'Rawalpindi', 'Peerwadhai Mor, Koh e Noor Colony', W(3308640), [
    I('Aloo paratha', 'aloo_paratha', S), I('Bihari boti', 'chicken_boti', R), I('Lahori chanay', 'cholay', S),
    I('Qeema', 'qeema', R), I('Chai', 'chai')]),
  P('isb4-pizzeria-360', 'Pizzeria 360 Original', 'Rawalpindi', 'Main Harley Rd, Harley Street', W(3357690), [
    I('Pizza (slice)', 'pizza_slice', R), I('Chicken wings', 'wings', R), I('Fries', 'fries', R)]),
  P('isb4-bread-n-butter', "Bread 'n' Butter Bakers", 'Rawalpindi', 'Shafi Plaza, Bank Rd, Saddar', W(7952083), [
    I('Black forest cake (slice)', 'cake_slice'), I('Pastry', 'pastry'), I('Chicken panini', 'panini', R),
    I('Chicken patties', 'patties'), I('Bread slice', 'bread_slice')]),
  P('isb4-aq-bakers', 'AQ Bakers', 'Rawalpindi', 'Ghaznavi Rd, Bagh Sardaran (near Raja Bazar)', W(7952086), [
    I('Cake (slice)', 'cake_slice'), I('Pizza (slice)', 'pizza_slice', R), I('Milky bread (slice)', 'bread_slice'),
    I('Patties', 'patties'), I('Cream roll', 'cream_roll')]),
  P('isb4-data-kabana', 'Data Kabana', 'Rawalpindi', 'Cirose Cinema, Haider Rd, Saddar', W(10831383), [
    I('Kebab karahi', 'chicken_karahi', R), I('DK pulao', 'chicken_pulao', { ...R, servings: 1.2 }),
    I('Seekh kebab', 'seekh_kebab', R), I('Naan', 'naan', R)]),
  P('isb4-mustafa-darul-mahi', 'Mustafa Darul Mahi Fry Fish & BBQ Fish', 'Rawalpindi', 'Hathi Chowk Rd, Saddar', W(10795922), [
    I('Fried fish', 'fried_fish', S), I('Grilled / BBQ fish', 'grilled_fish', R), I('Fried chicken', 'fried_chicken', S),
    I('Raita', 'raita')]),
  P('isb4-wow-take-away', 'Wow Take Away', 'Rawalpindi', 'Peshawar Rd, Chour Harpal', W(3661776), [
    I('Smash burger with coleslaw', 'beef_burger', R), I('Zinger burger', 'zinger_burger', R),
    I('Crispy leg pieces (broast)', 'broast', R), I('Fries', 'fries', R)]),
  P('isb4-peshawari-chapli-qa-colony', 'Peshawari Chapli Kabab', 'Rawalpindi', 'Quaid e Azam Colony', W(10188256), [
    I('Lamb chapli kabab', 'chapli_kebab', S), I('Naan', 'naan', R), I('Raita', 'raita')]),
  P('isb4-aairas-kitchen', "Aaira's Kitchen & Meals", 'Rawalpindi', 'Madina Colony, Misrial Rd', FP('d10v/aairas-kitchen-and-meals'), [
    I('Chicken pulao', 'chicken_pulao', R), I('Bong paye', 'paye', S), I('Beef nihari', 'nihari', S),
    I('Chicken karahi', 'chicken_karahi', R), I('Shami kabab', 'shami_kebab', R), I('Kari pakora', 'kadhi_pakora', R)]),
  P('isb4-desi-khaney', 'Desi Khaney', 'Rawalpindi', 'Block F, New Katarian, Satellite Town', FP('fc1i/desi-khaney-fc1i'), [
    I('Chawal channay', 'cholay', S), I('Beef nihari', 'nihari', S), I('Beef paye', 'paye', S),
    I('Chicken haleem', 'haleem', R), I('Special chicken karahi', 'chicken_karahi', R), I('Beef seekh kabab', 'seekh_kebab', R)]),
  P('isb4-mr-cuisine', 'Mr. Cuisine', 'Rawalpindi', 'Safari Homes, Phase 8, Bahria Town', FP('t5ae/mr-cuisine'), [
    I('Chicken karahi', 'chicken_karahi', R), I('Chicken handi', 'chicken_handi', R), I('Chicken haleem', 'haleem', R),
    I('Daal mash fry', 'daal_mash', R), I('Palak paneer', 'palak_paneer', R), I('Aloo tawa paratha', 'aloo_paratha', R)]),
  P('isb4-tasty-foods-saddar', 'Tasty Foods Saddar', 'Rawalpindi', 'Ghagar Plaza, Hospital Rd, Saddar', FP('s1uw/tasty-foods-saddar'), [
    I('Chicken pulao kabab', 'chicken_pulao', { ...S, servings: 1.2 }), I('Kulfi falooda', 'falooda'), I('Rabri falooda', 'falooda'),
    I('Kheer', 'kheer'), I('Chicken roast', 'roast_chicken', R)]),
  P('isb4-kk-foods', 'KK Foods', 'Rawalpindi', 'Rafi Block, Bahria Town Phase 8', FP('y2ti/kk-foods-y2ti'), [
    I('Chicken seekh kabab karahi', 'chicken_karahi', R), I('Beef haleem', 'haleem', R), I('Fried qeema', 'qeema', R),
    I('Daal mash', 'daal_mash', R), I('Anda channay', 'cholay', S), I('French toast', 'french_toast', R)]),
  P('isb4-basti-bahria', 'BASTI (Bahria Town)', 'Rawalpindi', 'Gaye Chowk, opposite Civic Center, Bahria Town Phase 3', FP('og90/basti-bahria-town'), [
    I('Kabuli pulao', 'kabuli_pulao', R), I('Sulemani dumba karahi', 'mutton_karahi', R), I('Dumpukht', 'dampukht', R),
    I('Chicken malai boti', 'malai_boti', R), I('Chicken reshmi kabab', 'reshmi_kebab', R), I('Chicken corn soup', 'corn_soup', R)]),
  P('isb4-cafe-sol', 'Café Sol', 'Rawalpindi', 'The Riviera, Street 41, Bahria Town Phase 4', W(3661957), [
    I('Hazelnut latte (double shot)', 'latte'), I('Cappuccino', 'cappuccino'), I('Club sandwich', 'club_sandwich', R),
    I('Scrambled eggs', 'scrambled_eggs', R)]),
  P('isb4-khaaba', 'Khaaba by Nauman Masood', 'Rawalpindi', 'AAA Business Centre, Bahria Greens, Bahria Town Phase 7', W(8052897), [
    I('Hyderabadi chicken handi', 'chicken_handi', R), I('BBQ platter: chicken tikka', 'chicken_tikka', R),
    I('Seekh kebab', 'seekh_kebab', R), I('Naan', 'naan', R)]),
  P('isb4-manjoo', 'Manjoo Restaurant', 'Rawalpindi', 'Civic Center, Bahria Town', W(3548957), [
    I('Chicken wrap', 'chicken_wrap', R), I('Arabian grilled chicken', 'grilled_chicken_meal', R),
    I('Shawarma', 'shawarma', R), I('Fries', 'fries', R)]),
  P('isb4-cold-stone-bahria', 'Cold Stone Creamery', 'Rawalpindi', 'Theme Park, Bahria Intellectual Village', W(10937836), [
    I('Ice cream (like it size)', 'ice_cream'), I('Sundae', 'sundae'), I('Milkshake', 'milkshake')], CHECK),
  P('isb4-oven-n-grill', 'Oven n Grill', 'Rawalpindi', 'Property Zone Plaza, Sector 1, Gulshan Abad', W(15909634), [
    I('Chicken grill burger', 'chicken_burger', R), I('Pasta', 'creamy_pasta', R), I('Hot shots', 'nuggets', R),
    I('Pizza (slice)', 'pizza_slice', R)]),
  P('isb4-china-khokha', 'China Khokha', 'Rawalpindi', 'Spring North Commercial, Bahria Town', W(10883957), [
    I('19B soup', 'hot_sour_soup', R), I('Honey garlic wings', 'wings', R), I('Chicken fried rice', 'egg_fried_rice', R),
    I('Chicken chow mein', 'chow_mein', R)]),
  P('isb4-asiahong', 'Asiahong', 'Rawalpindi', 'City Walk, Joyland, near Ayub National Park', W(10883956), [
    I('Korean-style chicken rice', 'teriyaki_chicken_rice', R), I('Ramen', 'ramen', R), I('Dumplings', 'dumplings', R),
    I('Thai chilli chicken', 'chilli_chicken', R)]),
  P('isb4-hundred-thousand', 'Hundred Thousand', 'Rawalpindi', 'Plaza 169a, Civic Center, Bahria Town', W(10831103), [
    I('Red hot smash burger', 'beef_burger', R), I('Thousand smash original burger', 'beef_burger', { ...R, servings: 1.2 }),
    I('Fries', 'fries', R), I('Loaded fries', 'loaded_fries', R)]),
  P('isb4-cake-kitchen-adiala', 'The Cake Kitchen', 'Rawalpindi', 'Khawaja Corporation Chowk, Adiala Rd', W(11141197), [
    I('Red velvet cake (slice)', 'cake_slice'), I('Cupcake', 'cupcake'), I('Brownie', 'brownie')]),
  P('isb4-lahori-nashta-misrial', 'Lahori Nashta Center (Misrial Rd)', 'Rawalpindi', 'Misrial Rd, Dhoke Gujran', W(3694054), [
    I('Halwa puri', 'halwa_puri', S), I('Lahori chanay', 'cholay', S), I('Paratha', 'paratha', S), I('Chai', 'chai')]),
  P('isb4-fatimas-kitchen', "Fatima's Kitchen (home chef)", 'Rawalpindi', 'Fawaz Lane, Shalley Valley', W(3694123), [
    I('Paratha', 'paratha', R), I('Omelette', 'omelette', R), I('Chicken salan', 'chicken_salan', R)], CHECK),
  P('isb4-butt-yakhni-pulao', 'Butt Yakhni Pulao', 'Rawalpindi', 'Al Sheikh Plaza, Asghar Mall Rd', W(9879740), [
    I('Kashmiri yakhni pulao (chicken)', 'chicken_pulao', { ...R, servings: 1.2 }), I('Raita', 'raita'), I('Salad', 'salad')], CHECK),
  P('isb4-boom-boom-roll', 'Boom Boom Roll Paratha', 'Rawalpindi', 'Chaklala Rd, Millat Colony', W(10601144), [
    I('Boom boom roll paratha', 'paratha_roll', { ...S, servings: 1.3 }), I('Chicken roll paratha', 'paratha_roll', S)], CHECK),
  P('isb4-houston-steak-house', 'Houston Steak House', 'Rawalpindi', '33-A Corniche Rd, Bahria Town Phase 4', W(11609018), [
    I('Steak', 'steak', R), I('Cajun chicken pasta', 'creamy_pasta', R), I('Fries', 'fries', R), I('Salad', 'caesar_salad')]),
  P('isb4-mccafe-lalazar', 'Mccafe Pizza & Burger', 'Rawalpindi', 'Defence Rd, New Lalazar', W(11609028), [
    I('Pizza (slice)', 'pizza_slice', R), I('Kabab crust pizza (slice)', 'cheesy_pizza_slice', R),
    I('Zinger burger', 'zinger_burger', R), I('Fries', 'fries', R)]),
  P('isb4-mian-jee-rawat', 'Mian Jee Punjab Hotel', 'Rawalpindi', 'GT Rd, Rawat', W(11638100), [
    I('Grilled fish', 'grilled_fish', R), I('Malai boti', 'malai_boti', R), I('Lebanese mutton', 'lamb_mandi', R),
    I('Special daal', 'daal_mash', R), I('Salad', 'salad'), I('Tandoori roti', 'tandoori_roti', R)]),
  P('isb4-al-sheikh-tikka', 'Al Sheikh Tikka House', 'Rawalpindi', 'Saidpur Rd / Asghar Mall Rd, Kartarpura', W(20671139), [
    I('Makhni mutton karahi', 'mutton_karahi', R), I('Chicken karahi', 'chicken_karahi', R), I('Chapli kebab', 'chapli_kebab', S),
    I('Chicken tikka', 'chicken_tikka', R), I('Chapati', 'roti', R)]),
  P('isb4-corner-foods-saddar', 'Corner Foods', 'Rawalpindi', 'Nashtar St, Saddar', W(20671144), [
    I('Channay with tandoori roti', 'cholay', S), I('Chana pulao', 'chicken_pulao', R), I('Roast chicken with rice', 'roast_chicken', R),
    I('Kaleji pota', 'kaleji', R), I('Raita', 'raita')]),
  P('isb4-purana-shinwari', 'Purana Shinwari Restaurant', 'Rawalpindi', 'Kashmir Rd, Saddar', W(20043299), [
    I('Dumba karahi', 'mutton_karahi', R), I('Kebabs', 'seekh_kebab', R), I('Tikka (dumba)', 'lamb_tikka', R), I('Naan', 'naan', R)]),
  P('isb4-raees-shinwari', 'Raees Shinwari Restaurant', 'Rawalpindi', 'Adamjee Rd, Saddar', W(20671142), [
    I('Dumba karahi', 'mutton_karahi', R), I('Chapli kebab', 'chapli_kebab', S), I('Naan', 'naan', R), I('Kehwa', 'kehwa')]),
  P('isb4-quetta-bolan-saddar', 'Quetta Bolan Cafe', 'Rawalpindi', 'Shop 23c-23d, Haider Rd, Saddar', W(13263421), [
    I('Chai', 'karak_chai'), I('Paratha', 'paratha', S), I('Omelette', 'omelette', R), I('Channay', 'cholay', R)]),
  P('isb4-red-onion-saddar', 'Red Onion', 'Rawalpindi', 'Gul-e-Iqra Plaza, Murree Rd, Saddar', W(10719523), [
    I('BBQ: chicken tikka', 'chicken_tikka', R), I('Seekh kebab', 'seekh_kebab', R), I('Steak', 'steak', R),
    I('Creamy pasta', 'creamy_pasta', R), I('Naan', 'naan', R)]),
  P('isb4-da-sizzling-bites', 'Da Sizzling Bites', 'Rawalpindi', 'Chakri Rd, Shadman Town', W(13239221), [
    I('Fried fish', 'fried_fish', S), I('Grilled fish', 'grilled_fish', R), I('Fries', 'fries', R)]),
  P('isb4-khula-aasman', 'Khula Aasman Restaurant and Cafe', 'Rawalpindi', 'Safari Valley, Bahria Town Phase 8', W(13263429), [
    I('Special pasta', 'creamy_pasta', R), I('Jalapeño burger', 'beef_burger', R), I('Fries', 'fries', R), I('Chai', 'chai')]),
  P('isb4-meseta-coffee', 'Meseta Coffee', 'Rawalpindi', 'The Riviera, St 41-A, Bahria Town Phase 4', W(13352909), [
    I('Cappuccino', 'cappuccino'), I('Iced latte', 'iced_latte'), I('Croissant', 'croissant'), I('Cake slice', 'cake_slice')]),
  P('isb4-geo-shinwari-rawat', 'Geo Shinwari', 'Rawalpindi', 'T Chowk, Rawat', W(20498858), [
    I('Mutton karahi', 'mutton_karahi', R), I('Kebabs', 'seekh_kebab', R), I('Chicken tikka', 'chicken_tikka', R), I('Naan', 'naan', R)]),
  P('isb4-laziza-pulao', 'Laziza Pulao & Krispo', 'Rawalpindi', 'Sadiqabad Rd, Affandi Colony', W(20693323), [
    I('Pulao with salad & raita', 'chicken_pulao', { ...R, servings: 1.2 }), I('Spicy broast', 'broast', R), I('Raita', 'raita')], CHECK),
  P('isb4-siddique-halwa-puri-nanakpura', 'Siddique Halwa Puri Shop', 'Rawalpindi', 'Kashmiri Bazaar Rd, Nanakpura', W(20740869), [
    I('Halwa puri', 'halwa_puri', S), I('Channay', 'cholay', S), I('Lassi', 'sweet_lassi')], CHECK),
];
