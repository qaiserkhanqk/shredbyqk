// Coach dashboard server (Supabase). Paste your project's values here (Supabase → Project Settings → API).
// The anon key is meant to be public: every request is still limited by the privacy rules in
// supabase/schema.sql, so a client can only reach their own data and a coach only their clients'.
// Leave both empty and the app works exactly as before (everything stays on the phone), and the
// dashboard runs with sample clients.
// QK's project (shred-qk, Mumbai region, free plan, set up 14 Dec 2026). The publishable key is the public one: safe here.
const LIVE = { url: 'https://zfpdnsflxbgmkkuuuevz.supabase.co', anonKey: 'sb_publishable_0fn-qcwfGRhXhI6vaAaq_A_JW-SLmiB' };
export const CLOUD = {
  url: '',      // e.g. 'https://abcdefgh.supabase.co'
  anonKey: '',  // the "anon public" key
};
// The real server is used on a real phone or browser only. Automated test browsers (navigator.webdriver) and the
// command-line tests keep the empty values above, so a test run can never write to the live database.
if (typeof document !== 'undefined' && !globalThis.navigator?.webdriver && !CLOUD.url) Object.assign(CLOUD, LIVE);
export const cloudOn = () => !!(CLOUD.url && CLOUD.anonKey);
// Notifications to a closed app: the VAPID public key from `node tools/webpush.mjs keys` (the private key
// goes in the GitHub Actions secrets, never here). Leave empty and the app uses in-app reminders only.
export const PUSH = {
  vapidPublicKey: '',
};
// Chat with QK: where the app asks Muhammad (QK's AI assistant) to answer, e.g. 'https://your-server/chat'.
// Empty: the app uses the photo server's address with /chat; with neither, replies come from
// `node tools/chat-assistant.mjs --watch` (see supabase/README.md).
export const CHAT = {
  endpoint: '', // once supabase/functions/chat is deployed: 'https://<project>.supabase.co/functions/v1/chat'
  voiceEndpoint: '', // a paid voice for replies (off: the phone reads them aloud itself, QK 27 Dec 2026)
};
// Exercise demo videos (js/exvideos.js): the folder the MP4 files are in. 'media/exercise' = bundled inside the app
// (QK's choice, 12 Dec 2026). To host them instead, put the folder's address here, e.g.
// 'https://your-storage/exercise-videos', and remove media/exercise. Empty: no demo videos are shown.
export const MEDIA = {
  exerciseVideos: 'media/exercise',
  rehabVideos: '', // rehab clips (js/rehab-media.js): the https folder they are in. Empty: the drawings show instead
};

// WHOOP, Oura and Garmin (js/wear-cloud.js, 23 Dec 2026). Empty in the repository on purpose: with no client id and no
// server the card says "Not available yet". Client ids are public; a client SECRET never goes here (server only).
// What QK must register for each: docs/wearables-cloud.md.
export const WEAR = { server: '', redirectUri: '', whoop: { clientId: '' }, oura: { clientId: '' }, garmin: { clientId: '', authorizeUrl: '', scopes: [] } };
