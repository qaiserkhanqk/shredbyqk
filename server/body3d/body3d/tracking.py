"""Keep following one person: the biggest person in the first frames, then whoever overlaps them most."""
import numpy as np


def iou(a, b):
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    area = lambda r: max(0.0, r[2] - r[0]) * max(0.0, r[3] - r[1])
    u = area(a) + area(b) - inter
    return inter / u if u > 0 else 0.0


class OnePersonTracker:
    """Pick the athlete once, then follow them. A frame where they are lost returns None (filled in later)."""

    def __init__(self, min_iou=0.2):
        self.box, self.lost, self.min_iou = None, 0, min_iou

    def update(self, boxes):
        boxes = [np.asarray(b, dtype=float)[:4] for b in (boxes if boxes is not None else [])]
        if not boxes:
            self.lost += 1
            return None
        if self.box is None:
            # The athlete: the largest person (nearest the camera, normally the one being filmed).
            self.box = max(boxes, key=lambda b: (b[2] - b[0]) * (b[3] - b[1]))
            return self.box
        best = max(boxes, key=lambda b: iou(b, self.box))
        if iou(best, self.box) < self.min_iou:
            # Lost this frame. Never jump to a bystander; after max_lost frames the gap is too long to fill
            # and the analysis stops with a clear message (smoothing.fill_gaps).
            self.lost += 1
            return None
        self.box, self.lost = best, 0
        return best
