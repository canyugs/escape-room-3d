# 書本與畫紙

示範頁：`npx vite --port 4182 --strictPort`，開 <http://localhost:4182/src/modules/activities/demo.html>
（如果同一個專案已經有另一個 Vite 在跑，加上 `--bypass-lock`。）

## 介面

從 `index.js` 匯入。

```js
import { books, createBook, openBook, createDrawing, TOOLS, COLOURS } from './index.js';

const book = createBook(books[0]);   // 或 openBook('book_01')
book.pageCount;        // 頁數
book.renderPage(0);    // 768×1024 canvas，頁碼從 0 起算；偶數是左頁、奇數是右頁
book.renderCover();    // 封面
book.renderBack();     // 封底
book.renderSpine();    // 書背，128×1024
book.fit(0);           // { scale, height, limit, overflow }，檢查版面用

const drawing = createDrawing({ onChange, onSound, onFull });
drawing.canvas;                       // 1024×724，一直是同一張
drawing.pointer('down', u, v);        // 'down' | 'move' | 'up' | 'cancel'；u、v 為 0–1，左上角是原點
drawing.setTool('marker', { color: '#2563a8', size: 18 });  // pencil | colored | marker | eraser
drawing.undo(); drawing.clear();
const state = drawing.getState();     // 純 JSON，小於 300 KB
drawing.setState(state);              // 物件或字串皆可
drawing.dispose();
```

- 畫布內容改變後（`pointer`、`undo`、`clear`、`setState`），貼圖要設 `texture.needsUpdate = true`。
- `onSound` 會收到 `'pencil'` 或 `'paper'`，可直接交給音效模組播放。
- 畫滿上限時不再收新筆畫，並呼叫 `onFull`。
- 剛按完「清空」可以復原；這份暫存不會寫進存檔。
- 不支援筆壓。

## 新增或修改書本

打開 `books.data.js`。`pages` 裡每一段反引號字串就是一頁，改完存檔、重新整理即可。

| 記號 | 效果 |
| --- | --- |
| `# 文字` / `## 文字` | 大標題 / 小標題 |
| `- 文字` | 清單 |
| `> 文字` | 置中（詩、大字） |
| `^ 文字` | 圖說 |
| `[圖:moon]`、`[圖:moon:320]` | 插圖，可指定高度 |
| `\| 1 \|  \| 3 \|` | 表格 |
| 空一行 | 段落間距 |

新增一本：複製任一本的整個 `{ … }`，改 `id`、`title`、`author`、`kind`、`blurb`、`colours`、`cover`、`spine`、`size`（公尺：寬、高、厚）和 `pages`。
3D 場景目前只有 `book_01`–`book_12` 的模型，超過 12 本需要場景端一起增加。

插圖名稱列在 `illustrations.js`。要新增插圖，在裡面加一個同名函式，名稱只能用小寫英文字母。
文字太多時字級會自動縮小（最小 0.6 倍），示範頁會標出是哪一頁。

## 驗證

先啟動 4182 的伺服器，再跑 `node src/modules/activities/verify.mjs`（需要本機安裝 Google Chrome）。
截圖在 `test-output/`。剛改完檔案馬上跑，可能因為頁面自動重載而中斷，重跑一次即可。

## 素材來源

書中文字、作者名與插圖都是原創，作者名為虛構。沒有下載任何素材；字型使用系統內建字型，未隨專案散布。
