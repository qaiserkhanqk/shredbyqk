"""Summarise addbio_norms.py output against Shred's thresholds: per-person medians, then the spread across people
(median, 10th and 90th percentile, n) and the share of people (and of single reps/steps) that each rule would flag.

  python3 -I tools/norms/summarise.py <addbio.json>  > summary.txt
Standard library only.
"""
import sys, json, math, statistics as st
from collections import defaultdict


def pct(a, q):
    a = sorted(x for x in a if x is not None and math.isfinite(x))
    if not a: return float('nan')
    k = (len(a) - 1) * q; lo = math.floor(k); hi = math.ceil(k)
    return a[lo] + (a[hi] - a[lo]) * (k - lo)


def per_person(rows, key, group=lambda r: True):
    d = defaultdict(list)
    for r in rows:
        if group(r):
            v = key(r)
            if v is not None and math.isfinite(v): d[r['person']].append(v)
    return {p: st.median(v) for p, v in d.items() if v}


def line(name, rows, key, flag, group=lambda r: True, unit=''):
    pp = per_person(rows, key, group)
    vals = list(pp.values())
    singles = [key(r) for r in rows if group(r) and key(r) is not None and math.isfinite(key(r))]
    if not vals:
        return f'{name}: no data'
    fp = sum(1 for v in vals if flag(v)); fs = sum(1 for v in singles if flag(v))
    m = pct(vals, .5); f = (lambda v: f'{v:.2f}') if abs(m) < 2 else (lambda v: f'{v:.1f}')
    return (f'{name}: median {f(m)}{unit}, p10 {f(pct(vals, .1))}, p90 {f(pct(vals, .9))}, '
            f'n={len(vals)} people ({len(singles)} trials/reps) | flagged: {fp}/{len(vals)} people, {fs}/{len(singles)} single')


def main(path):
    R = json.load(open(path))
    run, sq, dj = R['run'], R['squat'], R['dj']
    out = []
    P = lambda *a, **k: out.append(line(*a, **k))
    speed = lambda r: r['trial']
    # ---------------- running
    for lab, g in [('Hamner 2 m/s', lambda r: r['dataset'] == 'Hamner2013' and r['trial'] == 'run200'),
                   ('Hamner 3 m/s', lambda r: r['dataset'] == 'Hamner2013' and r['trial'] == 'run300'),
                   ('Hamner 4 m/s', lambda r: r['dataset'] == 'Hamner2013' and r['trial'] == 'run400'),
                   ('Hamner 5 m/s', lambda r: r['dataset'] == 'Hamner2013' and r['trial'] == 'run500'),
                   ('Carter fast (treadmill)', lambda r: r['dataset'] == 'Carter2023'),
                   ('All running', lambda r: True)]:
        out.append(f'\n== RUN {lab}')
        P('belt/heel speed m/s', run, lambda r: r['speed'], lambda v: False, g)
        P('cadence spm (gait.js 160-190)', run, lambda r: r['cadence'], lambda v: v < 160 or v > 190, g)
        P('cadence < 160 (gait.js finding)', run, lambda r: r['cadence'], lambda v: v < 160, g)
        P('stance % (gait.js 25-45)', run, lambda r: r['stancePct'], lambda v: v < 25 or v > 45, g)
        P('contact ms (sprint.js >140 at top speed)', run, lambda r: r['contactMs'], lambda v: v > 140, g)
        P('foot ahead of hips, leg lengths (sprint.js >0.35)', run, lambda r: r['footAheadLeg'], lambda v: v > 0.35, g)
        P('foot ahead at touchdown (combine >0.30)', run, lambda r: r['footAheadLeg'], lambda v: v > 0.30, g)
        P('most-forward ankle (gait.js strike >0.32)', run, lambda r: r['zeniAheadLeg'], lambda v: v > 0.32, g)
        P('knee flex at contact 2D (gait.js >=12)', run, lambda r: r['kneeFlexIC2D'], lambda v: v < 12, g)
        P('overstride cm heel-pelvis (deep >30)', run, lambda r: r['overstrideCm'], lambda v: v > 30, g)
        P('shin angle at strike (deep >12)', run, lambda r: r['shinDeg'], lambda v: v > 12, g)
        P('swing knee max 2D (gait.js 80-130)', run, lambda r: r['swingKneeMax'], lambda v: v < 80 or v > 130, g)
        P('heel fold p95 (sprint.js <100)', run, lambda r: r['heelFold'], lambda v: v < 100, g)
        P('hip extension stance (gait.js >=5)', run, lambda r: r['hipExtStance'], lambda v: v < 5, g)
        P('trunk lean mean (gait.js 2-15)', run, lambda r: r['leanMean'], lambda v: v < 2 or v > 15, g)
        P('trunk lean (sprint.js >20 / combine >15)', run, lambda r: r['leanMean'], lambda v: v > 15, g)
        P('thigh other at toe-off (sprint.js <50 maxv)', run, lambda r: r['thighOtherAtToeOff'], lambda v: v < 50, g)
        P('thigh separation at touchdown (combine < -20)', run, lambda r: r['thighSep'], lambda v: v < -20, g)
        P('hip drop in stance, leg lengths (combine >0.08)', run, lambda r: r['hipDrop'], lambda v: v > 0.08, g)
        P('trunk-thigh max (perflab kneeDrive <70)', run, lambda r: r['trunkThighMax'], lambda v: v < 70, g)
    # ---------------- squats
    for lab, g in [('normal squats', lambda r: not r['asym']), ('deliberately asymmetric squats', lambda r: r['asym'])]:
        out.append(f'\n== SQUAT {lab}')
        both = lambda k, f=min: (lambda r: f(r[k + '_r'], r[k + '_l']))
        P('depth m (hip drop)', sq, lambda r: r['depthM'], lambda v: False, g)
        P('knee flexion model (deeper leg)', sq, both('kneeFlexModel', max), lambda v: v < 88, g)
        P('knee incl 2D side (squatdepth <=92 counts; flag = not counted)', sq, both('kneeIncl2D', min), lambda v: v > 92, g)
        P('thigh above horizontal side (squatdepth <=10)', sq, both('thighDeg', min), lambda v: v > 10, g)
        P('side depth NOT reached (knee>92 and thigh>10)', sq, lambda r: 1.0 if (min(r['kneeIncl2D_r'], r['kneeIncl2D_l']) > 92 and min(r['thighDeg_r'], r['thighDeg_l']) > 10) else 0.0, lambda v: v >= 0.5, g)
        P('front thighRatio (squatdepth <=0.38)', sq, lambda r: r['thighRatio'], lambda v: v > 0.38, g)
        P('knee flex for perflab shallowSquat (<80)', sq, both('kneeFlexModel', max), lambda v: v < 80, g)
        P('trunk lean at bottom (perflab >45)', sq, lambda r: r['trunkLean'], lambda v: v > 45, g)
        P('ankle dorsiflexion (perflab <25, worse side)', sq, both('ankleDF', min), lambda v: v < 25, g)
        P('shin from vertical (bodymap <28, worse side)', sq, both('shinFromVert', min), lambda v: v < 28, g)
        P('valgus FPPA 3D at bottom (perflab/lab3d >=10, worse knee)', sq, both('valgus3D', max), lambda v: v >= 10, g)
        P('kneeIn shin lengths (kneecave >0.14, worse knee)', sq, both('kneeIn', max), lambda v: v > 0.14, g)
        P('knee/ankle width ratio at bottom', sq, lambda r: r['kneeWidthRatio'], lambda v: False, g)
        P('width backstop (exercises.js <0.9*min(1,stand/0.75))', sq, lambda r: r['kneeWidthRatio'] / min(1.0, r['standKneeWidthRatio'] / 0.75), lambda v: v < 0.9, g)
        P('left-right knee flexion diff (perflab asym >10)', sq, lambda r: abs(r['kneeFlexModel_r'] - r['kneeFlexModel_l']), lambda v: v > 10, g)
    # KNEE_IN_DROP: rise against the person's own first two reps, within one set
    out.append('\n== SQUAT kneeIn rise against own first reps (KNEE_IN_DROP 0.08)')
    for lab, asym in [('normal', False), ('asym', True)]:
        sets = defaultdict(list)
        for r in sq:
            if r['asym'] == asym: sets[(r['person'], r['trial'])].append(r)
        rises, flagged, reps = [], 0, 0
        for key, rs in sets.items():
            rs.sort(key=lambda r: r['rep'])
            k = [max(r['kneeIn_r'], r['kneeIn_l']) for r in rs]
            if len(k) < 3: continue
            ref = min(0.14 - 0.08, sum(k[:2]) / 2)
            later = k[2:]
            rises.append(max(later) - sum(k[:2]) / 2)
            flagged += sum(1 for v in later if v > ref + 0.08); reps += len(later)
        out.append(f'{lab}: biggest rise per set median {pct(rises, .5):.3f}, p90 {pct(rises, .9):.3f}, n={len(rises)} sets; reps flagged {flagged}/{reps}')
    # ---------------- drop jumps
    for lab, g in [('normal drop jumps', lambda r: not r['asym']), ('deliberately asymmetric drop jumps', lambda r: r['asym'])]:
        out.append(f'\n== DROP JUMP {lab}')
        P('drop height m', dj, lambda r: r['dropM'], lambda v: False, g)
        P('FPPA max first 0.25 s (combine >10)', dj, lambda r: r['fppaMax25'], lambda v: v > 10, g)
        P('knee/ankle width ratio min (combine <0.8)', dj, lambda r: r['kneeAnkleRatioMin25'], lambda v: v < 0.8, g)
        P('combine kneeValgus rule (FPPA>10 or ratio<0.8)', dj, lambda r: 1.0 if (r['fppaMax25'] > 10 or r['kneeAnkleRatioMin25'] < 0.8) else 0.0, lambda v: v >= 0.5, g)
        P('trunk side lean (combine >10)', dj, lambda r: r['trunkSideMax25'], lambda v: v > 10, g)
        P('knee flex at contact 2D (combine <30 = stiff)', dj, lambda r: r['kneeFlexIC2D'], lambda v: v < 30, g)
        P('knee flex displacement 2D (combine <45 = stiff)', dj, lambda r: r['kneeFlexDisp2D'], lambda v: v < 45, g)
        P('valgus FPPA at deepest landing (lab3d >=10)', dj, lambda r: r['valgusAtDeepest'], lambda v: v >= 10, g)
        P('ground contact ms', dj, lambda r: r.get('contactMs'), lambda v: False, g)
        P('flight ms', dj, lambda r: r.get('flightMs'), lambda v: False, g)
        P('jump height cm (flight)', dj, lambda r: r.get('jumpCm'), lambda v: False, g)
        P('RSI m/s', dj, lambda r: r.get('rsi'), lambda v: False, g)
    people = {k: sorted({r['person'] for r in v}) for k, v in R.items()}
    out.insert(0, 'people: ' + json.dumps({k: len(v) for k, v in people.items()}) + ' ' + json.dumps(people))
    sexes = defaultdict(set)
    for k, v in R.items():
        for r in v: sexes[r['sex']].add(r['person'])
    out.insert(1, 'sex: ' + json.dumps({k: len(v) for k, v in sexes.items()}))
    print('\n'.join(out))


if __name__ == '__main__':
    main(sys.argv[1])
