"""Shred coaching thresholds vs lab-measured movement (AddBiomechanics 1.0, CC BY 4.0).

Reads AddBiomechanics .b3d subject files (OpenSim Rajagopal model, no arms) and computes, per person, the same
quantities Shred's camera rules read, so each threshold can be compared with how normal people actually move.

The app measures 2D angles from one phone camera (or 3D from two). Here a "virtual camera" is used instead: the
model's 3D joint centres are projected onto a side-on plane (forward, up) or a front-on plane (right, up), which is
an ideal orthographic camera with perfect landmarks. Real phone video adds perspective, clothing and landmark error
on top of this, so these numbers are a best case for the camera, not what the camera will read.

Run (needs nimblephysics, which only ships Python 3.9 wheels):
  uv venv --python 3.9 /some/venv && uv pip install --python /some/venv/bin/python nimblephysics numpy
  /some/venv/bin/python -I tools/norms/addbio_norms.py <folder of .b3d files> <out.json>

Files used on 2026-12-11: Hamner2013 (running 2-5 m/s, overground), Carter2023 (flatrun_fast, treadmill),
Uhlrich2023 (OpenCap lab set: squats, drop jumps). Each .b3d file is one person (Carter: one split of one person).
Downloaded files are untrusted data: run with -I, from outside the data folder.
"""
import sys, os, json, math, glob
import numpy as np
import nimblephysics as nimble

J = ['ground_pelvis', 'hip_r', 'knee_r', 'ankle_r', 'subtalar_r', 'mtp_r', 'hip_l', 'knee_l', 'ankle_l', 'subtalar_l', 'mtp_l', 'back']
JI = {n: i for i, n in enumerate(J)}
DOF = ['pelvis_tilt', 'pelvis_list', 'pelvis_rotation', 'pelvis_tx', 'pelvis_ty', 'pelvis_tz', 'hip_flexion_r', 'hip_adduction_r',
       'hip_rotation_r', 'knee_angle_r', 'ankle_angle_r', 'subtalar_angle_r', 'mtp_angle_r', 'hip_flexion_l', 'hip_adduction_l',
       'hip_rotation_l', 'knee_angle_l', 'ankle_angle_l', 'subtalar_angle_l', 'mtp_angle_l', 'lumbar_extension', 'lumbar_bending', 'lumbar_rotation']
DI = {n: i for i, n in enumerate(DOF)}
UP = np.array([0.0, 1.0, 0.0])
TOE_SCALE = 1.3  # heel→MTP joint × 1.3 ≈ heel→toe tip (the camera's toe landmark sits near the tip)
D = math.degrees


def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n == 0, 1, n)


def load_trial(s, trials):
    """Concatenate the segments of one original trial (in split order). Returns joint centres P (n,12,3), DOFs Q,
    per-foot vertical GRF (n,2; NaN where the segment has no dynamics pass), total raw plate vertical force, dt."""
    Ps, Qs, Gs, Rs = [], [], [], []
    for t in sorted(trials, key=s.getTrialSplitIndex):
        n = s.getTrialLength(t)
        npass = s.getTrialNumProcessingPasses(t)
        fr = s.readFrames(t, 0, n, includeSensorData=True, includeProcessingPasses=True)
        Ps.append(np.array([np.array(f.processingPasses[npass - 1].jointCenters).reshape(-1, 3) for f in fr]))
        Qs.append(np.array([np.array(f.processingPasses[npass - 1].pos) for f in fr]))
        dyn = s.getProcessingPassType(npass - 1) == nimble.biomechanics.ProcessingPassType.DYNAMICS if hasattr(s, 'getProcessingPassType') else npass >= 3
        g = np.full((n, 2), np.nan)
        if npass >= 3:
            gg = np.array([np.array(f.processingPasses[npass - 1].groundContactForce) for f in fr])
            miss = np.array([f.missingGRFReason != nimble.biomechanics.MissingGRFReason.notMissingGRF for f in fr])
            g = np.stack([gg[:, 1], gg[:, 4]], 1); g[miss] = np.nan
        Gs.append(g)
        Rs.append(np.array([sum(fp[1] for fp in f.rawForcePlateForces) if len(f.rawForcePlateForces) else np.nan for f in fr]))
    return np.concatenate(Ps), np.concatenate(Qs), np.concatenate(Gs), np.concatenate(Rs), s.getTrialTimestep(trials[0])


def frames(P):
    """Body frame per frame: right (hip_l→hip_r, horizontal), forward = up × right... OpenSim: X fwd, Y up, Z right."""
    right = P[:, JI['hip_r']] - P[:, JI['hip_l']]
    right[:, 1] = 0
    right = unit(right)
    fwd = unit(np.cross(UP, right))  # Y × Z = X
    return right, fwd


def sag(v, fwd):
    return np.stack([np.sum(v * fwd, -1), v[..., 1]], -1)  # (forward, up)


def front(v, right):
    return np.stack([np.sum(v * right, -1), v[..., 1]], -1)  # (right, up)


def incl2(a, b, c):
    """Included angle at b, 2D (deg)."""
    u, w = a - b, c - b
    cs = np.sum(u * w, -1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(w, axis=-1))
    return np.degrees(np.arccos(np.clip(cs, -1, 1)))


def from_vertical_fwd(top, bottom):
    """Angle of segment top→bottom from vertical, + when bottom is ahead (2D sagittal coords)."""
    d = bottom - top
    return np.degrees(np.arctan2(d[..., 0], -d[..., 1]))


def trunk_lean(Q):
    """Forward lean of the torso from vertical (deg, + forward). Rotation about +Z (right) tips the segment back."""
    return -np.degrees(Q[:, DI['pelvis_tilt']] + Q[:, DI['lumbar_extension']])


def trunk_side(Q):
    return np.degrees(Q[:, DI['pelvis_list']] + Q[:, DI['lumbar_bending']])


def fppa(H, K, A, side_sign_inward):
    """Frontal-plane projection angle (Shred kneetest.fppa / lab3d fpa): deviation from straight, + = knee towards midline.
    H, K, A: 2D front coords (right, up). side_sign_inward: direction of the midline along 'right' for this leg."""
    u, w = K - H, A - K
    ang = np.degrees(np.arctan2(u[..., 0] * w[..., 1] - u[..., 1] * w[..., 0], u[..., 0] * w[..., 0] + u[..., 1] * w[..., 1]))
    t = (K[..., 1] - H[..., 1]) / np.where(A[..., 1] - H[..., 1] == 0, 1e-9, A[..., 1] - H[..., 1])
    lineX = H[..., 0] + t * (A[..., 0] - H[..., 0])
    inward = np.sign((K[..., 0] - lineX) * side_sign_inward)
    return np.where(inward >= 0, np.abs(ang), -np.abs(ang))


# ---------------------------------------------------------------- running
def contacts_from_grf(f, dt, off=20.0, min_flight=0.04, min_contact=0.05, min_peak=200.0, allow_open=False):
    """Contacts on one force signal: start = first sample above `off` after at least `min_flight` s below it."""
    out, i, n = [], 0, len(f)
    below = 0
    while i < n:
        v = f[i]
        if not np.isfinite(v):
            below = 0; i += 1; continue
        if v < off:
            below += 1; i += 1; continue
        if below * dt >= min_flight:
            j = i
            while j < n and np.isfinite(f[j]) and f[j] >= off: j += 1
            if (j < n or allow_open) and (j - i) * dt >= min_contact and np.nanmax(f[i:j]) > min_peak:
                out.append((i, j - 1))
            i = j; below = 0; continue
        while i < n and np.isfinite(f[i]) and f[i] >= off: i += 1
        below = 0
    return out


def contacts_kinematic(P, dt, fwd):
    """Foot on the ground: lowest foot point near floor level and the heel moving slowly relative to the floor.
    For treadmills the belt moves the foot backward at belt speed, so use height only plus a 40 ms minimum."""
    out = {}
    for s in 'rl':
        h = np.minimum(P[:, JI['subtalar_' + s], 1], P[:, JI['mtp_' + s], 1])
        floor = np.percentile(h, 5)
        on = h < floor + 0.025
        c, st = [], None
        for i, v in enumerate(on):
            if v and st is None: st = i
            if not v and st is not None:
                if (i - st) * dt > 0.04 and st > 0: c.append((st, i - 1))
                st = None
        out[s] = c
    return out


def run_trial(P, Q, grf, dt, label):
    right, fwd0 = frames(P)
    fwd = np.tile(unit(np.nanmean(fwd0, 0))[None], (len(P), 1))  # straight line: one direction for the trial
    hipm = (P[:, JI['hip_r']] + P[:, JI['hip_l']]) / 2
    legs = {}
    for s in 'rl':
        legs[s] = np.linalg.norm(P[:, JI['hip_' + s]] - P[:, JI['ankle_' + s]], axis=-1)
    legLen = float(np.nanpercentile(np.concatenate(list(legs.values())), 95))
    if np.isfinite(grf).mean() > 0.8:
        cs = {'r': contacts_from_grf(grf[:, 0], dt), 'l': contacts_from_grf(grf[:, 1], dt)}
        src = 'grf'
        # Plates sometimes cover only part of a long treadmill trial; fall back to markers if they give too few steps.
        if len(cs['r']) + len(cs['l']) < max(6, 0.5 * len(P) * dt):
            cs = contacts_kinematic(P, dt, fwd); src = 'kin'
    else:
        cs = contacts_kinematic(P, dt, fwd); src = 'kin'
    S2 = lambda name: sag(P[:, JI[name]], fwd)
    hip2 = sag(hipm, fwd)
    lean = trunk_lean(Q)
    steps = []
    allic = sorted([(a, s) for s in 'rl' for a, b in cs[s]])
    for s in 'rl':
        o = 'l' if s == 'r' else 'r'
        H, K, A = S2('hip_' + s), S2('knee_' + s), S2('ankle_' + s)
        Ho, Ko = S2('hip_' + o), S2('knee_' + o)
        heel = S2('subtalar_' + s)
        kneeflex2 = 180 - incl2(H, K, A)
        thigh = from_vertical_fwd(H, K)
        thigh_o = from_vertical_fwd(Ho, Ko)
        for a, b in cs[s]:
            if a < 2 or b >= len(P) - 2: continue
            fwdA = (A[:, 0] - hip2[:, 0]) / legLen
            lo = max(0, a - int(0.15 / dt))
            zeni = float(np.max(fwdA[lo:a + 3]))
            nxt = [i for i, ss in allic if i > a]
            nxt_same = [x for x, y in cs[s] if x > a]
            win = slice(a, min(len(P), a + max(3, int(round(0.12 / dt)))))
            st = {
                'leg': s, 'icFrame': int(a),
                'contactMs': (b - a + 1) * dt * 1000,
                'stepS': (nxt[0] - a) * dt if nxt else np.nan,
                'strideS': (nxt_same[0] - a) * dt if nxt_same else np.nan,
                'footAheadLeg': float(fwdA[a]),                                   # sprint.js / combine td (ankle vs hips)
                'zeniAheadLeg': zeni,                                             # gait.js 'strike' (most-forward ankle)
                'overstrideCm': float((heel[a, 0] - hip2[a, 0]) * 100),           # deep events.py (heel vs pelvis)
                'shinDeg': float(from_vertical_fwd(K[a], A[a])),                  # deep events.py (+ = ankle ahead of knee)
                'kneeFlexIC2D': float(kneeflex2[a]),                              # gait.js contactKnee
                'kneeFlexICModel': float(D(Q[a, DI['knee_angle_' + s]])),
                'thighSep': float(thigh_o[a] - thigh[a]),                         # combine sep (free − stance thigh)
                'hipDrop': float((hip2[a, 1] - np.min(hip2[win, 1])) / legLen),   # combine drop
                'thighOtherAtToeOff': float(thigh_o[b]),                          # sprint.js thighAtToeOff
                'hipExtStance': float(-np.min(thigh[a:b + 1])),                   # gait.js hipExt
                'leanIC': float(lean[a]),
                'speedHeel': float(-np.median(np.diff(heel[a:b + 1, 0])) / dt) if b - a >= 3 else np.nan,
            }
            if nxt_same:
                st['swingKneeMax'] = float(np.max(kneeflex2[b:nxt_same[0] + 1]))
            steps.append(st)
    if len(steps) < 2:
        return None
    k2 = {s: 180 - incl2(S2('hip_' + s), S2('knee_' + s), S2('ankle_' + s)) for s in 'rl'}
    heelFold = max(float(np.percentile(k2['r'], 95)), float(np.percentile(k2['l'], 95)))
    trunkthigh = max(float(np.max(from_vertical_fwd(S2('hip_r'), S2('knee_r')) + lean)), float(np.max(from_vertical_fwd(S2('hip_l'), S2('knee_l')) + lean)))
    pelv_speed = float(np.median(np.abs(np.diff(hipm @ fwd[0]))) / dt)
    med = lambda k: float(np.nanmedian([x[k] for x in steps if k in x])) if any(np.isfinite(x.get(k, np.nan)) for x in steps) else float('nan')
    stride = med('strideS')
    step = stride / 2 if np.isfinite(stride) else med('stepS')
    out = {k: med(k) for k in ['contactMs', 'footAheadLeg', 'zeniAheadLeg', 'overstrideCm', 'shinDeg', 'kneeFlexIC2D', 'kneeFlexICModel',
                                'thighSep', 'hipDrop', 'thighOtherAtToeOff', 'hipExtStance', 'leanIC', 'swingKneeMax']}
    out.update({'label': label, 'nSteps': len(steps), 'contactSource': src, 'cadence': 60 / step if step > 0 else np.nan,
                'stancePct': 100 * med('contactMs') / 1000 / stride if np.isfinite(stride) else np.nan,
                'heelFold': heelFold, 'trunkThighMax': trunkthigh, 'leanMean': float(np.median(lean)), 'legLenM': legLen,
                'speed': pelv_speed if pelv_speed > 1.0 else med('speedHeel'), 'speedSource': 'pelvis' if pelv_speed > 1.0 else 'treadmill heel'})
    return out


# ---------------------------------------------------------------- squats
def local_minima(y, prom, gap):
    idx = []
    for i in range(1, len(y) - 1):
        lo, hi = max(0, i - gap), min(len(y), i + gap + 1)
        if y[i] == np.min(y[lo:hi]) and np.max(y[lo:i + 1]) - y[i] > prom and np.max(y[i:hi]) - y[i] > prom * 0.5:
            if not idx or i - idx[-1] > gap: idx.append(i)
    return idx


def knee_in(Pf, ref, s, inward):
    """kneecave.kneeIn for one leg on a virtual front camera. Pf: dict of 2D front coords for this frame."""
    shin = ref['shin_' + s]
    K, A = Pf['knee_' + s], Pf['ankle_' + s]
    cosT = min(1.0, abs(A[1] - K[1]) / shin)
    sinT = min(1.0, math.sqrt(max(0.0, 1 - cosT * cosT)))
    want = A[0] + ref['toe_' + s] * sinT / 0.62
    return (K[0] - want) * inward / shin


def squat_trial(P, Q, dt, label, stand=None):
    right, fwd = frames(P)
    hipm = (P[:, JI['hip_r']] + P[:, JI['hip_l']]) / 2
    y = hipm[:, 1]
    reps = local_minima(y, 0.15, int(0.8 / dt))
    if not reps:
        return None
    # standing reference: frames before the first rep where the hips are within 2 cm of their top
    pre = np.arange(0, reps[0])
    top = np.max(y[pre]) if len(pre) else np.max(y)
    standF = [i for i in pre if y[i] > top - 0.02] or [int(np.argmax(y))]
    F = {n: front(P[:, JI[n]], right) for n in J}
    Sg = {n: sag(P[:, JI[n]], fwd) for n in J}
    toe = lambda s, i: F['subtalar_' + s][i] + TOE_SCALE * (F['mtp_' + s][i] - F['subtalar_' + s][i])
    inward = {'r': -1.0, 'l': 1.0}  # midline is towards smaller 'right' for the right leg
    ref = {}
    for s in 'rl':
        ref['shin_' + s] = float(np.median([np.linalg.norm(F['knee_' + s][i] - F['ankle_' + s][i]) for i in standF]))
        ref['toe_' + s] = float(np.median([(toe(s, i)[0] - F['subtalar_' + s][i][0]) for i in standF]))  # + = towards right
        # kcToe is "toe x minus heel x" on screen; kneeIn adds it along +x. Our 'right' axis is the screen x of a front camera
        # mirrored (the person's right is screen left). Use the person's frame: outward turn of the right foot = +right.
    rise0 = float(np.median([np.mean([F['hip_r'][i][1] - F['knee_r'][i][1], F['hip_l'][i][1] - F['knee_l'][i][1]]) for i in standF]))
    standKneeW = float(np.median([abs(F['knee_r'][i][0] - F['knee_l'][i][0]) / abs(F['ankle_r'][i][0] - F['ankle_l'][i][0]) for i in standF]))
    lean = trunk_lean(Q)
    out = []
    for r in reps:
        w = slice(max(0, r - 1), r + 2)
        row = {'frame': int(r), 'depthM': float(top - y[r])}
        for s in 'rl':
            H, K, A = Sg['hip_' + s], Sg['knee_' + s], Sg['ankle_' + s]
            row['kneeFlexModel_' + s] = float(D(Q[r, DI['knee_angle_' + s]]))
            row['kneeIncl2D_' + s] = float(incl2(H[r], K[r], A[r]))
            d = K[r] - H[r]
            row['thighDeg_' + s] = float(D(math.atan2(-d[1], abs(d[0]))))   # + = hip above knee
            row['shinFromVert_' + s] = float(abs(from_vertical_fwd(K[r], A[r])))
            row['ankleDF_' + s] = float(D(Q[r, DI['ankle_angle_' + s]]))
            row['valgus3D_' + s] = float(fppa(F['hip_' + s][r], F['knee_' + s][r], F['ankle_' + s][r], inward[s]))
            Pf = lambda i: {k: F[k][i] for k in F}
            row['kneeIn_' + s] = float(np.median([knee_in(Pf(i), ref, s, inward[s]) for i in range(w.start, w.stop)]))
        row['thighRatio'] = float(np.mean([F['hip_r'][r][1] - F['knee_r'][r][1], F['hip_l'][r][1] - F['knee_l'][r][1]]) / rise0)
        row['kneeWidthRatio'] = float(abs(F['knee_r'][r][0] - F['knee_l'][r][0]) / abs(F['ankle_r'][r][0] - F['ankle_l'][r][0]))
        row['standKneeWidthRatio'] = standKneeW
        row['trunkLean'] = float(lean[r])
        out.append(row)
    return out


# ---------------------------------------------------------------- drop jumps
def dj_trial(P, Q, raw, dt, label):
    right, fwd = frames(P)
    foot = np.min(np.stack([P[:, JI[n], 1] for n in ['subtalar_r', 'mtp_r', 'subtalar_l', 'mtp_l']], 1), 1)
    floor = np.percentile(foot, 5)
    hipm = (P[:, JI['hip_r']] + P[:, JI['hip_l']]) / 2
    legLen = float(np.percentile(np.linalg.norm(P[:, JI['hip_r']] - P[:, JI['ankle_r']], axis=-1), 95))
    # Events from the force plates: landing = total vertical force rises past 20 N after the drop (feet were on the box,
    # off the plates); take-off = it falls below 20 N; second landing = it rises again. Needs plate data for the landing.
    f = np.where(np.isfinite(raw), raw, 0.0)
    cs = contacts_from_grf(f, dt, min_flight=0.03, allow_open=True)
    if not cs:
        return None
    ic, to = cs[0]
    to = to + 1
    ic2 = cs[1][0] if len(cs) > 1 else None
    if ic < 2 or np.max(foot[:ic]) - floor < 0.1:   # must come down from the box
        return None
    F = {n: front(P[:, JI[n]], right) for n in J}
    Sg = {n: sag(P[:, JI[n]], fwd) for n in J}
    inward = {'r': -1.0, 'l': 1.0}
    w25 = range(ic, min(len(P), ic + max(4, int(round(0.25 / dt)))))
    w35 = range(ic, min(len(P), ic + max(4, int(round(0.35 / dt)))))
    fp = max(max(fppa(F['hip_' + s][i], F['knee_' + s][i], F['ankle_' + s][i], inward[s]) for s in 'rl') for i in w25)
    ratio = min(abs(F['knee_r'][i][0] - F['knee_l'][i][0]) / abs(F['ankle_r'][i][0] - F['ankle_l'][i][0]) for i in w25)
    side = max(abs(trunk_side(Q)[i]) for i in w25)
    k2 = {s: 180 - incl2(Sg['hip_' + s], Sg['knee_' + s], Sg['ankle_' + s]) for s in 'rl'}
    flexIC = float(np.mean([k2[s][ic] for s in 'rl']))
    peak = float(np.mean([max(k2[s][i] for i in w35) for s in 'rl']))
    deep = min(w35, key=lambda i: hipm[i, 1])
    v3 = max(fppa(F['hip_' + s][deep], F['knee_' + s][deep], F['ankle_' + s][deep], inward[s]) for s in 'rl')
    out = {'label': label, 'fppaMax25': float(fp), 'kneeAnkleRatioMin25': float(ratio), 'trunkSideMax25': float(side),
           'kneeFlexIC2D': flexIC, 'kneeFlexDisp2D': peak - flexIC, 'valgusAtDeepest': float(v3),
           'kneeFlexICModel': float(np.mean([D(Q[ic, DI['knee_angle_' + s]]) for s in 'rl'])), 'dropM': float(np.max(foot[:ic]) - floor)}
    if ic2 is not None:
        ft = (ic2 - to) * dt
        out.update({'contactMs': (to - ic) * dt * 1000, 'flightMs': ft * 1000, 'jumpCm': 100 * 9.81 * ft * ft / 8})
        out['rsi'] = (out['jumpCm'] / 100) / (out['contactMs'] / 1000)
    return out


def main(folder, out_path):
    res = {'run': [], 'squat': [], 'dj': []}
    for path in sorted(glob.glob(os.path.join(folder, '*.b3d'))):
        name = os.path.basename(path)
        ds = name.split('__')[2].split('_')[0]
        person = ds + ':' + name.split('__')[3].split('_split')[0]
        s = nimble.biomechanics.SubjectOnDisk(path)
        meta = {'person': person, 'dataset': ds, 'sex': str(s.getBiologicalSex()), 'heightM': s.getHeightM(), 'massKg': s.getMassKg()}
        groups = {}
        for t in range(s.getNumTrials()):
            groups.setdefault(s.getTrialOriginalName(t), []).append(t)
        for on, ts in groups.items():
            low = on.lower()
            kind = ('run' if ('run' in low and 'walk' not in low) else 'squat' if 'squat' in low else
                    'dj' if low.startswith('dj') else None)
            if not kind:
                continue
            try:
                P, Q, grf, raw, dt = load_trial(s, ts)
            except Exception as e:
                print('skip', name, on, e, file=sys.stderr); continue
            if len(P) < 30:
                continue
            if kind == 'run':
                r = run_trial(P, Q, grf, dt, on)
                if r: res['run'].append({**meta, **r, 'trial': on})
            elif kind == 'squat':
                reps = squat_trial(P, Q, dt, on)
                for i, r in enumerate(reps or []):
                    res['squat'].append({**meta, **r, 'trial': on, 'rep': i, 'asym': 'asym' in low})
            else:
                r = dj_trial(P, Q, raw, dt, on)
                if r: res['dj'].append({**meta, **r, 'trial': on, 'asym': 'asym' in low})
        print(name, {k: len(v) for k, v in res.items()}, file=sys.stderr, flush=True)
    json.dump(res, open(out_path, 'w'), indent=0, default=float)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
