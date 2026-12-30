#!/usr/bin/env python3
"""Build data/skin-products.json from the Open Beauty Facts export (run: python3 -I tools/build-skin-products.py export.csv.gz out.json [fda.json photos.txt]).

Data: Open Beauty Facts contributors, ODbL 1.0 (contents DbCL 1.0); photos CC BY-SA 3.0, cut out on a Mac (tools/skin-cutout.swift, tools/skin-cutouts.json, img/skin/CREDITS.txt).
fda.json (optional): labels from the US FDA open data (openFDA, CC0), sunscreens and creams sold in the USA by Korean and Japanese brands.
Every product keeps where it came from (s: "f" for FDA, otherwise Open Beauty Facts) and the date of that record (d).
The output is a derived database and stays under ODbL. Only face care from the brands below. No price, star or review is added.
"""
import csv, datetime, gzip, json, os, re, sys, unicodedata
CUTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skin-cutouts.json')
PICS = json.load(open(CUTS)); CLEAN, NOTFACE = set(PICS['clean']), set(PICS['notface'])  # every picture was looked at by hand
csv.field_size_limit(10**9)
BUILT = '2026-12-30'
# If a brand objects: True shows a drawn pack for every product, a list of brand names only for those (js/skinproducts.js decode).
PHOTOS_OFF = False
BRANDS = {
 'kr': "COSRX|Beauty of Joseon|Laneige|Innisfree|Some By Mi|Missha|Etude|SKIN1004=skin ?1004|Anua|Round Lab=round ?lab|Torriden|Isntree|Purito|Klairs|Dr.Jart+=dr\\.? ?jart|The Face Shop=the ?face ?shop|Nature Republic|Tonymoly=tony ?moly|Mediheal|Medicube|Haruharu Wonder=haruharu|Axis-Y=axis.y|Benton|Neogen|Sulwhasoo|Holika Holika=holika|Mizon|Banila Co=banila|Heimish|Numbuzin|Tirtir|Biodance|Dr.Ceuracle=ceuracle|By Wishtrend=wishtrend|Pyunkang Yul=pyunkang|Illiyoon|Aestura|Mixsoon|Goodal|iUNIK|Jumiso|Skinfood|Frudia|Erborian|Celimax|Abib|Rovectin|VT Cosmetics=vt|Belif|Hanskin|Dr. Althea=dr\\.? ?althea|Mary & May=mary ?&? ?(?:and ?)?may|The Saem=the ?saem|Purederm|Esfolio|Atomy|Farmstay|Centellian24=centellian|A'pieu=a['’ ]?pieu|Coxir|Kocostar|9wishes|Lagom|Leaders|Dewytree|I'm From=i['’ ]?m from|Too Cool For School=too ?cool ?for ?school|Hyggee|Meditherapy|Eqqualberry|House of Hur=house of hur|Bring Green=bring ?green|Ariul|Secret Key=secret ?key|Skin79|Bergamo|Arencia|JKosmec|Tocobo|Cell Fusion C=cell ?fusion|AHC|CNP Laboratory=cnp|IOPE|Mamonde|OHUI|Hera|Dr.G=dr\\.? ?g|d'Alba=d['’ ]?alba|Thank You Farmer=thank ?you ?farmer|Scinic|Lebelage|Beplain|Ma:nyo=ma:?nyo|Kahi|Jigott|Hanyul|Primera|Aromatica|Round A'Round=round ?a ?['’]?round|Make P:rem=make ?p:?rem|Isoi|Real Barrier=real ?barrier|Atopalm|Tiam|Nacific|It's Skin=it['’ ]?s ?skin",
 'jp': "Hada Labo=hada ?labo|Hada Labo=gokujyun|Bioré=bior[eé]|Shiseido|Anessa|Senka|DHC|Kosé=kos[eé]|SK-II|Muji|Curél=cur[eé]l|Melano CC=melano|Skin Aqua|Fancl|Minon|Kikumasamune|Tatcha|Sekkisei|Hatomugi|Lululun|Kracie|Sensai|Allie|Orbis",
 'pk': "Saeed Ghani|Conatural|Jenpharm|Hemani|Truly Komal|Rivaj|BeauBliss|Naturalize|Pond's=pond'?s|Himalaya",
 'gl': "CeraVe|Cetaphil|La Roche-Posay=la roche.posay|The Ordinary|Bioderma|Eucerin|Garnier|Neutrogena|Vichy|Avène=av[eè]ne|Uriage|Nivea|Olay|Simple|Kiehl's=kiehl|Clinique|The Body Shop|Sebamed|SVR|ISDIN|Nuxe|Caudalie|Aveeno|Mamaearth|Paula's Choice=paula.?s choice|The Inkey List=inkey list|Ducray|Noreva|Filorga|Byoma|Good Molecules|Drunk Elephant|Dermalogica|No7|A-Derma=a.derma|Embryolisse|Mario Badescu|Clarins|Lancôme=lanc[oô]me|Origins|Pixi|Sesderma|Heliocare|Beesline|Advanced Clinicals|Healthy Care|Jergens|Skin Laundry|Swiss Image=swiss.?image|Dr Organic=dr\\.?.?organic|L'Oréal Paris=l.?or[eé]al(?: paris)?",
}
B = [(o, b.split('=')[0], re.compile(r'(?<!\w)(?:' + (b.split('=')[1] if '=' in b else re.escape(b.lower())) + r')(?!\w)', re.I)) for o, l in BRANDS.items() for b in l.split('|')]
# Not face care, or not something to suggest. Checked before the kinds.
NOT = re.compile(r"colorista|glotion|\bheel|\bbb no|\boxy 5|nagellack|shamp|condition|apr[eè]s.shamp|hair|cheveu|capil|haar|\bbody\b|corps|k[oö]rper|corporal|hand|main|\bfoot|pied|deo|d[eé]odor|antitransp|anti-?perspir|roll.?on|toothp|dentif|shower|douche|dusch|ducha|\bbath|\bbain|intim|\bsoap\b|\bsavon|lipstick|rouge|mascara|foundation|fond de teint|make.?up(?! remov)|maquillage|concealer|eyeliner|nail|vernis|perfum|parfum|cologne|eau de toilette|baby|b[eé]b[eé]|kids|enfant|\bmen\b|homme|shav|rasa|\blip|l[eè]vre|labial|lippen|wipe|lingette|self.?tan|autobronz|after.?sun|apr[eè]s.soleil|spray|\bgift|coffret|\bkit\b|\bset\b|whiten|blanch|fairness|\bscar|cushion|bb cream|cc cream|lait corp|body.?(?:milk|lotion)|crayon|brow|blush|mouthw|elseve|elvive|raser|m[aã]os|bronz|itch|eczema|psoria|atopic|mist\b|brume|\btester|autobr|after|color naturals|frizz|fructis|styling|barbe|diaper|sleek|cold balm|facial fuel|t/gel|oral\b|botanical oil|deep moisture|sunsimed|powder|poudre|tint\b|elvital|nutrisse|preference|casting|\bolia\b|leave.?in|\bgloss\b|sp[uü]lung|studio line|ultra doux|aceite|\blash|rasier|doposole|corpo\b|cheek|scrub|gommage|lighten|\bwhite\b(?! (?:tea|lily|truffle|rice|flower|lotus|birch))", re.I)
KINDS = [
 ('sunscreen', r"spf|\bsun\b|sunscreen|sunblock|solaire|sonnen|\bsolar|\buv\b|anthelios|photoderm"),
 ('eye', r"\beyes?\b|yeux|augen|contorno"),
 ('mask', r"mask|masque|maske|mascarilla"),
 ('cleanser', r"clean|nettoy|wash|foam|mousse|micell|reinig|limpi|d[eé]maquill|makeup remov|face gel cleans"),
 ('exfoliant', r"exfol|peel|gommage|scrub|\baha\b|\bbha\b|glycolic|glycolique"),
 ('toner', r"toner|tonique|tonic|essence|softener|lotion tonique|\bpads?\b"),
 ('serum', r"serum|s[eé]rum|ampoule|booster|concentr|niacinamide|hyaluron"),
 ('moisturiser', r"cream|cr[eè]me|creme|crema|moistur|hydrat|lotion|emulsion|fluid|\bgel\b|balm|baume|soin"),
]
KINDS = [(k, re.compile(r, re.I)) for k, r in KINDS]
# Hair dye, and skin lighteners we do not suggest.
NOT_TEXT = re.compile(r"toluene-2,5-diamine|phenylenediamine|resorcinol|hydrogen peroxide", re.I)
# Only the "active ingredients" box, or directions, not the whole list.
PART = re.compile(r"\d\s*mg\s*/\s*g|%\s*w\s*/\s*w|excipient|active ingredient|\bapply\b|\bappliquer|\baplicar", re.I)
ACNE = re.compile(r"acne|blemish", re.I); ACNE_ACT = re.compile(r"salicyl|benzoyl|adapalen|azela|glycolic|lactic|retin|sulfur|succinic|niacinamide", re.I)
def names_of(s): return {re.sub(r'[^a-z0-9]+', ' ', x.lower()).strip() for x in re.split(r',(?!\d)|[•;·]| - |\. (?=[A-Z])', s)} - {''}
# Members read English: a name in another language is left out rather than translated.
OTHER = re.compile(r"[ğşßñãõøåłčřžęąćœ]|\b(?:de|la|le|les|du|des|et|pour|visage|cr[eè]me (?:de|visage|solaire|hydr\w*|main)|masque|mousse nett\w*|nettoyant\w*|eau|lait|soin|huile|solaire|jour|nuit|yeux|d[eé]maquillant|und|f[uü]r|mit|gesicht\w*|reinigung\w*|creme|sonnen\w*|tages\w*|nacht\w*|pflege|feuchtig\w*|gel limpi\w*|limpiador|con|para|piel|crema|agua|dia|noche|protector|facial hidra\w*|acqua|viso|latte|detergente|van|voor|hydraterende|schuimende|reiniging\w*|micellair|alles|regard|crème|creme|serum intensif|sérum|baume|gel moussant|aktivkohle|boutons|solkrem|ecran|zonne\w*|oog\w*|gezicht\w*|dag\w*|stuks|ansikts?\w*|och|og|til|krem\w*|y[uü]z|yoğun|hidratante|protetor|solar|antiedad|antirides|anti-\w+s peau|peaux?|hydratant\w*|raffermiss\w*|gommage|exfoliant (?:au|visage)|s[eé]rum (?:anti|visage)|ansigt\w*)\b", re.I)
SPF = re.compile(r'(?:spf|fps|lsf)\s*(\d+)|(\d+)\s*(?:spf|fps|lsf)', re.I)
def kind_of(name, cats):
    n = name.lower()
    if re.search(r'wash|cleans|micell|makeup remov|lavant|wasch|limpeza|d[eé]sincrust', n): return 'cleanser' if 'mask' not in n or 'foam' in n else 'mask'
    k = next((k for k, r in KINDS if r.search(n)), None)
    if k == 'serum' and re.search(r'cream|lotion', n) and not re.search(r'serum|ampoule|booster', n): k = 'moisturiser'
    if k == 'sunscreen':
        m = SPF.search(n); v = int(m.group(1) or m.group(2)) if m else None
        if v is not None and v < 30: k = 'moisturiser' # below SPF 30 is not the sunscreen step (js/skinactives.js, spf)
    if k: return k
    return next((k for k, r in KINDS if r.search(cats)), None)
clean = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFC', re.sub(r'<[^>]*>|&\w+;|[\x00-\x1f_*]', ' ', s or ''))).strip(' ,;.-|')
ACT = [(r'r[eé]tinol', 'retinol'), (r'r[eé]tinald[eé]hyde?', 'retinal'), (r"acide? salicyl\w+|[aá]cido salic[ií]l\w+|salicyls[aä]ure", 'salicylic acid'), (r"acide? glycol\w+|[aá]cido glic[oó]l\w+|glykols[aä]ure", 'glycolic acid'),
       (r"acide? lactique|[aá]cido l[aá]ctico|milchs[aä]ure", 'lactic acid'), (r"acide? mand[eé]lique", 'mandelic acid'), (r"acide? az[eé]la[iï]que|azelains[aä]ure", 'azelaic acid'), (r"acide? ascorbique|ascorbins[aä]ure", 'ascorbic acid'), (r"hydroquinon\b", 'hydroquinone')]
def inci(s):
    s = re.sub(r'(?<=[a-zé]) - (?=[a-z])', '', s)
    for a, b in ACT: s = re.sub(a, b, s, flags=re.I)
    return s
# Text from the rest of the pack. A list is cut at its own heading and at the first heading after it. When anything from
# the pack is still in it, the list is left out and the app says "Not checked": a wrong list is worse than none.
HEAD = re.compile(r"(?i)[\[(]?\b(?:ingr[eé]dients?|ingredientes?|ingredienten|inhaltsstoffe|inci)\b(?:\s*/\s*ingr\w+)*(?:\s*\([^)]*ml[^)]*\))?\s*[\])]?\s*[:;.|-]*[\s,]*")
TAIL = re.compile(r"(?i)[\[(]?\b(?:directions?|how to use|other information|warnings?|cautions?|precautions?|questions?|made in|please be aware|ingredients? lists?|uses?:|keep out|purpose|package label)\b")
PACK = re.compile(r"(?i)\b(?:ingr[eé]dient\w*|inhaltsstoffe|inci|directions?|how to use|warnings?|cautions?|precautions?|questions?|comments?|made in|fabriqu\w+|manufactur\w+|distribut\w+|laboratoires?|cedex|keep out|please be aware|trademark|rinse|avoid|conseils?|anwendung|modo de|dermatolog\w+|drug facts|the saem fresh|this formula|cosmetic for|derivative|ventes?|the face|read more|PET)\b|www|https?:|\.com\b")
def only_list(s):
    """The ingredient list alone, or '' when it cannot be cut out with certainty."""
    s = re.sub(r"(?i)\s*,?\s*\b(?:in)?active ingr[eé]dients?\b\s*[:.-]*\s*", ', ', s).strip(' ,')  # both parts of a US label belong to the list
    s = re.sub(r'(?i)\bdual-functional cosmetic for brightening and wrinkle improvement,\s*', '', s)  # the Korean label's legal line
    m = HEAD.search(s)
    if m and len(names_of(s[m.end():])) >= 8 and not re.match(r'(?i)lists?\b|ingr\w+ lists?', s[m.start():m.end() + 5].split(' ', 1)[-1]):
        if len(names_of(s[:m.start()])) >= 8: return ''  # two products in one pack: half a list would hide the other half
        s = s[m.end():]
    m = TAIL.search(s)
    if m and len(names_of(s[:m.start()])) >= 8: s = s[:m.start()]
    s = s.strip(' ,;-|[]' if s.count('[') != s.count(']') else ' ,;-|')
    return '' if PACK.search(s) else s
def latin(s): return sum(c.isascii() or 'À' <= c <= 'ɏ' for c in s) >= .9 * max(1, len(s))
# The official US label calls a sunscreen's filters "active ingredients": they are the first part of the list here.
FILTER = re.compile(r'(?i)\b(avobenzone|octinoxate|octisalate|octocrylene|homosalate|oxybenzone|ensulizole|ethylhexyl methoxycinnamate|ethylhexyl salicylate|zinc oxide|titanium dioxide)\b')
MAKEUP = re.compile(r"cushion|foundation|\bbb\b|\bcc\b|concealer|powder|pact|makeup|make-up|\bbase\b|primer|beige|ivory|porcelain|\btint(?!ed sun)|blush|lip|\bskin cover|\bno\. ?\d|#\d|\bn?\d{2}[nwc]?\d?\b(?! ?(?:ml|g|oz|\+))|sample|\bset\b|\bkit\b|beauty balm|\b(?:deep|light|medium|tan|fair)\b[- ]*(?:deep|light|medium|tan)?$|shade|light pink|natural\b(?! sun)", re.I)
# Typing errors and doubled brand names in the official record's own product names.
FIX = [('Hdrating', 'Hydrating'), ('Grrentea', 'Green Tea'), ('Pow Dery', 'Powdery'), ('Screenlotion 50G', 'Screen Lotion'), ('Suncream', 'Sun Cream'), ('Sungel', 'Sun Gel'), ('Sunstick', 'Sun Stick'), ('Mild sunscreen', 'Mild Sunscreen'), ('Skincare Milk Gb', 'Skincare Milk'), ('mild sunscreen Relief tube', 'Mild Sunscreen Relief Tube'), ('sunstick Protection bar', 'Sun Stick Protection Bar'), ('Aqua bomb - glow sunstick', 'Aqua Bomb Glow Sun Stick')]
AGAIN = re.compile(r"^(?:Dr\.Jart|Holika|Thankyou Farmer|Bringgreen|Roundaround|Round Around) ")
def loose(b): return r'[\W_]*'.join(re.escape(c) for c in re.sub(r'\W', '', b))  # "Dr. Althea" also finds "Dr.Althea"
def day(v): return datetime.datetime.fromtimestamp(int(v), datetime.timezone.utc).strftime('%Y-%m-%d') if v.isdigit() else v[:10]
def fda_rows(path, have):
    """Sunscreens (and a few creams) from the US FDA's open label data. Only a label with its filters and its whole list."""
    best = {}
    for r in json.load(open(path)).values():
        if (r.get('date') or '0') < '20230101': continue  # [J] older labels are often for a recipe no longer sold
        raw = clean(r['el']); m = FILTER.search(raw)
        name = clean(r['brand']) or (raw[:m.start()] if m else ''); name = re.sub(r'(?i)\b(\w+)(?: \1\b)+', r'\1', name).strip(' ,-')
        where = name + ' | ' + clean(r['maker']) + ' | ' + clean(r['panel'])
        hit = next(((o, b) for o, b, p in B if o in ('kr', 'jp') and p.search(name)), None) or next(((o, b) for o, b, p in B if o in ('kr', 'jp') and len(b) > 3 and p.search(where)), None)
        if not hit or not (4 <= len(name) <= 110) or not latin(name): continue
        if MAKEUP.search(name) or MAKEUP.search(clean(r['panel'])[:200]) or NOT.search(name) or ACNE.search(name): continue
        acts = list(dict.fromkeys(x.lower() for x in FILTER.findall(clean(r['act'])) or FILTER.findall(raw[len(name):len(name) + 200])))
        ing = re.sub(r'(?i)^\W*(?:in ?-?actives?|other|actives)?\s*(?:ingredients?)?\s*\W*', '', clean(r['inact'])); ing = re.split(r'(?i)\b(?:package label|keep out|directions|warnings?|made in|distribut|questions|other information|storage)\b', ing)[0].strip(' ,;.')
        ing = re.sub(r'(?i)\s*,?\s*other trace ingredients:\s*', ', ', re.sub(r'(?i)\s*belif original formula.*$', '', ing)); ing = only_list(ing)
        if len(names_of(ing)) < 8 or len(ing) > 6000 or not latin(ing) or NOT_TEXT.search(ing): continue
        sun = bool(acts) and not re.search(r'(?i)\b(cleans|toner|serum|mask)', name); kind = 'sunscreen' if sun else kind_of(name, '')
        spf = SPF.search(name) or SPF.search(clean(r['panel']))
        if sun and spf and int(spf.group(1) or spf.group(2)) < 30: kind = 'moisturiser'
        if not kind or (acts and not sun and not spf): continue
        if sum(c.isupper() for c in name) > .5 * sum(c.isalpha() for c in name) or name.islower(): name = re.sub(r"[A-Za-z][A-Za-z'’]*", lambda w: w[0].upper() if w[0].upper() in ('SPF', 'PA', 'UV', 'EX', 'AHA', 'BHA', 'PDRN', 'II', 'UVA', 'UVB', 'NMN', 'XP') else w[0].capitalize(), name)
        n = re.sub(r'(?i)^(?:dear,? )?' + re.escape(hit[1]) + r"\s*[-:,]?\s*", '', name) or name; n = re.sub(r'(?i)\s*broad spectrum\s*', ' ', n).strip(' ,-')
        for x, y in FIX: n = n.replace(x, y)
        n = AGAIN.sub('', n)
        key = (hit[1], re.sub(r'\W|spf|\d+|broadspectrum|sunscreen|suncream|sun', '', n.lower()))
        if len(n) < 4 or key in have or not sun and not acts or n.lower() == hit[1].lower(): continue
        p = {'c': r['set'], 's': 'f', 'd': '-'.join((r['date'][:4], r['date'][4:6], r['date'][6:8])), 'o': hit[0], 'b': hit[1], 'n': (n[0].upper() + n[1:])[:90], 'k': kind, 't': ', '.join(x[0].upper() + x[1:] for x in acts) + (', ' if acts else '') + ing}
        if key not in best or best[key]['d'] < p['d']: best[key] = p
    return list(best.values())
def main(src, out, fda=None, photos=None):
    rows, seen, why = [], {}, {}
    def drop(x): why[x] = why.get(x, 0) + 1
    with gzip.open(src, 'rt', encoding='utf-8', errors='replace') as f:
        for x in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            name = clean(x.get('product_name')); btxt = ((x.get('brands_en') or '') + ',' + (x.get('brands_tags') or '')).replace('-', ' ') + ' | ' + (x.get('brands_en') or '')
            hit = next(((o, b) for o, b, r in B if r.search(btxt)), None) or next(((o, b) for o, b, r in B if o != 'gl' and r.search(name)), None)
            here = [k for k, w in (('pk', 'Pakistan'), ('ae', 'United Arab Emirates')) if w in (x.get('countries_en') or '')]
            if not hit: continue
            cats = (x.get('categories_tags') or '')
            name = re.sub(r'[^\w\s%+&\'’.,()/!#-]', '', name).strip()
            if not (4 <= len(name) <= 140) or not latin(name) or OTHER.search(name) or re.search('[ıİ]', name): drop('name not English'); continue
            text = name + ' ' + (x.get('generic_name') or '')
            if NOT.search(text) or NOT.search(cats.replace('-', ' ')): drop('not face care'); continue
            kind = kind_of(name, cats)
            if not kind: drop('kind unknown'); continue
            ing = inci(clean(x.get('ingredients_text')))
            if NOT_TEXT.search(x.get('ingredients_text') or ''): drop('dye or lightener'); continue
            if PART.search(ing) or len(ing) > 6000 or len(names_of(ing)) < 8 or (ACNE.search(name) and not ACNE_ACT.search(ing)): ing = ''
            if len(ing) < 40 or ing.count(',') + ing.count('•') + ing.count(' - ') < 4 or not latin(ing): ing = ''
            img = x.get('image_small_url') or x.get('image_url') or ''
            if not img.startswith('https://images.openbeautyfacts.org/'): img = ''
            if not ing and not img: drop('no picture or ingredients'); continue
            code = re.sub(r'\D', '', x.get('code') or '')
            if code in NOTFACE: drop('the photo shows it is not face care'); continue
            name = re.sub(r'(?i)[ ,-]+(?:\d+ ?(?:ml|g|gm|oz)|2yrs prod)\b\.?$', '', name)
            n = re.sub(r'(?i)^(?:dear,? |skin )?' + loose(hit[1]) + r'(?![a-z])\s*[-:,]?\s*', '', name) or name
            n = n.replace('cleansing blam', 'cleansing balm').replace('Cleansing blam', 'Cleansing balm')
            p = {'c': code, 'd': day(x.get('last_modified_datetime') or x.get('last_modified_t') or ''), 'o': hit[0], 'b': hit[1], 'n': (n[0].upper() + n[1:])[:90], 'k': kind}
            if img: p['i'] = img.replace('https://images.openbeautyfacts.org/images/products/', '')
            if code in CLEAN: p['f'] = [{'p': code + '.webp', 'm': 'open'}]  # one entry per photo we may show: the file and its source (photoSources)
            if ing: p['t'] = ing
            if here: p['w'] = here  # where a contributor found it on sale
            key = (p['b'], re.sub(r'\W|\d+ ?(ml|g|oz)', '', n.lower()))
            score = (bool(ing), bool(img), len(ing))
            if key in seen:
                j = seen[key]
                if score > j[0]: rows[j[1]] = p; seen[key] = (score, j[1])
                drop('double'); continue
            seen[key] = (score, len(rows)); rows.append(p)
    # The same list under two unrelated brands is a data mistake: neither is trusted.
    L = [(p, names_of(p['t'])) for p in rows if 't' in p]; wrong = set()
    for i, (p, a) in enumerate(L):
        for q, b in L[i + 1:]:
            if p['b'] != q['b'] and len(a & b) > .85 * len(a | b): wrong |= {id(p), id(q)}
    for p in rows:
        if id(p) in wrong: p.pop('t'); why['copied list'] = why.get('copied list', 0) + 1
    rows = [p for p in rows if 't' in p or 'i' in p]
    if fda: rows += fda_rows(fda, {(p['b'], re.sub(r'\W|spf|\d+|broadspectrum|sunscreen|suncream|sun', '', p['n'].lower())) for p in rows if 't' in p})
    for p in rows:  # last, so that cleaning a list never changes which of two double records is kept
        if 't' in p:
            t = only_list(p['t'])
            if len(names_of(t)) >= 8 and len(t) >= 40: p['t'] = t
            else: del p['t']; drop('list could not be cut cleanly')
    base = 'https://images.openbeautyfacts.org/images/products/'
    if photos: open(photos, 'w').write(''.join(f"{p['c']} {base}{p['i'].replace('.200.jpg', '.full.jpg')}\n" for p in rows if 'i' in p))
    for p in rows:  # the app shows our own cut-out or a drawn pack, never the photo itself
        p.pop('i', None)
    rows.sort(key=lambda p: (['kr', 'jp', 'pk', 'gl'].index(p['o']), p['b'].lower(), p['n'].lower()))
    json.dump({'source': 'Open Beauty Facts contributors', 'url': 'https://world.openbeautyfacts.org', 'licence': 'ODbL 1.0; photos CC BY-SA 3.0', 'built': BUILT, 'fda': 'openFDA drug labels, CC0 1.0', 'photosOff': PHOTOS_OFF, 'photoSources': {'open': {'name': 'Open Beauty Facts', 'may': 'open licence', 'licence': 'CC BY-SA 3.0', 'url': 'https://creativecommons.org/licenses/by-sa/3.0/', 'edited': True}}, 'products': rows}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(rows), 'kept; left out', why)
    for o in BRANDS: r = [p for p in rows if p['o'] == o]; print(o, len(r), 'with ingredients', sum('t' in p for p in r), 'with picture', sum('f' in p for p in r), 'from FDA', sum(p.get('s') == 'f' for p in r))
    from collections import Counter; print(Counter(p['k'] for p in rows))
if __name__ == '__main__': main(*sys.argv[1:5])
