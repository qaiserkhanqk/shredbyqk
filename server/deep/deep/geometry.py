"""Cameras, calibration, synchronisation and triangulation for two phone videos (Path A).

Camera model: pinhole, no lens distortion (phone video is already undistorted well enough for this use).
Convention: x_cam = R @ X_world + t;  pixel = K @ x_cam / z.

Calibration, in order of preference:
1. Checkerboard (optional): an 8 x 6 board of 3 cm squares (7 x 5 inner corners) seen by both phones in the first
   seconds gives each camera's position relative to the board, so metric scale comes from the squares.
2. The athlete's still pose: the same body keypoints seen by both phones over many frames are point matches, which
   give the relative camera position (essential matrix, then refined by minimising reprojection error). Scale comes
   from the athlete's height (thigh + shank are about 0.491 of standing height, Winter 2009).
"""
import math

import numpy as np

from .names import KPI

LEG_FRACTION = 0.491  # (hip->knee + knee->ankle) / standing height, Winter DA, Biomechanics (2009), table 4.1
IPHONE_HFOV_DEG = 69.4  # 26 mm-equivalent main camera across the long side of the frame


# ---------- Cameras ----------

def intrinsics(w, h, hfov_deg=IPHONE_HFOV_DEG, focal_px=None):
    """3x3 camera matrix; the field of view is across the LONG side (true for portrait and landscape phone video)."""
    f = float(focal_px) if focal_px else (max(w, h) / 2) / math.tan(math.radians(hfov_deg) / 2)
    return np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]], float)


def projection(K, R, t):
    return K @ np.hstack([R, np.reshape(t, (3, 1))])


def project(K, R, t, X):
    """X (..., 3) world -> pixels (..., 2) and depth (...)."""
    x = np.asarray(X, float) @ R.T + np.reshape(t, (1, 3))
    z = x[..., 2]
    uv = x[..., :2] / np.where(np.abs(z) < 1e-9, 1e-9, z)[..., None]
    return uv * [K[0, 0], K[1, 1]] + [K[0, 2], K[1, 2]], z


def rodrigues(r):
    r = np.asarray(r, float)
    th = np.linalg.norm(r)
    if th < 1e-12:
        return np.eye(3)
    k = r / th
    Kx = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(th) * Kx + (1 - math.cos(th)) * Kx @ Kx


def rot_to_vec(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1)
    th = math.acos(c)
    if th < 1e-9:
        return np.zeros(3)
    if abs(th - math.pi) < 1e-6:  # 180 degrees: axis from the symmetric part
        w, v = np.linalg.eigh((R + np.eye(3)) / 2)
        return v[:, np.argmax(w)] * th
    return th / (2 * math.sin(th)) * np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])


# ---------- Triangulation ----------

def triangulate(Ps, uv, w=None):
    """Weighted linear triangulation (DLT).

    Ps: (C, 3, 4) projection matrices. uv: (C, N, 2) pixels. w: (C, N) confidences (0 = ignore).
    Returns X (N, 3), with NaN where fewer than two cameras have weight."""
    Ps, uv = np.asarray(Ps, float), np.asarray(uv, float)
    C, N = uv.shape[:2]
    w = np.ones((C, N)) if w is None else np.nan_to_num(np.asarray(w, float))
    w = np.where(np.isfinite(uv).all(-1), w, 0.0)
    uvz = np.nan_to_num(uv)
    A = np.zeros((N, 2 * C, 4))
    for c in range(C):
        P = Ps[c]
        A[:, 2 * c] = (uvz[c, :, 0:1] * P[2] - P[0]) * w[c, :, None]
        A[:, 2 * c + 1] = (uvz[c, :, 1:2] * P[2] - P[1]) * w[c, :, None]
    _, _, vt = np.linalg.svd(A)
    Xh = vt[:, -1]
    X = Xh[:, :3] / np.where(np.abs(Xh[:, 3:]) < 1e-12, 1e-12, Xh[:, 3:])
    X[(w > 0).sum(0) < 2] = np.nan
    return X


def reprojection_error(cams, X, uv, w=None):
    """Mean pixel error per camera over points with weight > 0. cams: [(K, R, t)]."""
    out = []
    for c, (K, R, t) in enumerate(cams):
        p, _ = project(K, R, t, X)
        e = np.linalg.norm(p - uv[c], axis=-1)
        m = np.isfinite(e) & ((w[c] > 0) if w is not None else True)
        out.append(float(np.mean(e[m])) if m.any() else float("nan"))
    return out


# ---------- Synchronisation ----------

def motion_signal(kp2d, conf, min_conf=0.3):
    """A view-independent 1D signal: total keypoint speed, divided by the person's size in the image. kp2d (T, J, 2)."""
    kp = np.where((conf >= min_conf)[..., None], kp2d, np.nan)
    size = np.nanmedian(np.nanmax(kp[..., 1], 1) - np.nanmin(kp[..., 1], 1))
    v = np.linalg.norm(np.diff(kp, axis=0), axis=-1) / (size if np.isfinite(size) and size > 0 else 1.0)
    s = np.nanmean(v, axis=1)
    s = np.where(np.isfinite(s), s, 0.0)
    return np.concatenate([[0.0], s])


def find_lag(a, b, hz, max_lag_s=3.0, prior_s=None, window_s=0.5):
    """Seconds to ADD to video b's clock so it lines up with video a (b(t + lag) == a(t)). Normalised
    cross-correlation of the motion signals; sub-frame peak by parabola. prior_s narrows the search
    (for example the start-time difference the two-phone recorder already knows)."""
    a = (a - a.mean()) / (a.std() + 1e-9)
    b = (b - b.mean()) / (b.std() + 1e-9)
    n = int(round(max_lag_s * hz))
    lags = range(-n, n + 1)
    if prior_s is not None:
        c, wn = int(round(prior_s * hz)), int(round(window_s * hz))
        lags = range(c - wn, c + wn + 1)
    best, scores = None, {}
    for L in lags:
        if L >= 0:
            x, y = a[: len(a) - L] if L else a, b[L:]
        else:
            x, y = a[-L:], b[: len(b) + L]
        m = min(len(x), len(y))
        if m < hz:  # need at least a second of overlap
            continue
        sc = float(np.dot(x[:m], y[:m]) / m)
        scores[L] = sc
        if best is None or sc > scores[best]:
            best = L
    if best is None:
        return 0.0, 0.0
    l0, l1, l2 = scores.get(best - 1), scores[best], scores.get(best + 1)
    frac = 0.0
    if l0 is not None and l2 is not None and (l0 - 2 * l1 + l2) != 0:
        frac = 0.5 * (l0 - l2) / (l0 - 2 * l1 + l2)
    return (best + frac) / hz, l1


def shift_series(ts, values, lag_s, ts_out):
    """values (T, ...) sampled at ts, shifted by lag_s, resampled at ts_out; NaN outside the recording."""
    src = np.asarray(ts, float) - lag_s
    v = np.asarray(values, float)
    flat = v.reshape(len(v), -1)
    out = np.full((len(ts_out), flat.shape[1]), np.nan)
    inside = (ts_out >= src[0]) & (ts_out <= src[-1])
    for j in range(flat.shape[1]):
        col = flat[:, j]
        ok = np.isfinite(col)
        if ok.sum() >= 2:
            out[inside, j] = np.interp(ts_out[inside], src[ok], col[ok])
    return out.reshape((len(ts_out),) + v.shape[1:])


# ---------- Calibration from the athlete ----------

def _normalise(K, uv):
    return (uv - [K[0, 2], K[1, 2]]) / [K[0, 0], K[1, 1]]


def essential_8pt(x1, x2):
    """Normalised 8-point essential matrix from normalised image points (N, 2)."""
    A = np.column_stack([x2[:, 0] * x1[:, 0], x2[:, 0] * x1[:, 1], x2[:, 0], x2[:, 1] * x1[:, 0],
                         x2[:, 1] * x1[:, 1], x2[:, 1], x1[:, 0], x1[:, 1], np.ones(len(x1))])
    _, _, vt = np.linalg.svd(A)
    E = vt[-1].reshape(3, 3)
    u, s, vt = np.linalg.svd(E)
    return u @ np.diag([1, 1, 0]) @ vt


def _sampson(E, x1, x2):
    h1 = np.column_stack([x1, np.ones(len(x1))])
    h2 = np.column_stack([x2, np.ones(len(x2))])
    Ex1, Etx2 = h1 @ E.T, h2 @ E
    num = np.sum(h2 * Ex1, 1) ** 2
    return num / (Ex1[:, 0] ** 2 + Ex1[:, 1] ** 2 + Etx2[:, 0] ** 2 + Etx2[:, 1] ** 2 + 1e-12)


def essential_ransac(x1, x2, thresh=2e-3, iters=600, seed=0):
    rng = np.random.default_rng(seed)
    best, inl = None, None
    n = len(x1)
    for _ in range(iters):
        idx = rng.choice(n, 8, replace=False)
        E = essential_8pt(x1[idx], x2[idx])
        m = _sampson(E, x1, x2) < thresh ** 2
        if inl is None or m.sum() > inl.sum():
            best, inl = E, m
    if inl.sum() >= 8:
        best = essential_8pt(x1[inl], x2[inl])
    return best, inl


def pose_from_essential(E, x1, x2):
    """The (R, t) of camera 2 relative to camera 1 (|t| = 1) that puts most points in front of both cameras."""
    u, _, vt = np.linalg.svd(E)
    if np.linalg.det(u) < 0:
        u = -u
    if np.linalg.det(vt) < 0:
        vt = -vt
    W = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1]])
    best, score = None, -1
    I = np.hstack([np.eye(3), np.zeros((3, 1))])
    for R in (u @ W @ vt, u @ W.T @ vt):
        for t in (u[:, 2], -u[:, 2]):
            P2 = np.hstack([R, t[:, None]])
            X = triangulate([I, P2], np.stack([x1, x2]))
            z1 = X[:, 2]
            z2 = (X @ R.T + t)[:, 2]
            s = int(np.sum((z1 > 0) & (z2 > 0)))
            if s > score:
                best, score = (R, t), s
    return best


def refine_pair(K1, K2, R, t, uv1, uv2, w, refine_focal=True):
    """Minimise reprojection error over camera 2's pose (and both focal lengths). Points are re-triangulated inside
    the cost, so only 5-7 numbers are optimised. Returns (K1, K2, R, t)."""
    from scipy.optimize import least_squares

    def unpack(p):
        R2 = rodrigues(p[:3])
        th, ph = p[3], p[4]
        t2 = np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)])
        k1, k2 = K1.copy(), K2.copy()
        if refine_focal:
            k1[0, 0] = k1[1, 1] = K1[0, 0] * math.exp(p[5])
            k2[0, 0] = k2[1, 1] = K2[0, 0] * math.exp(p[6])
        return k1, k2, R2, t2

    def cost(p):
        k1, k2, R2, t2 = unpack(p)
        Ps = [projection(k1, np.eye(3), np.zeros(3)), projection(k2, R2, t2)]
        X = triangulate(Ps, np.stack([uv1, uv2]), np.stack([w, w]))
        r1, _ = project(k1, np.eye(3), np.zeros(3), X)
        r2, _ = project(k2, R2, t2, X)
        res = np.concatenate([(r1 - uv1) * w[:, None], (r2 - uv2) * w[:, None]]).ravel()
        res = np.nan_to_num(res, nan=50.0)
        if refine_focal:  # weak prior: phone focal lengths are roughly known
            res = np.concatenate([res, [p[5] * 200, p[6] * 200]])
        return res

    tn = t / np.linalg.norm(t)
    p0 = np.concatenate([rot_to_vec(R), [math.acos(np.clip(tn[2], -1, 1)), math.atan2(tn[1], tn[0])],
                         [0.0, 0.0] if refine_focal else []])
    sol = least_squares(cost, p0, loss="huber", f_scale=4.0, max_nfev=200)
    return unpack(sol.x)


def calibrate_from_person(K1, K2, kp1, c1, kp2, c2, min_conf=0.5, max_points=4000):
    """Relative pose of two phones from the athlete's keypoints seen at the same moments (already synchronised).
    kp: (T, J, 2) pixels, c: (T, J) confidence. Returns dict(K1, K2, R, t (unit length), inliers, points)."""
    m = (c1 >= min_conf) & (c2 >= min_conf) & np.isfinite(kp1).all(-1) & np.isfinite(kp2).all(-1)
    uv1, uv2 = kp1[m], kp2[m]
    w = np.sqrt(np.clip(c1[m] * c2[m], 0, 1))
    if len(uv1) < 30:
        raise ValueError("Not enough body points seen by both phones to calibrate.")
    if len(uv1) > max_points:
        idx = np.linspace(0, len(uv1) - 1, max_points).astype(int)
        uv1, uv2, w = uv1[idx], uv2[idx], w[idx]
    x1, x2 = _normalise(K1, uv1), _normalise(K2, uv2)
    # A body seen side-on is close to one plane (the sagittal plane), where the 8-point method can lock onto a wrong
    # answer. So: candidates from OpenCV's 5-point solver (much better on near-planar points) and from our own
    # 8-point RANSAC, each refined on all points; keep the one that reprojects best.
    cands = []
    for E, inl in _five_point(x1, x2) + [essential_ransac(x1, x2)]:
        if E is None or inl is None or inl.sum() < 8:
            continue
        R0, t0 = pose_from_essential(E, x1[inl], x2[inl])
        k1, k2, R, t = refine_pair(K1, K2, R0, t0, uv1, uv2, w)
        err = np.nanmedian(reprojection_error([(k1, np.eye(3), np.zeros(3)), (k2, R, t)],
                                              triangulate([projection(k1, np.eye(3), np.zeros(3)), projection(k2, R, t)],
                                                          np.stack([uv1, uv2]), np.stack([w, w])),
                                              np.stack([uv1, uv2]), np.stack([w, w])))
        cands.append((float(err) if np.isfinite(err) else 1e9, k1, k2, R, t, int(inl.sum())))
    if not cands:
        raise ValueError("Couldn't work out where the two phones were. Film with the phones further apart.")
    err, K1r, K2r, R, t, n_in = min(cands, key=lambda c: c[0])
    return {"K1": K1r, "K2": K2r, "R": R, "t": t, "inliers": n_in, "points": int(len(uv1)), "reprojPx": round(err, 2)}


def _five_point(x1, x2, thresh=2e-3):
    """Essential-matrix candidates from OpenCV's 5-point RANSAC on normalised points ([] when OpenCV is missing)."""
    try:
        import cv2
    except ImportError:
        return []
    E, mask = cv2.findEssentialMat(x1.astype(np.float64), x2.astype(np.float64), np.eye(3), method=cv2.RANSAC,
                                   prob=0.999, threshold=thresh)
    if E is None or mask is None:
        return []
    inl = mask.ravel().astype(bool)
    return [(E[i:i + 3], inl) for i in range(0, E.shape[0], 3)]


def metric_scale(X, height_m):
    """Factor that turns a triangulated body (T, J, 3, arbitrary units) into metres, from standing height."""
    legs = []
    for s in ("L", "R"):
        th = np.linalg.norm(X[:, KPI[s + "Knee"]] - X[:, KPI[s + "Hip"]], axis=-1)
        sh = np.linalg.norm(X[:, KPI[s + "Ankle"]] - X[:, KPI[s + "Knee"]], axis=-1)
        legs.append(th + sh)
    leg = float(np.nanmedian(np.concatenate(legs)))
    if not np.isfinite(leg) or leg <= 0:
        raise ValueError("Couldn't size the body from the two videos.")
    return LEG_FRACTION * height_m / leg


# ---------- Checkerboard ----------

def board_points(cols=7, rows=5, square_m=0.03):
    """Inner-corner positions of the board in its own frame (metres); 8 x 6 squares -> 7 x 5 inner corners."""
    g = np.mgrid[0:cols, 0:rows].T.reshape(-1, 2) * square_m
    return np.column_stack([g, np.zeros(len(g))])


def board_pose(gray, K, cols=7, rows=5, square_m=0.03):
    """(R, t) of the board in this camera, or None. Needs OpenCV (server image)."""
    import cv2

    for pattern in ((cols, rows), (rows, cols)):
        ok, corners = cv2.findChessboardCorners(gray, pattern, cv2.CALIB_CB_ADAPTIVE_THRESH + cv2.CALIB_CB_NORMALIZE_IMAGE)
        if not ok:
            continue
        corners = cv2.cornerSubPix(gray, corners, (11, 11), (-1, -1),
                                   (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1e-3))
        obj = board_points(pattern[0], pattern[1], square_m)
        ok, rvec, tvec = cv2.solvePnP(obj.astype(np.float32), corners, K, None, flags=cv2.SOLVEPNP_IPPE)
        if ok:
            return rodrigues(rvec.ravel()), tvec.ravel()
    return None


def relative_from_boards(pose1, pose2):
    """Camera 2 relative to camera 1, in metres, from each camera's view of the same board."""
    (R1, t1), (R2, t2) = pose1, pose2
    R = R2 @ R1.T
    return R, t2 - R @ t1


# ---------- World frame from the body ----------

def world_frame(X, standing=None):
    """Rotation and origin that put a body (T, J, 3) into OpenSim axes: Y up, X forward (where the athlete faces),
    Z to the athlete's right. Up = median ankle-to-neck direction while standing; this is how both paths level the body
    without a gravity sensor. Returns (Rw (3x3), origin (3,)) so that Xw = (X - origin) @ Rw.T."""
    sl = slice(None) if standing is None else standing
    ank = (X[sl, KPI["LAnkle"]] + X[sl, KPI["RAnkle"]]) / 2
    up = np.nanmedian(X[sl, KPI["Neck"]] - ank, axis=0)
    up /= np.linalg.norm(up)
    right = np.nanmedian(X[sl, KPI["RHip"]] - X[sl, KPI["LHip"]], axis=0)
    right = right - up * (right @ up)
    right /= np.linalg.norm(right)
    fwd = np.cross(up, right)
    Rw = np.stack([fwd, up, right])
    feet = X[:, [KPI[k] for k in ("LHeel", "RHeel", "LBigToe", "RBigToe")]].reshape(-1, 3)
    heights = (feet - np.nanmedian(ank, 0)) @ up
    origin = np.nanmedian(ank, 0) + up * np.nanpercentile(heights, 2)
    return Rw, origin


def standing_slice(X, seconds, hz):
    """Frames where the legs are straightest for `seconds` (used for scaling and the world frame)."""
    def knee(s):
        u = X[:, KPI[s + "Hip"]] - X[:, KPI[s + "Knee"]]
        v = X[:, KPI[s + "Ankle"]] - X[:, KPI[s + "Knee"]]
        c = np.sum(u * v, -1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(v, axis=-1) + 1e-9)
        return 180 - np.degrees(np.arccos(np.clip(c, -1, 1)))

    bend = np.nan_to_num((knee("L") + knee("R")) / 2, nan=180.0)
    n = max(1, min(len(bend), int(round(seconds * hz))))
    avg = np.convolve(bend, np.ones(n) / n, mode="valid")
    i = int(np.argmin(avg))
    return slice(i, i + n)


def view_angle_deg(Rcam_world_to_cam, facing_world):
    """Angle between the camera's viewing direction and the athlete's facing direction, folded into 0-90:
    0 = filming from the front or back, 90 = filming side-on."""
    view = Rcam_world_to_cam[2]  # camera z axis in world coordinates
    c = abs(float(np.dot(view, facing_world)) / (np.linalg.norm(view) * np.linalg.norm(facing_world) + 1e-12))
    return math.degrees(math.acos(min(1.0, c)))
