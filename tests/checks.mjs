// 哪一項檢查在哪一組。一組＝GitHub 上的一個工作，各自從全新的房間開始；要靠前面狀態的檢查（取下畫、全部還原、電腦那幾項）跟它需要的放在同一組；重新整理後保留會自己開燈、釘一張畫。
// 新增檢查要加進這裡：沒分組、清單上有卻沒跑到、pages.yml 少一組，測試都會失敗。單獨核對：node tests/checks.mjs
import { readFileSync } from 'fs';
export const DEVICES = ['桌機', '手機'], OTHERS = ['操作', '小物'];
export const EVERY = ['模型都到齊', '主控台沒有錯誤、沒有外部請求']; // 每一組都要做
export const GROUPS = {
  家具: ['走路', '拖曳轉頭', '不會穿牆或卡住', '開關 desk__drawer_1', '開關 desk__drawer_2', '開關 desk__drawer_3', '開關 cabinet__door_l', '開關 cabinet__door_r', '抽屜裡的東西跟著動'],
  起居: ['坐下再起身：chair', '坐下再起身：bed', '檯燈', '吸頂燈開關', '窗簾', '日夜', '電腦：打開、點、打字、關機', '電腦：記事本打字', '電腦：畫布', '電腦：小遊戲', '電腦：離開', '靜音'],
  書畫: ['書：拿、翻頁、放回', '帶著書放到床上，再打開看', '遙控器操作電視', '對著牆放不下會提示、東西不會掉不見', '畫畫、釘到牆上', '取下畫、跟桌上交換'],
  存檔: ['電視', '小東西：拿、轉、放', '疊積木', '重新整理後保留', '全部還原'],
};
export const groupOf = n => Object.keys(GROUPS).find(g => GROUPS[g].includes(n));
export const PARTS = [...DEVICES.flatMap(d => Object.keys(GROUPS).map(g => `${d} ${g}`)), ...OTHERS];
export function verify() {
  const all = [...EVERY, ...Object.values(GROUPS).flat()], twice = all.filter((n, i) => all.indexOf(n) !== i); if (twice.length) throw Error('重複分組：' + twice.join('、'));
  const yml = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8'), ci = [...yml.matchAll(/^\s*- \{ part: ([^,]+),/gm)].map(m => m[1].trim());
  const lost = PARTS.filter(p => !ci.includes(p)), odd = ci.filter((p, i) => !PARTS.includes(p) || ci.indexOf(p) !== i); if (lost.length || odd.length) throw Error(`pages.yml 的測試矩陣不對：少了「${lost.join('、')}」，多了「${odd.join('、')}」`);
  return all.length;
}
if (process.argv[1]?.endsWith('checks.mjs')) console.log(`✓ ${verify()} 項檢查都有分組，pages.yml 會跑 ${PARTS.length} 個測試工作`);
