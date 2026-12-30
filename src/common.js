// 好幾個檔案都要用的小東西，只寫這一份。
// 面紙、紙片身上都有一份 sim，自己算怎麼飄；sheet：還攤開著，沒有揉成團
export const sim = o => o.userData.sim, sheet = o => sim(o) && !sim(o).ball();
// 角度轉成 -π 到 π 之間的同一個方向
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// 碰撞分組：外形自己是哪一種（is），會碰到哪幾種（hits）。cargo.js 手上的小世界另有自己的分法
export const FLOOR = 1, SOLID = 2, ITEM = 4, BODY = 8, CHAIR = 16, SHOT = 32, group = (is, hits) => (is << 16) | hits;
// 用射線或外形探路時，一樣東西會碰到的：FIXED 是不會動的，AROUND 再加上別的東西，ANY 再加上椅子；都不含玩家
export const FIXED = group(ITEM, FLOOR | SOLID), AROUND = group(ITEM, FLOOR | SOLID | ITEM), ANY = group(ITEM, FLOOR | SOLID | ITEM | CHAIR);
// 畫面上的一點（像素，左上角是 0）換成鏡頭用的 -1 到 1，以及換回來
export const toView = (x, y) => [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2], toPixel = v => [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
// 真的碰到了嗎：引擎兩公分多外就開始回報碰觸，所以要看有沒有哪一點近到 d 公尺以內（負的是已經壓進去那麼深）
export const closer = (m, d) => { for (let k = 0; k < m.numContacts(); k++) if (m.contactDist(k) < d) return true; return false; };
// 頁面上的元素
export const $ = s => document.querySelector(s);
