# Download and convert the two public rehab datasets on Modal; bring back only a compact BlazePose-shaped copy.
#
#   ~/.local/bin/modal run tools/rehab-eval/modal_prep.py [--out /path/to/folder]
#
# Raw data never touches the Mac: the zips sit in a Modal volume ("shred-rehab-eval-scratch"; delete it with
# `modal volume delete shred-rehab-eval-scratch` when finished). Nothing is deployed.
#
# Sources and licences (checked 2026-12-11):
#   UI-PRMD, Vakanski et al., Data 2018, doi 10.3390/data3010002, ODC PDDL (public domain). The University of Idaho page
#     is gone; the zips are fetched from the Internet Archive's 2024-07-07 copy of webpages.uidaho.edu/ui-prmd/.
#     Only the Vicon marker positions of the segmented episodes are used (100 Hz, mm, Z up, 39 Plug-in Gait markers).
#     The Kinect files store each joint relative to its parent in local axes, so they are not used.
#   IntelliRehabDS, Miron et al., Data 2021, doi 10.3390/data6050046, Zenodo 4610859, CC BY 4.0. SkeletonData.zip only
#     (Simplified/*.txt: Kinect v2, 25 joints, camera space in metres, 30 Hz). Never the depth-image zips.
#
# Output (to --out, default the session scratchpad): meta.json (episode index) and frames.bin (int16 millimetres,
# 30 frames/s, 21 BlazePose landmarks per frame: 0 7 8 11 12 13 14 15 16 19 20 23 24 25 26 27 28 29 30 31 32, x y z with
# Y up in a right-handed frame).
import modal

app = modal.App("shred-rehab-eval-prep")
vol = modal.Volume.from_name("shred-rehab-eval-scratch", create_if_missing=True)
img = modal.Image.debian_slim().apt_install("curl").pip_install("numpy")
WB = "https://web.archive.org/web/20240707id_/https://www.webpages.uidaho.edu/ui-prmd/"
URLS = {
    "uiprmd_seg.zip": WB + "Segmented%20Movements.zip",
    "uiprmd_seg_inc.zip": WB + "Incorrect%20Segmented%20Movements.zip",
    "irds_skeleton.zip": "https://zenodo.org/api/records/4610859/files/SkeletonData.zip/content",
}
LMS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]
UI_MOVES = ["m01", "m03", "m05", "m07", "m10"]  # deep squat, inline lunge, sit to stand, shoulder abduction, scaption
IRDS_GESTURES = ["0", "1", "2", "3", "4", "5"]  # elbow flexion L/R, shoulder flexion L/R, shoulder abduction L/R
PIG = "LFHD RFHD LBHD RBHD C7 T10 CLAV STRN RBAK LSHO LUPA LELB LFRM LWRA LWRB LFIN RSHO RUPA RELB RFRM RWRA RWRB RFIN LASI RASI LPSI RPSI LTHI LKNE LTIB LANK LHEE LTOE RTHI RKNE RTIB RANK RHEE RTOE".split()


@app.function(image=img, volumes={"/data": vol}, timeout=3600)
def prep():
    import os, subprocess, zipfile, io, json, re
    import numpy as np

    for name, url in URLS.items():
        p = f"/data/{name}"
        if not os.path.exists(p) or os.path.getsize(p) < 1e6:
            subprocess.run(["curl", "-sSL", "--retry", "5", "-o", p, url], check=True)
    vol.commit()

    def unit(v):
        n = np.linalg.norm(v, axis=-1, keepdims=True); n[n == 0] = 1; return v / n

    def fill_gaps(a):  # a: (T, M, 3); markers lost (0 or nan) are linearly interpolated over time
        a = a.copy(); bad = ~np.isfinite(a).all(-1) | (np.abs(a).sum(-1) == 0)
        t = np.arange(a.shape[0])
        for m in range(a.shape[1]):
            b = bad[:, m]
            if b.all(): continue
            if b.any():
                for k in range(3): a[b, m, k] = np.interp(t[b], t[~b], a[~b, m, k])
        return a

    def resample(a, src_hz, dst_hz=30):
        T = a.shape[0]; dur = (T - 1) / src_hz; n = int(np.floor(dur * dst_hz)) + 1
        ts, tt = np.arange(T) / src_hz, np.arange(n) / dst_hz
        out = np.empty((n,) + a.shape[1:])
        flat = a.reshape(T, -1); of = out.reshape(n, -1)
        for j in range(flat.shape[1]): of[:, j] = np.interp(tt, ts, flat[:, j])
        return out

    # ---- UI-PRMD Vicon -> BlazePose. Lab frame: x forward, y left, z up (mm). Output frame (x, z, -y): Y up, right-handed.
    def vicon_to_bp(a):
        M = {n: a[:, i] for i, n in enumerate(PIG)}
        midA, midP = (M["LASI"] + M["RASI"]) / 2, (M["LPSI"] + M["RPSI"]) / 2
        left = unit(M["LASI"] - M["RASI"]); fwd = unit(midA - midP); fwd = unit(fwd - (fwd * left).sum(-1, keepdims=True) * left)
        up = unit(np.cross(fwd, left))
        PW = np.linalg.norm(M["LASI"] - M["RASI"], axis=-1)[:, None]; PD = np.linalg.norm(midA - midP, axis=-1)[:, None]
        # Hip joint centres, Harrington et al. 2007 (J Biomech 40:595): from the pelvis width and depth.
        hjc = lambda s: midA + (-0.24 * PD - 9.9) * fwd + (-0.30 * PW - 10.9) * up + s * (0.33 * PW + 7.3) * left
        trunk_down = unit((midA + midP) / 2 - M["C7"])
        out = {}
        hf, hb = (M["LFHD"] + M["RFHD"]) / 2, (M["LBHD"] + M["RBHD"]) / 2
        face = unit(hf - hb)
        out[0] = hf + 30 * face - 50 * up  # nose: in front of and below the front head markers
        out[7] = (M["LFHD"] + M["LBHD"]) / 2 - 40 * up
        out[8] = (M["RFHD"] + M["RBHD"]) / 2 - 40 * up
        out[11] = M["LSHO"] + 40 * trunk_down; out[12] = M["RSHO"] + 40 * trunk_down  # acromion marker -> about joint centre
        out[13] = M["LELB"]; out[14] = M["RELB"]
        out[15] = (M["LWRA"] + M["LWRB"]) / 2; out[16] = (M["RWRA"] + M["RWRB"]) / 2
        out[19] = M["LFIN"]; out[20] = M["RFIN"]
        out[23] = hjc(1); out[24] = hjc(-1)
        out[25] = M["LKNE"] - 50 * left; out[26] = M["RKNE"] + 50 * left  # lateral knee marker -> about joint centre
        out[27] = M["LANK"] - 35 * left; out[28] = M["RANK"] + 35 * left  # lateral malleolus -> about joint centre
        out[29] = M["LHEE"]; out[30] = M["RHEE"]; out[31] = M["LTOE"]; out[32] = M["RTOE"]
        X = np.stack([out[i] for i in LMS], 1)
        return np.stack([X[..., 0], X[..., 2], -X[..., 1]], -1)

    episodes, chunks, off = [], [], 0

    def push(arr, **e):
        nonlocal off
        q = np.clip(np.round(arr), -32000, 32000).astype("<i2")
        chunks.append(q.tobytes()); e.update(n=int(arr.shape[0]), off=off); off += int(arr.shape[0]) * len(LMS); episodes.append(e)

    for zname, inc in [("uiprmd_seg.zip", False), ("uiprmd_seg_inc.zip", True)]:
        z = zipfile.ZipFile(f"/data/{zname}")
        for n in sorted(z.namelist()):
            mm = re.search(r"Vicon/Positions/(m\d\d)_s(\d\d)_e(\d\d)_positions(_inc)?\.txt$", n)
            if not mm or mm.group(1) not in UI_MOVES: continue
            a = np.loadtxt(io.TextIOWrapper(z.open(n)), delimiter=",")
            if a.ndim != 2 or a.shape[1] != 117 or a.shape[0] < 20: continue
            a = fill_gaps(a.reshape(-1, 39, 3))
            bp = resample(vicon_to_bp(a), 100)
            # The limb used: the wrist (shoulder movements) or ankle (lunge) that travels further. 3 = 15/16, 15/16 = ankles.
            iL, iR = (LMS.index(15), LMS.index(16)) if mm.group(1) in ("m07", "m10") else (LMS.index(27), LMS.index(28))
            path = lambda j: float(np.linalg.norm(np.diff(bp[:, j], axis=0), axis=-1).sum())
            side = "L" if path(iL) >= path(iR) else "R"
            push(bp, ds="uiprmd", subj=f"s{mm.group(2)}", move=mm.group(1), rep=int(mm.group(3)), label=0 if inc else 1, side=side, pos="standing", sess="1")

    z = zipfile.ZipFile("/data/irds_skeleton.zip")
    # Kinect v2 joint order: 0 SpineBase 1 SpineMid 2 Neck 3 Head 4 ShoulderL 5 ElbowL 6 WristL 7 HandL 8 ShoulderR 9 ElbowR
    # 10 WristR 11 HandR 12 HipL 13 KneeL 14 AnkleL 15 FootL 16 HipR 17 KneeR 18 AnkleR 19 FootR 20 SpineShoulder
    # 21 HandTipL 22 ThumbL 23 HandTipR 24 ThumbR. Camera space: x to the sensor's left, y up, z away (right-handed), metres.
    K = {7: None, 8: None, 0: 3, 11: 4, 12: 8, 13: 5, 14: 9, 15: 6, 16: 10, 19: 21, 20: 23, 23: 12, 24: 16, 25: 13, 26: 17, 27: 14, 28: 18, 29: 14, 30: 18, 31: 15, 32: 19}
    counts = {}
    for n in sorted(z.namelist()):
        mm = re.search(r"Simplified/(\d+)_(\d+)_(\d+)_(\d+)_(\d)_(\w+)\.txt$", n)
        if not mm or mm.group(3) not in IRDS_GESTURES: continue
        lab = mm.group(5)
        counts[lab] = counts.get(lab, 0) + 1
        if lab not in ("1", "2"): continue
        rows = [r for r in z.read(n).decode("latin1").splitlines() if r.strip()]
        try: a = np.array([[float(x) for x in r.split(",")[:75]] for r in rows])
        except ValueError: continue
        if a.ndim != 2 or a.shape[1] != 75 or a.shape[0] < 5: continue
        a = fill_gaps(a.reshape(-1, 25, 3)) * 1000.0
        lat = a[:, 4] - a[:, 8]; lat = lat / (np.linalg.norm(lat, axis=-1, keepdims=True) + 1e-9)
        out = []
        for i in LMS:
            if i == 7: out.append(a[:, 3] + 70 * lat - [0, 40, 0])
            elif i == 8: out.append(a[:, 3] - 70 * lat - [0, 40, 0])
            else: out.append(a[:, K[i]])
        push(np.stack(out, 1), ds="irds", subj=mm.group(1), sess=mm.group(2), move=mm.group(3), rep=int(mm.group(4)),
             label=1 if lab == "1" else 0, side="L" if mm.group(3) in ("0", "2", "4") else "R", pos=mm.group(6))
    meta = {"landmarks": LMS, "episodes": episodes, "irdsLabelCounts": counts}
    return json.dumps(meta).encode(), b"".join(chunks)


@app.local_entrypoint()
def main(out: str = "/private/tmp/claude-501/s/318321176662/scratchpad/rehab"):
    import os
    os.makedirs(out, exist_ok=True)
    m, f = prep.remote()
    open(os.path.join(out, "meta.json"), "wb").write(m)
    open(os.path.join(out, "frames.bin"), "wb").write(f)
    print("wrote", len(m), "bytes meta and", len(f), "bytes frames to", out)
