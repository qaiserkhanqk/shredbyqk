"""Video -> frames. OpenCV reads the file (it applies the phone's rotation flag). Frames stay in memory only."""
from dataclasses import dataclass


class VideoError(ValueError):
    """The video can't be used (format, too long, too short). The message is safe to show the user."""


@dataclass
class Clip:
    frames: list  # [(t_seconds, rgb ndarray HxWx3)]
    width: int
    height: int
    fps: float
    duration: float


def read_frames(path, hz=30.0, max_seconds=20.0):
    import cv2  # imported here so the API and tests run without OpenCV

    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise VideoError("This video format can't be read. Try MP4 or MOV.")
    try:
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        n = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        duration = n / fps if n and fps else 0.0
        if duration > max_seconds + 0.5:
            raise VideoError(f"The video is {duration:.0f} seconds long. Use a clip of {max_seconds:.0f} seconds or less.")
        step = max(1, round(fps / hz))
        frames, i = [], 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if i % step == 0:
                frames.append((i / fps, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)))
            i += 1
            if i / fps > max_seconds + 0.5:
                raise VideoError(f"Use a clip of {max_seconds:.0f} seconds or less.")
        if len(frames) < hz:  # under about a second
            raise VideoError("The video is too short. Film at least 2 seconds of the movement.")
        h, w = frames[0][1].shape[:2]
        return Clip(frames=frames, width=w, height=h, fps=fps / step, duration=i / fps)
    finally:
        cap.release()
