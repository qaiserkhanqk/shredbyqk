#!/bin/zsh
# Download SAME-Limb A1 trials for chosen conditions, reduce each to JSON, delete the .npz straight away.
set -u
B=https://huggingface.co/datasets/Tdongxu/A_Synchronized_Lower_Limb_AMG_sEMG_and_Mocap/resolve/main
D=${SAMELIMB_DIR:-$HOME/shred-eval-data/same-limb}
T=${SHRED_EVAL_TOOLS:-$HOME/shred-eval-tools}  # folder with a venv holding numpy
mkdir -p $D/raw $D/reduced
total=0
for c in quiet_stand quiet_sit deep_squat forward_lunge; do
  for i in $(seq -w 1 30); do
    u=user$i; out=$D/reduced/${u}_${c}_A1.json
    [[ -s $out ]] && continue
    f=$D/raw/${u}_${c}_A1.npz
    curl -sfL -o $f "$B/data/trials/$u/functional_action/$c/A1.npz" || { echo "miss $u $c"; rm -f $f; continue; }
    sz=$(stat -f %z $f); total=$((total+sz))
    $T/venv/bin/python -I $(dirname $0)/reduce.py $f $out || echo "fail $u $c"
    rm -f $f
  done
  echo "$c done, downloaded so far $((total/1000000)) MB"
done
