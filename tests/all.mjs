// 平行跑很多組。先 npm run build，再 npm run test:all 跑全部（需要顯示卡）；PARALLEL 改同時跑幾組。
// CI 上照 checks.mjs 的分工：node tests/all.mjs mac，或 node tests/all.mjs github 第幾台 共幾台。
// 只跑幾組：node tests/all.mjs only '桌機 走動' '手機 走動'。照改動挑組用 node tests/changed.mjs。
// 要十分鐘以上的組（checks.mjs 的 LONG）不在裡面，要指名跑：node tests/site.mjs 手機 釘書針整台車。
// 每組是獨立的 site.mjs：自己開伺服器和瀏覽器，跑完一起關掉。任何一組失敗、逾時、清單上的檢查沒跑到，整輪就失敗。
// 完整紀錄在 tests/shots/logs，截圖在 tests/shots。
import { spawn } from 'child_process'; import { mkdirSync, rmSync, writeFileSync } from 'fs'; import { BY_NAME, EVERY, GITHUB, GROUPS, MAC, PARTS, verify } from './checks.mjs'; import { soft } from './browser.mjs';
const most = +process.env.PARALLEL || 4, LIMIT = (soft ? 25 : 8) * 60e3, LOGS = 'tests/shots/logs', live = new Set(), done = new Map();
const [side, i, n] = process.argv.slice(2), only = side === 'only' ? process.argv.slice(3) : []; if (side && !['mac', 'github', 'only'].includes(side)) throw Error('只能選 mac、github 或 only'); { const odd = only.filter((p, i) => !PARTS.includes(p) || only.indexOf(p) !== i); if (odd.length || side === 'only' && !only.length) throw Error('only 後面要寫存在、不重複的組：' + odd.join('、')); } if (side === 'github' && (+n !== GITHUB.length || !GITHUB[+i])) throw Error(`分工有 ${GITHUB.length} 台，這裡是第 ${i} 台、共 ${n} 台`);
const mine = side === 'mac' ? MAC : side === 'github' ? GITHUB[+i] : side ? only : PARTS;
verify(); rmSync('tests/shots', { recursive: true, force: true }); mkdirSync(LOGS, { recursive: true });
// 每組自成一個程序群組，要停就連瀏覽器一起停；先好好說，十秒後強制
const kill = (c, s) => { try { process.kill(-c.pid, s); } catch { /* 已經結束 */ } };
const stop = c => { kill(c, 'SIGTERM'); return setTimeout(kill, 10e3, c, 'SIGKILL'); };
let halted = false; for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { if (halted) return; halted = true; console.log(`收到 ${s}，停掉還在跑的 ${live.size} 組`); live.forEach(stop); setTimeout(() => process.exit(1), live.size ? 11e3 : 0); });
// 看紀錄裡真的跑過哪些檢查，不看自己排了什麼
const missing = (part, log) => { const [d, g] = part.split(' '); return g ? [...EVERY, ...GROUPS[g]].filter(n => !log.includes(`[${d} ${g}] ${n}`)) : log.includes('主控台沒有錯誤、沒有外部請求') ? [] : ['最後一項']; };
const one = part => new Promise(ok => {
  const t = Date.now(), c = spawn(process.execPath, ['tests/site.mjs', ...part.split(' ')], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); let log = '', late = false, k; live.add(c);
  const timer = setTimeout(() => { late = true; k = stop(c); }, LIMIT); for (const o of [c.stdout, c.stderr]) o.setEncoding('utf8').on('data', s => { log += s; });
  c.on('close', code => {
    clearTimeout(timer); clearTimeout(k); kill(c, 'SIGKILL'); live.delete(c); const s = Math.round((Date.now() - t) / 1000), why = [];
    if (late) why.push(`超過 ${LIMIT / 60e3} 分鐘還沒跑完`); else if (code !== 0) why.push(`結束代碼 ${code}`);
    const lost = missing(part, log); if (lost.length) why.push('沒跑到 ' + lost.join('、'));
    writeFileSync(`${LOGS}/${part.replace(' ', '-')}.log`, log); done.set(part, { s, why, log }); console.log(`${why.length ? '✗' : '✓'} ${part}（${s} 秒）${why.join('；')}`); ok();
  });
});
const t = Date.now(), queue = [...mine]; console.log(`共 ${queue.length} 組，同時跑 ${most} 組；不跑（指名才跑）：${BY_NAME.join('、')}`);
await Promise.all(Array.from({ length: most }, async () => { while (queue.length && !halted) await one(queue.shift()); }));
// 再對一次分到的清單：排程漏掉的組也算失敗
const never = mine.filter(p => !done.has(p)), bad = [...done].filter(([, r]) => r.why.length);
for (const [p, r] of bad) { const said = r.log.split('\n').filter(l => /^\s*[✗!]|Error/.test(l)); console.log(`\n✗ ${p}：${r.why.join('；')}\n${(said.length ? said : r.log.trim().split('\n').slice(-15)).join('\n')}`); }
if (never.length) console.log(`\n✗ 沒有跑到這幾組：${never.join('、')}`);
console.log(`\n${done.size - bad.length}/${mine.length} 組通過，${Math.round((Date.now() - t) / 1000)} 秒；最久 ${[...done].sort((a, b) => b[1].s - a[1].s).slice(0, 5).map(([p, r]) => `${p} ${r.s} 秒`).join('、')}`);
process.exit(bad.length || never.length || halted ? 1 : 0);
