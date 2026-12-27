# 真實的房間

在瀏覽器裡走進一間現在的臥室兼書房。沒有劇情、沒有謎題，房間裡的東西都能真的用：有重量、會倒、會滾、會撞到別的東西，想怎麼做由你決定。純靜態網站，沒有外部連線，狀態只存在你自己的瀏覽器。

**直接玩：<https://canyugs.github.io/escape-room-3d/>**

## 執行
```
npm ci             # 照 package-lock.json 安裝（需要 Node.js 22.12 以上）
npm run dev        # 邊改邊看  http://localhost:4173
npm run build      # 產生 dist/
npm run preview    # 看建置結果 http://localhost:4173
npm test           # 開著上面任一個，再跑整套互動測試（需要安裝 Chrome）
```
`npm test -- 桌機`、`npm test -- 手機` 只跑一邊；後面再加組名就只跑那幾組，例如 `npm test -- 桌機 書本`。組有「抽屜」「走動」「燈光」「電腦」「書本」「畫畫」「小東西」「近看」「細節」「面紙」「存檔」「丟撞」「翻動」「墊紙」「拖曳」「半開」「收拾」，各自從全新的房間開始；哪一項在哪一組寫在 `tests/checks.mjs`，新增檢查忘了分組，測試會失敗。`node tests/lock.mjs`（操作）另外檢查滑鼠鎖定、滾輪、快速鍵與聲音輸出，`node tests/livedin.mjs`（小物）檢查手機、水杯、雜誌、紙團的拿與放。網址不同時：`URL=http://localhost:4174/ npm test`。

`npm run test:site` 把 `dist/` 放在跟 GitHub Pages 一樣的 `/escape-room-3d/` 子路徑下，跑完整測試（要先 `npm run build`）；也可以只跑一部分：`npm run test:site -- 桌機`、`手機`、`操作`、`小物`，或 `桌機 書本` 這樣一組。沒有顯示卡的機器加上 `SOFT=1` 改用軟體算圖，會慢很多。

## 發布
推上 `main` 就會自動發布，流程寫在 `.github/workflows/pages.yml`：
1. **建置**：`npm ci`、`npm run build`。
2. **測試**：把建置結果放在 `/escape-room-3d/` 子路徑下，用 Chrome 同時跑 32 個工作：桌機十七組各一個，手機「近看」「細節」「面紙」「丟撞」「翻動」「墊紙」「拖曳」「半開」「收拾」各一個、其餘兩組一個，加上「操作」「小物」。
3. **發布**：全部都過，才把同一包檔案放上 GitHub Pages。有一個沒過就不發布，網站維持上一版。

- 開 PR 只會建置和測試，不會發布。要手動重新發布：GitHub 的 Actions 頁 → 「測試與發布」→ Run workflow，分支選 `main`。
- 測試沒過時，那次執行的頁面下方可以下載 `screenshots-…` 截圖。
- 第一次使用要先到 GitHub 的 Settings → Pages，把 Source 設成 **GitHub Actions**。
- 發布流程不跑 Blender。改了模型要先在自己的電腦匯出，再把 `public/models/` 一起提交。

## 操作
| | 電腦 | 手機 |
|---|---|---|
| 走動 | WASD 或方向鍵 | 左下搖桿 |
| 看四周 | 移動滑鼠 | 在畫面上拖曳 |
| 開關抽屜和門 | 點一下；按住拖曳可以只開一半 | 點一下；按住拖曳可以只開一半 |
| 使用、拿起、放下 | 點一下或 E | 點那個東西，或右下按鈕 |
| 近看時轉動 | 拖曳或方向鍵 | 一指拖曳 |
| 近看時放大縮小 | 滾輪或 +／− | 兩指 |
| 拿著走 | E 或按鈕 | 按鈕 |
| 放回原位 | Esc 或按鈕 | 按鈕 |
| 丟手上的東西 | 按住滑鼠或 E 蓄力，放開就丟；R 或滾輪取消 | 按住「丟」蓄力，放開就丟 |
| 空手推東西 | 對準它按住再放開 | 在它上面長按再放開，或按住右下按鈕 |
| 推椅子 | 走過去 | 走過去 |
| 轉動手上的東西 | R 或滾輪 | 「旋轉」按鈕 |
| 再細看手上的東西 | F | 「細看」按鈕 |
| 看書時翻頁／放大 | 方向鍵、滾輪、點左右兩邊／+、− | 點左右兩邊／兩指 |
| 起身 | 空白鍵或畫面按鈕 | 「起身」按鈕 |
| 離開電腦、電視、畫紙 | Esc 或「離開」 | 「離開」 |
| 日夜／靜音 | N／M | 右上角按鈕 |

右上角：日夜、靜音、說明（畫質、重設都在裡面）。

拿起東西會先近看，這時房間的其他操作都停用，下面只有這樣東西的按鈕。積木例外：直接拿在手上，疊起來才快，想細看再按 F 或「細看」。Esc 都是退回上一步：剛拿起就放回原位，從手上拿來細看就回到手上，正在翻書就闔上。近看到一半重新整理，東西會在原位。

| 東西 | 近看時能做的事 |
|---|---|
| 書、雜誌、筆記本 | 翻開來看 |
| 遙控器 | 電源、換台、音量 |
| 紙團 | 攤開、揉回去 |
| 手機 | 關螢幕、點亮（顯示現在的時間） |
| 水杯 | 喝一口（四口喝完，全部還原會補滿） |
| 馬克杯、筆筒、垃圾桶 | 看裡面 |
| 面紙盒 | 捏住面紙往上拉，或按「抽一張」。一盒 30 張，抽完就空了，「全部還原」才會補滿 |
| 散落的面紙 | 揉成一團、丟進垃圾桶 |
| 鬧鐘、鑰匙圈、抱枕 | 試鈴、搖一搖、捏一下 |
| 其他 | 轉動、放大縮小 |

每樣東西的擺法與動作寫在 `src/interact/items.js`。

## 物理
- 沒有寫好的橋段，只有通用規則：重量、形狀、摩擦、彈性、重心。東西離開手之後會怎樣，全部由 `src/physics.js` 算出來。
- 蓄力時手上的東西是實的，轉動視線可以拿它撥倒別的東西；短按是輕放，跟以前一樣。
- 抽屜、櫃門、椅子也會撞到東西。放在抽屜裡的東西跟著抽屜走，塞太滿就關不起來。
- 撞擊聲看雙方的材質與力道。東西停住就休眠，不花計算。
- 東西倒在哪裡會存起來；「全部還原」回到原樣。以前的存檔照樣能用。
- 引擎是 Rapier，編成 WebAssembly 跟網站放在一起，沒有外部連線。壓縮後約 1.2 MB，第一次進站下載一次，之後用瀏覽器的快取。
- 現實中做得到、這裡還做不到的事，列在 `docs/realism.md`。

## 檔案
```
blender/room.blend          房間：牆、地板、窗、門、地毯、掛畫、書架上的擺設、窗簾（五個形狀鍵：開到關）
blender/props/*.blend       每件家具與小物
blender/outside/            窗外街景的產生與烘焙
blender/fabric/             重做窗簾、被子、枕頭、抱枕的布料模擬（見裡面的 README）
src/outside.js              窗外街景與天空的顯示
blender/export.py           輸出房間＋烘光照圖（只讀 .blend）
src/config/room.json        每件東西擺在哪裡（唯一的清單）
src/interact/*.js           一種互動一個檔：抽屜門、椅床、燈窗簾、螢幕、書、拿放、近看（inspect.js 與 items.js）、面紙（tissues.js；布料模擬在 cloth.js，碰撞表在 surfaces.js，蓋在東西上的樣子在 drape.js）、畫紙
src/closeup.js              近看用的攝影棚與模糊背景
src/modules/                電視與電腦、書與畫紙、聲音
src/physics.js              物理：每樣東西的重量與材質、碰撞、撞擊聲、休眠
src/world.js  player.js  main.js   場景與光、走動與碰撞、介面與存檔
```

## 加一件東西
1. 在 `blender/props/` 新增 `lamp2.blend`。最上層放一個 Empty，名稱就是 `lamp2`，網格放在它底下；單位公尺，原點在底部中央，正面朝 Blender 的 −Y。
2. 匯出：`blender -b --factory-startup --python blender/props/export.py -- lamp2`
3. 在 `src/config/room.json` 的 `objects` 加一行：
   ```json
   {"name":"lamp2","size":[0.2,0.2,0.4],"pos":[1.62,1.5,0.6],"rot":-90,"loose":true,"on":"bookshelf"}
   ```
   - `pos` 是 [左右, 高度, 前後] 公尺，房間中央的地板是 0；`rot` 是角度。
   - `loose: true` 可以拿起來、丟出去，外形由模型自動算出；重量與材質寫在 `src/physics.js` 的 `SPEC`，沒寫就當木頭、由體積推算；`solid: true` 會擋路；`in` 填抽屜名稱就會放在抽屜裡跟著滑動。
4. 想要新的互動，在 `src/interact/` 加一個檔，用 `ctx.register(物件, { prompt, use })` 登記。`lights.js` 很短，可以當範本；要能按住拖曳，看 `parts.js` 的 `grab`。
   名稱含 `__drawer_` 或 `__door_` 的 Empty 不用寫程式，會自動變成可以拉開的抽屜或門。

## 用 Blender 修改
- 改家具：開 `blender/props/名稱.blend`，改完存檔，執行 `blender -b --factory-startup --python blender/props/export.py -- 名稱`。
- 改房間：開 `blender/room.blend`，改完存檔，執行 `npm run export`（重烘光照，在 Apple 晶片的 Mac 上約 4 分鐘）。只換外形、不重烘光照圖先看樣子：`npm run export:fast`。
- **匯出只讀 .blend，絕不存回去，手動修改不會被蓋掉。** `room_initial.py` 只在專案一開始用過，看到 `room.blend` 存在就會停止。
- 請保留物件名稱和原點，互動靠名稱找東西，抽屜和門的原點就是滑動或旋轉的基準。
- 家具搬了位置或換了大件的，也請跑一次 `npm run export`，牆上和地上的柔和陰影才會跟著對。

已知狀況：完整的 `npm run export` 曾在一臺電腦上兩次中途被系統停掉，原因沒有查明，換一臺電腦可以跑完。

## 素材與授權
本專案的程式與素材採用 [MIT 授權](LICENSE)；下面列出的第三方內容依各自的授權。

模型、貼圖、書的內容、電視節目、電腦畫面、聲音全部是這個專案自己做的，沒有下載素材，也沒有真實品牌。鍵盤字樣用 Inter 字型繪製（SIL OFL 1.1）。程式使用 Three.js 0.188.0（MIT）與 Rapier 0.21.0（Apache-2.0），都隨建置檔打包。這些的授權全文在 `public/licenses/THIRD-PARTY.txt`，會跟著網站一起發布。素材清單見 `blender/props/SOURCES.md`。
