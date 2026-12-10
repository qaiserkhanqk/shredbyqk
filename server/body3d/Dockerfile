# Shred server 3D analysis: SAM 3D Body (GPU) + OpenSim IK. Build:  docker build -t shred-body3d .
# Run (needs an NVIDIA GPU, 24 GB+ recommended, and the NVIDIA container toolkit):
#   docker run --gpus all -p 8790:8790 -v body3d-models:/models \
#     -e HF_TOKEN=... -e SUPABASE_URL=... -e SUPABASE_ANON_KEY=... -e ALLOW_ORIGIN=https://<app origin> shred-body3d
# HF_TOKEN is only needed for the first start (downloads the gated checkpoint into the /models volume).
FROM nvidia/cuda:12.4.1-cudnn-devel-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    MAMBA_ROOT_PREFIX=/opt/conda PATH=/opt/conda/envs/body3d/bin:/opt/conda/bin:$PATH \
    HF_HOME=/models/hf TORCH_HOME=/models/torch HOME=/models/home SAM3D_SRC=/opt/sam-3d-body PYOPENGL_PLATFORM=egl
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates git bzip2 build-essential \
      libgl1 libegl1 libglib2.0-0 ffmpeg && rm -rf /var/lib/apt/lists/*

# Python 3.11 + OpenSim from the official opensim-org conda channel (OpenSim is not on PyPI).
RUN curl -fsSL https://micro.mamba.pm/api/micromamba/linux-64/2.0.8 | tar -xj -C /usr/local bin/micromamba \
 && micromamba create -y -n body3d -c opensim-org -c conda-forge python=3.11 opensim=4.6 \
 && micromamba clean -a -y

WORKDIR /app
COPY requirements.txt requirements-gpu.txt ./
RUN pip install --no-cache-dir -r requirements-gpu.txt -r requirements.txt
# detectron2 at the commit SAM 3D Body pins (needs the CUDA compiler from this devel image).
RUN pip install --no-cache-dir --no-build-isolation --no-deps 'git+https://github.com/facebookresearch/detectron2.git@a1ce2f9'
# SAM 3D Body source at a pinned commit (code under the SAM Licence; weights come later from Hugging Face).
RUN git clone https://github.com/facebookresearch/sam-3d-body.git /opt/sam-3d-body \
 && cd /opt/sam-3d-body && git checkout b5c765a0d89d789985e186d396315e7590887b94

COPY fetch_assets.sh ./
RUN ./fetch_assets.sh /app/opensim_setup
COPY body3d ./body3d
COPY LICENCES.md README.md ./

RUN useradd -m -u 10001 body3d && mkdir -p /models /tmp/body3d && chown -R body3d /models /tmp/body3d
USER body3d
ENV BODY3D_OPENSIM_DIR=/app/opensim_setup BODY3D_WORK_DIR=/tmp/body3d
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=5s CMD curl -fs http://127.0.0.1:8790/body3d/health || exit 1
CMD ["python", "-m", "body3d"]
