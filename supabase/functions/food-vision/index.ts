// Supabase Edge Function entry point. The work is in handler.js (shared with the Node tests).
// Deploy: supabase functions deploy food-vision --no-verify-jwt   (the handler checks the sign-in itself,
// and the browser's CORS preflight carries no token). Secret: ANTHROPIC_API_KEY (backup only: FOOD_AI=gemini with GEMINI_API_KEY).
import { makeHandler } from './handler.js';

Deno.serve(makeHandler({ env: (name: string) => Deno.env.get(name) }));
