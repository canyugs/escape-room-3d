# 術語：畫面

[← 回手冊目錄](README.md)

## 畫面與光

### 基於物理的渲染（PBR）

`用過` 用「多粗糙、是不是金屬」描述表面，讓材質在各種光下都合理。

- **何時用**：要寫實、又會切換日夜時。
- **常見的坑**：只調顏色不調粗糙度，什麼都像塑膠。
- **這個房間**：家具與小物多用 MeshStandardMaterial。
- **來源**：[threejs.org](https://threejs.org/docs/pages/MeshStandardMaterial.html)

### 色調映射（Tone mapping）

`用過` 把很大的明暗範圍壓進螢幕能顯示的範圍。

- **何時用**：窗外很亮、室內很暗時。
- **常見的坑**：換了映射，所有燈與顏色都要重看。
- **這個房間**：[`world.js`](../../src/world.js) 用 AgX，再加眼睛般的曝光適應。
- **來源**：[threejs.org](https://threejs.org/docs/pages/WebGLRenderer.html)

### 即時陰影（Real-time shadow）

`用過` 從燈的位置拍一張深度圖，判斷哪裡被擋住。

- **何時用**：東西會動、影子要跟著動時。
- **常見的坑**：每盞燈都要重畫場景，很貴。
- **這個房間**：太陽、大燈和檯燈有即時陰影，有東西動才重畫，而且只重畫會動的。[看案例 6](cases.md#案例-6影子又柔又會動)
- **來源**：[threejs.org](https://threejs.org/docs/pages/LightShadow.html)

### 陰影貼圖快取（Cached shadow map）

`用過` 不動的東西先畫好影子留著用，每次只補畫會動的。

- **何時用**：大部分東西不動、少數在動時。
- **常見的坑**：多用顯示記憶體；燈一移動就要整張重畫。
- **這個房間**：每盞燈多留一份底圖。見[影子只重畫會動的東西](release-log.md#影子只重畫會動的東西cached-shadow-maps)。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.1/manual/Shadows-in-HDRP)

### 陰影偏移（Shadow bias）

`用過` 把比對深度挪一點點，避免表面自己遮自己。

- **何時用**：表面出現條紋時。
- **常見的坑**：太小有條紋；太大影子會離開物體。
- **這個房間**：同時調 bias 與 normalBias 兩個數字。
- **來源**：[threejs.org](https://threejs.org/docs/pages/LightShadow.html)

### 光照烘焙（Light baking / lightmap）

`用過` 先花時間把光算好存成貼圖，執行時直接貼上。

- **何時用**：不會動的牆、天花板需要柔和光線時。
- **常見的坑**：東西搬走後，烘進去的影子還在。
- **這個房間**：用 Blender 算好，日光、頂燈、檯燈分開混合；門外的陽臺也是。[看案例 6](cases.md#案例-6影子又柔又會動)
- **來源**：[docs.blender.org](https://docs.blender.org/manual/en/latest/render/cycles/baking.html)

### 環境反射（Environment map / PMREM）

`用過` 用一張周圍景象的貼圖，提供反射與環境光。

- **何時用**：金屬、玻璃、亮面看起來太死時。
- **常見的坑**：室內用到戶外的圖，反射會穿幫。
- **這個房間**：[`room-light.js`](../../src/room-light.js) 用 PMREMGenerator 產生。
- **來源**：[threejs.org](https://threejs.org/docs/pages/PMREMGenerator.html)

### 日夜循環（Day–night cycle）

`用過` 天色照時間從白天變到晚上，再變回來。

- **何時用**：想讓房間像真的有時間在過。
- **常見的坑**：只把畫面調暗，窗外、反射和燈光對不起來；或到了某一秒突然跳成晚上。
- **怎麼跟 AI 說**：「照現在的時間換天色，慢慢變。晚上關燈也要看得到路。」
- **這個房間**：[`clock.js`](../../src/clock.js) 估太陽的高度，[`sky.js`](../../src/interact/sky.js) 讓天色慢慢追上。見[說明](release-log.md#窗外跟著真的時間走日夜循環daynight-cycle和節流throttling)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Sunrise_equation)（日出日落怎麼算）

### 環境光遮蔽（Ambient occlusion (AO)）

`用過` 讓縫隙與接觸處暗一點，東西才像真的放在桌上。

- **何時用**：物品看起來浮著時。
- **常見的坑**：太重會像髒污或黑邊。
- **這個房間**：[`contact.js`](../../src/contact.js) 自己寫的螢幕空間版，計算和柔化都用一半大小的圖。
- **來源**：[docs.blender.org](https://docs.blender.org/manual/en/latest/render/shader_nodes/input/ao.html)

### 反鋸齒（Anti-aliasing (MSAA)）

`用過` 把斜邊的階梯狀鋸齒變平順。

- **何時用**：細線、窗框、紙邊閃爍時。
- **常見的坑**：手機上取樣數越多越吃效能。
- **這個房間**：後製畫布使用 4 倍取樣。
- **來源**：[threejs.org](https://threejs.org/docs/pages/WebGLRenderer.html)

### 摩爾紋（Moiré pattern）

`用過` 花紋比螢幕的點還密時，有的線畫到、有的漏掉，憑空冒出粗細不一的條紋。

- **何時用**：遠看時，條紋、格子、細反光忽粗忽細或一直閃。
- **常見的坑**：多取幾個點只會變淡，不一定消失；全部抹平又會失去材質感。
- **這個房間**：釘書針的反光先算好平均值，每個點直接查，見[這次上線的紀錄](release-log.md#先算好平均再畫摩爾紋moiré-pattern和預先過濾prefiltering)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Moir%C3%A9_pattern)

### 視野角度（Field of view (FOV)）

`用過` 鏡頭一次看到多寬。越大越廣，邊緣也越變形。

- **何時用**：直向手機看不到左右時。
- **常見的坑**：只改數字不看邊緣，物品會被拉長。
- **這個房間**：桌機 64 度，直向手機 78 度。
- **來源**：[threejs.org](https://threejs.org/docs/pages/PerspectiveCamera.html)

### 泛光（Bloom）

`還沒用到` 很亮的地方向外暈開一圈光。

- **何時用**：霓虹、夕陽、魔法光源。
- **常見的坑**：整個畫面都發霧。
- **這個房間**：目前燈泡只有自發光，沒有光暈。
- **來源**：[threejs.org](https://threejs.org/docs/pages/UnrealBloomPass.html)

### 霧（Fog）

`還沒用到` 越遠越接近某個顏色，製造距離感。

- **何時用**：大場景要藏住遠處邊界時。
- **常見的坑**：室內用太重像失火。
- **這個房間**：房間小，沒有使用場景霧。
- **來源**：[threejs.org](https://threejs.org/docs/pages/Fog.html)

## 材質貼圖

### 粗糙度（Roughness）

`用過` 0 像鏡子，1 像粉筆。

- **何時用**：想分出木頭、陶瓷、布的差別時。
- **常見的坑**：整件物品同一個值，看起來假。
- **這個房間**：[`items.js`](../../src/interact/items.js) 等處逐件設定。
- **來源**：[threejs.org](https://threejs.org/docs/pages/MeshStandardMaterial.html)

### 法線貼圖（Normal map）

`用過` 假裝表面有細小凹凸，不必真的加面數。

- **何時用**：布紋、木紋、皮革。
- **常見的坑**：輪廓仍是平的，貼近側看會穿幫。
- **這個房間**：布料細節烘成法線貼圖。
- **來源**：[docs.unity3d.com](https://docs.unity3d.com/Manual/StandardShaderMaterialParameterNormalMap.html)

### UV 展開（UV mapping）

`用過` 像拆紙盒，把立體表面攤平來貼圖。

- **何時用**：貼圖歪斜、拉長時先查這裡。
- **常見的坑**：接縫放在顯眼處。
- **這個房間**：螢幕的 UV 鋪滿整張，才能換畫面。
- **來源**：[docs.blender.org](https://docs.blender.org/manual/en/latest/modeling/meshes/uv/index.html)

### 貼圖通道打包（Channel packing）

`用過` 圖的紅、綠、藍各存一種資料，一張當三張用。

- **何時用**：同一個表面需要好幾張黑白資料時，例如不同燈的亮度。
- **常見的坑**：存的是資料，不是顏色；讀的時候當成顏色轉換，明暗會不對。
- **這個房間**：陽臺的紅、綠、藍存白天、吸頂燈、天光，由 [`balcony.js`](../../src/balcony.js) 混合。見[說明](release-log.md#一張圖存三種光貼圖通道打包channel-packing)。
- **來源**：[wiki.polycount.com](https://wiki.polycount.com/wiki/ChannelPacking)

### 畫布貼圖（Canvas texture）

`用過` 程式先在 2D 畫布畫圖寫字，再貼到 3D 物件。

- **何時用**：內容會變的螢幕、書頁、紙。
- **常見的坑**：解析度太低字會糊；每格重傳很慢。
- **這個房間**：電腦畫面、書本、手繪內容。[切割墊](release-log.md#用程式畫貼圖刻度照真的尺寸canvas-texturetrue-to-scale)也是；後來的 [A4 版](release-log.md#切割墊改成-a4-大小格線當場算procedural-lines-in-a-shader)只留數字和刀痕。
- **來源**：[threejs.org](https://threejs.org/docs/pages/CanvasTexture.html)

### 各向異性過濾（Anisotropic filtering）

`用過` 斜看貼圖時保持清楚。

- **何時用**：地板往遠處變糊時。
- **常見的坑**：不必每張都開最高。
- **這個房間**：用在會斜看的貼圖。
- **來源**：[threejs.org](https://threejs.org/docs/pages/Texture.html)

### 著色器（Shader）

`用過` 在顯示卡上跑的小程式，決定頂點位置與像素顏色。

- **何時用**：現成材質做不到的效果。
- **常見的坑**：第一次出現要編譯，可能卡一下。
- **這個房間**：燈光混合、葉子彎曲、接觸陰影。切割墊也用它[畫格線](release-log.md#切割墊改成-a4-大小格線當場算procedural-lines-in-a-shader)。
- **來源**：[threejs.org](https://threejs.org/docs/pages/ShaderMaterial.html)

### 印花貼片（Decal）

`還沒用到` 把圖案貼合到既有表面，不改原本貼圖。

- **何時用**：彈孔、污漬、塗鴉。
- **常見的坑**：疊在同一平面會閃爍。
- **這個房間**：灑水痕用另外的薄片，不是 DecalGeometry。
- **來源**：[threejs.org](https://threejs.org/docs/pages/DecalGeometry.html)

### 透射材質（Transmission）

`還沒用到` 模擬光穿過玻璃或水，背景會折射。

- **何時用**：近看的玻璃、寶石。
- **常見的坑**：要多畫一次背景，手機吃力。
- **這個房間**：水杯沒有使用這個材質功能。
- **來源**：[threejs.org](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)

## 模型與動畫

### 網格與三角面（Mesh / triangles）

`用過` 3D 模型的外皮，由很多三角形拼成。

- **何時用**：談模型細不細、重不重時。
- **常見的坑**：看不到的地方也塞滿細節。
- **這個房間**：大家具預算約 1.5 萬面，小物約 3 千面。
- **來源**：[threejs.org](https://threejs.org/docs/pages/BufferGeometry.html)

### 原點與單位（Origin / pivot / units）

`用過` 物件從哪一點擺放與旋轉；1 代表幾公尺。

- **何時用**：門繞著中間轉、東西大得離譜時。
- **常見的坑**：匯出後才發現原點不對。
- **這個房間**：模型用公尺，原點按擺放與轉動需要設定。
- **來源**：[registry.khronos.org](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

### glTF／GLB（glTF / GLB）

`用過` 網頁 3D 常用的模型格式；GLB 是單一檔案版。

- **何時用**：從 Blender 送模型到網頁。
- **常見的坑**：特殊材質節點不一定能匯出。
- **這個房間**：每件物品一個 GLB，壞了只換一件。
- **來源**：[threejs.org](https://threejs.org/docs/pages/GLTFLoader.html)

### 變形目標（Morph target / shape key）

`用過` 存好幾種形狀，再在中間平滑過渡。

- **何時用**：窗簾開合、表情。
- **常見的坑**：兩個形狀的頂點必須一一對應。
- **這個房間**：窗簾有 5 個形狀，由 [`lights.js`](../../src/interact/lights.js) 混合。
- **來源**：[registry.khronos.org](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

### 布料模擬（Cloth simulation）

`用過` 把布當成許多互相拉住的點來算。

- **何時用**：床單、窗簾、面紙。
- **常見的坑**：太貴，也容易穿過別的東西。
- **這個房間**：窗簾床單先算好；面紙在遊戲中即時算。
- **來源**：[matthias-research.github.io](https://matthias-research.github.io/pages/publications/XPBD.pdf)

### 頂點動畫（Vertex animation）

`用過` 在著色器裡直接推動頂點。

- **何時用**：草、葉子、旗子。
- **常見的坑**：物理引擎不知道外形變了。
- **這個房間**：[`bend.js`](../../src/interact/bend.js) 讓盆栽葉子彎曲。[看案例 5](cases.md#案例-5盆栽倒下的葉子)
- **來源**：[threejs.org](https://threejs.org/docs/pages/ShaderMaterial.html)

### 骨架動畫（Skeletal animation / rigging）

`還沒用到` 在模型裡放骨頭，動骨頭就帶動外皮。

- **何時用**：角色、動物、手。
- **常見的坑**：關節附近容易擠壓變形。
- **這個房間**：房間裡沒有角色。
- **來源**：[threejs.org](https://threejs.org/docs/pages/SkinnedMesh.html)

### 動畫混合（Animation blending）

`還沒用到` 兩段動作之間慢慢切換。

- **何時用**：從走路變跑步。
- **常見的坑**：腳會在地上滑。
- **這個房間**：沒有角色動作片段；窗簾混合不算這個。
- **來源**：[threejs.org](https://threejs.org/docs/pages/AnimationMixer.html)

## 色彩與構圖

> 先看[這個房間的色票與日夜對照](colors.md)，比較好懂。

### 視覺層級（Visual hierarchy）

`經驗法則` `用過` 用大小、明暗、顏色決定先看哪裡。

- **何時用**：畫面太亂、找不到重點時。
- **常見的坑**：每樣東西都很顯眼，等於沒有重點。
- **這個房間**：晚上只開檯燈時，書桌最亮，先被看到。看[日夜對照](colors.md)。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)

### 色相／明度／彩度（Hue / lightness / saturation）

`用過` 是什麼顏色、多亮、多鮮豔。三件事可以分開調。

- **何時用**：說「顏色不對」之前，先指出是哪一項。
- **常見的坑**：只說「不要這麼黃」。可能是色相、彩度或燈光造成。
- **這個房間**：被子和地毯都偏藍，但彩度低，不會搶走注意力。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/HSL_and_HSV)

### 色溫與冷暖對比（Color temperature）

`用過` 光偏黃橘叫暖，偏藍叫冷。放在一起時，差異更明顯。

- **何時用**：日夜、室內外、安全與陌生的對比。
- **常見的坑**：整張畫面一起調黃，冷暖差就不見了。
- **這個房間**：檯燈 #ffc98f 偏暖，月光 #8fb0ff 偏冷。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Color_temperature)

### 互補色（Complementary colors）

`用過` 色環上相對的顏色，例如藍與橘，互相襯托。

- **何時用**：讓一個小東西跳出來。
- **常見的坑**：兩色都很鮮、面積又一樣大，會互搶。
- **這個房間**：灰藍被子上的橘紅抱枕，接近互補色。沒有紀錄顯示當初是照這個原則選的。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Complementary_colors)

### 60-30-10（60-30-10 rule）

`經驗法則` `還沒用到` 主色約六成、輔色三成、重點色一成。

- **何時用**：配色沒有頭緒時的起點。
- **常見的坑**：真的去量百分比。它只是方便記的比例。
- **這個房間**：沒有照這個比例規劃，也沒有量過。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/color-enhance-design/)

### 重點色（Accent color）

`經驗法則` `用過` 只留給重要東西的顏色。

- **何時用**：可互動、進行中、線索。
- **常見的坑**：裝飾也用同一色，玩家就不再相信它。
- **這個房間**：介面以淺字深底為主，暖黃 #ffd58a 只用在少數地方。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/color-enhance-design/)

### 明暗引導視線（Lighting for guidance）

`經驗法則` `用過` 用亮處告訴玩家該看哪裡、往哪裡走。

- **何時用**：暗房間、找線索。
- **常見的坑**：最亮的地方什麼都沒有，會誤導人。
- **這個房間**：第一次在晚上來，檯燈先亮著，書桌成為夜裡的焦點；還沒有用它帶出線索。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/lighting)

### 對比度（Contrast ratio）

`用過` 文字與背景的明暗差。W3C 標準要求一般文字至少 4.5:1。

- **何時用**：所有要讀的文字。
- **常見的坑**：只在暗背景測，換到白牆就看不見。
- **這個房間**：按鈕文字疊在最亮的白色場景上，計算約 9.3:1。
- **來源**：[w3.org](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

### 景深（Depth of field）

`還沒用到` 焦點清楚，前後模糊。

- **何時用**：近看物品、過場。
- **常見的坑**：走動時也模糊，看不清又可能不舒服。
- **這個房間**：目前沒有鏡頭景深效果。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Depth_of_field)

### 框架構圖（Framing）

`用過` 用門、窗、書櫃圍住想讓人看的東西。

- **何時用**：玩家進門第一眼、線索位置。
- **常見的坑**：只在一個角度好看，走兩步就失效。
- **這個房間**：窗簾與門框圍住陽臺和街景。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Framing_%28visual_arts%29)

### 夜晚的顏色（Night colour / Purkinje effect）

`研究` `用過` 很暗時，人眼對藍綠比對紅色敏感。電影也常[用偏藍表示夜晚](https://en.wikipedia.org/wiki/Day_for_night)。

- **何時用**：做夜景時。
- **常見的坑**：只把白天調暗，或整張塗藍。
- **這個房間**：月光偏藍、強度很低；窗外與室內燈分開調。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Purkinje_effect)

[← 回手冊目錄](README.md)
