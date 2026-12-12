#!/usr/bin/env python3
"""Pull only the trials the bake-off needs out of OpenCap's LabValidation_withVideos.zip (standard library only).

  python3 -I tools/opencap_extract.py ZIP --list                       # what is inside (no extraction)
  python3 -I tools/opencap_extract.py ZIP OUT --cams 1,3 --activities squat,DJ,STS,walking --per-activity 1

Takes, for each chosen subject and trial: the mocap IK .mot, the mocap marker .trc, the videos of the chosen
cameras, each camera's calibration file and the session metadata. Then upload OUT with:
  ~/.local/bin/modal volume put shred-deep-bench OUT /opencap
Paths inside the zip are checked so nothing is written outside OUT.
"""
import argparse
import os
import re
import sys
import zipfile

VIDEO = (".avi", ".mov", ".mp4")
CAM = re.compile(r"(?:^|/)Cam(\d+)(?:/|_|$)")


def subject_of(name):
    m = re.search(r"(?i)(?:^|/)(subject\d+)(?:/|$)", name)
    return m.group(1) if m else None


def choose(names, cams, activities, per_activity, subjects):
    mots = [n for n in names if n.endswith(".mot") and "/IK/" in n and "Mocap" in n]
    picked, count = {}, {}
    for n in sorted(mots):
        s, trial = subject_of(n), os.path.basename(n)[:-4]
        if not s or (subjects and s not in subjects):
            continue
        act = next((a for a in activities if a.lower() in trial.lower()), None)
        if not act or count.get((s, act), 0) >= per_activity:
            continue
        has_videos = [v for v in names if subject_of(v) == s and v.lower().endswith(VIDEO)
                      and os.path.basename(v).lower().startswith(trial.lower())
                      and (m := CAM.search(v)) and int(m.group(1)) in cams]
        if len({int(CAM.search(v).group(1)) for v in has_videos}) < len(cams):
            continue
        count[(s, act)] = count.get((s, act), 0) + 1
        picked[(s, trial)] = [n] + has_videos
    keep = set()
    for (s, trial), files in picked.items():
        keep.update(files)
        for n in names:
            if subject_of(n) != s:
                continue
            base = os.path.basename(n)
            if base == trial + ".trc" and "MarkerData" in n and "Mocap" in n:
                keep.add(n)
            elif base.startswith("sessionMetadata.y"):
                keep.add(n)
            elif base.lower().startswith("cameraintrinsicsextrinsics") and (m := CAM.search(n)) and int(m.group(1)) in cams:
                keep.add(n)
    return sorted(picked), sorted(keep)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("zip")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--cams", default="1,3")
    ap.add_argument("--activities", default="squat,DJ,STS,walking")
    ap.add_argument("--per-activity", type=int, default=1)
    ap.add_argument("--subjects", default="")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    with zipfile.ZipFile(a.zip) as z:
        infos = {i.filename: i for i in z.infolist() if not i.is_dir()}
        names = list(infos)
        if a.list:
            for n in names:
                print(f"{infos[n].file_size / 1e6:10.1f} MB  {n}")
            return
        if not a.out:
            sys.exit("Give an output folder (or --list).")
        cams = [int(c) for c in a.cams.split(",")]
        trials, keep = choose(names, cams, [x for x in a.activities.split(",") if x], a.per_activity,
                              [s for s in a.subjects.split(",") if s])
        size = sum(infos[n].file_size for n in keep)
        print(f"{len(trials)} trials, {len(keep)} files, {size / 1e9:.2f} GB")
        for s, t in trials:
            print(" ", s, t)
        if a.dry_run:
            return
        out = os.path.realpath(a.out)
        for n in keep:
            dest = os.path.realpath(os.path.join(out, n))
            if not dest.startswith(out + os.sep):
                sys.exit(f"Refusing a path outside the output folder: {n}")
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with z.open(n) as src, open(dest, "wb") as dst:
                while chunk := src.read(1 << 20):
                    dst.write(chunk)
        print("done:", out)


if __name__ == "__main__":
    main()
