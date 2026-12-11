"""Access key, consent and spending limits.

Test mode: the phone talks to Modal directly and sends an access key (header x-shred-key). Keys live only in the
Modal secret `shred-deep` (DEEP_ACCESS_KEYS, comma-separated) and on QK's Mac (~/.shred-secrets). Later the key is
replaced by the app's Supabase sign-in token, checked the same way as server/body3d/body3d/auth.py.
"""
import hashlib
import hmac
import time

CONSENT_VERSION = 1
MIN_AGE = 8          # no Deep analysis for young children, even with a parent's agreement [J] needs QK sign-off
KEEP_DAYS_MAX = 90   # longest an athlete may ask us to keep a video [J] needs QK sign-off


def key_owner(header_value, keys_csv):
    """A short, non-reversible id for a valid key (used to separate uploads and limits), or None."""
    given = (header_value or "").strip()
    if not given:
        return None
    for k in (keys_csv or "").split(","):
        k = k.strip()
        if k and hmac.compare_digest(given.encode(), k.encode()):
            return "k-" + hashlib.sha256(k.encode()).hexdigest()[:16]
    return None


def check_consent(c):
    """c: {consent: bool, consentVersion: int, ageYears: int, parentConsent: bool, keepVideo: bool, keepDays: int}.
    Returns (ok, message). Under-18s need a parent's or guardian's agreement recorded in the app."""
    if not isinstance(c, dict) or c.get("consent") is not True:
        return False, "Consent is needed before a video is analysed."
    if c.get("consentVersion") != CONSENT_VERSION:
        return False, "Please read and agree to the updated consent wording."
    age = c.get("ageYears")
    if not isinstance(age, int) or age <= 0 or age > 120:
        return False, "Add the athlete's age first."
    if age < MIN_AGE:
        return False, "Deep analysis isn't available for children under 8."
    if age < 18 and c.get("parentConsent") is not True:
        return False, "Under 18: a parent or guardian must agree first."
    if c.get("keepVideo") and not (isinstance(c.get("keepDays"), int) and 1 <= c["keepDays"] <= KEEP_DAYS_MAX):
        return False, f"Choose how long to keep the video (1 to {KEEP_DAYS_MAX} days)."
    return True, ""


def over_limit(counts, owner, *, per_hour, per_day, global_per_day, now=None):
    """counts: a dict-like store. Returns a message when a limit is reached, else None (and counts the job)."""
    now = now or time.time()
    hour, day = int(now // 3600), int(now // 86400)
    keys = {f"h:{owner}:{hour}": per_hour, f"d:{owner}:{day}": per_day, f"g:{day}": global_per_day}
    for k, lim in keys.items():
        if int(counts.get(k, 0)) >= lim:
            return "Deep analysis has been used a lot today. Try again later."
    for k in keys:
        counts[k] = int(counts.get(k, 0)) + 1
    return None
