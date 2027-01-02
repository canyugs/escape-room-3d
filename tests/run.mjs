// 真的在瀏覽器裡把每個互動做一遍：桌機與手機尺寸同時跑。先開 npm run dev（或 npm run preview），再 npm test。
// node tests/run.mjs [桌機|手機] [組名…]　每一組都從全新的瀏覽器分頁、重新載入、還原過的房間開始，彼此不相依；哪一項在哪一組寫在 checks.mjs。
import { launch, slow, watch, within } from './browser.mjs'; import { DEVICES, EVERY, GROUPS, LONG, verify } from './checks.mjs'; import { loading } from './loading.mjs'; import { staples } from './staples.mjs'; import { bowling } from './bowling.mjs'; import { smooth } from './smooth.mjs'; import { measure } from './measure.mjs'; import { boxes } from './boxes.mjs'; import { mkdirSync } from 'fs';
import { tools } from './tools.mjs'; import { basics } from './basics.mjs'; import { things } from './things.mjs'; import { start } from './start.mjs'; import { sky } from './sky.mjs'; import { balcony } from './balcony.mjs'; import { tissues } from './tissues.mjs'; import { throws } from './throws.mjs'; import { body } from './body.mjs'; import { stack } from './stack.mjs'; import { water } from './water.mjs'; import { haul } from './haul.mjs'; import { sheets } from './sheets.mjs'; import { shoot } from './shoot.mjs'; import { buttons } from './buttons.mjs';
mkdirSync('tests/shots', { recursive: true });
const [only, ...part] = process.argv.slice(2), odd = part.find(g => !GROUPS[g]); if (only && !DEVICES.includes(only)) throw Error('只能選 ' + DEVICES.join('、')); if (odd) throw Error('沒有「' + odd + '」這一組，可選 ' + Object.keys(GROUPS).join('、')); verify(); const br = await launch();
// 每一組寫在哪個檔案，星號代表同樣開頭的每一組。「讀取」要自己開分頁，寫在 loading.mjs
const later = f => async t => { await t.measured(); await f(t); }, has = (l, g) => l.split(' ').some(n => n === g || n.endsWith('*') && g.startsWith(n.slice(0, -1))), THEMES = [
  [basics, '走動 走路晃動 抽屜 小東西 燈光 著色器'],
  [things, '電腦 書本 畫畫 近看 細節'],
  [start, '存檔 開場 離開'],
  [sky, '天色 月曆'],
  [tissues, '面紙 墊紙 布邊 抽丟 抽完 坐著丟 丟紙 連進'],
  [balcony, '陽臺'],
  [throws, '丟撞 翻動 亂丟 揮手存 揮手 收紙 推紙箱 推紙籃 疊紙'],
  [body, '拖曳 姿勢 坐地上 蹲下 椅子 半開 夾住 收拾'],
  [stack, '容器 倒出來 裝著 丟容器 容器存 疊著拿 疊著轉 疊著抽 疊著盒子 滑下來 撞散 疊著存 疊著還原 疊著放'],
  [water, '水 倒水 接水 濕痕 乾掉 端水 灑水'],
  [haul, '搬動 搬重物 影子 搬一疊 搬盒子 盆栽 濕著搬 搬螢幕 推著走 電線 搬完'],
  [sheets, '撕紙 兩手撕 撕完 紙片 紙捲 紙片存 坐著撕 坐床撕'],
  [shoot, '準心 橡皮筋 搭著射 彈射 搭面紙團 丟完再搭 坐著射 坐床射 橡皮筋存 筷子槍 飛鏢靶 打靶 飛鏢 飛鏢存 飛鏢分'],
  [buttons, '提示 蓄力提示 右下按鈕 長按家具 長按其他 反覆玩'],
  [later(bowling), '保齡球'],
  [later(smooth), '順暢'],
  [measure, '測試頁'],
  [later(boxes), '盒子*'],
  [later(staples), '釘書針*'],
];
for (const g of Object.keys(GROUPS)) if (g !== '讀取' && THEMES.filter(([, l]) => has(l, g)).length !== 1) throw Error('「' + g + '」這一組要剛好寫在 THEMES 的一個檔案裡');
async function run(name, phone, group) {
  const dev = phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } }, cx = await br.newContext(dev), p = await cx.newPage(), bad = [], out = [];
  watch(p, bad);
  p.setDefaultTimeout(9000 * slow);
  const t = tools({ name, phone, group, cx, p, out }), { T, E, W, say, load } = t;
  await load(); await E(() => { localStorage.clear(); }); await E(() => room.reset());
  await T('模型都到齊', () => E(() => !room.world.missing.length || Promise.reject(Error(room.world.missing.join()))));
  if (group === '讀取') { await loading(T, br, p, phone, dev, (n, q) => q.screenshot({ path: `tests/shots/${name}-${group}-${n}.png` })); await load(); }
  if (group !== '讀取') await THEMES.find(([, l]) => has(l, group))[0](t);
  await W(300); out.push([!bad.length, '主控台沒有錯誤、沒有外部請求', bad.slice(0, 4).join(' | ')]); say();
  const ran = new Set(out.map(r => r[1])), lost = [...EVERY, ...GROUPS[group]].filter(n => !ran.has(n)); if (lost.length) { out.push([false, '清單上的檢查都有跑到', '少了 ' + lost.join('、')]); say(); }
  await cx.close(); return out.map(r => r[0]);
}
if (!part.length) console.log(`  沒有跑：${LONG.join('、')}（約九分鐘，指名才跑）`);
const t = Date.now(), all = async d => { const res = []; for (const g of part.length ? part : Object.keys(GROUPS).filter(g => !LONG.includes(g))) { const s = Date.now(); res.push(...await run(d, d === '手機', g).catch(e => { console.log(`✗ [${d} ${g}] 中斷：${e.message}`); return [false]; })); console.log(`  [${d} ${g}] 共 ${((Date.now() - s) / 1000).toFixed(0)} 秒`); } return res; };
const res = (await Promise.all(DEVICES.filter(d => !only || d === only).map(all))).flat(); await within(br.close(), 9000, '關閉瀏覽器').catch(() => {}); const f = res.filter(r => !r).length; console.log(`${res.length - f}/${res.length} 通過，${((Date.now() - t) / 1000).toFixed(0)} 秒`); process.exit(f ? 1 : 0);
