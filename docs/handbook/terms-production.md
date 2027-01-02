# 術語：製作

[← 回手冊目錄](README.md)

## 效能

### 影格時間（Frame time / FPS）

`用過` 畫一格花多久。60 FPS 約是 16.7 毫秒。

- **何時用**：說「很卡」時改報這個數字。
- **常見的坑**：只看平均，漏掉偶發大卡頓。
- **這個房間**：開發時的單次量測（未列入自動測試）：刻意降速 4 倍，任何東西一動，光是重畫陰影每格就約 18 毫秒。這是舊做法的數字，後來改成[只重畫會動的東西](release-log.md#影子只重畫會動的東西cached-shadow-maps)。自動測試還沒有檢查每格毫秒數。
- **來源**：[web.dev](https://web.dev/articles/rendering-performance)

### 時間切片（Time slicing）

`用過` 一件要算很久的事，分成很多格畫面慢慢做完。

- **何時用**：一次算完會讓畫面停頓時。
- **常見的坑**：只能大約控制時間；而且答案會晚幾格才出來。
- **這個房間**：放手後找位置，每格的目標是 3 毫秒，實際會超過。見[放手就近放穩](release-log.md#放手就近放穩分幾格找位置time-slicing)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/performance-incremental-garbage-collection.html)

### 節流（Throttling）

`用過` 一件事再怎麼被要求，隔一段時間最多只做一次。

- **何時用**：某個值一直在變，但每變一次就重算太貴。
- **常見的坑**：最後一次變化剛好被擋掉，結果停在差一點點的地方。
- **怎麼跟 AI 說**：「不要每一格都重算。變得夠多才算，而且隔一段時間最多一次，最後要補到剛好。」
- **這個房間**：天色變了三十二分之一才重算環境反射，最快半秒一次，在 [`sky.js`](../../src/interact/sky.js)。見[說明](release-log.md#窗外跟著真的時間走日夜循環daynight-cycle和節流throttling)。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Glossary/Throttle)

### 背景執行緒（Web Worker）

`用過` 把要算很久的事交給另一條隊伍，畫面不用等它。

- **何時用**：計算跟畫面無關，而且一次算完會停頓時。
- **常見的坑**：背景碰不到網頁上的東西，只能傳資料來回；而且答案會晚一點才到。
- **怎麼跟 AI 說**：「這件事放到背景算，算好再拿回來用。背景開不起來時，照舊在原地算。」
- **這個房間**：聲音在 [`worker.js`](../../src/modules/audio/worker.js) 先算好。見[說明](release-log.md#少做白工畫面就不停頓背景執行緒web-worker和沒變就不重做dirty-flag)。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)

### 沒變就不重做（Dirty flag）

`用過` 先看來源有沒有變，沒變就用上次的結果。

- **何時用**：結果很貴，來源卻很少變時。
- **常見的坑**：漏看一種變化，畫面就停在舊的樣子。
- **怎麼跟 AI 說**：「沒變就不要重做。列出哪些變化要算進去，再跟全部重做的結果比對。」
- **這個房間**：近看時，燈和東西都沒動就不重畫影子，在 [`shadows.js`](../../src/shadows.js)。見[說明](release-log.md#少做白工畫面就不停頓背景執行緒web-worker和沒變就不重做dirty-flag)。
- **來源**：[gameprogrammingpatterns.com](https://gameprogrammingpatterns.com/dirty-flag.html)

### 提早放棄（Branch and bound）

`用過` 找最好的答案時，算到一半已經輸給目前最好的，就不算完。

- **何時用**：要從很多選擇裡挑一個，每個都要算很久時。
- **常見的坑**：放棄得太早，會丟掉真正最好的那個。
- **怎麼跟 AI 說**：「確定贏不了的才提早放棄，選出來的答案要跟以前一樣。」
- **這個房間**：替釘書針的箭頭找位置，在 [`staple-tools.js`](../../src/interact/staple-tools.js)。見[說明](release-log.md#少做白工畫面就不停頓背景執行緒web-worker和沒變就不重做dirty-flag)。
- **來源**：[wikipedia.org](https://en.wikipedia.org/wiki/Branch_and_bound)

### 網格簡化（Mesh simplification）

`用過` 減少模型的點和三角形，外形儘量不變。

- **何時用**：模型太細，畫起來或算碰撞太慢。
- **常見的坑**：減過頭，邊緣變形，東西看起來浮著或陷進去。三角形太大，東西會在上面搖，很久才停穩。
- **這個房間**：棉被的碰撞外形。見[看得見的細緻，碰得到的簡單](release-log.md#看得見的細緻碰得到的簡單mesh-simplification)。
- **來源**：[meshoptimizer.org](https://meshoptimizer.org/)

### 靜態合批（Static batching）

`用過` 把不會動、材質相同的東西合成一件來畫。

- **何時用**：固定的東西很多件，處理器忙著交代顯示晶片。
- **常見的坑**：合進會動的東西，或合太大塊，看不到的部分也要一起畫。
- **這個房間**：牆、踢腳板、窗框等 55 件合成 6 件。見[不會動的合起來畫](release-log.md#不會動的合起來畫static-batching)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/static-batching.html)

### 包圍盒（Bounding volume）

`用過` 用簡單的盒子包住複雜的形狀，先問盒子，碰到了才細算。

- **何時用**：點選、碰撞、判斷看不看得到。
- **常見的坑**：形狀變了，盒子沒跟著更新，就會漏掉。
- **這個房間**：每 64 個三角形一盒，射線只試碰得到的。見[先問大盒子](release-log.md#先問大盒子再問小三角形bounding-volumes)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Bounding_volume)

### 繪製呼叫（Draw call）

`用過` 叫顯示卡畫一批東西的次數。

- **何時用**：物件很多、CPU 很忙時。
- **常見的坑**：只減面數，物件還是太多件。
- **這個房間**：[`main.js`](../../src/main.js) 讀得到每格次數。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/optimizing-draw-calls.html)

### 重複繪製（Overdraw）

`用過` 同一個點畫了又被蓋掉，前面那次就白畫了。

- **何時用**：視窗一放大就變慢，縮小就變快時。
- **常見的坑**：把遠的背景先畫，等於整張都畫兩次。
- **這個房間**：[`outside.js`](../../src/outside.js) 讓窗外最後才畫。見[說明](release-log.md#看不到的就不要算重複繪製overdraw)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Z-buffering)（怎麼用遠近跳過被擋住的點）

### 像素比例（Pixel ratio）

`用過` 實際畫的像素和版面像素的倍率。

- **何時用**：高解析手機發燙時。
- **常見的坑**：降太多文字和細線會糊。
- **這個房間**：高畫質上限 1.5，省電 1.25。
- **來源**：[threejs.org](https://threejs.org/docs/pages/WebGLRenderer.html)

### 動態解析度（Dynamic resolution）

`用過` 來不及時自動把 3D 畫面畫小一點再放大，來得及就維持原尺寸。

- **何時用**：卡住的是顯示晶片，而且畫面的點愈多愈慢。
- **常見的坑**：一直放大縮小，畫面忽清楚忽模糊；連文字也一起變糊。
- **這個房間**：最低 140 萬像素，按鈕和文字不變。見[來不及就畫小一點](release-log.md#來不及就畫小一點dynamic-resolution)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/DynamicResolution.html)

### 先記深度（Depth pre-pass）

`用過` 先只記下每個點最前面的東西有多遠，正式上色時跳過被擋住的。

- **何時用**：東西前後疊很多層，而且上色很花時間。
- **常見的坑**：東西多、上色便宜時，多畫一遍反而更慢。
- **這個房間**：只用在窗簾。見[先量遠近，再上色](release-log.md#先量遠近再上色depth-pre-pass)。
- **來源**：[learnopengl.com](https://learnopengl.com/Advanced-OpenGL/Depth-testing)

### 著色器預熱（預先編譯）（Shader warm-up）

`用過` 先把會用到的著色器準備好。

- **何時用**：第一次開燈或拿東西才卡時。
- **常見的坑**：全部塞進載入，開場變太久。
- **這個房間**：進房間後趁空檔準備：先四種開關燈組合，再來是近看的畫面。還沒準備好就開燈，燈先亮，細節晚點補。見[著色器預熱](release-log.md#著色器預熱shader-warm-upshader-prewarming)、[先畫能畫的](release-log.md#先畫能畫的其他準備好再補asynchronous-shader-compilation)。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

### 一次算四個數（SIMD）

`用過` 處理器用一道指令同時算好幾個數。

- **何時用**：同樣的算式要對很多數字重複做，例如物理。
- **常見的坑**：舊瀏覽器不支援，要準備另一個版本。
- **這個房間**：物理引擎有兩個版本，先問瀏覽器會不會，只下載一個。見[一次算四個數](release-log.md#停好的先睡一次算四個數sleepingsimd)。
- **來源**：[v8.dev](https://v8.dev/features/simd)

### 畫質分級（Quality settings）

`用過` 依裝置提供不同解析度與效果。

- **何時用**：要同時支援桌機與手機。
- **常見的坑**：省電版從來沒人測。
- **這個房間**：高／省電；觸控裝置預設省電。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 細節層級（LOD）

`還沒用到` 遠處換成簡單模型。

- **何時用**：大場景。
- **常見的坑**：切換距離太近會看到跳一下。
- **這個房間**：房間小，沒有做。
- **來源**：[threejs.org](https://threejs.org/docs/pages/LOD.html)

### 實例化（Instancing）

`還沒用到` 同一個模型一次畫很多份。

- **何時用**：樹、草、椅子、人群。
- **常見的坑**：每份都不同就不適合。
- **這個房間**：沒有使用 InstancedMesh。
- **來源**：[threejs.org](https://threejs.org/docs/pages/InstancedMesh.html)

### 遮擋剔除（Occlusion culling）

`還沒用到` 被牆完全擋住的東西不畫。

- **何時用**：多房間、城市。
- **常見的坑**：判斷本身也要成本。
- **這個房間**：目前只有一間房，沒有做。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/OcclusionCulling.html)

### 顯示卡壓縮貼圖（KTX2 / Basis）

`還沒用到` 到顯示卡裡仍保持壓縮，省記憶體。

- **何時用**：貼圖很多、手機記憶體不足。
- **常見的坑**：和 WebP 不同：WebP 只省下載。
- **這個房間**：目前使用 WebP。
- **來源**：[threejs.org](https://threejs.org/docs/pages/KTX2Loader.html)

## 測試與發布

### 端對端測試（End-to-end test）

`用過` 讓程式像人一樣打開網頁、點擊、檢查結果。

- **何時用**：重要操作每次改版都要能用。
- **常見的坑**：只檢查沒報錯，沒檢查真的做到。
- **這個房間**：用 Playwright 測桌機與手機操作。
- **來源**：[playwright.dev](https://playwright.dev/docs/test-snapshots)

### 回歸測試（Regression test）

`用過` 確認以前好的功能沒有被新改動弄壞。

- **何時用**：每次修 bug 都補一個。
- **常見的坑**：測試量錯東西，也會給錯答案。
- **這個房間**：紙片陷地板就曾量錯。[看案例 4](cases.md#案例-4紙片陷進地板)。新檢查要[先在舊版失敗](release-log.md#先確認新檢查在舊版會失敗red-green-check)才算數。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Regression_testing)

### 只測有關的（回歸測試選擇）（Regression test selection）

`用過` 改了哪個檔，只跑可能受影響的檢查。

- **何時用**：改到一半，想快點知道有沒有弄壞時。
- **常見的坑**：會漏。上線前仍要全部跑。
- **這個房間**：改水的檔案，會選出 123 組裡的 16 組。見[只測有關的](release-log.md#只測有關的regression-test-selection)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Regression_testing)

### 重構（Refactoring）

`用過` 整理程式的內部，做的事完全不變。

- **何時用**：檔案太大、一改就碰壞別處時。
- **常見的坑**：和新功能混在一起做，就分不出哪個改變是故意的。
- **這個房間**：物理、水、主程式等大檔照工作拆小。見[把大檔拆小](release-log.md#把大檔拆小玩起來不變refactoring)。
- **來源**：[refactoring.com](https://refactoring.com/)

### 不穩定測試（Flaky test）

`用過` 程式沒變，測試卻有時過、有時不過。

- **何時用**：結果忽紅忽綠時。
- **常見的坑**：一直重跑到過，就當作沒事。
- **這個房間**：曾處理因更新率不同造成的差異。疊積木的檢查也遇過，見[說明](release-log.md#檢查也會有錯誰先誰後race-condition)。
- **來源**：[playwright.dev](https://playwright.dev/docs/test-retries)

### 效能基準測試（Benchmark）

`用過` 每次做同一件事，量要花多久，用來比較不同裝置或不同版本。

- **何時用**：想知道改了之後有沒有變快，或舊手機跑不跑得動。
- **常見的坑**：只看平均，或兩次做的事不一樣；裝置發燙、開著其他程式也會影響數字。
- **怎麼跟 AI 說**：「每臺裝置跑同一段路，列出中間值、較慢的 5% 和最長停頓。」
- **這個房間**：網址加 `?measure` 會自己跑一分鐘。見[每臺裝置都跑同一段路](release-log.md#每臺裝置都跑同一段路repeatable-benchmark)。

### 固定種子的隨機測試（Seeded random test）

`用過` 用一個號碼產生整串隨機數字，同一個號碼可以把同一個情況再做一次。

- **何時用**：錯誤偶爾才出現，用手很難重做。
- **常見的坑**：如果計算還會受電腦快慢影響，只固定種子不夠。
- **怎麼跟 AI 說**：「先找出會出錯的種子，修好後把它們留在檢查裡。」
- **這個房間的例子**：紙箱放手後偶爾浮起來，就是用一千多個種子找出來的。

### 測試用的時鐘（Fake clock）

`用過` 檢查時把時間停在指定的那一刻，或直接撥過去，不用等。

- **何時用**：結果會跟著日期或時間變的功能。
- **常見的坑**：有些地方還在看真的時間，結果白天跑會過、晚上跑會失敗。
- **怎麼跟 AI 說**：「所有時間都問同一個地方，檢查時可以指定幾點；玩家不能改。」
- **這個房間**：網址有 `?debug` 時才能指定時間，在 [`clock.js`](../../src/clock.js)。見[說明](release-log.md#窗外跟著真的時間走日夜循環daynight-cycle和節流throttling)。
- **來源**：[playwright.dev](https://playwright.dev/docs/clock)

### 變異測試（Mutation testing）

`用過` 故意把程式改壞一點，看檢查會不會發現。沒發現，就是檢查有漏洞。

- **何時用**：檢查全部通過，但想知道它是不是真的有在看。
- **常見的坑**：改壞的地方對結果沒影響，看起來像檢查漏掉；一次改壞太多，也分不出是哪一項抓到的。
- **怎麼跟 AI 說**：「把這個功能故意弄壞，確認檢查會失敗，再改回來。」
- **這個房間**：天色和月曆的檢查做過一次，手動改壞六個版本，沒有用自動工具。見[說明](release-log.md#窗外跟著真的時間走日夜循環daynight-cycle和節流throttling)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Mutation_testing)

### 競態條件（Race condition）

`用過` 結果要看哪件事先完成，所以有時對、有時錯。

- **何時用**：同樣的步驟，快慢機器結果不同時。
- **常見的坑**：用「多等一下」蓋過去，換一台機器又會壞。
- **這個房間**：疊積木的檢查原本一塊一塊放，慢的機器上先倒的那塊墊住了下一塊。見[說明](release-log.md#檢查也會有錯誰先誰後race-condition)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Race_condition)

### 持續整合（CI）

`用過` 每次改動自動建置並測試。

- **何時用**：多人或多個 AI 同時改時。
- **常見的坑**：太慢就會有人想跳過。
- **這個房間**：GitHub Actions 分組平行測試。
- **來源**：[docs.github.com](https://docs.github.com/en/actions/get-started/continuous-integration)

### 存檔與讀檔（Save / load）

`用過` 記住位置與狀態，下次接著玩。

- **何時用**：可搬動的東西很多時。
- **常見的坑**：舊版存檔讀進新版會壞。
- **這個房間**：存在瀏覽器裡，也測重新整理。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

### 視覺比對測試（Visual regression）

`還沒用到` 把新截圖和標準圖逐點比較。

- **何時用**：材質、版面不該改變時。
- **常見的坑**：小小雜訊也會報錯，要設容許值。
- **這個房間**：上線前仍是截圖用眼睛看。自動逐點比對試驗過，還沒正式使用。
- **來源**：[playwright.dev](https://playwright.dev/docs/test-snapshots)

### 單一資料來源（Single source of truth）

`用過` 同一件事只記一份，只由一段程式負責改。

- **何時用**：東西自己跳回舊的樣子時。
- **常見的坑**：再補一段程式把它改回來，變成兩邊在搶。
- **這個房間**：釘書針盒的盒蓋。見[說明](release-log.md#一個狀態只由一個地方管single-source-of-truth)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Single_source_of_truth)

## AI 協作

### 專案說明檔（Context document）

`用過` 先寫下架構、規則與已知限制，讓 AI 不必猜。

- **何時用**：每次新對話開始。
- **常見的坑**：程式改了，說明沒改。
- **這個房間**：README 與 MODULES.md。
- **來源**：[code.claude.com](https://code.claude.com/docs/en/best-practices)

### 版本分支（Branch）

`用過` 在分開的線上改，不影響穩定版。

- **何時用**：試做大膽想法時。
- **常見的坑**：放太久，合併會很痛苦。
- **這個房間**：撕紙等新功能先在另外的分支做好，再合併進來。
- **來源**：[git-scm.com](https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell)

### 驗收條件（Acceptance criteria）

`用過` 事先說清楚怎樣才算完成，最好能量測。

- **何時用**：每一次下指令。
- **常見的坑**：只寫「自然一點」。
- **這個房間**：例如紙片超出支撐框不可多於 1 公釐。
- **來源**：[code.claude.com](https://code.claude.com/docs/en/best-practices)

### 前後對照（Before / after review）

`用過` 同角度、同時刻，把新舊放在一起看。

- **何時用**：調光、鏡頭、手感。
- **常見的坑**：角度不同，根本無法比較。
- **這個房間**：丟東西的連續格對照。[看案例 2](cases.md#案例-2從畫面中央丟)
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 垂直切片（Vertical slice）

`還沒用到` 做很小一段，但畫面、聲音、玩法都接近完成。

- **何時用**：確認整個遊戲值得做下去時。
- **常見的坑**：做成一堆半成品功能。
- **這個房間**：還沒有做「一個謎題從頭到尾」的切片。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

## 素材與授權

> 依專案裡的授權檔整理，不是法律意見。模型、貼圖、聲音都是自己做的，沒有下載素材。

### MIT 授權（MIT License）

`用過` 很寬鬆：可以用、改、賣，但要保留著作權與授權文字。

- **何時用**：選套件，或公開自己的程式時。
- **常見的坑**：用了卻刪掉授權文字。
- **這個房間**：這個專案的程式與自製素材採用 MIT，Three.js 也是。
- **來源**：[choosealicense.com](https://choosealicense.com/licenses/mit/)

### Apache 2.0 授權（Apache License 2.0）

`用過` 也很寬鬆，另外寫明專利授權，並要求標示改過的檔案。

- **何時用**：使用較大型的開源套件時。
- **常見的坑**：以為和 MIT 完全一樣。
- **這個房間**：物理引擎 Rapier 採用它。
- **來源**：[choosealicense.com](https://choosealicense.com/licenses/apache-2.0/)

### 開放字型授權（SIL Open Font License）

`用過` 字型可以免費使用、修改與內嵌，但不能單獨拿字型來賣。

- **何時用**：遊戲要附字型，或把字畫進貼圖時。
- **常見的坑**：以為電腦內建的字型都能打包發布。
- **這個房間**：鍵盤字樣用 Inter 字型畫成貼圖，沒有附字型檔。介面用玩家系統裡的字型。
- **來源**：[openfontlicense.org](https://openfontlicense.org/)

### 第三方授權清單（Third-party notices）

`用過` 列出用了誰的東西、什麼授權，跟成品一起發布。

- **何時用**：第一次用別人的素材就開始記。
- **常見的坑**：上線前才回想，已經找不到來源。
- **這個房間**：授權全文會跟網站一起發布，另有一份素材來源清單。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 商標與真實品牌（Trademark）

`用過` 品牌名稱與標誌，用來辨認商品來源。

- **何時用**：做包裝、海報、電腦畫面時。
- **常見的坑**：覺得「只是背景」就直接放真的標誌。
- **這個房間**：專案文件寫明沒有真實品牌；書、節目與電腦畫面都是自己做的。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Trademark)

### 公眾領域貢獻（CC0）

`還沒用到` 作者盡可能放棄權利，不必署名就能用。

- **何時用**：找現成模型、貼圖、聲音時的簡單選擇。
- **常見的坑**：上傳的人不一定是真正的作者。
- **這個房間**：沒有下載素材，所以沒用到。
- **來源**：[creativecommons.org](https://creativecommons.org/publicdomain/zero/1.0/)

### 署名授權（CC BY）

`還沒用到` 可以用、可以改，但要標示作者、授權連結，以及有沒有改過。

- **何時用**：使用別人的圖、音樂、模型時。
- **常見的坑**：只寫「來自網路」不算署名。
- **這個房間**：沒有下載素材，所以沒用到。
- **來源**：[creativecommons.org](https://creativecommons.org/licenses/by/4.0/)

### 沒寫授權（No license）

`還沒用到` 沒寫就是保留所有權利，不是免費。

- **何時用**：在網路上找到喜歡的模型或程式時。
- **常見的坑**：公開看得到，就當成可以用。
- **這個房間**：沒有下載素材，所以沒遇到。
- **來源**：[choosealicense.com](https://choosealicense.com/no-permission/)

## 現有技術與工具

> 專案沒有留下當初的選型紀錄。「為什麼用它」是依現在的程式整理的判斷。

### 3D 畫面函式庫（Three.js）

`用過` 在網頁上畫 3D 場景，管理鏡頭、燈光與模型。

- **何時用**：網頁 3D。
- **常見的坑**：它不是完整遊戲引擎，物理、存檔、關卡要自己接。
- **替代品**：Babylon.js、Unity、Godot
- **這個房間為什麼用它**：0.188.0 版。只要瀏覽器就能玩，也能照需要自己組合。
- **來源**：[threejs.org](https://threejs.org/manual/)

### 物理引擎（Rapier）

`用過` 計算掉落、碰撞、摩擦與關節。

- **何時用**：東西要能推、丟、堆疊。
- **常見的坑**：畫面模型與物理形狀要自己對齊。
- **替代品**：cannon-es、Jolt、PhysX
- **這個房間為什麼用它**：0.21.0 版。可在瀏覽器執行，支援剛體、關節與連續碰撞。
- **來源**：[rapier.rs](https://rapier.rs/docs/)

### 瀏覽器繪圖（WebGL）

`用過` 讓網頁使用顯示卡畫圖。

- **何時用**：由 Three.js 代為操作。
- **常見的坑**：不同手機的能力差很多，要實機測。
- **替代品**：WebGPU
- **這個房間為什麼用它**：支援廣，不用安裝。這個專案沒有直接改用 WebGPU。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API)

### 網頁裡的高速程式（WebAssembly）

`用過` 讓 Rust、C++ 等語言寫的程式在瀏覽器裡快速執行。

- **何時用**：大量計算，例如物理。
- **常見的坑**：檔案要另外下載，第一次啟動要等。
- **替代品**：純 JavaScript
- **這個房間為什麼用它**：Rapier 用它執行。打包時拆成獨立檔案，減少手機解析時間。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/WebAssembly)

### 開發與打包工具（Vite）

`用過` 開發時快速更新畫面，發布時把程式整理成小檔案。

- **何時用**：網頁專案。
- **常見的坑**：開發時正常，不代表打包後正常；兩種都要測。
- **替代品**：webpack、Parcel、esbuild
- **這個房間為什麼用它**：8.4.6 版。設定少，也能加自己的打包步驟。
- **來源**：[vite.dev](https://vite.dev/guide/why.html)

### 3D 建模工具（Blender）

`用過` 做模型、展開貼圖、計算烘焙光。

- **何時用**：製作房間與物件。
- **常見的坑**：尺寸、原點、方向沒對好，匯出後就會歪。
- **替代品**：Maya、3ds Max、Houdini
- **這個房間為什麼用它**：免費，可用 Python 腳本自動匯出，方便 AI 幫忙重做。
- **來源**：[docs.blender.org](https://docs.blender.org/manual/en/latest/render/cycles/baking.html)

### 圖片格式（WebP）

`用過` 比較小的網頁圖片。

- **何時用**：貼圖、截圖。
- **常見的坑**：壓太多會有色塊；解開後仍占顯示卡記憶體。
- **替代品**：PNG、JPEG、AVIF、[KTX2](#顯示卡壓縮貼圖ktx2--basis)
- **這個房間為什麼用它**：整間房的光照圖約 165 KB。
- **來源**：[developers.google.com](https://developers.google.com/speed/webp)

### 網頁聲音（Web Audio API）

`用過` 在瀏覽器裡產生、混合與定位聲音。

- **何時用**：碰撞聲、環境聲。
- **常見的坑**：手機要先碰一下畫面才會出聲。
- **替代品**：Howler.js、一般 audio 元素
- **這個房間為什麼用它**：可以直接用程式做聲音，不必下載許多音檔。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

### 統一的滑鼠與觸控輸入（Pointer Events）

`用過` 用同一套程式接收滑鼠、手指與觸控筆。

- **何時用**：桌機與手機都要能玩。
- **常見的坑**：手指滑出按鈕後可能收不到放開，要先鎖定這根手指。
- **替代品**：分開處理滑鼠與觸控事件
- **這個房間為什麼用它**：多處拖曳都有鎖定指標，手指移出範圍也不會中斷。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)

### 瀏覽器儲存（localStorage）

`用過` 在這台裝置的瀏覽器記住小量資料。

- **何時用**：小型存檔、設定。
- **常見的坑**：換裝置不會同步，清除網站資料就消失。
- **替代品**：IndexedDB、雲端存檔
- **這個房間為什麼用它**：不需要帳號與伺服器，適合目前的單人房間。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

### 自動操作瀏覽器（Playwright）

`用過` 用程式點按、拖曳、截圖，檢查遊戲。

- **何時用**：每次修改後。
- **常見的坑**：模擬手機不等於真手機；「好不好玩」也測不出來。
- **替代品**：Cypress、Selenium
- **這個房間為什麼用它**：1.66.1 版。用 Chrome 把桌機與手機尺寸的互動都做一遍。
- **來源**：[playwright.dev](https://playwright.dev/docs/intro)

### 自動檢查與網站託管（GitHub Actions / Pages）

`用過` 推上新版本後自動檢查，再放到網路上。

- **何時用**：公開的靜態網頁。
- **常見的坑**：Pages 只能放檔案，不能跑多人連線伺服器。
- **替代品**：Cloudflare Pages、Netlify、Vercel
- **這個房間為什麼用它**：檢查、打包和上線接在同一個流程裡。
- **來源**：[docs.github.com](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

[← 回手冊目錄](README.md)
