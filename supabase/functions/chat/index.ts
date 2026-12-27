// Supabase Edge Function entry point for Muhammad's chat. The work is in handler.js (shared with the tests).
// NOT DEPLOYED. When QK is ready: supabase functions deploy chat --no-verify-jwt   (the handler checks the sign-in itself,
// and the browser's CORS preflight carries no token). Secrets: ANTHROPIC_API_KEY, CHAT_AI=claude. See docs/ai/SETTINGS.md.
import { makeHandler } from './handler.js';

Deno.serve(makeHandler({ env: (name: string) => Deno.env.get(name) }));
