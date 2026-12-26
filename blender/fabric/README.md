# 布料：窗簾、被子、枕頭、抱枕、床包

這些布的形狀是模擬出來的，再減面、把細節烘成法線貼圖。要重做或調整時用這裡的腳本；平常建置網站用不到。

```
blender/fabric/make.sh            # 依序全做：貼圖 → 模擬 → 組回模型
blender/fabric/make.sh tex        # 只做布紋貼圖（需要 Python 的 numpy 與 Pillow）
blender/fabric/make.sh sim build  # 重跑模擬並組回模型
```
需要 Blender 5.3。不在 PATH 時用 `BLENDER=/路徑/blender`、`PYTHON=/路徑/python3` 指定。

**不會動到專案裡的 .blend。** 它讀現在的 `props/bed.blend`、`props/cushion.blend`、`room.blend`，換掉布的部分，另存到 `blender/fabric/out/`（可用 `FABRIC_OUT` 換地方，不進 git）。看過滿意再自己複製回去：

1. 先備份或提交原本的 `.blend`。手動改過布的形狀的話，複製回去就會被新結果取代。
2. `out/bed.blend`、`out/cushion.blend` → `blender/props/`，再執行 `blender -b --factory-startup --python blender/props/export.py -- bed cushion`。
3. `out/room.blend` → `blender/room.blend`。
4. 重烘光照：`npm run export`，再 `npm run build`、`npm test`。

## 檔案
| 檔案 | 做什麼 |
|---|---|
| `make.sh` | 執行順序，以及**現在房間用的參數** |
| `tex.py` | 亞麻、細棉、青年布、籃織的布紋 |
| `curtain.py` | 窗簾：Blender 布料模擬，從拉上到收攏，存五個開合形狀 |
| `soft.py`、`xpbd.py` | 被子、枕頭、抱枕：充氣雙層布的模擬與求解器 |
| `sheet.py` | 床包：繃在床墊上的布 |
| `build_bed.py`、`build_curtain.py` | 減面、UV、烘法線與遮蔽、組回 `.blend` |
| `view.py` | 快速看模擬結果的形狀：`blender -b --factory-startup -P blender/fabric/view.py -- duvet`（`cl`、`cr`、`duvet`、`pillow`、`cushion`） |
| `lib.py` | 共用函式 |

## 常調的參數（在 `make.sh`）
| 參數 | 意思 |
|---|---|
| `EXC` | 布比填充物大多少。越大越皺、越蓬鬆 |
| `BE` | 彎曲的柔軟度。越大越軟、皺摺越細 |
| `PR` | 被子的充氣壓力。越大越鼓 |
| `RUM` | 被子一開始弄亂的程度 |
| `LO` | 枕頭、抱枕的填充厚度 |
| `SEAM` | 縫線收緊的比例。越小，邊緣越皺 |
| `G` | 窗簾布身被拉向預設摺形的力道。越小垂得越自然，越大越整齊 |
| `SM` | 減面前平滑幾次 |
