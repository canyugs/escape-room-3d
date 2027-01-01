# 術語：操作

[← 回手冊目錄](README.md)

## 物理

### 剛體（Rigid body）

`用過` 不會變形、會受力移動的物體，分動態、固定、由程式控制。

- **何時用**：能推、能丟、能疊的東西。
- **常見的坑**：直接改座標會跳過碰撞。
- **這個房間**：積木、杯子是動態；[`physics.js`](../../src/physics.js) 管理。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/rigid_bodies)

### 碰撞體（Collider）

`用過` 物理引擎看到的簡化外形，通常看不見。

- **何時用**：外觀和碰撞感覺不一致時先查。
- **常見的坑**：直接拿精細模型當碰撞體，慢又不穩。
- **這個房間**：方塊、凸包、組合形都有用。[看案例 4](cases.md#案例-4紙片陷進地板)
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/colliders)

### 凸包（Convex hull）

`用過` 像用保鮮膜把物體包起來，沒有凹洞。

- **何時用**：一般小物的碰撞外形。
- **常見的坑**：杯口會被封住，東西放不進去。
- **這個房間**：適合的小物用凸包，容器另外組合。[對外形幾乎沒影響的點會拿掉](release-log.md#外形差不到一根頭髮的點就不要convex-hull-simplification)。也用來算[電線拉直後的路](release-log.md#電線拉到底先算出拉直的路再越拉越重convex-hull)。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/colliders)

### 複合碰撞體（Compound collider）

`用過` 用幾個簡單外形拼成一個，做得出凹洞。

- **何時用**：杯子、盒子這種要裝東西的物品。
- **常見的坑**：塊數越多越慢；牆太薄，東西可能穿過去。
- **這個房間**：打開的盒子是底加四面牆；垃圾桶是兩圈錯開的板。見[盒子能打開](release-log.md#盒子能打開關著實心打開換成空心compound-collider)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/compound-colliders-introduction.html)

### 摩擦與彈性（Friction / restitution）

`用過` 多難滑動、撞到會彈多高。

- **何時用**：東西像冰塊或彈力球時。
- **常見的坑**：只改一方，忘了兩個表面會合算。
- **這個房間**：依材料列成一張表。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/colliders)

### 阻尼（Damping）

`用過` 讓移動和旋轉慢慢停下。

- **何時用**：東西滾不停時。
- **常見的坑**：開太大像在水裡。
- **這個房間**：搭配空氣阻力與[滾動阻力](release-log.md#滾動阻力rolling-resistance)。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/rigid_bodies)

### 連續碰撞偵測（CCD）

`用過` 檢查移動途中有沒有撞到，不只看起點終點。

- **何時用**：快速或很薄的東西穿牆時。
- **常見的坑**：要多花計算；也不能解決所有陷入。
- **這個房間**：[有東西動得夠快才開](release-log.md#沒有東西在飛就不用一直盯著conditional-ccd)，平常改用比較便宜的方法，快碰到之前先算好接觸。筷子槍的[橡皮筋又快又小，就真的需要](release-log.md#快又小的東西怎麼不穿過去continuous-collision-detection)。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/rigid_bodies)

### 休眠（Sleeping）

`用過` 停下的物體先不計算，被碰到再醒。

- **何時用**：東西很多時。
- **常見的坑**：支撐物移走卻沒叫醒，會浮在空中。
- **這個房間**：碰在一起的一堆都停了半秒，就整堆先睡；還陷在別的東西裡的等兩秒。見[停好的先睡](release-log.md#停好的先睡一次算四個數sleepingsimd)。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/rigid_bodies)

### 關節（Joint）

`用過` 限制兩個物體怎麼一起動，例如繩長或轉軸。

- **何時用**：電線、門、吊燈。
- **常見的坑**：重量差太多會抖。
- **這個房間**：電線用繩索關節限制長度，再加上[越拉越重](release-log.md#電線拉到底先算出拉直的路再越拉越重convex-hull)。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/joints)

### 碰撞群組（Collision groups）

`用過` 設定哪些東西彼此會撞。

- **何時用**：葉子、特效不該擋路時。
- **常見的坑**：關太多會穿過去。
- **這個房間**：薄片與特殊部位分開處理。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/colliders)

### 子步進（Substepping）

`用過` 把一格畫面的時間切成幾小段來算。

- **何時用**：丟得快、堆疊會抖時。
- **常見的坑**：切越細越耗時。
- **這個房間**：[`physics.js`](../../src/physics.js) 依經過時間決定切幾段。
- **來源**：[rapier.rs](https://rapier.rs/docs/user_guides/javascript/integration_parameters)

### 固定時間步長（Fixed timestep）

`還沒用到` 物理每次都前進一樣的時間，和畫面更新率分開。

- **何時用**：要求每台裝置結果更一致時。
- **常見的坑**：要補間，不然畫面會頓。
- **這個房間**：目前子步長會隨畫面時間變。畫面慢時[一步走太遠](release-log.md#電腦慢時一步走太遠depenetration)就是相關的問題。
- **來源**：[gafferongames.com](https://gafferongames.com/post/fix_your_timestep/)

### 數值不穩定（Numerical instability）

`用過` 每一步都修正過頭，誤差越滾越大。

- **何時用**：東西越抖越大、越轉越快時。
- **常見的坑**：只加速度上限，會把真正的原因藏起來。
- **這個房間**：空氣阻力最多只能讓紙片停下。見[說明](release-log.md#阻力只能讓它停不能推過頭numerical-instability)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Euler_method)

### 穿入修正（Depenetration）

`用過` 把陷進別的東西裡的物體推回表面。

- **何時用**：東西卡在牆、地板或抽屜板裡時。
- **常見的坑**：真的被夾住時硬推，會推到別的東西裡。
- **這個房間**：紙捲撞上抽屜前板時當場推回。見[說明](release-log.md#電腦慢時一步走太遠depenetration)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/ScriptReference/Physics.ComputePenetration.html)

## 互動與鏡頭

### 跟著轉的外框（Oriented bounding box (OBB)）

`用過` 和物品一起傾斜的隱形盒子，包得比正放的外框緊。

- **何時用**：斜放的東西被誤判成露在外面時。
- **常見的坑**：用正放的外框，斜的東西會多出空的角。
- **這個房間**：判斷抽屜裡的東西有沒有被擋住。見[說明](release-log.md#跟著物品轉的外框oriented-bounding-box)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Minimum_bounding_box)

### 射線檢測（Raycasting）

`用過` 從鏡頭射出一條看不見的線，找到先碰到的東西。

- **何時用**：點選、瞄準、判斷距離。
- **常見的坑**：細小物品很難點到，要給寬容範圍。
- **這個房間**：準星對到什麼，就顯示能做什麼。
- **來源**：[threejs.org](https://threejs.org/docs/pages/Raycaster.html)

### 平移畫面（Panning）

`用過` 遠近和角度不變，把畫面往旁邊滑。

- **何時用**：放大後看不到全部時。
- **常見的坑**：玩家不知道可以滑；和拿東西的手勢打架。
- **這個房間**：近看切割墊時，右鍵或兩指滑動。見[說明](release-log.md#近看時可以平移畫面panning)。
- **來源**：[threejs.org](https://threejs.org/docs/pages/OrbitControls.html)

### 滑鼠鎖定（Pointer lock）

`用過` 隱藏游標，只讀滑鼠移動來轉頭。

- **何時用**：桌機第一人稱。
- **常見的坑**：一定要能按 Esc 離開。
- **這個房間**：桌機進入房間後使用。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API)

### 虛擬搖桿（Virtual joystick）

`用過` 在觸控螢幕上模擬搖桿。

- **何時用**：手機要一邊走一邊看。
- **常見的坑**：拇指會擋住東西，按鈕別擠在一起。
- **這個房間**：左下移動，右側轉視角。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events/Multi-touch_interaction)

### 點按與拖曳門檻（Tap / drag threshold）

`用過` 手指移動超過一點距離才算拖曳。

- **何時用**：點一下常被誤判時。
- **常見的坑**：門檻太大會覺得遲鈍。
- **這個房間**：程式使用約 9 與 12 像素的門檻。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 直接操作（Direct manipulation）

`用過` 直接拖、轉眼前的東西，馬上看到結果。

- **何時用**：搬東西、拉抽屜、組裝小零件。
- **常見的坑**：手指會擋住東西，也容易和轉視角搶同一個動作。
- **這個房間**：拉抽屜是直接拖。釘書針也是：從盒子拖出來，拖旁邊的弧線就能轉。見[直接操作](release-log.md#直接操作direct-manipulation)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/direct-manipulation/)

### 操控軸（Gizmo）

`用過` 貼在東西旁邊的箭頭或弧線。拖哪一個，就只往那個方向移動或轉動。

- **何時用**：在平面螢幕上，要準確地只移動一個方向時。3D 軟體很常見。
- **常見的坑**：線太多會擋住東西；箭頭太細，手指按不到。
- **這個房間**：釘書針有直線箭頭和轉方向的弧線。見[操控軸和放置預覽](release-log.md#操控軸gizmo和放置預覽placement-preview)。
- **來源**：[threejs.org](https://threejs.org/docs/pages/TransformControls.html)

### 放置預覽（Placement preview）

`用過` 放手之前，先讓玩家看到會放在哪裡、接不接得上。

- **何時用**：組裝、蓋東西、擺家具。
- **常見的坑**：預覽說可以，放下去卻不行。兩邊要用同一套計算。
- **替代品**：自動吸附更省力，但手感比較像遊戲在幫忙。
- **這個房間**：推得進去的槽口才會亮。見[操控軸和放置預覽](release-log.md#操控軸gizmo和放置預覽placement-preview)。
- **來源**：未查證：這是白話整理。

### 模式（Mode）

`經驗法則` `用過` 同一個動作，在不同狀態下會有不同結果。

- **何時用**：動作不夠分，需要讓同一個拖曳做兩件事時。
- **常見的坑**：玩家不知道有另一種模式，或不知道自己在哪一種。
- **替代品**：能分成兩個看得到的把手，就不必切換。
- **這個房間**：從上面看，拖曳是水平移動；從側面看，是上下和左右。見[可發現性](release-log.md#可發現性discoverability)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/modes/)

## 手感

> 先修反應慢，再加效果。順序反了，越加越亂。

### 遊戲手感（Game feel）

`用過` 操作、動作、聲音合起來，讓人覺得反應對。

- **何時用**：功能都有卻不好玩時。
- **常見的坑**：只加特效，沒先修輸入延遲。
- **這個房間**：丟、撕、彈都反覆調過。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Game_feel)

### 緩動與平滑（Easing / smoothing）

`用過` 不瞬間到位，用有快有慢的方式靠近。

- **何時用**：鏡頭、手持物、介面。
- **常見的坑**：平滑過頭就是延遲。
- **這個房間**：[`player.js`](../../src/player.js) 用不受更新率影響的平滑。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function)

### 蓄力（Charge / hold to throw）

`用過` 按越久力道越大，放開才執行。

- **何時用**：丟、拉弓、彈射。
- **常見的坑**：沒有進度提示就不知道力道。
- **這個房間**：準星旁的圓環顯示力道。[看案例 2](cases.md#案例-2從畫面中央丟)
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 走路晃動（Head bob）

`用過` 走路時鏡頭微微上下。

- **何時用**：第一人稱需要腳步感時。
- **常見的坑**：太大容易讓人暈。
- **這個房間**：幅度只有約 8 公釐。
- **來源**：[gdcvault.com](https://www.gdcvault.com/play/1020460/50-Camera)

### 鏡頭震動（Camera shake）

`還沒用到` 重擊或爆炸時讓鏡頭短暫晃動。

- **何時用**：強調力量。
- **常見的坑**：又大又久會不舒服，應可關閉。
- **這個房間**：目前沒有。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineImpulse.html)

### 土狼時間（Coyote time）

`還沒用到` 離開平台邊緣後，極短時間內仍能起跳。

- **何時用**：跳躍遊戲。
- **常見的坑**：太長會像能踩空氣。
- **這個房間**：房間沒有跳躍關卡。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Coyote_time)

### 震動回饋（Haptics）

`還沒用到` 用裝置震動表示碰到、成功或失敗。

- **何時用**：手機操作需要確認感時。
- **常見的坑**：不是每個瀏覽器都支援，不能當唯一提示。
- **這個房間**：目前沒有。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API)

### 輸入延遲（Input lag）

`還沒用到` 按下去到畫面有反應，中間隔了多久。

- **何時用**：覺得「鈍」或「慢半拍」時，先查這個。
- **常見的坑**：只加特效，沒先縮短等待。
- **這個房間**：沒有量過從按下到畫面反應的時間。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Input_lag)

### 命中停頓（Hit stop）

`還沒用到` 打中的瞬間，畫面短暫停住，讓力量更明顯。

- **何時用**：重擊、敲碎、鎖打開的一刻。
- **常見的坑**：每次碰撞都停，會像當機。
- **這個房間**：沒有做。東西撞到就照物理繼續動。
- **來源**：[ssbwiki.com](https://www.ssbwiki.com/Hitlag)

### 重量感（Sense of weight）

`用過` 用速度、慣性與聲音，讓人覺得東西重。

- **何時用**：搬家具、丟東西、推門。
- **常見的坑**：每樣東西都跟著滑鼠一樣快，全都像紙箱。
- **這個房間**：家具越重，拖起來越慢；太重的抬不起來，只能在地上推。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 預備動作（Anticipation）

`還沒用到` 動作發生前，先往反方向或停一下，預告要來了。

- **何時用**：開門、彈射、跳出東西之前。
- **常見的坑**：太長會讓操作變鈍。
- **這個房間**：沒有另外做預備動畫。丟東西靠蓄力圓環預告。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation)

## 聲音設計

### 立體定位聲（Spatial audio / HRTF）

`用過` 讓聲音聽起來來自某個方向。

- **何時用**：掉落、敲擊、窗外聲。
- **常見的坑**：用喇叭時方向感較弱。
- **這個房間**：碰撞聲從物品位置發出。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode)

### 程序化聲音（Procedural audio）

`用過` 用程式算出聲音，不下載音檔。

- **何時用**：變化多、想省檔案時。
- **常見的坑**：容易單薄，需要很多調整。
- **這個房間**：房間的音效由程式產生。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext)

### 隨機變化（Pitch / volume variation）

`用過` 每次播放都略改音高與音量。

- **何時用**：腳步、碰撞反覆出現時。
- **常見的坑**：改太多像換了一種材料。
- **這個房間**：播放速度約在 0.96 到 1.04 間。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 解除靜音（Audio unlock）

`用過` 等使用者點過畫面，才開始播聲音。

- **何時用**：所有有聲網頁。
- **常見的坑**：自動播放常被瀏覽器擋下。
- **這個房間**：第一次操作時啟用聲音。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)

### 空間殘響（Reverb）

`還沒用到` 讓聲音像在浴室、走廊或小房間裡。

- **何時用**：不同空間要有不同感覺時。
- **常見的坑**：太多會糊。
- **這個房間**：沒有使用 ConvolverNode。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/ConvolverNode)

### 環境音（Ambience）

`用過` 一直在背景的聲音，讓空間不死寂。

- **何時用**：任何室內或戶外場景。
- **常見的坑**：循環太短，聽得出重複。
- **這個房間**：白天和夜晚各有一段循環，電腦主機也有風扇聲。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Ambience_%28sound_recording%29)

### 限幅（Limiter）

`用過` 聲音太大時自動壓住，避免破音。

- **何時用**：很多東西同時撞在一起時。
- **常見的坑**：整體音量太高，一直被壓，聽起來扁。
- **這個房間**：八成音量以下不動，超過才平滑壓住。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Limiter)

### 擬音（Foley）

`還沒用到` 照著動作另外錄日常聲音，例如腳步、翻紙、衣服摩擦。

- **何時用**：想要更真實的細節時。
- **常見的坑**：錄音來源不明，之後不能發布。
- **這個房間**：沒有錄音，全部由程式產生。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Foley_%28sound_design%29)

### 閃避（Ducking）

`還沒用到` 重要的聲音出現時，暫時壓低其他聲音。

- **何時用**：線索、語音或警告要聽清楚時。
- **常見的坑**：壓得太快，聽得出音量在抽動。
- **這個房間**：沒有做。目前各種聲音不會互相讓開。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Ducking)

## 介面

### 互動提示（Interaction prompt）

`用過` 告訴玩家現在能做什麼。

- **何時用**：東西看起來都像背景時。
- **常見的坑**：文字太多會蓋住畫面。
- **這個房間**：「搬動盆栽」「放開 丟出」。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 抬頭顯示（HUD）

`用過` 固定在畫面上的資訊與按鈕。

- **何時用**：準星、生命、操作提示。
- **常見的坑**：把少用的功能也放上去。
- **這個房間**：準星、操作鈕與短提示。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/HUD_%28video_games%29)

### 安全區域（Safe area）

`用過` 避開瀏海、圓角與底部橫條。

- **何時用**：手機全螢幕。
- **常見的坑**：桌機模擬器正常，真機被切到。
- **這個房間**：樣式使用 safe-area-inset。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/CSS/env)

### 觸控範圍（Touch target）

`用過` 手指真正能按到的區域，可以比圖示大。

- **何時用**：手機按鈕。
- **常見的坑**：看起來夠大，實際只能點中間。
- **這個房間**：按鈕至少 44 像素高，手機右下角的至少 52。
- **來源**：[w3.org](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)

### 版面位移（Layout shift）

`用過` 畫面上有東西出現或消失，把旁邊的東西擠走。

- **何時用**：按鈕或文字會忽然出現、消失時。
- **常見的坑**：手指正要按，按鈕剛好移位，就按到別顆。
- **這個房間**：坐著時最下面的按鈕沒有字也保留位子，「起身」不會移動。見[說明](release-log.md#按鈕消失時保留它的位子layout-shift)。
- **來源**：[web.dev](https://web.dev/articles/cls)

## 操作慣例

> 慣例是玩家已經學會的事。要打破，就要給得出好處，並且教會玩家。

### WASD 走動（WASD movement）

`用過` 左手四個鍵走動，右手滑鼠看四周。

- **何時用**：電腦第一人稱遊戲。
- **不照做的代價與常見的坑**：玩家一開始就要重新學走路。
- **什麼時候可以打破**：左撇子、不同鍵盤或單手操作；最好讓玩家改鍵。
- **這個房間**：W A S D 走動；坐椅子時改成轉動與滑動。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Arrow_keys)

### 左搖桿、右視角（Left stick move, right side look）

`用過` 左手走，右手看。

- **何時用**：手機與手把的第一人稱遊戲。
- **不照做的代價與常見的坑**：左右對調，玩家會走錯、看錯。
- **什麼時候可以打破**：單手模式、左手模式，或根本不用自由走動。
- **這個房間**：左下圓盤走動，在畫面上滑動看四周。另見[虛擬搖桿](#虛擬搖桿virtual-joystick)。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### E 互動（E to interact）

`用過` 走近東西，按 E 使用。很多電腦遊戲這樣做，但也有遊戲用 F。

- **何時用**：電腦版主要互動。
- **不照做的代價與常見的坑**：沒寫在畫面上時，玩家會亂試。
- **什麼時候可以打破**：玩家可以改鍵，或畫面直接寫出另一個鍵。
- **這個房間**：E 和點一下做同一件事。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 按住＝持續動作（Hold to act）

`用過` 按著時持續發生，放開就停止或送出。

- **何時用**：拖曳、蓄力、傾倒。
- **不照做的代價與常見的坑**：短按和長按結果差很多，又沒有說明，容易誤觸。
- **什麼時候可以打破**：長時間按著會累時，提供按一下開、再按一下關。
- **這個房間**：按住拖抽屜；拿著東西按住蓄力，放開丟出。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### Esc 離開（Esc to go back）

`用過` 退回上一步，或把滑鼠還給玩家。

- **何時用**：近看、選單、滑鼠鎖定。
- **不照做的代價與常見的坑**：找不到出口，會覺得被困住。
- **什麼時候可以打破**：幾乎不要打破。瀏覽器會保留 Esc 解除滑鼠鎖定。
- **這個房間**：近看時 Esc 放回原位；滑鼠鎖定時 Esc 也能離開。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API)

### 手機拇指區（Thumb zone）

`經驗法則` `用過` 拇指容易碰到的範圍，多半在螢幕下方兩側。

- **何時用**：放常用按鈕。
- **不照做的代價與常見的坑**：重要按鈕放上方，要換手才能按。握法會變，沒有一張圖適合所有人。
- **什麼時候可以打破**：少用或危險的按鈕，可以刻意放遠一點。
- **這個房間**：走動在左下、動作在右下；橫著拿時，「起身」在左邊。少用的靜音與說明在上方。
- **來源**：[uxmatters.com](https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php)

### 按鈕文字等於動作（Button label matches action）

`經驗法則` `用過` 寫「放下」，按了就只會放下。

- **何時用**：每一顆按鈕。
- **不照做的代價與常見的坑**：文字和結果不同一次，玩家就不再相信其他按鈕。
- **什麼時候可以打破**：故事刻意騙人時；但操作按鈕本身仍要可靠。
- **這個房間**：大多數依手上物品改字；「搬動」這一顆曾經不符。[看案例 7](cases.md#案例-7按鈕寫搬動按了卻把東西彈出去)
- **來源**：[nngroup.com](https://www.nngroup.com/articles/ok-cancel-or-cancel-ok/)

### 一致性（Consistency）

`經驗法則` `用過` 同一類的事，用同一種寫法和做法。

- **何時用**：寫提示、排按鈕、決定手勢時。
- **不照做的代價與常見的坑**：每個地方都要重新學；一句特別的話，會被當成特別的意思。
- **什麼時候可以打破**：兩件事真的不同時，就該看起來不同。
- **這個房間**：能拖的東西都寫「動作加名字」，例如「拉椅子」「拉抽屜」「搬動檯燈」。見[一致性](release-log.md#一致性consistency)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/consistency-and-standards/)

### 破壞性動作要確認（Confirm destructive actions）

`經驗法則` `用過` 會清掉進度的事，先再問一次。能復原更好。

- **何時用**：刪除、重設、離開不存檔。
- **不照做的代價與常見的坑**：一碰就全部消失；但每件事都問，玩家會看也不看就按。
- **什麼時候可以打破**：很容易復原的小動作，不用問。
- **這個房間**：按「全部還原」後，原位換成「取消」，要再按旁邊紅色的「確定還原」才執行。見[防錯設計](#防錯設計error-prevention)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/confirmation-dialog/)

### 防錯設計（Error prevention）

`經驗法則` `用過` 先讓錯不容易發生，而不是出錯後才提醒。

- **何時用**：刪除、還原、送出這類按錯代價高的地方。
- **不照做的代價與常見的坑**：以為多問一次就夠；確認鈕若在同一位置，連點兩下照樣執行。
- **什麼時候可以打破**：按錯沒有損失、馬上能重來的動作，不用特別防。
- **這個房間**：「全部還原」原位換成「取消」；電腦畫布清空後，按「復原」救回整張。見[連點兩下也不會出事](release-log.md#連點兩下也不會出事error-prevention)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/ten-usability-heuristics/)

### 存檔預期（Autosave expectation）

`用過` 玩家常以為遊戲會自己記住進度。

- **何時用**：有進度、可搬動物品的遊戲。
- **不照做的代價與常見的坑**：關掉再開，一切消失，也沒有事先說。
- **什麼時候可以打破**：很短的關卡，或失去進度本來就是玩法；要先說明。
- **這個房間**：自動存在瀏覽器裡；換裝置或清除網站資料就沒有。另見[存檔與讀檔](terms-production.md#存檔與讀檔save--load)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Saved_game)

[← 回手冊目錄](README.md)
