"""Who is asking: the app's Supabase sign-in token, checked against Supabase (same as tools/food-vision-server.mjs)."""
import hashlib
import json
import time
import urllib.request

_seen = {}  # token hash -> (user id, valid until)


def user_id(cfg, authorization, fetch=None):
    """The signed-in user's id, 'dev' when sign-in is switched off for development, or None (refuse)."""
    if cfg.dev_no_auth:
        return "dev"
    if not (cfg.supabase_url and cfg.supabase_anon_key):
        return None  # sign-in not configured: refuse, never run open
    token = (authorization or "")
    if token.lower().startswith("bearer "):
        token = token[7:]
    token = token.strip()
    if not token:
        return None
    k = hashlib.sha256(token.encode()).hexdigest()
    hit = _seen.get(k)
    if hit and hit[1] > time.time():
        return hit[0]
    try:
        if fetch:
            uid = fetch(token)
        else:
            req = urllib.request.Request(f"{cfg.supabase_url}/auth/v1/user",
                                         headers={"apikey": cfg.supabase_anon_key, "authorization": f"Bearer {token}"})
            with urllib.request.urlopen(req, timeout=5) as r:
                uid = json.load(r).get("id")
    except Exception:
        return None
    if not uid:
        return None
    _seen[k] = (uid, time.time() + 600)
    if len(_seen) > 20000:
        _seen.pop(next(iter(_seen)))
    return uid
