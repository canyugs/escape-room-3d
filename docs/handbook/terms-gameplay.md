# 術語：玩法與玩家

[← 回手冊目錄](README.md)

## 關卡與謎題設計

> 這個房間目前沒有謎題，已對程式確認。這一類多半是之後做密室逃脫才用得到。

### 灰盒（Greybox / blockout）

`用過` 先用簡單方塊測大小、路線與視線。

- **何時用**：還沒做漂亮模型之前。
- **常見的坑**：太早精修，後來整間重擺。
- **這個房間**：早期有白色替代方塊，現在模型還沒載入時，[`stand-in.js`](../../src/stand-in.js) 也會先放方塊。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/blockout)

### 內心獨白提示（Inner-monologue hint）

`經驗法則` `用過` 用角色心裡的一句話當提示。

- **何時用**：缺東西、暫時做不到，又不想打斷玩家時。
- **常見的坑**：說太多，或把看得到的東西再講一遍。
- **替代品**：一定要看到的警告，或需要一步一步教的時候。
- **這個房間**：盒子不在旁邊時，浮出「釘書針盒呢？」，約兩秒半後淡掉。見[內心獨白提示](release-log.md#內心獨白提示inner-monologue-hint)。
- **來源**：[buttondown.com](https://buttondown.com/saturshot/archive/how-narration-dictates-attention-in-call-of-the/)

### 可供性（Affordance）

`還沒用到` 外形讓人看得出怎麼用，例如把手像能拉。

- **何時用**：設計門、抽屜、機關。
- **常見的坑**：不能互動的東西做得太像線索。
- **這個房間**：房間有可開的抽屜，但沒有為謎題設計這種引導。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Affordance)

### 可發現性（Discoverability）

`經驗法則` `用過` 玩家自己看得出這裡可以做什麼。

- **何時用**：做好一個功能，卻沒有人用到時。
- **常見的坑**：為了畫面乾淨，把必要的按鈕也藏起來。
- **替代品**：本來就想讓玩家找的祕密，可以藏，但不能擋住主要的玩法。
- **這個房間**：「從側面看」原本只有用鍵盤的人看得到，玩家以為釘書針不能往上抬。見[可發現性](release-log.md#可發現性discoverability)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Discoverability)

### 謎題依賴圖（Puzzle dependency chart）

`還沒用到` 畫出先解哪一題，才能解哪一題。

- **何時用**：謎題超過三個時。
- **常見的坑**：只有一條線，卡住就全停。
- **這個房間**：現在的房間沒有謎題。
- **來源**：[grumpygamer.com](https://grumpygamer.com/puzzle_dependency_charts/)

### 提示階梯（Progressive hints）

`還沒用到` 先給方向，再給方法，最後給答案。

- **何時用**：玩家卡住又不想直接看答案時。
- **常見的坑**：第一個提示就爆雷。
- **這個房間**：早期 2D 原型有提示鈕；現在沒有。
- **來源**：未查證：沒有找到可引用的一手定義，這是白話整理。

### 紅鯡魚（Red herring）

`還沒用到` 故意讓人走錯方向的假線索。

- **何時用**：少量增加懷疑。
- **常見的坑**：太多只會讓人不信任遊戲。
- **這個房間**：沒有刻意設計。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Red_herring)

### 契訶夫之槍（Chekhov's gun）

`還沒用到` 特別強調的東西，後面應該有用。

- **何時用**：決定哪些物品要顯眼。
- **常見的坑**：每件都很顯眼，就等於沒有重點。
- **這個房間**：房間目前沒有劇情。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Chekhov%27s_gun)

### 難度曲線（Difficulty curve）

`還沒用到` 難度隨時間怎麼上升。先教一招，再混用，最後才變化。

- **何時用**：排謎題順序時。
- **常見的坑**：製作的人看過答案，會低估難度。
- **這個房間**：還沒有謎題可以排。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Difficulty_curve)

### 引導線索（Wayfinding / signposting）

`還沒用到` 用光、顏色、位置或地標，讓人知道該看哪裡。

- **何時用**：玩家在房間裡亂找時。
- **常見的坑**：太明顯像箭頭，太隱約等於沒有。
- **這個房間**：有燈光與擺設，但不是為了引導解謎而安排。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/blockout/wayfinding)

### 鎖與鑰匙（Lock and key / gating）

`還沒用到` 先拿到某樣東西或答案，才能進下一步。

- **何時用**：控制解謎順序時。
- **常見的坑**：玩家看不出門為什麼打不開。
- **這個房間**：抽屜和門都能直接開，沒有鎖。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/scripting/doors)

### 卡死（Softlock）

`還沒用到` 遊戲還能動，卻再也不可能過關。

- **何時用**：任何會被撕掉、丟掉或蓋住的線索。
- **常見的坑**：只測正確玩法，沒測亂玩。
- **這個房間**：沒有謎題，所以還談不上卡關。已有一道基礎：東西掉出房間範圍，會自動放回房間裡。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Unwinnable)

### 試玩（Playtest）

`還沒用到` 找沒看過答案的人玩，你只看、不解釋。

- **何時用**：每做完一題就該做。
- **常見的坑**：忍不住開口教，結果測不出問題。
- **這個房間**：還沒有請人試玩謎題。但「按鈕寫搬動」就是實際使用才發現的，[看案例 7](cases.md#案例-7按鈕寫搬動按了卻把東西彈出去)。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/blockout/playtesting)

## 環境敘事

### 環境敘事（Environmental storytelling）

`還沒用到` 用場景擺設暗示發生過的事，不靠旁白。

- **何時用**：想讓玩家自己推理時。
- **常見的坑**：只有作者看得懂。先寫下「玩家應該猜到什麼」。
- **這個房間**：房間有生活感，但沒有設定要玩家推理的事件。
- **來源**：[book.leveldesignbook.com](https://book.leveldesignbook.com/process/env-art/storytelling)

### 場景陳設（Set dressing）

`用過` 放小東西，讓空間像有人用過。

- **何時用**：房間太乾淨、像樣品屋時。
- **常見的坑**：東西太多，玩家分不清線索和裝飾。
- **這個房間**：便利貼、月曆、拖鞋、襪子、雨傘、雜誌。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Set_dressing)

### 場景內介面（Diegetic interface）

`用過` 資訊出現在遊戲世界的物品上，角色也看得到。也叫 Diegetic UI 或世界內介面。

- **何時用**：想少放畫面文字時。
- **常見的坑**：字太小，手機看不清；站太遠也看不清。
- **這個房間**：飛鏢分數寫在靶旁的小黑板，見[場景內介面](release-log.md#場景內介面diegetic-ui)。房間裡的手機也會顯示現在時間。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Diegesis)

### 文件敘事（Story through documents）

`還沒用到` 用信、日記、收據拼出故事。

- **何時用**：需要交代過去，又不想用旁白時。
- **常見的坑**：一次給太長，沒人讀完。
- **這個房間**：有 12 本自己寫的書，內容各自獨立，沒有串成故事。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Epistolary_novel)

### 演出來，別說出來（Show, don't tell）

`還沒用到` 讓人看到證據，不直接告訴結論。

- **何時用**：想寫「他很匆忙」時，改放翻倒的杯子。
- **常見的坑**：重要規則也藏起來，玩家只會困惑。
- **這個房間**：目前沒有劇情，沒有刻意用。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Show,_don%27t_tell)

### 母題（Motif）

`還沒用到` 反覆出現的圖案、顏色、物品或聲音，慢慢產生意義。

- **何時用**：想把幾題謎題串成同一個主題時。
- **常見的坑**：只出現一次，沒人記得；每處都有，又失去意義。
- **這個房間**：沒有刻意安排。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Motif_%28narrative%29)

## 心理學與認知

> 這些能幫你提出猜測，不能代替試玩。

### 自然對應（Natural mapping）

`經驗法則` `用過` 操作的方向與結果一致，不用想就知道怎麼做。

- **何時用**：設計拖曳、旋轉、開關時。
- **常見的坑**：手往左，東西卻往右。
- **這個房間**：抽屜跟著手指走，拉多少開多少。反例[看案例 7](cases.md#案例-7按鈕寫搬動按了卻把東西彈出去)
- **來源**：[nngroup.com](https://www.nngroup.com/articles/natural-mappings/)

### 回饋與延遲門檻（Feedback / response time）

`研究` `用過` 做了動作就要有反應。約 0.1 秒內感覺是即時的；約 1 秒內思路還不會斷。

- **何時用**：每一個可以按、拉、丟的東西。
- **常見的坑**：按了沒動靜，玩家會再按一次。
- **這個房間**：蓄力時準心外圈會逐漸填滿。這兩個時間是大約值，不是精準界線。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/response-times-3-important-limits/)

### 心智模型（Mental model）

`經驗法則` `用過` 玩家心裡認為「這東西應該怎麼運作」。

- **何時用**：決定規則、教新操作時。
- **常見的坑**：設計者的想法不等於玩家的想法。
- **這個房間**：玩家知道真的紙會怎麼裂，所以裂口不順著手的方向走，馬上覺得假。[看案例 1](cases.md#案例-1兩指撕紙)
- **來源**：[nngroup.com](https://www.nngroup.com/articles/mental-models/)

### 格式塔分組（Gestalt grouping）

`研究` `用過` 靠近、相似、對齊的東西，會被看成一組。

- **何時用**：排按鈕、擺線索。
- **常見的坑**：無關的東西擺太近，玩家以為有關聯。
- **這個房間**：手機把走動放左下、動作按鈕放右下，自然分成兩組。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Principles_of_grouping)

### 認知負荷（Cognitive load）

`研究` `用過` 一次要看、要記、要想的量。

- **何時用**：畫面資訊變多時。
- **常見的坑**：同一句話出現兩次，也要花時間確認是否相同。
- **這個房間**：手機提示從兩處減成一處。[看案例 8](cases.md#案例-8提示重複出現)
- **來源**：[nngroup.com](https://www.nngroup.com/articles/minimize-cognitive-load/)

### 希克定律（Hick's law）

`研究` `用過` 選項越多，決定越慢；但不是等比例變慢。

- **何時用**：選單、同時出現的互動。
- **常見的坑**：為了少選項，把常用功能藏太深。熟悉的選項也可能不受影響。
- **這個房間**：按鈕依手上的東西出現；拿著紙才有「撕開」。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Hick%27s_law)

### 費茨定律（Fitts's law）

`研究` `用過` 目標越大、越近，越快點中；越小、越遠就越難。也寫成「費茲」。

- **何時用**：決定按鈕大小與位置，或排出最難按的按鈕。
- **常見的坑**：管不到看不看得懂、誤觸、手指遮擋和按錯的代價。
- **這個房間**：也用它檢查過整套介面，並把橫拿時的「起身」移到左邊。見[找出難按的按鈕](release-log.md#用大小和距離找出難按的按鈕fittss-law)。手機右下角的按鈕至少 52 像素高，靠近右手拇指。另見[觸控範圍](terms-controls.md#觸控範圍touch-target)。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Fitts%27s_law)

### 心流（Flow）

`有爭議` `還沒用到` 專心到忘記時間。常見說法是挑戰與能力要相稱。

- **何時用**：安排謎題難度時。
- **常見的坑**：把「難度剛好」當成保證。研究回顧指出，條件齊全也不一定會發生。
- **這個房間**：還沒有謎題與難度曲線，尚未用到。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Flow_%28psychology%29)

### 預期與意外（Expectation / least astonishment）

`經驗法則` `用過` 結果要符合預期；若要意外，也要事後覺得合理。

- **何時用**：按鈕、謎底、驚喜。
- **常見的坑**：操作方式讓人意外。意外該留給故事與謎題。
- **這個房間**：「搬動」按鈕把東西推走，就是不該有的意外。[看案例 7](cases.md#案例-7按鈕寫搬動按了卻把東西彈出去)
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Principle_of_least_astonishment)

### 峰終定律（Peak-end rule）

`研究` `還沒用到` 回想一段經驗時，最強烈與最後的部分影響特別大。

- **何時用**：安排謎題高潮與結尾。
- **常見的坑**：以為中間可以隨便做。這是在講回憶，不是當下感受。
- **這個房間**：還沒有完整流程與結局。用在密室遊戲是推論，要靠試玩確認。
- **來源**：[nngroup.com](https://www.nngroup.com/articles/peak-end-rule/)

### 損失趨避（Loss aversion）

`有爭議` `還沒用到` 失去的難受，可能比得到同樣東西的開心更強。

- **何時用**：思考失敗懲罰、消耗道具時。
- **常見的坑**：當成人人適用的定律，或拿來逼玩家。有研究質疑，也有研究重現。
- **這個房間**：沒有刻意使用。紙撕破後可用「全部還原」恢復，不會永久失去。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Loss_aversion)

## 無障礙

> 也看[對比度](terms-visuals.md#對比度contrast-ratio)與[觸控範圍](terms-controls.md#觸控範圍touch-target)。

### 減少動態（Reduced motion）

`用過` 尊重系統設定，少放會晃動或飛入的效果。

- **何時用**：有動畫就該考慮。
- **常見的坑**：關掉動畫後也關掉必要資訊。
- **這個房間**：系統有開，走路就不晃，讀取條和開場背景也不做漸變。走路晃動在設定裡另有開關，自己選過就照自己的。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

### 即時訊息區（Live region）

`用過` 讓螢幕閱讀器唸出畫面上剛出現的訊息。

- **何時用**：提示、錯誤、完成通知。
- **常見的坑**：每格都更新會唸不停。
- **這個房間**：提示文字使用 role="status"。
- **來源**：[developer.mozilla.org](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)

### 暈動（Cybersickness / motion sickness）

`研究` `用過` 眼睛覺得在動，身體卻沒動，可能會不舒服。

- **何時用**：第一人稱鏡頭、VR。
- **常見的坑**：晃動加太多，或沒有關閉選項。成因仍有不同理論。
- **這個房間**：走路晃動只有約 0.8 公分，可以在設定裡關掉，也會跟著[減少動態](#減少動態reduced-motion)。還沒請容易暈的人試過。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Virtual_reality_sickness)

### 色覺差異（Color vision deficiency）

`用過` 有些人分不清某些顏色，最常見的是紅與綠。

- **何時用**：用顏色表示狀態或謎題答案時。
- **常見的坑**：只有顏色不同，沒有形狀、文字或位置。
- **這個房間**：蓄力看圓環長度，也有文字。未來的顏色謎題要另加線索。
- **來源**：[w3.org](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)

### 單手操作（One-handed play）

`還沒用到` 只用一隻手也能完成必要動作。

- **何時用**：手機直拿、手受傷，或另一隻手沒空時。
- **常見的坑**：必要動作一定要兩指同時按。
- **這個房間**：還做不到：手機撕紙要兩指，電腦走路加轉頭要鍵盤和滑鼠一起用。
- **來源**：[gameaccessibilityguidelines.com](https://gameaccessibilityguidelines.com/full-list/)

### 拖曳的替代操作（Alternative to dragging）

`還沒用到` 不用拖曳，也能用點的完成同一件事。

- **何時用**：拉抽屜、搬東西、轉旋鈕。
- **常見的坑**：只替一部分物品做，玩家記不住。
- **這個房間**：只有一部分：抽屜和門可以點一下全開或全關；搬家具仍要拖。
- **來源**：[w3.org](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)

### 自訂按鍵（Remappable controls）

`還沒用到` 讓玩家自己換按鍵。

- **何時用**：用到三個以上的鍵時。
- **常見的坑**：畫面提示還寫著舊按鍵。
- **這個房間**：不能換，按鍵寫死在程式裡。
- **來源**：[gameaccessibilityguidelines.com](https://gameaccessibilityguidelines.com/full-list/)

### 字幕與聲音說明（Captions）

`還沒用到` 把對話和重要聲音寫成文字。

- **何時用**：線索藏在聲音裡時。
- **常見的坑**：只寫對話，漏掉「門外有敲門聲」。
- **這個房間**：沒有字幕。目前也沒有只靠聲音才知道的線索。
- **來源**：[en.wikipedia.org](https://en.wikipedia.org/wiki/Closed_captioning)

[← 回手冊目錄](README.md)
