// Names inside a sentence. Pure; its own small file so Home's next step does not have to load the rehab programmes.
/** A programme's name inside a sentence: "your ACL injury", "your lower back pain". Capitals inside the name stay (31 Dec 2026: it read "your acl injury"). */
export const nameInLine = n => { const s = String(n || ''); return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; };
