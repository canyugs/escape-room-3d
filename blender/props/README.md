# 家具與小物模型

`.blend` 是唯一的原始檔，可以直接手動修改。沒有任何腳本會重建或覆寫它們。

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
