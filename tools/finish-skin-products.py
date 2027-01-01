#!/usr/bin/env python3
"""Second step after tools/build-skin-products.py: the pack-photo checks and the products chosen by hand.
Run: python3 -I tools/finish-skin-products.py data/skin-products.json   (running it again changes nothing)

tools/skin-panels.json       what tools/check-skin-panels.py read on the packs (same, fixed), and near misses read by eye against the pack (eye). The list it holds is used, and the product gets v: 1 (list checked).
tools/skin-more-korean.json  real Korean products added on 30 December 2026: each photo and list looked at by hand. Same source and licence
                             (Open Beauty Facts, ODbL; photos CC BY-SA 3.0) with the date of its record.
tools/skin-body.json         creams and lotions made for the body: they get u: 'body' and are never picked for a face step.
tools/skin-names.json        names that were not in English: n is shown, was (kept as a) is still found by search and read by the safety checks.
Every product whose picture is chosen in tools/skin-cutouts.json (clean) also gets that picture here.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); load = lambda n: json.load(open(os.path.join(HERE, n)))
def main(path):
    D = json.load(open(path)); P = D['products']; by = {p['c']: p for p in P}
    pics = set(load('skin-cutouts.json')['clean'])
    for c, a in load('skin-more-korean.json').items():
        if c in by: continue
        p = {'c': c, 'd': a['d'], 'o': 'kr', 'b': a['b'], 'n': a['n'], 'k': a['k'], 't': a['t']}
        P.append(p); by[c] = p
    for c, x in load('skin-panels.json').items():
        if c in by: by[c]['t'] = x['t']; by[c]['v'] = 1
    B = load('skin-body.json'); body = {**B['maker'], **B['judgement']}; lost = [c for c in body if c not in by]
    if lost: sys.exit('skin-body.json names products that are not in the list: ' + ', '.join(lost))
    N = {c: x for c, x in load('skin-names.json').items() if c != 'about'}; lost = [c for c in N if c not in by and 'drop' not in N[c]]
    P[:] = [p for p in P if 'drop' not in N.get(p['c'], {})]
    if lost: sys.exit('skin-names.json names products that are not in the list: ' + ', '.join(lost))
    for p in P:
        x = N.get(p['c']); now = p.get('a', p['n'])
        if x and now != x['was']: sys.exit(f"skin-names.json: {p['c']} is now called {now!r}, not {x['was']!r}. Look at it again.")
        if x: p['n'] = x['n']; p['a'] = x['was']; p['k'] = x.get('k', p['k'])
        p.pop('u', None)
        if p['c'] in body: p['u'] = 'body'
        if p['c'] in pics and 'f' not in p: p['f'] = [{'p': p['c'] + '.webp', 'm': 'open'}]
    P.sort(key=lambda p: (['kr', 'jp', 'pk', 'gl'].index(p['o']), p['b'].lower(), p['n'].lower()))
    json.dump(D, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(P), 'products;', sum('t' in p for p in P), 'with a list;', sum(p.get('v') == 1 for p in P), 'checked on the pack')
main(sys.argv[1])
