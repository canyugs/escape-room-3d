#!/bin/bash
# 重做窗簾、被子、枕頭、抱枕、床包。結果放在 out/，不會動到專案裡的 .blend。
# 用法：blender/fabric/make.sh [tex|sim|build ...]，不加參數就依序全做。模擬需要 build 之前先跑過 tex 與 sim。
set -euo pipefail
cd "$(dirname "$0")"; export FABRIC_OUT="${FABRIC_OUT:-$PWD/out}"; mkdir -p "$FABRIC_OUT"
B() { "${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 -P "$@"; }
tex() { "${PYTHON:-python3}" tex.py; }   # 需要 numpy 與 Pillow
sim() {   # 目前房間用的參數；想調整就改這裡
  G=.01 B curtain.py -- l
  G=.01 B curtain.py -- r
  RUM=.06 EXC=1.04 BE=3e-6 PR=16 B soft.py -- duvet
  LO=.125 EXC=1.035 SEAM=.95 LN=.035 DD=.5 B soft.py -- pillow
  LO=.10 EXC=1.015 SEAM=.96 LN=.02 RC=.03 B soft.py -- cushion
  B sheet.py
}
build() {
  SM=2 B build_bed.py -- ../props/bed.blend "$FABRIC_OUT/bed.blend" bed
  B build_bed.py -- ../props/cushion.blend "$FABRIC_OUT/cushion.blend" cushion
  B build_curtain.py -- ../room.blend "$FABRIC_OUT/room.blend"
}
for step in ${@:-tex sim build}; do "$step"; done
