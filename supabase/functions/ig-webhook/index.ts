// Supabase Edge Function entry point. The work is in handler.js (shared with the Node tests).
// NOT DEPLOYED. See docs/brief-02/SETUP.md for the steps only QK can take. The function answers 404 until
// IG_SHARE_ENABLED=1 is set. Deploy (when ready): supabase functions deploy ig-webhook --no-verify-jwt
// (Meta's deliveries carry no Supabase token; the handler checks Meta's signature, and the sign-in on the app's routes).
import { makeHandler } from './handler.js';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
Deno.serve(makeHandler({
  env: (name: string) => Deno.env.get(name),
  defer: (p: Promise<unknown>) => { try { EdgeRuntime?.waitUntil(p); } catch { p.catch(() => {}); } },
}));
