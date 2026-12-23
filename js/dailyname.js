// A name of Allah for each day, with a short Quran verse, for the small card on Home.
// Pure module: no DOM, no storage. Run: node tests/dailyname.test.mjs
//
// Sources
// - The 99 names: the list in the hadith narrated by Abu Hurairah, Jami' at-Tirmidhi 3507
//   ("Allah has ninety-nine names... whoever enumerates them will enter Paradise"; the first part is also
//   in Sahih al-Bukhari 7392 and Sahih Muslim 2677). Order and spelling follow the list as it is commonly
//   printed from at-Tirmidhi; scholars note that printed lists differ slightly in a few names.
// - Meanings: the usual English renderings, matched to Saheeh International's wording where the name
//   occurs in the Quran (e.g. 59:22-24).
// - "How He helps us": one plain line of reflection drawn from the meaning. Not a ruling or a tafsir.
// - Verses: only surah:ayah references. The Arabic (Tanzil Uthmani) and English (Saheeh International)
//   are read from the app's bundled Quran in data/quran/, so no verse text is retyped here.

export const SOURCE_NOTE = 'Names: the list narrated in Jami\' at-Tirmidhi 3507. Verses: Saheeh International.';

// [Arabic, transliteration, meaning, how He helps us]
const RAW = [
  ['الرَّحْمَٰنُ', 'Ar-Rahman', 'The Entirely Merciful', 'His mercy reaches everyone and everything, so no day starts outside it.'],
  ['الرَّحِيمُ', 'Ar-Rahim', 'The Especially Merciful', 'He gives special mercy to those who turn to Him. Turn to Him today and ask.'],
  ['الْمَلِكُ', 'Al-Malik', 'The King, the Sovereign', 'Everything is in His control, so we can do our part and leave the outcome to Him.'],
  ['الْقُدُّوسُ', 'Al-Quddus', 'The Most Pure', 'He is free of every fault. Remembering Him lifts our hearts above small things.'],
  ['السَّلَامُ', 'As-Salam', 'The Source of Peace', 'Real peace comes from Him. We ask Him for it and spread it to others.'],
  ['الْمُؤْمِنُ', 'Al-Mu\'min', 'The Giver of Faith and Security', 'He gives faith and safety. When we are afraid, we can seek safety with Him.'],
  ['الْمُهَيْمِنُ', 'Al-Muhaymin', 'The Overseer', 'He watches over all things. Nothing about us is lost or forgotten.'],
  ['الْعَزِيزُ', 'Al-\'Aziz', 'The Exalted in Might', 'His might is never overcome, so what He wants for us will happen.'],
  ['الْجَبَّارُ', 'Al-Jabbar', 'The Compeller, the Restorer', 'His will prevails, and He mends what is broken, including broken hearts.'],
  ['الْمُتَكَبِّرُ', 'Al-Mutakabbir', 'The Supreme in Greatness', 'Greatness is His alone. Knowing this keeps us humble and free of arrogance.'],
  ['الْخَالِقُ', 'Al-Khaliq', 'The Creator', 'He made us on purpose. We can take care of what He created, our bodies included.'],
  ['الْبَارِئُ', 'Al-Bari\'', 'The Inventor', 'He brought us into being from nothing. Every breath is a gift from Him.'],
  ['الْمُصَوِّرُ', 'Al-Musawwir', 'The Fashioner', 'He gave each of us our own form. We can thank Him for how He made us.'],
  ['الْغَفَّارُ', 'Al-Ghaffar', 'The Perpetual Forgiver', 'He forgives again and again. However often we slip, we can come back to Him.'],
  ['الْقَهَّارُ', 'Al-Qahhar', 'The Prevailing', 'Nothing can overpower Him, so no difficulty is bigger than His help.'],
  ['الْوَهَّابُ', 'Al-Wahhab', 'The Bestower', 'He gives freely, without being asked to earn it. We can ask Him for anything good.'],
  ['الرَّزَّاقُ', 'Ar-Razzaq', 'The Provider', 'Our provision is with Him. We work for it, and we trust Him with it.'],
  ['الْفَتَّاحُ', 'Al-Fattah', 'The Opener, the Judge', 'He opens doors that look closed. Ask Him to open the way that is best.'],
  ['الْعَلِيمُ', 'Al-\'Alim', 'The All-Knowing', 'He knows what we cannot say out loud. We never have to explain ourselves to Him.'],
  ['الْقَابِضُ', 'Al-Qabid', 'The Withholder', 'When something is held back, He has a wisdom in it. We keep patience and trust.'],
  ['الْبَاسِطُ', 'Al-Basit', 'The Extender', 'He gives with an open hand. When things go well, we thank Him for it.'],
  ['الْخَافِضُ', 'Al-Khafid', 'The One Who Lowers', 'He lowers the proud. This reminds us to stay humble with Him and with people.'],
  ['الرَّافِعُ', 'Ar-Rafi\'', 'The One Who Raises', 'He raises people in rank. We ask Him for honour that lasts, not for show.'],
  ['الْمُعِزُّ', 'Al-Mu\'izz', 'The Giver of Honour', 'Real honour comes from Him, so we look for it in obeying Him.'],
  ['الْمُذِلُّ', 'Al-Mudhill', 'The One Who Humbles', 'Honour and lowliness are in His hand alone, so we need no one\'s approval but His.'],
  ['السَّمِيعُ', 'As-Sami\'', 'The All-Hearing', 'He hears every prayer, even a whisper or a thought. Talk to Him today.'],
  ['الْبَصِيرُ', 'Al-Basir', 'The All-Seeing', 'He sees the effort no one else sees. Nothing good we do is wasted.'],
  ['الْحَكَمُ', 'Al-Hakam', 'The Judge', 'His judgement is final and fair. We can let go of grudges and leave them to Him.'],
  ['الْعَدْلُ', 'Al-\'Adl', 'The Utterly Just', 'He wrongs no one. Every hurt is seen, and justice is with Him.'],
  ['اللَّطِيفُ', 'Al-Latif', 'The Subtle, the Gentle', 'He is gentle with us in ways we often notice only later.'],
  ['الْخَبِيرُ', 'Al-Khabir', 'The Acquainted', 'He knows the inside of every matter, so we can trust His plan over our worries.'],
  ['الْحَلِيمُ', 'Al-Halim', 'The Forbearing', 'He is patient with our mistakes and gives us time to put things right.'],
  ['الْعَظِيمُ', 'Al-\'Azim', 'The Most Great', 'Our biggest problems are small next to His greatness.'],
  ['الْغَفُورُ', 'Al-Ghafur', 'The Forgiving', 'He covers our faults and forgives. We can ask, and forgive others too.'],
  ['الشَّكُورُ', 'Ash-Shakur', 'The Appreciative', 'He rewards even small good deeds. No effort for His sake is too small.'],
  ['الْعَلِيُّ', 'Al-\'Ali', 'The Most High', 'He is above all things, so we can rise above what pulls us down.'],
  ['الْكَبِيرُ', 'Al-Kabir', 'The Most Grand', 'Allahu akbar: He is greater than whatever is weighing on us.'],
  ['الْحَفِيظُ', 'Al-Hafiz', 'The Preserver', 'He protects us and keeps every good deed safe. We ask Him to guard us today.'],
  ['الْمُقِيتُ', 'Al-Muqit', 'The Sustainer', 'He gives every creature what keeps it going. We thank Him for each meal.'],
  ['الْحَسِيبُ', 'Al-Hasib', 'The Sufficient, the Reckoner', 'He is enough for us. Hasbunallah: Allah is sufficient for us.'],
  ['الْجَلِيلُ', 'Al-Jalil', 'The Majestic', 'His majesty fills us with awe, and awe of Him makes us brave before people.'],
  ['الْكَرِيمُ', 'Al-Karim', 'The Generous', 'He gives more than we ask and more than we deserve. Ask Him generously.'],
  ['الرَّقِيبُ', 'Ar-Raqib', 'The Watchful', 'He is always watching over us, which keeps us careful and keeps us safe.'],
  ['الْمُجِيبُ', 'Al-Mujib', 'The Responsive', 'He answers when we call on Him, in the way and time He knows is best.'],
  ['الْوَاسِعُ', 'Al-Wasi\'', 'The All-Encompassing', 'His mercy and provision are vast. There is room for all of us.'],
  ['الْحَكِيمُ', 'Al-Hakim', 'The Wise', 'Everything He decrees has wisdom, even what we do not understand yet.'],
  ['الْوَدُودُ', 'Al-Wadud', 'The Loving', 'He loves those who turn to Him. We are never alone in His care.'],
  ['الْمَجِيدُ', 'Al-Majid', 'The Glorious', 'All glory belongs to Him. Praising Him lifts the heart.'],
  ['الْبَاعِثُ', 'Al-Ba\'ith', 'The Resurrector', 'He will raise us again. What we do today carries forward.'],
  ['الشَّهِيدُ', 'Ash-Shahid', 'The Witness', 'He witnesses everything. When no one else knows our side, He does.'],
  ['الْحَقُّ', 'Al-Haqq', 'The Truth', 'He is the Truth, so holding on to truth keeps us steady.'],
  ['الْوَكِيلُ', 'Al-Wakil', 'The Disposer of Affairs', 'We can hand our affairs to Him: do our best, then rely on Him.'],
  ['الْقَوِيُّ', 'Al-Qawiyy', 'The Powerful', 'All strength is His. We ask Him for strength when we feel weak.'],
  ['الْمَتِينُ', 'Al-Matin', 'The Firm', 'His strength never tires. We lean on Him when we feel worn out.'],
  ['الْوَلِيُّ', 'Al-Waliyy', 'The Protecting Friend', 'He is the friend and ally of those who believe. We can turn to Him first.'],
  ['الْحَمِيدُ', 'Al-Hamid', 'The Praiseworthy', 'He is worthy of praise in every situation. Alhamdulillah, for all of it.'],
  ['الْمُحْصِي', 'Al-Muhsi', 'The Counter', 'He counts every good deed and every step. None of it is forgotten.'],
  ['الْمُبْدِئُ', 'Al-Mubdi\'', 'The Originator', 'He began all things, and He can give us a fresh start.'],
  ['الْمُعِيدُ', 'Al-Mu\'id', 'The Restorer', 'He brings things back. What is lost is never beyond His power.'],
  ['الْمُحْيِي', 'Al-Muhyi', 'The Giver of Life', 'He gives life to hearts as well as bodies. Ask Him to bring yours to life.'],
  ['الْمُمِيتُ', 'Al-Mumit', 'The Giver of Death', 'Our time is with Him. That makes today worth spending well.'],
  ['الْحَيُّ', 'Al-Hayy', 'The Ever-Living', 'He never dies and never leaves. We can rely on Him always.'],
  ['الْقَيُّومُ', 'Al-Qayyum', 'The Sustainer of All', 'He holds up everything and never sleeps. We can rest while He keeps watch.'],
  ['الْوَاجِدُ', 'Al-Wajid', 'The Finder', 'He lacks nothing and finds what He wills. Nothing we need is hidden from Him.'],
  ['الْمَاجِدُ', 'Al-Maajid', 'The Noble', 'His generosity is as great as His glory. We hope for His kindness.'],
  ['الْوَاحِدُ', 'Al-Wahid', 'The One', 'He is One, so our heart needs only one direction: towards Him.'],
  ['الْأَحَدُ', 'Al-Ahad', 'The Unique', 'There is none like Him. Nothing else deserves our worship.'],
  ['الصَّمَدُ', 'As-Samad', 'The Eternal Refuge', 'Everyone needs Him, and He needs no one. We take our needs to Him.'],
  ['الْقَادِرُ', 'Al-Qadir', 'The Able', 'He is able to do anything. Nothing we ask is too hard for Him.'],
  ['الْمُقْتَدِرُ', 'Al-Muqtadir', 'The All-Determining', 'His power is complete. We trust His timing.'],
  ['الْمُقَدِّمُ', 'Al-Muqaddim', 'The Expediter', 'He brings forward what is good for us at the right time.'],
  ['الْمُؤَخِّرُ', 'Al-Mu\'akhkhir', 'The Delayer', 'When something is delayed, He has a reason. A delay is not a denial.'],
  ['الْأَوَّلُ', 'Al-Awwal', 'The First', 'He was before everything. We can begin every task with His name.'],
  ['الْآخِرُ', 'Al-Akhir', 'The Last', 'He remains after everything. What we do for Him lasts.'],
  ['الظَّاهِرُ', 'Az-Zahir', 'The Manifest', 'His signs are everywhere, in the sky, in nature, in our own bodies.'],
  ['الْبَاطِنُ', 'Al-Batin', 'The Hidden', 'He is closer than we can see. He knows what is hidden in our hearts.'],
  ['الْوَالِي', 'Al-Wali', 'The Governor', 'He manages every affair. We can put our worries in His hands.'],
  ['الْمُتَعَالِي', 'Al-Muta\'ali', 'The Most Exalted', 'He is above every weakness. We can depend on Him completely.'],
  ['الْبَرُّ', 'Al-Barr', 'The Source of Goodness', 'All goodness comes from Him. Kindness to others is a way to thank Him.'],
  ['التَّوَّابُ', 'At-Tawwab', 'The Accepter of Repentance', 'He always accepts a sincere return. It is never too late to turn back.'],
  ['الْمُنْتَقِمُ', 'Al-Muntaqim', 'The Avenger', 'Wrongdoing does not escape Him, so we can leave revenge to Him.'],
  ['الْعَفُوُّ', 'Al-\'Afuww', 'The Pardoner', 'He erases sins completely. We ask Him: "O Allah, You love to pardon, so pardon me."'],
  ['الرَّءُوفُ', 'Ar-Ra\'uf', 'The Kind', 'His kindness is tender. He does not burden us beyond what we can bear.'],
  ['مَالِكُ الْمُلْكِ', 'Malik al-Mulk', 'Owner of Sovereignty', 'He gives and takes power as He wills, so we stay humble in success.'],
  ['ذُو الْجَلَالِ وَالْإِكْرَامِ', 'Dhul-Jalali wal-Ikram', 'Owner of Majesty and Honour', 'He is majestic and generous. We can call on Him by this name in our prayers.'],
  ['الْمُقْسِطُ', 'Al-Muqsit', 'The Equitable', 'He is perfectly fair, and He loves those who are fair to others.'],
  ['الْجَامِعُ', 'Al-Jami\'', 'The Gatherer', 'He brings people and hearts together. Ask Him to reunite what is apart.'],
  ['الْغَنِيُّ', 'Al-Ghaniyy', 'The Free of Need', 'He needs nothing from us. Our worship is for our own good.'],
  ['الْمُغْنِي', 'Al-Mughni', 'The Enricher', 'He makes people rich in heart. We ask Him for contentment.'],
  ['الْمَانِعُ', 'Al-Mani\'', 'The Preventer', 'Sometimes He keeps something from us to protect us from harm.'],
  ['الضَّارُّ', 'Ad-Darr', 'The One Who Allows Harm', 'Harm reaches us only by His permission, so we turn to Him, not to fear.'],
  ['النَّافِعُ', 'An-Nafi\'', 'The Giver of Benefit', 'All benefit comes from Him. We ask Him to make our efforts useful.'],
  ['النُّورُ', 'An-Nur', 'The Light', 'He is the Light of the heavens and the earth. Ask Him for light in your heart.'],
  ['الْهَادِي', 'Al-Hadi', 'The Guide', 'He guides whoever sincerely asks. Ask Him to guide you today.'],
  ['الْبَدِيعُ', 'Al-Badi\'', 'The Originator', 'He creates without any model. His creation is full of wonder.'],
  ['الْبَاقِي', 'Al-Baqi', 'The Everlasting', 'Everything else ends; He remains. We hold on to what lasts.'],
  ['الْوَارِثُ', 'Al-Warith', 'The Inheritor', 'Everything returns to Him in the end. We hold the world lightly.'],
  ['الرَّشِيدُ', 'Ar-Rashid', 'The Guide to the Right Way', 'He leads to what is right. We ask Him to guide our decisions.'],
  ['الصَّبُورُ', 'As-Sabur', 'The Patient', 'He is patient with us. We learn patience from Him, one day at a time.'],
];

export const NAMES = RAW.map(([ar, tr, en, help], i) => ({ n: i + 1, ar, tr, en, help }));

// Short verses about Allah: surah:ayah only. Text comes from data/quran/ (Saheeh International).
export const VERSES = [
  [2, 152], [2, 153], [2, 115], [2, 201], [3, 160], [4, 28], [6, 103], [7, 56], [9, 51], [11, 6],
  [13, 28], [14, 7], [17, 80], [25, 58], [29, 69], [33, 3], [39, 53], [42, 19], [50, 16], [51, 58],
  [55, 13], [59, 22], [59, 24], [64, 11], [94, 5],
].map(([s, a]) => ({ s, a }));

// Whole local days since 1970-01-01. The same all day, +1 at local midnight.
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
}

// Today's name and verse. Names step through all 99 in order, one a day, then start again.
export function pickForDay(date = new Date()) {
  const d = dayNumber(date);
  return { day: d, name: NAMES[d % NAMES.length], verse: VERSES[d % VERSES.length] };
}

// The morning notification: once a day, only if switched on, between 5:00 and 11:59.
/** Whether Home shows the card. QK, 23 Dec 2026: it is shown to a new client, with a Hide button on it; it goes when
 *  they hide it or have chosen no faith content (S.prefs.secularCalm). */
export const cardShown = (faith, prefs) => !(faith?.hide === true || prefs?.secularCalm === true);
export const MORNING = { from: 5, to: 12 };
export function notifyDue({ now = new Date(), enabled = false, notifiedOn = null } = {}) {
  if (!enabled) return false;
  const h = now.getHours();
  if (h < MORNING.from || h >= MORNING.to) return false;
  return notifiedOn !== dayNumber(now);
}

export function notificationText(pick) {
  const { name } = pick;
  return { title: `Today's name: ${name.tr}`, body: `${name.ar} · ${name.en}\n${name.help}` };
}
