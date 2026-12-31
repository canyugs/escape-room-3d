# 音效

所有聲音都在瀏覽器裡用程式合成，沒有音檔，也沒有下載任何素材。
示範頁：<http://localhost:4182/src/modules/audio/demo.html>

## 介面

```js
import { createAudio, SOUND_NAMES, LOOP_NAMES } from './index.js';

const audio = createAudio();
button.onclick = () => audio.unlock();   // 瀏覽器規定：要在使用者操作裡呼叫
audio.play('switch', { volume: 0.8, position: [1, 1.2, -2] });
const fan = audio.loop('computer_fan', { position: [0, 0.4, -1], volume: 1, fade: 0.6 });
fan.setVolume(0.5); fan.stop();
audio.setListener(camera.position, direction);   // 陣列或 Vector3
audio.setMuted(true); audio.isMuted();
audio.setVolume(0.7); audio.getVolume(); audio.dispose();
```

- `unlock()` 之前、靜音中或名稱不存在時，`play` 回傳 `false`。`unlock()` 之前呼叫的 `loop` 會在解鎖後開始。
- `worker.js` 跟著網頁一起下載；解鎖後，它會在旁邊的執行緒先把音效一個一個算好，第一次播放就不會卡住畫面；還沒算到的才在畫面那邊現算。循環音也在旁邊算，算好才開始。不能用 Worker，或自己給 `context` 時，全部照舊現算。`audio.made` 看得到算好幾個（`ready`）、其中幾個是在畫面那邊算的（`here`）、還剩幾個（`left`）。
- 給 `position` 就有立體定位與距離衰減；不給就是一般播放。
- 每個音效有 4 個變化版本，不會連續重複，播放速度與音量也會小幅隨機。
- 電視頻道目前有 6 種：輕音樂、溪流鳥鳴、聽不清的談話、煮菜、球賽、雜訊；`tv_channel_7` 之後循環使用。

## 新增聲音

- 單次音效：在 `sounds.js` 的 `ONE` 加一行 `名稱: [秒數, 峰值, (k, r) => { … }]`。`k` 是混音工具（`add`、`noise`、`modes`、`tone`），`r` 是亂數。`thud`、`click`、`rustle`、`creak`、`knock` 可以直接組合。
- 循環音：在 `loops.js` 的 `LOOPS` 加一項 `名稱: [峰值, (sr, r) => 樣本]`，用 `bed()` 做出接得起來的底噪；電視頻道則加到 `CHANNELS`。

加完後名稱會自動出現在示範頁。
峰值與接縫檢查：`node src/modules/activities/verify.mjs`。

音質沒有經過人耳確認，需要實際聽過再調整。
