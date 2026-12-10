// Offline support: the app shell and the default model are cached at install, so the app opens with no
// signal at the gym. App code (HTML, JS, CSS) is network-first: online, every deploy reaches the phone on
// its next open; offline, the cached copy is used. Models and audio are cache-first (large, rarely change).
const CACHE = 'shred-qk-v207';
const SHELL = ['./', 'index.html', 'coach.html', 'css/styles.css', 'css/coach.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/mark.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'js/accuracy.js', 'js/menushare.js', 'js/coach-menus.js', 'js/activity.js', 'js/adapt.js', 'js/angles.js', 'js/app.js', 'js/summary-reword.js', 'js/coach-habits.js', 'js/coachperf.js', 'js/coach-perf.js', 'js/assign-ui.js', 'js/habits-ui.js', 'js/habits.js', 'js/coach-summary.js', 'js/weekly-summary.js', 'js/mealremind.js', 'js/weeknote.js', 'js/daytags.js', 'js/pastlog.js', 'js/outside.js', 'js/setups.js', 'js/jointflag.js', 'js/scenarios.js', 'js/assess.js', 'js/assist-i18n.js', 'js/assist.js', 'js/athletes.js', 'js/barcode.js', 'js/bloods.js', 'js/board-ui.js', 'js/bodymap.js', 'js/bodyscan.js', 'js/brain.js', 'js/brainui.js', 'js/brief.js', 'js/builder.js', 'js/calibrate.js', 'js/calpick.js', 'js/calm.js', 'js/care.js', 'js/chatbot.js', 'js/chatui.js', 'js/classes.js', 'js/clean.js', 'js/cloud-config.js', 'js/coach-chat.js', 'js/coach-extra.js', 'js/coach-page.js', 'js/coach-squad.js', 'js/coach-ur.js', 'js/coach.js', 'js/combine/combine.js', 'js/combine/plates.js', 'js/sportplay.js', 'js/combine/screens.js', 'js/combine/tests.js', 'js/combine/ui.js', 'js/compat-check.js', 'js/cycle/adjust.js', 'js/cycle/asks.js', 'js/cycle/checkins.js', 'js/cycle/comfort.js', 'js/cycle/energy.js', 'js/cycle/companion.js', 'js/cycle/dates.js', 'js/cycle/doctorchecks.js', 'js/cycle/flags.js', 'js/cycle/learning.js', 'js/cycle/midlife.js', 'js/cycle/model.js', 'js/cycle/patterns.js', 'js/cycle/phase.js', 'js/cycle/predict.js', 'js/cycle/pregnancy.js', 'js/cycle/premenstrual.js', 'js/cycle/reminders.js', 'js/cycle/store.js', 'js/cycle/summary.js', 'js/cycle/tempshift.js', 'js/cycle/ui.js', 'js/cycle/wearables.js', 'js/dash.js', 'js/demo.js', 'js/detect.js', 'js/diagnostics.js', 'js/dietplan.js', 'js/dietvoice.js', 'js/done-ui.js', 'js/lift-compare.js', 'js/reward-loop.js', 'js/walk-rewards.js', 'js/eatout.js', 'js/exercises.js', 'js/fatsecret.js', 'js/feedback.js', 'js/fitage-ui.js', 'js/fitnessage.js', 'js/food-ur.js', 'js/food.js', 'js/foodmemory.js', 'js/foodphoto.js', 'js/foodplus.js', 'js/foodplus-ui.js', 'js/foodweek.js', 'js/foodquick.js', 'js/foodrank.js', 'js/foods-indb.js', 'js/foodsync.js', 'js/foodtext.js', 'js/frequency.js', 'js/fuzzy.js', 'js/fx.js', 'js/gait.js', 'js/health.js', 'js/health-ui.js', 'js/hr.js', 'js/hud.js', 'js/fightcamp.js', 'js/fueltiming.js', 'js/goaltext.js', 'js/goalweight.js', 'js/hydration.js', 'js/journey.js', 'js/learn.js', 'js/learn-ui.js', 'js/lifelog.js', 'js/jump.js', 'js/kneetest.js', 'js/lab-demo.js', 'js/lab-ui.js', 'js/lab3d.js', 'js/leaderboard.js', 'js/library-athlete.js', 'js/library-extra.js', 'js/library-more.js', 'js/library.js', 'js/liftfix.js', 'js/limb.js', 'js/load.js', 'js/lock.js', 'js/listen.js', 'js/pa.js', 'js/lockon.js', 'js/places-khi3.js', 'js/places-khi4.js', 'js/places-lhe4.js', 'js/places-pk2.js', 'js/places-isb3.js', 'js/places-lhe3.js', 'js/places-dxb2.js', 'js/places-halal.js', 'js/places-isb4.js', 'js/places-khi5.js', 'js/places-lhe5.js', 'js/places-psh2.js', 'js/places-isb3x.js', 'js/places-isb4x.js', 'js/places-isb5.js', 'js/places-khi3x.js', 'js/places-khi4x.js', 'js/places-khi5x.js', 'js/places-lhe3x.js', 'js/places-lhe4x.js', 'js/places-lhe5x.js', 'js/places-psh2x.js', 'js/places-rwp.js', 'js/cities.js', 'js/prolab.js', 'js/bmcoach.js', 'js/translit.js', 'js/heavier.js', 'js/goals.js', 'js/motivate.js', 'js/longevity-ui.js', 'js/picture.js', 'js/picture-ui.js', 'js/bloodread.js', 'js/longevity.js', 'js/measure.js', 'js/memory.js', 'js/menus.js', 'js/mind.js', 'js/motion.js', 'js/nutrition.js', 'js/onboarding.js', 'js/periodise.js', 'js/personal.js', 'js/posturefix.js', 'js/places-asian.js', 'js/places-chains2.js', 'js/places-isb.js', 'js/places-isb2.js', 'js/places-khi.js', 'js/places-khi2.js', 'js/places-lhe.js', 'js/places-lhe2.js', 'js/places-local.js', 'js/places-psh.js', 'js/places-uae.js', 'js/pose.js', 'js/prayer.js', 'js/programs.js', 'js/progression.js', 'js/push.js', 'js/reader.js', 'js/dailyname.js', 'js/ramadanworship.js', 'js/refresh.js', 'js/rehab.js', 'js/outcomes.js', 'js/rehab-remind.js', 'js/safety.js', 'js/localnotify.js', 'js/reminders.js', 'js/report-ui.js', 'js/report.js', 'js/rewards.js', 'js/rom.js', 'js/readplay.js', 'js/reflect.js', 'js/routine.js', 'js/routines.js', 'js/running.js', 'js/scores.js', 'js/scoreview.js', 'js/hero.js', 'js/theme.js', 'js/share.js', 'js/signals.js', 'js/signature.js', 'js/skin-ui.js', 'js/skin.js', 'js/sportsbio.js', 'js/squad.js', 'js/store.js', 'js/sportscenes.js', 'js/studio-lines.js', 'js/studio.js', 'js/sukoon.js', 'js/supersets.js', 'js/supplements.js', 'js/sync.js', 'js/today.js', 'js/vbt.js', 'js/platetrack.js', 'js/worklog.js', 'js/cardio.js', 'js/burn.js', 'js/history.js', 'js/photos.js', 'js/photos-ui.js', 'js/bests.js', 'js/musclefeel.js', 'js/videos.js', 'js/vitals.js', 'js/voicecmd.js', 'js/volume.js', 'js/warmup.js', 'js/weekly.js', 'js/phase.js', 'js/knowledge.js', 'js/rehab-share.js', 'js/coach-rehab.js', 'js/sportdepth.js', 'js/restactivity.js', 'js/mood.js', 'js/moodui.js', 'privacy.html', 'js/healthsync.js', 'js/videostep.js', 'js/reprange.js', 'js/aigate.js', 'js/skincheck.js', 'js/skincheck-ui.js', 'js/skincare.js', 'js/skinface.js', 'js/beauty/evidence.js', 'js/beauty/profile.js', 'js/beauty/patterns.js', 'js/cycle/skintags.js', 'js/hair.js', 'js/hair-ui.js', 'js/bloodchart.js', 'js/voicefood.js', 'js/voicecloud.js', 'js/surahplay.js', 'js/joints.js', 'js/joints-ui.js', 'js/joints-proms-data.js', 'js/body3d.js',
  'vendor/vision_bundle.mjs', 'vendor/wasm/vision_wasm_internal.js', 'vendor/wasm/vision_wasm_internal.wasm', 'models/pose_landmarker_lite.task', 'audio/cues/manifest.json', 'data/quran-hifz.json', 'data/quran/index.json', 'data/quran/pages.json',
  'js/jumps.js',
  'js/programmes-ui.js',
  'js/readyone.js',
  'js/rheum.js',
  'js/server3d-ui.js',
  'js/server3d.js',
  'js/walking.js'
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
// Caches the person chose to keep (a surah downloaded for offline, js/surahplay.js) survive app updates.
const KEEP = ['shred-quran-audio'];
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// "Share" a meal photo from the gallery or WhatsApp to Shred (Android): keep the photo, open Food, QK reads it.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'POST' || !new URL(e.request.url).pathname.endsWith('/share-meal')) return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData(), file = form.get('photo');
      if (file && file.size) await (await caches.open('qk-shared')).put('shared-meal', new Response(file, { headers: { 'content-type': file.type || 'image/jpeg', 'x-taken': String(file.lastModified || Date.now()) } }));
    } catch {}
    return Response.redirect('./?food=shared', 303);
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const heavy = /\/(models|audio|vendor|data\/quran)\//.test(e.request.url); // the Quran text never changes: cache-first
  const save = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; };
  e.respondWith(heavy
    ? caches.match(e.request).then(hit => hit || fetch(e.request).then(save))
    : fetch(e.request).then(save).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
// A push from the daily job (tools/push-checkins.mjs) while the app is closed: check-in day, or a plan update from QK.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Check-in day with QK', {
    body: d.body || 'Weigh yourself before breakfast and enter it in Food. QK will suggest your next step.',
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'qk-checkin', data: { url: d.url || './?tab=food' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus().then(c => c.navigate?.(url) || c) : self.clients.openWindow(url)));
});
