#!/bin/sh
# Both made-up members, one browser at a time. usage: both.sh <folder|work> <out>
export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules:$HOME/shredbyqk-testtools/node_modules TZ=Asia/Dubai
cd "$(dirname "$0")/../.." && for w in ${WHO:-new eight}; do node tools/simplify/measure.cjs --rev="$1" --out="$2" --who=$w ${3:-}; done
