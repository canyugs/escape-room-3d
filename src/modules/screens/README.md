# 電腦與電視

在專案根目錄執行下列指令，開啟 http://127.0.0.1:4181/demo.html。展示頁會在瀏覽器本機儲存畫面狀態。

```sh
python3 -m http.server 4181 --bind 127.0.0.1 --directory src/modules/screens
```

## 房間整合

- 從 `index.js` 匯入 `createComputer(options)` 和 `createTV(options)`。電腦畫布是 1280×720，電視畫布是 960×540。兩者初始開機。
- 各自建立 `THREE.CanvasTexture`，設定 `colorSpace = THREE.SRGBColorSpace`。每幀呼叫 `update(dtSeconds)`，只有回傳 `true` 時才設定該貼圖的 `needsUpdate = true`。注意挑選適合螢幕網格的 UV 朝向，畫面應為左上原點。
- 把命中點轉成由左上起算的 0–1 座標，呼叫 `pointer(type, u, v)`。拖曳從按下到放開都要繼續送到同一螢幕，離開螢幕時可傳出界座標。滾輪可選擇傳第四參數 `{ deltaY }`。方法回傳是否處理輸入。
- `power(boolean)` 控制電源，`isOn()` 讀取狀態。遙控器可呼叫電視的 `prevChannel()`、`nextChannel()` 和 `setVolume(0–1)`。`getState()` 回傳可序列化的純 JSON，讀回後交給 `setState(state)`。兩者可在 `options.onChange()` 通知時寫入房間存檔。還原時不觸發回呼。`dispose()` 停止繪製，貼圖由房間自行清理。
- `options.onSound(name)` 會送出電源、點擊、按鍵與畫筆提示音。若房間有背景音訊，可由電視狀態的 `on`、`channel`（從 0 起算）及 `volume` 控制相應音軌。

### 注音、拼音和手機鍵盤

在記事本文字區點擊後，以 `computer.acceptsText()` 判斷是否應聚焦房間頁面上的原生 `textarea`。對觸控裝置，請在使用者點擊事件內直接呼叫 `focus()`。建議使用可聚焦、低透明度且字級至少 16px 的元素。

- 用 `key({type:'composition',text})` 傳入尚未選字的內容作為預覽。
- `compositionend` 只送一次 `key({type:'text',text:event.data})`，然後清空暫存欄位。普通文字或貼上可由 `input` 轉成相同事件。跳過組字期間的 `input`。
- 方向鍵、刪除、換行交給 `key(event)`。螢幕鍵盤的刪除或換行也可從 `beforeinput` 轉成 `keydown`。採用原生文字橋接時，避免同時把可列印的 `keydown` 傳給電腦，以免重複輸入。展示頁的 `demo.js` 有完整範例。
- 房間在編輯時應暫停人物移動等全域快捷鍵。清空組字預覽可送 `key({type:'composition',text:''})`。

## 新增內容

- **頻道**　在 `channels.js` 新增名稱和工廠函式，依相同順序加入 `channelNames`、`channelFactories`。工廠可先在離屏畫布畫背景，回傳 `(ctx,time)`，只重畫會動的元素。前九台會自動對應數字鍵。
- **程式**　在 `computer.js` 的 `apps` 加入程式名稱、大小和配色，在 `glyph`、`drawWindow` 和輸入處理加上畫面與事件。只有內容實際改變時才通知畫面重繪。需要存檔的資料同時加入 `getState()`、`setState()`，每個螢幕的狀態上限是 300 KB。
