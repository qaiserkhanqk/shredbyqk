#!/bin/sh
# Fetch the OpenSim model and set-up files from opencap-core (Apache-2.0) at a pinned commit into opensim_setup/.
# The LaiUhlrich2022 model is OpenCap's modified Rajagopal 2016 full-body model.
set -eu
COMMIT=e5d29f12e725a2e14e6e4e85617834685f738753   # stanfordnmbl/opencap-core main, checked 2026-12-10
BASE="https://raw.githubusercontent.com/stanfordnmbl/opencap-core/$COMMIT/opensimPipeline"
DEST="${1:-$(dirname "$0")/opensim_setup}"
mkdir -p "$DEST/Geometry"
for f in Models/LaiUhlrich2022.osim Models/LaiUhlrich2022_markers_openpose.xml \
         Scaling/Setup_scaling_LaiUhlrich2022_openpose.xml IK/Setup_IK_openpose.xml; do
  curl -fsSL "$BASE/$f" -o "$DEST/$(basename "$f")"
done
curl -fsSL "https://raw.githubusercontent.com/stanfordnmbl/opencap-core/$COMMIT/LICENSE" -o "$DEST/LICENSE-opencap-core"
echo "OpenSim files in $DEST (opencap-core $COMMIT)"
