"""Real video files through the real reader and pipeline.run (mock body model). Skipped without OpenCV or ffmpeg."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fake_opensim"))
sys.path.insert(0, os.path.dirname(HERE))

try:
    import cv2  # noqa: F401
    HAVE = shutil.which("ffmpeg") is not None
except ImportError:
    HAVE = False

from body3d import pipeline  # noqa: E402
from body3d.config import Config  # noqa: E402
from body3d.fixtures import squat_keypoints  # noqa: E402
from body3d.model import MockBody  # noqa: E402
from body3d.video import VideoError, read_frames  # noqa: E402


def make(path, seconds, fps=60):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"testsrc=size=320x240:rate={fps}",
                    "-t", str(seconds), "-pix_fmt", "yuv420p", path], check=True)


@unittest.skipUnless(HAVE, "needs opencv-python-headless and ffmpeg")
class Video(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()

    def tearDown(self):
        self.tmp.cleanup()

    def test_reads_at_analysis_rate(self):
        p = os.path.join(self.tmp.name, "a.mp4")
        make(p, 3, fps=60)
        clip = read_frames(p, hz=30, max_seconds=20)
        self.assertAlmostEqual(clip.fps, 30, delta=0.5)
        self.assertAlmostEqual(len(clip.frames), 90, delta=2)

    def test_too_long_and_not_video(self):
        p = os.path.join(self.tmp.name, "long.mp4")
        make(p, 25, fps=10)
        with self.assertRaises(VideoError):
            read_frames(p, max_seconds=20)
        q = os.path.join(self.tmp.name, "x.mp4")
        with open(q, "wb") as fh:
            fh.write(b"not a video")
        with self.assertRaises(VideoError):
            read_frames(q)

    def test_run_end_to_end_deletes_video(self):
        p = os.path.join(self.tmp.name, "b.mp4")
        make(p, 5, fps=30)
        cfg = Config()
        cfg.opensim_dir, cfg.work_dir = os.path.join(HERE, "..", "opensim_setup"), self.tmp.name
        _, kps = squat_keypoints(seconds=6, hz=30)
        out = pipeline.run(p, MockBody(kps), cfg, on_frames_read=lambda: os.remove(p))
        self.assertFalse(os.path.exists(p))
        self.assertEqual(out["summary"]["preset"], "Squat / landing")
        self.assertGreater(out["info"]["frames"], 140)


if __name__ == "__main__":
    unittest.main()
