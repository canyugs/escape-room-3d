// 改了哪個檔案，要跑 checks.mjs 的哪幾組。changed.mjs 照這張表挑；checks.mjs 會核對這張表，有檔案沒寫、檔案不在了、組名打錯都會失敗。
// 怎麼定的：手機、桌機每一組各跑一次，記下它真的執行到程式的哪幾行。每組都會跑到的行不算；只有三成以下的組會跑到的行，跑到它的組都列進來。
// 新增檔案或檢查：分得清楚就寫在 USES，分不清楚就寫在 SHARED。寧可多跑，不可漏。
import { readdirSync } from 'fs'; import { fileURLToPath } from 'url';
const HERE = fileURLToPath(new URL('..', import.meta.url));
// 檢查本身寫在這些檔案裡，tools 是大家共用的小工具。changed.mjs 會看改到哪一項、哪個小工具，對不清楚就全部跑
export const CASES = ['run', 'tools', 'basics', 'things', 'start', 'sky', 'balcony', 'tissues', 'throws', 'body', 'stack', 'water', 'haul', 'sheets', 'shoot', 'buttons', 'bowling', 'boxes', 'letgo', 'staples', 'smooth', 'measure'].map(n => `tests/${n}.mjs`);
// 共用的檔案：改了就全部跑。物理、主程式、房間、玩家、拿東西，每一格畫面都在做的事，還有模型和設定
const SHARED = [
  'index.html', 'package.json', 'package-lock.json', 'vite.config.js', 'pack.js', 'settle.js', 'fewer.js', 'public/models/**', 'src/config/room.json', 'src/style.css',
  ...['main', 'boot', 'clock', 'physics', 'world', 'player', 'posture', 'closeup', 'contact', 'pixels', 'shadows', 'split', 'unpack', 'veil'].map(n => `src/${n}.js`), 'src/common.js', 'src/physics/*.js',
  ...['act', 'buttons', 'hud', 'input', 'modes', 'pick', 'save', 'taps', 'models', 'precompile', 'ray', 'merge', 'room-light', 'share', 'stand-in'].map(n => `src/${n}.js`), // 從 main、world 拆出來的
  ...['pickup', 'items', 'hold', 'inspect', 'surfaces', 'bend'].map(n => `src/interact/${n}.js`), 'src/modules/audio/index.js', 'src/modules/audio/sounds.js', 'src/modules/audio/worker.js',
  'tests/browser.mjs', 'tests/site.mjs',
];
// 不影響遊戲、也沒有檢查會用到：說明、授權、單獨試模組的頁面、做模型和截圖的工具、挑檢查的工具本身
const NONE = ['.gitignore', '.github/**', 'LICENSE', '*.md', 'docs/**', 'blender/**', 'public/licenses/**', 'src/modules/*/README.md', 'src/modules/*/demo.html', 'src/modules/*/demo.js', 'src/modules/*/verify.mjs', ...['all', 'changed', 'files', 'look', 'view', 'backdrop', 'sky-shots'].map(n => `tests/${n}.mjs`)];
// 每個 src 檔案都另外加跑這三組：開得起來、每樣東西畫得出來、存得回去
const ALWAYS = ['讀取', '著色器', '存檔'];
// 只跟共用的檔案有關的組，下面的表用不到它們
const ONLY_SHARED = ['布邊', '坐地上'];
// 星號代表同樣開頭的每一組，以後加的也算
const USES = {
  'src/measure.js': '測試頁',
  'src/bowling.js': '近看 細節 丟撞 保齡球',
  'src/outside.js': '開場 離開 燈光 天色 陽臺',
  'src/balcony.js': '開場 離開 燈光 天色 陽臺',
  'src/back/**': '開場 離開 燈光 天色',
  'src/interact/sky.js': '開場 離開 燈光 天色',
  'src/interact/calendar.js': '細節 月曆',
  'src/interact/band.js': '細節 亂丟 準心 揮手存 揮手 橡皮筋 搭著射 彈射 搭面紙團 丟完再搭 坐著射 坐床射 提示 蓄力提示 反覆玩 橡皮筋存 飛鏢',
  'src/interact/books.js': '離開 書本 小東西 細節 丟撞 亂丟 疊著* 長按其他',
  'src/interact/box-shapes.js': '細節 搬盒子 盒子*',
  'src/interact/boxes.js': '細節 搬盒子 盒子*',
  'src/interact/cargo.js': '細節 面紙 保齡球 亂丟 墊紙 容器 丟容器 容器存 倒出來 裝著 疊著* 滑下來 撞散 端水 搬動 搬重物 搬盒子 抽完 連進 兩手撕 紙捲 揮手存 揮手 紙片存 收紙 彈射 釘書針 釘書針盒 盒子* 橡皮筋存',
  'src/interact/cloth.js': '面紙 墊紙 倒出來 裝著 抽丟 抽完 坐著丟 丟紙 連進 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 搭面紙團 丟完再搭 提示 蓄力提示 反覆玩 盒子裝 盒子存',
  'src/interact/cords.js': '燈光 小東西 丟撞 保齡球 亂丟 蹲下 乾掉 搬重物 影子 搬一疊 搬盒子 濕著搬 搬螢幕 推著走 電線 搬完 紙捲 準心 推紙箱 推紙籃 右下按鈕 釘書針大墊',
  'src/interact/movable.js': '走動 離開 電腦 小東西 蹲下 搬動 搬重物 影子 搬一疊 搬盒子 盆栽 濕著搬 搬螢幕 推著走 電線 搬完 推紙箱 推紙籃 右下按鈕 長按家具 釘書針盒 盒子裝',
  'src/interact/craft-box.js': '離開 釘書針*',
  'src/interact/craft-mat.js': '細節 釘書針*',
  'src/interact/darts.js': '走路晃動 細節 面紙 保齡球 亂丟 墊紙 蹲下 椅子 收拾 容器存 疊著存 水 搬完 連進 兩手撕 紙捲 揮手存 紙片存 收紙 疊紙 釘書針* 盒子剛放 盒子存 橡皮筋存 筷子槍 飛鏢靶 打靶 飛鏢 飛鏢存 飛鏢分',
  'src/interact/drape.js': '面紙 墊紙 倒出來 裝著 抽完 撕紙 兩手撕 撕完 紙片 紙捲 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 搭面紙團 丟完再搭 反覆玩 盒子裝 盒子存',
  'src/interact/draw.js': '離開 畫畫 翻動 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 提示 蓄力提示 反覆玩 釘書針大墊 盒子裝 打靶 飛鏢',
  'src/interact/gun.js': '走路晃動 細節 面紙 保齡球 墊紙 蹲下 椅子 收拾 容器存 疊著存 水 搬完 連進 兩手撕 紙捲 揮手存 紙片存 收紙 疊紙 橡皮筋 蓄力提示 釘書針* 盒子剛放 盒子存 橡皮筋存 筷子槍 打靶 飛鏢 飛鏢存',
  'src/interact/hands.js': '離開 撕紙 兩手撕 撕完 紙捲 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 反覆玩 盒子裝',
  'src/interact/lights.js': '走動 開場 離開 燈光 天色 保齡球 姿勢 椅子 搬重物 搬螢幕 電線 搬完 右下按鈕 長按家具 長按其他 操作',
  'src/interact/loop.js': '亂丟 紙捲 準心 揮手存 揮手 橡皮筋 搭著射 彈射 搭面紙團 丟完再搭 坐著射 坐床射 提示 蓄力提示 反覆玩 橡皮筋存 筷子槍 打靶 飛鏢',
  'src/interact/old-mat.js': '走路晃動 開場 面紙 保齡球 蹲下 椅子 收拾 容器存 疊著存 搬螢幕 搬完 連進 揮手存 紙片存 釘書針* 盒子剛放 盒子存 橡皮筋存 筷子槍 飛鏢存',
  'src/interact/parts.js': '抽屜 走動 翻動 墊紙 椅子 半開 夾住 搬重物 電線 坐著丟 收紙 提示 長按家具 釘書針* 操作',
  'src/interact/rip.js': '撕紙 兩手撕 撕完 紙捲 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 反覆玩 盒子裝',
  'src/interact/scraps.js': '離開 面紙 翻動 倒出來 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 搭面紙團 丟完再搭 提示 蓄力提示 反覆玩 釘書針大墊 盒子裝 打靶 飛鏢',
  'src/interact/screens.js': '離開 電腦 小東西 細節 搬螢幕 長按家具 長按其他',
  'src/interact/seats.js': '走動 離開 小東西 姿勢 蹲下 椅子 電線 坐著丟 揮手 坐著撕 坐著射 提示 右下按鈕 長按家具 操作',
  'src/interact/sheet.js': '離開 翻動 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 提示 蓄力提示 反覆玩 釘書針大墊 盒子裝 打靶 飛鏢',
  'src/interact/slate.js': '飛鏢靶 飛鏢分',
  'src/interact/staple-car.js': '釘書針* 順暢',
  'src/interact/staple-geometry.js': '釘書針* 順暢',
  'src/interact/staples.js': '離開 釘書針*',
  'src/interact/staple-bench.js': '離開 釘書針* 順暢',
  'src/interact/staple-hands.js': '離開 釘書針* 順暢',
  'src/interact/staple-tools.js': '離開 釘書針* 順暢',
  'src/interact/staple-look.js': '離開 釘書針* 順暢',
  'src/interact/stress.js': '撕紙 兩手撕 撕完 紙捲 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 反覆玩 盒子裝',
  'src/interact/swing.js': '丟撞 保齡球 亂丟 墊紙 丟容器 撞散 灑水 搬動 抽丟 坐著丟 連進 紙捲 準心 揮手存 揮手 坐著撕 坐床撕 橡皮筋 搭著射 彈射 搭面紙團 丟完再搭 坐著射 坐床射 蓄力提示 盒子裝 盒子搬 飛鏢 飛鏢存 飛鏢分',
  'src/interact/tally.js': '飛鏢 飛鏢存 飛鏢分',
  'src/interact/tissues.js': '細節 面紙 保齡球 墊紙 容器存 倒出來 裝著 疊著盒子 疊著存 水 抽丟 抽完 坐著丟 丟紙 連進 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 彈射 搭面紙團 丟完再搭 提示 蓄力提示 反覆玩 釘書針 釘書針盒 盒子裝 盒子存',
  'src/interact/toss.js': '丟撞 保齡球 亂丟 墊紙 拖曳 丟容器 撞散 灑水 搬動 搬完 抽丟 抽完 坐著丟 丟紙 連進 撕紙 兩手撕 撕完 紙片 紙捲 準心 揮手存 揮手 紙片存 收紙 推紙箱 推紙籃 疊紙 坐著撕 坐床撕 橡皮筋 搭著射 彈射 搭面紙團 丟完再搭 坐著射 坐床射 提示 蓄力提示 右下按鈕 反覆玩 釘書針小車 盒子裝 盒子搬 盒子存 橡皮筋存 飛鏢',
  'src/interact/water.js': '細節 亂丟 倒水 接水 水 端水 濕痕 乾掉 灑水 搬重物 濕著搬 紙捲 盒子裝',
  'src/interact/water-cup.js': '細節 亂丟 倒水 接水 水 端水 濕痕 乾掉 灑水 搬重物 濕著搬 紙捲 盒子裝',
  'src/interact/water-drops.js': '細節 亂丟 倒水 接水 水 端水 濕痕 乾掉 灑水 搬重物 濕著搬 紙捲 盒子裝',
  'src/interact/water-look.js': '細節 亂丟 倒水 接水 水 端水 濕痕 乾掉 灑水 搬重物 濕著搬 紙捲 盒子裝',
  'src/interact/water-spots.js': '細節 亂丟 倒水 接水 水 端水 濕痕 乾掉 灑水 搬重物 濕著搬 紙捲 盒子裝',
  'src/modules/activities/index.js': '離開 書本 畫畫 細節 疊著放 撕紙 紙捲 紙片存 釘書針大墊',
  'src/modules/activities/book.js': '離開 書本 畫畫 細節 疊著放',
  'src/modules/activities/*.data.js': '離開 書本 畫畫 細節 疊著放',
  'src/modules/activities/illustrations.js': '離開 書本 畫畫 細節 疊著放',
  'src/modules/activities/drawing.js': '離開 畫畫 撕紙 紙捲 紙片存 釘書針大墊',
  'src/modules/audio/loops.js': '開場 離開 燈光 電腦 小東西 細節 半開 夾住 搬螢幕 長按家具 長按其他 操作 順暢',
  'src/modules/screens/index.js': '離開 電腦 小東西 細節 搬螢幕 長按家具 長按其他',
  'src/modules/screens/computer.js': '離開 電腦 小東西 細節 搬螢幕 長按家具 長按其他',
  'src/modules/screens/game.js': '電腦',
  'src/modules/screens/paint.js': '離開 電腦 小東西 細節 搬螢幕 長按家具 長按其他',
  'src/modules/screens/channels.js': '離開 電腦 小東西 細節 搬螢幕 長按其他',
  'src/modules/screens/tv.js': '離開 電腦 小東西 細節 搬螢幕 長按其他',
  'src/modules/screens/wallpaper.js': '離開 電腦 小東西 細節 搬螢幕 長按家具 長按其他',
  'tests/loading.mjs': '讀取',
  'tests/link.mjs': '讀取',
  'tests/lock.mjs': '操作',
  'tests/livedin.mjs': '小物',
  'tests/staple-*.mjs': '釘書針* 順暢',
  'tests/old-rooms.json': '保齡球 盒子*',
  'tests/old-mat.json': '釘書針大墊',
  'tests/sunk.json': '紙片存 釘書針大墊',
};
const fit = p => { const r = new RegExp('^' + p.split('**').map(s => s.split('*').map(x => x.replace(/[.]/g, '\\.')).join('[^/]*')).join('.*') + '$'); return f => r.test(f); };
const shared = SHARED.map(fit), none = NONE.map(fit), uses = Object.entries(USES).map(([k, v]) => [fit(k), [...v.split(' '), ...(k.startsWith('src/') ? ALWAYS : [])]]);
// 這個檔案要跑哪幾組，every 是所有組名。null 是全部：共用的，或表上沒有的
export function groupsOf(f, every) { if (shared.some(t => t(f))) return null; const l = uses.filter(([t]) => t(f)).flatMap(([, v]) => v); return l.length ? every.filter(g => l.some(n => fit(n)(g))) : none.some(t => t(f)) ? [] : null; }
export function verifyFiles(every) {
  const walk = d => readdirSync(HERE + d, { withFileTypes: true }).filter(e => !e.name.startsWith('.') && `${d}/${e.name}` !== 'tests/shots').flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
  const files = [...readdirSync(HERE).filter(f => /\.(m?js|html|json)$/.test(f)), ...['src', 'public', 'tests'].flatMap(walk)], keys = [...SHARED, ...NONE, ...Object.keys(USES), ...CASES, 'tests/checks.mjs'], bad = [];
  for (const f of files) { const n = keys.filter(k => fit(k)(f)).length; if (n !== 1) bad.push(`${f} ${n ? '寫了不只一次' : '還沒寫'}`); }
  for (const k of keys) if (!/^(\.|LICENSE|\*|docs|blender)/.test(k) && !files.some(fit(k))) bad.push(`${k} 沒有這個檔案`);
  const named = [...Object.values(USES).flatMap(v => v.split(' ')), ...ALWAYS]; for (const n of new Set([...named, ...ONLY_SHARED])) if (!every.some(fit(n))) bad.push(`${n} 沒有這一組`);
  for (const g of every) if (!named.some(n => fit(n)(g)) && !ONLY_SHARED.includes(g)) bad.push(`${g} 這一組沒有任何檔案會挑到它`);
  if (bad.length) throw Error('tests/files.mjs 的表要更新：\n  ' + bad.join('\n  '));
}
