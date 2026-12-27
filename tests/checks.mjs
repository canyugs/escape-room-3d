// 哪一項檢查在哪一組。每一組各自從全新的房間開始；GitHub 上桌機一組一個工作，手機較快，多半兩組一個工作；要靠前面狀態的檢查（取下畫、全部還原、電腦那幾項）跟它需要的放在同一組；重新整理後保留會自己開燈、開電視、搬東西、釘畫。
// 新增檢查要加進這裡：沒分組、清單上有卻沒跑到、pages.yml 少一組，測試都會失敗。單獨核對：node tests/checks.mjs
import { readFileSync } from 'fs';
export const DEVICES = ['桌機', '手機'], OTHERS = ['操作', '小物'];
export const EVERY = ['模型都到齊', '主控台沒有錯誤、沒有外部請求']; // 每一組都要做
export const GROUPS = {
  抽屜: ['開關 desk__drawer_1', '開關 desk__drawer_2', '開關 desk__drawer_3'],
  走動: ['走路', '拖曳轉頭', '不會穿牆或卡住', '開關 cabinet__door_l', '開關 cabinet__door_r', '抽屜裡的東西跟著動', '坐下再起身：chair'],
  燈光: ['窗簾', '日夜', '檯燈', '吸頂燈開關', '開關燈不用現場編著色器'],
  電腦: ['電腦：打開、點、打字、關機', '電腦：記事本打字', '電腦：畫布', '電腦：小遊戲', '電腦：離開', '遙控器操作電視', '靜音'],
  書本: ['書：拿、翻頁、放回', '帶著書放到床上，再打開看'],
  畫畫: ['畫畫、釘到牆上', '取下畫、跟桌上交換', '對著牆放不下會提示、東西不會掉不見'],
  小東西: ['坐下再起身：bed', '電視', '小東西：拿、轉、放', '疊積木'],
  近看: ['近看：拿起、轉動、縮放有上下限', '近看：房間的操作都停用', '近看：拿著走、再細看、放回原位'],
  細節: ['近看：每樣東西都看得到全貌', '近看：每樣東西能做的事', '近看：看到一半重新整理、全部還原'],
  面紙: ['面紙：往上拉過頭才抽得出來', '面紙：飄落比紙團慢，躺在碰到的東西上', '面紙：撿起來、揉成團、丟進垃圾桶', '面紙：飄到一半重新整理，之後都躺好', '面紙：抽到一張不剩，再抽會說空了', '面紙：全部還原會補滿、收乾淨'],
  存檔: ['重新整理後保留', '全部還原'],
  丟撞: ['物理：剛進房間東西都是靜止的', '物理：丟的遠近看力道，落地會停住', '物理：疊得正會站著，重心出去就倒', '物理：丟過去會撞倒東西', '物理：空手推，重的動得少', '物理：走過去會推開椅子', '物理：撞擊聲看材質與力道'],
  翻動: ['物理：圓柱積木疊在方的、拱形的上面站得穩', '物理：抽屜帶著裡面的東西走，夾到會退回', '物理：抽走一本書，旁邊的倒下也不陷進櫃子', '物理：膠帶與鉛筆丟到床上，不會陷進布裡或不見', '物理：亂丟一百次都還在房間裡'],
  墊紙: ['物理：揉成團的面紙能丟，攤開的面紙會跟著底下的東西落下', '物理：東西落在面紙上會壓平它，底下的東西被推走或拿走，紙就跟著落下'],
  拖曳: ['按住拖曳：點一下照舊，移動了才抓，放開才結束', '按住拖曳：不給抓的照樣轉頭，推得動的照樣推'],
  半開: ['半開：抽屜拉多少開多少，放手停在那裡', '半開：櫃門拉多少開多少，放手停在那裡', '半開：有重量，甩手會再滑一點，撞到底才停', '半開：裡面的東西跟著滑，夾到就停住', '半開：重新整理後還開一半，以前的存檔照讀'],
  收拾: ['物理：倒著的樣子重新整理後還在', '物理：全部還原後都回到原樣', '物理：以前的存檔照樣能用'],
};
export const groupOf = n => Object.keys(GROUPS).find(g => GROUPS[g].includes(n));
export const PARTS = [...DEVICES.flatMap(d => Object.keys(GROUPS).map(g => `${d} ${g}`)), ...OTHERS];
const split = p => { const [d, ...g] = p.split(' '); return g.length ? g.map(x => `${d} ${x}`) : [d]; };
export function verify() {
  const all = [...EVERY, ...Object.values(GROUPS).flat()], twice = all.filter((n, i) => all.indexOf(n) !== i); if (twice.length) throw Error('重複分組：' + twice.join('、'));
  const yml = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8'), ci = [...yml.matchAll(/^\s*- \{ part: ([^,]+),/gm)].map(m => m[1].trim()), ran = ci.flatMap(split);
  const lost = PARTS.filter(p => !ran.includes(p)), odd = ran.filter((p, i) => !PARTS.includes(p) || ran.indexOf(p) !== i); if (lost.length || odd.length) throw Error(`pages.yml 的測試矩陣不對：少了「${lost.join('、')}」，多了「${odd.join('、')}」`);
  return [all.length, ci.length];
}
if (process.argv[1]?.endsWith('checks.mjs')) { const [n, jobs] = verify(); console.log(`✓ ${n} 項檢查都有分組，pages.yml 用 ${jobs} 個工作跑完 ${PARTS.length} 組`); }
