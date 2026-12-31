#!/usr/bin/env python3
"""Compare our ingredient lists with the photo of each pack's own ingredient panel.
Run: python3 -I tools/check-skin-panels.py <folder of panel texts> data/skin-products.json <out.json> <Open Beauty Facts export.csv.gz>

The panel texts are what Open Beauty Facts itself read from its openly licensed photos (<image number>.json next to the photo), so no
photo is downloaded. A folder file is <barcode>.<image>.json. Nothing is guessed:
  same     every name in our list is on the pack, and nothing else stands between them there
  fixed    ours differs or is missing, and the whole panel could be read: every name on it is a known ingredient name
  unsure   anything else. The product is then treated as a list from one source.
"""
import difflib, glob, json, os, re, sys, unicodedata
fold = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isascii())
let = lambda s: re.sub(r'[^a-z0-9]', '', fold(s))
WATER = {'aqua', 'water', 'eau', 'aquawater', 'wateraqua', 'aquawatereau', 'aquaeau', 'wateraquaeau', 'purifiedwater'}
split = lambda s: [x.strip(' .;:*-') for x in re.split(r',(?!\d)|[•·;]', s) if re.search(r'[A-Za-z]', x)]
START = re.compile(r'(?i)\b(?:ingr[eé]di[eè]nt\w*|inhaltsstoffe|inci|composition|bestandteile|sk[lł]adniki)\b[^A-Za-z]{0,6}(?:\(?\s*inci\s*\)?[^A-Za-z]{0,4})?')
STOP = re.compile(r'(?i)\b(?:directions?|how to use|warnings?|cautions?|precautions?|made in|manufactur\w*|distribut\w*|fabriqu\w*|keep out|for external|usage|uses?:|storage|exp\b|batch|net wt|dist\.|www\.|tested|avoid contact|f\.?i\.?l\b|code f)')
# Names a wrong list could hurt someone with: if the pack shows one that we do not, our list is never called the same.
HAZARD = re.compile(r'retin(?:ol|al|yl|oic)|adapal|tretin|salicyl|glycolic|lacticacid|mandelic|hydroquinon|benzoylperox|azelaic|ascorbicacid|parfum|fragrance|perfum|limonene|linalool|citral|geraniol|citronell|eugenol|coumarin|alcoholdenat|isothiazolinone|formaldehyde|dmdm|imidazolidinyl|quaternium15|bronopol')
def texts(folder, code):
    out = []
    for f in sorted(glob.glob(os.path.join(folder, glob.escape(code) + '.*.json'))):
        try: r = json.load(open(f))['responses'][0]
        except Exception: continue
        t = (r.get('fullTextAnnotation') or {}).get('text') or ''
        if t: out.append(re.sub(r'-\n(?=[a-z])', '', t).replace('\n', ' '))
    return out
def find(n, body, at):
    """Where a name stands on the pack: exactly, or with a letter or two misread in a long name."""
    i = body.find(n)
    if i >= 0 and len(n) > 3: return i, i + len(n)
    if len(n) <= 3: i = body.find(n, max(0, at - 5), at + 60); return (i, i + len(n)) if i >= 0 else None
    if len(n) < 8: return None
    w = body[max(0, at - 40):at + 160 + len(n)]; m = difflib.SequenceMatcher(None, w, n, autojunk=False).find_longest_match(0, len(w), 0, len(n))
    if m.size < 4: return None
    s = max(0, m.a - m.b); return (max(0, at - 40) + s, max(0, at - 40) + s + len(n)) if difflib.SequenceMatcher(None, w[s:s + len(n)], n, autojunk=False).ratio() >= .88 else None
def between(g):
    """Words of the pack between the two boxes of a US label ("Uses ... Inactive ingredients"), with no ingredient name in them."""
    return g == 'scanformore' or (re.search(r'(inactive|other)ingredients?$', g) and not any(v in g for v in VOC_LONG) and not HAZARD.search(g))
def cut(g):
    """A run of letters as known names, or None."""
    if not g: return []
    for n in range(min(len(g), 70), 2, -1):
        if g[:n] in VOC and (r := cut(g[n:])) is not None: return [VOC[g[:n]]] + r
    return None
def mend(ours, text):
    """Our list with each difference taken from the pack, or '' when one of them cannot be read for certain."""
    body = let(text); N = [x for x in split(ours)]; at, hits = 0, []
    for x in N:
        k = let(x); h = find(k, body, at) if k and k not in WATER else None
        if h and h[0] >= at - 1 and (not hits or h[0] - at < 400): hits.append((x, h)); at = h[1]
    if len(hits) < 8 or len(hits) < .8 * len(N): return ''
    first = N.index(hits[0][0]); lead = N[:first]
    if any(let(x) not in WATER for x in lead): return ''
    out, end = lead[:], hits[0][1][0]
    for x, (a, b) in hits:
        g = body[end:a] if a > end else ''
        if len(g) > 2 and not between(g):
            r = cut(g)
            if r is None: return ''
            out += r
        out.append(x); end = max(end, b)
    if not ends(text, body[end:end + 40]) or N[-1] != hits[-1][0]: return ''
    whole = body[max(0, hits[0][1][0] - 60):end + 200]; t = ', '.join(dict.fromkeys(out))
    if {let(x) for x in N} - {let(x) for x in out}: return ''  # it may only add a name, never drop one: that needs the whole panel read
    return '' if set(HAZARD.findall(whole)) - set(HAZARD.findall(let(t))) else t
def same(ours, text):
    body = let(text); names = [let(x) for x in split(ours)]; names = [n for n in names if n and n not in WATER]
    if len(names) < 7: return False
    at, spans = 0, []
    for n in names:
        parts = [n]; hit = find(n, body, at)
        if not hit: return False
        spans.append(hit); at = hit[1]
    spans.sort(); lo, hi = spans[0][0], max(b for _, b in spans); end = lo; left = ''
    for a, b in spans:
        if a - end > 9 and not between(body[end:a]): return False  # a name on the pack that we do not have (or a second product)
        left += body[end:a] if 0 < a - end <= 9 else ''; end = max(end, b)
    # What follows the last name must be the end of the list, not more names.
    tail = body[hi:hi + 40]; whole = body[max(0, lo - 60):hi + 200]
    return not (HAZARD.search(whole) and set(HAZARD.findall(whole)) - set(HAZARD.findall(let(ours)))) and len(left) <= max(12, .05 * (hi - lo)) and ends(text, tail)
def ends(text, tail):
    if len(tail) < 6: return True
    return any(let(m.group(0)) and tail.startswith(let(text[m.start():m.start() + 24])[:6]) for m in STOP.finditer(text)) or not any(tail.startswith(v) for v in VOC_LONG)
US = re.compile(r'(?i)active ingredients?\b[^A-Za-z]{0,4}(?:\(in each[^)]*\))?(.{10,400}?)\b(?:purpose|uses?)\b.*?\b(?:inactive|other) ingredients?\b\W*(.{40,3000})')
def known(t):
    """Every name of a text as a known ingredient name, or None."""
    out = []
    for x in split(t):
        k = let(x); near = [k] if k in VOC else difflib.get_close_matches(k, VOC_LONG, 2, .93) if len(k) >= 10 else []
        if len(near) != 1: return None
        out.append(VOC[near[0]])
    return out
def read_us(text):
    """A US sunscreen label: the filters in one box, the rest in another. Both, or nothing."""
    m = US.search(text)
    if not m or len(US.findall(text)) > 1: return ''
    act = known(re.sub(r'\(?\d+(?:\.\d+)?\s*%\)?|\bsunscreen\b', ',', m.group(1), flags=re.I)); t = m.group(2); e = STOP.search(t); t = t[:e.start()] if e else t; d = re.search(r'\.(?=\s|$)|\bquestions?\b|\bother information\b', t, re.I); t = t[:d.start()] if d else t
    rest = known(t); return ', '.join(dict.fromkeys(act + rest)) if act and rest and len(rest) >= 8 else ''
def read(text):
    return read_us(text) or read_all(text)
def read_all(text):
    """The whole list from the pack, or '' unless every name on it is a known ingredient name."""
    m = START.search(text)
    if not m: return ''
    t = text[m.end():]; e = STOP.search(t); t = t[:e.start()] if e else t
    d = re.search(r'\.(?=\s+[A-Z][a-z]+ [a-z]+ [a-z]+|\s*$)', t); t = t[:d.start()] if d else t
    if START.search(t): return ''
    out = []
    for x in split(t):
        k = let(re.sub(r'\s+', ' ', x))
        if k in VOC: out.append(VOC[k]); continue
        near = difflib.get_close_matches(k, VOC_LONG, 2, .93) if len(k) >= 10 else []
        if len(near) == 1: out.append(VOC[near[0]]); continue
        return ''
    return ', '.join(dict.fromkeys(out)) if 10 <= len(out) <= 90 else ''
def names_in(export):
    """Ingredient names used by at least 12 products of the whole Open Beauty Facts export: common enough not to be a reading mistake."""
    import csv, gzip
    csv.field_size_limit(10**9); n, best = {}, {}
    for x in csv.DictReader(gzip.open(export, 'rt', encoding='utf-8', errors='replace'), delimiter='\t', quoting=csv.QUOTE_NONE):
        for y in {re.sub(r'\s+', ' ', re.sub(r'[_*]', '', y)).strip() for y in split(x.get('ingredients_text') or '')}:
            k = let(y)
            if 2 < len(k) < 70 and y.isascii(): n[k] = n.get(k, 0) + 1; b = best.setdefault(k, {}); b[y] = b.get(y, 0) + 1
    return {k: max(best[k], key=best[k].get) for k, v in n.items() if v >= 12}
def main(folder, data, out, export=None):
    global VOC, VOC_LONG
    P = json.load(open(data))['products']; count = {}
    for p in P:
        for x in {re.sub(r'\s+', ' ', x) for x in split(p.get('t', ''))}: count.setdefault(let(x), {}).setdefault(x, set()).add(p['b'])
    VOC = {k: max(v, key=lambda x: len(v[x])) for k, v in count.items() if k and len(set().union(*v.values())) >= 2 and len(k) < 70}
    if export: VOC = {**names_in(export), **VOC}
    VOC_LONG = [k for k in VOC if len(k) >= 10]
    res, by = {}, {p['c']: p for p in P}
    for c in sorted({os.path.basename(f).split('.')[0] for f in glob.glob(os.path.join(folder, '*.json'))}):
        T = texts(folder, c); ours = by.get(c, {}).get('t', '')
        if not T: res[c] = {'r': 'unsure', 'why': 'no text'}; continue
        if ours and any(same(ours, t) for t in T): res[c] = {'r': 'same'}; continue
        got = [x for x in map(read, T) if x] or ([x for x in (mend(ours, t) for t in T) if x][:1] if ours else [])
        if len({let(x) for x in got}) == 1: res[c] = {'r': 'same'} if ours and {let(x) for x in split(got[0])} == {let(x) for x in split(ours)} else {'r': 'fixed', 't': got[0]}
        else: res[c] = {'r': 'unsure', 'why': 'not fully read' if ours else 'no list'}
    json.dump(res, open(out, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    from collections import Counter; print(Counter((r['r'], c in by, bool(by.get(c, {}).get('t'))) for c, r in res.items()))
if __name__ == '__main__': main(*sys.argv[1:5])
