"""python -m body3d : start the server (model loads once, then one GPU worker runs the jobs in turn)."""
import logging

from . import config, model as body_model, perflab, pipeline
from .jobs import JobStore
from .server import serve


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    cfg = config.load()
    m = body_model.load(cfg)

    def runner(job, progress, deadline, on_frames_read):
        if hasattr(m, "i"):
            m.i = 0  # mock: restart its made-up squat
        o = job["opts"]
        return pipeline.run(job["video"], m, cfg, preset=o["preset"], height_m=o["height_m"], mass_kg=o["mass_kg"],
                            pitch_deg=o["pitch_deg"], bowl_arm=o["bowl_arm"], progress=progress, deadline=deadline,
                            on_frames_read=on_frames_read, segments=o.get("segments"))

    saver = (lambda user, opts, result: perflab.save(cfg, user, opts, result)) if perflab.enabled(cfg) else None
    store = JobStore(cfg, runner, saver)
    store.start()
    serve(cfg, store, cfg.model)


if __name__ == "__main__":
    main()
