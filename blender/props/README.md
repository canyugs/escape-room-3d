# 家具與小物模型

`.blend` 是唯一的原始檔，可以直接手動修改。沒有任何腳本會重建或覆寫它們；例外是下面「生活小物」「筷子槍」「飛鏢靶」與「窗外」四組，由程式產生。

## 匯出（只讀取 .blend）
```
blender -b --factory-startup --python blender/props/export.py          # 全部
blender -b --factory-startup --python blender/props/export.py -- desk  # 只匯出 desk.blend
```
12 本書在 `books.blend`，10 個積木在 `wood_blocks.blend`，其餘一個檔案一個物件。

## 編輯規則
- 最上層的 Empty 是物件；名稱含 `__` 的 Empty 是活動部件（原點就是轉軸）或標記點。請保留名稱與原點。
- 網格要放在所屬的 Empty 底下，UV 圖層一律叫 `UVMap`。匯出時才會合併。

## 方向
- 書直立，封面朝 +Z、書背在 -X；封面、封底、書背外側都是完整的 0-1 UV，可直接換上封面畫布。翻開封面：`__cover_front` 的 `rotation.y` 往負值轉。
- 櫃門打開：`cabinet__door_l` 往負、`cabinet__door_r` 往正轉 `rotation.y`。抽屜沿 +Z 拉出，最多約 0.40 公尺。
- 圖釘的牆面在 z=0，釘尖朝 -Z。吸頂燈原點在天花板，開關原點在牆面。

## 檢查
在專案根目錄開靜態伺服器後，瀏覽 `/blender/props/check/index.html`。

## 生活小物與線材（由程式產生）
`cables`、`lived_in`、`laundry_basket`、`phone`、`water_cup`、`magazine`、`paper_ball` 由 `livedin.py`（工具與貼圖）和 `livedin_items.py`（形狀與位置）產生。改完執行：
```
blender -b --factory-startup --python blender/props/livedin.py
blender -b --factory-startup --python blender/props/export.py -- cables lived_in laundry_basket phone water_cup magazine paper_ball
```
- 重新執行 `livedin.py` 會覆寫這七個 .blend；若改用手動編輯，就不要再執行它。
- `cables` 與 `lived_in` 直接用房間座標建模，擺在原點。移動桌子、螢幕、檯燈、電視或櫃子時，要一起改線材的控制點。
- 線只接固定的東西。手機的充電線躺在桌面，手機拿走後不會懸空。

## 筷子槍（由程式產生）
`chopstick_gun.blend` 由 `chopstick_gun.py` 產生，重新執行會覆寫它：
```
blender -b --factory-startup --python blender/props/chopstick_gun.py
blender -b --factory-startup --python blender/props/export.py -- chopstick_gun
```
- 模型側躺著存：槍口朝 +Z，扳機上端朝 +X。拿在手上時由 `src/interact/pickup.js` 轉正。
- 扣扳機：`chopstick_gun__trigger` 的 `rotation.y` 往負值轉。
- 掛橡皮筋的兩個標記點：`chopstick_gun__hook_front` 在槍口的溝，`chopstick_gun__hook_rear` 在扳機上端的缺口，會跟著扳機轉。
- 綁住竹筷的橡皮筋是外形的一部分，不能拆。

## 飛鏢靶（由程式產生）

`dartboard.blend` 由 `dartboard.py` 產生，重新執行會覆寫它：

```
blender -b --factory-startup --python blender/props/dartboard.py
blender -b --factory-startup --python blender/props/export.py -- dartboard
```

- 原點在靶心的背面，靶面朝 +Z。分區尺寸照 World Darts Federation 的規格，靶的厚度 38 公釐與鐵絲粗細是估計。
- 插著的三支鏢是活動部件 `dartboard__dart_1`～`dartboard__dart_3`：原點在鏢尖，鏢身往自己的 +Z 伸出去。插的位置、深度和角度寫在 `STUCK`。

## 窗外（由程式產生）
`blender/outside/` 依序執行 `atlas.py`（一般 Python，在該資料夾內執行）、`city.py`、`bake.py`（日夜光照，最花時間，`SPP` 可調取樣數）、`finish.py`，得到 `outside.blend`，再匯出並壓縮：
```
blender -b --factory-startup --python blender/props/export.py -- outside
python3 blender/props/quantize.py public/models/props/outside.glb
```
光已烘在它自己的貼圖裡，與房間的光照圖無關。材質欄位的用途寫在 `src/outside.js` 開頭。

## 陽臺（由程式產生）
`balcony.py` 產生 `balcony.blend`（地板、欄杆、矮花架、一大兩小三盆植物），光一起烘好，再匯出並壓縮：
```
blender -b --factory-startup --python-exit-code 1 -P blender/props/balcony.py            # 最後加 -- --low 改用 CPU，少用記憶體
blender -b --factory-startup --python blender/props/export.py -- balcony
python3 blender/props/quantize.py public/models/props/balcony.glb
```
植物從 `plant.blend` 改來，材質名 `leaf`、`terracotta` 沒有改。`Light` 圖的三個顏色是三種光：R 白天、G 房裡的吸頂燈、B 只有天光，由 `src/balcony.js` 照天色和開著的燈混合。同一種材質合成一份。
