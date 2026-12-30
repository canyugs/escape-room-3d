// 只跑跟這次改動有關的檢查：看改了哪些檔案，照 files.mjs 的表挑出要跑的組，手機、桌機都跑。上線前仍然要全部跑，GitHub 上也是全部跑。
// node tests/changed.mjs [比較的版本]　先重新打包再跑；加 --list 只列出不跑。還沒提交的改動也算。
// 不寫版本就跟 main 分開的地方比；人就在 main 上時，有沒提交的改動就只看那些，沒有就看上一個提交。PARALLEL 改同時跑幾組。
import { execFileSync, spawnSync } from 'child_process'; import { existsSync, readFileSync } from 'fs'; import { fileURLToPath } from 'url'; import { parseSync } from 'vite';
import { DEVICES, EVERY, GROUPS, LONG, OTHERS, PARTS, verify } from './checks.mjs'; import { CASES, groupsOf } from './files.mjs';
const HERE = fileURLToPath(new URL('..', import.meta.url)), git = (...a) => execFileSync('git', a, { cwd: HERE, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const every = [...Object.keys(GROUPS), ...OTHERS], uniq = l => [...new Set(l)], RUN = 'tests/run.mjs', TOOLS = 'tests/tools.mjs';

// 檢查照主題寫在 water.mjs 這類檔案裡，每一項是一個 T('名字', …)。改在某一項裡面就只跑它那一組；改到那個檔案自己的小工具就跑用到它的每一組；改到 tools.mjs 的共用小工具就到每個檔案找誰用到它；對不清楚就全部跑（null）
const walk = (n, f) => { if (f(n) !== false) for (const k of Object.values(n).flat()) if (k && typeof k.type === 'string') walk(k, f); };
// 句子裡用到的名字。x.name 和 { name: … } 的 name 不是變數，不算
const refs = (root, f) => walk(root, n => { if (n.type === 'Identifier') f(n); else if (n.type === 'MemberExpression' && !n.computed) { refs(n.object, f); return false; } else if (n.type === 'Property' && !n.computed && !n.shorthand) { refs(n.value, f); return false; } });
const over = (n, [a, b]) => n.start < b && n.end > a, inside = (n, [a, b]) => n.start <= a && n.end >= b;
export function outline(text, groups) {
  const { program, errors } = parseSync('x.mjs', text); if (errors.length) throw Error('讀不懂這個檔案：' + errors[0].message);
  const names = Object.entries(groups).flatMap(([g, l]) => l.map(n => [n, g])), tests = [], outside = new Map();
  const start = n => n.type === 'Literal' ? [String(n.value), true] : n.type === 'TemplateLiteral' ? [n.quasis[0].value.cooked, !n.expressions.length] : n.type === 'BinaryExpression' ? [start(n.left)[0], false] : ['', false];
  walk(program, n => {
    if (n.type === 'ImportDeclaration') { const f = 'tests/' + n.source.value.slice(2); if (CASES.includes(f)) for (const s of n.specifiers) outside.set(s.local.name, f); }
    if (n.type === 'CallExpression' && n.callee.name === 'T' && n.arguments.length > 1) { const [s, whole] = start(n.arguments[0]), hit = names.filter(([k]) => s && (whole ? k === s : k.startsWith(s))).map(x => x[1]); tests.push({ start: n.start, end: n.end, groups: hit.length ? uniq(hit) : null }); }
  });
  return { program, tests, outside };
}
// move.up = () => … 這種掛在共用物件上的小工具，回傳物件的名字
const tool = s => { const e = s.type === 'ExpressionStatement' && s.expression; return e && e.type === 'AssignmentExpression' && e.operator === '=' && e.left.type === 'MemberExpression' && !e.left.computed && e.left.object.type === 'Identifier' && e.left.object.name !== 'window' && /^(Arrow)?FunctionExpression$/.test(e.right.type) && e.left.object.name; };
// 檔案匯出的那個函式，和它從 { … } 拿了哪些小工具：[小工具的名字, 在這個檔案裡叫什麼, 位置]
const main = o => o.program.body.find(s => s.type === 'ExportNamedDeclaration' && s.declaration?.type === 'FunctionDeclaration')?.declaration;
const taken = o => (main(o)?.params ?? []).filter(a => a.type === 'ObjectPattern').flatMap(a => a.properties).map(a => [a.key?.name, a.value?.name, a]);
// tools.mjs 裡改到了哪些小工具，連同用到它們的其他小工具；對不清楚就是 null
// 最後一句 return 只看多了或少了哪些名字，other 是另一份（新的對舊的）
export function helpers(o, ranges, other) {
  const f = main(o), list = f.body.body, back = list.at(-1), given = o => main(o).body.body.at(-1).argument?.properties?.map(a => a.value?.type === 'Identifier' && a.shorthand || !a.key ? a.key?.name ?? '...' + a.argument.name : a.key.name + ' ') ?? [], out = new Set(), todo = [], add = n => { if (!out.has(n)) { out.add(n); todo.push(n); } }, lets = new Set(list.filter(s => s.kind === 'let').flatMap(s => s.declarations.map(d => d.id.name)));
  // 這句做出哪些小工具。它改寫的共用變數（let）也算；不是做小工具的句子，每一組都會做到
  const made = (s, r) => {
    const l = []; if (s.type === 'FunctionDeclaration') l.push(s.id.name); else if (tool(s)) l.push(tool(s)); else if (s.type !== 'VariableDeclaration') return false;
    else { const some = s.declarations.filter(d => over(d, r)); for (const d of some.length ? some : s.declarations) { refs(d.id, n => l.push(n.name)); if (d.init) refs(d.init, n => { if (lets.has(n.name)) l.push(n.name); }); } }
    l.forEach(add); return true;
  };
  for (const r of ranges) {
    if (o.program.body.some(s => s.type === 'ImportDeclaration' && over(s, r)) || over(f, r) && !inside(f.body, r)) return null;
    for (const s of list) if (over(s, r) && s !== back && !made(s, r)) return null;
  }
  const mine = given(o), theirs = given(other); if (!mine.length) return null; for (const n of [...mine.filter(n => !theirs.includes(n)), ...theirs.filter(n => !mine.includes(n))]) { if (n.startsWith('...')) return null; add(n.trim()); }
  while (todo.length) { const n = todo.pop(); let lost = false; for (const s of list) if (s !== back) refs(s, x => { if (x.name === n && !made(s, [x.start, x.end])) lost = true; }); if (lost) return null; }
  return [...out];
}
// ranges 是改到的地方，names 是改到的小工具。elsewhere(檔案)：那個檔案裡的每一組
export function touched(o, ranges, elsewhere, names = []) {
  const out = new Set(), seen = new Set(), add = l => { if (!l) throw null; l.forEach(g => out.add(g)); }, within = n => o.tests.filter(t => over(t, [n.start, n.end])), whole = n => within(n).forEach(t => add(t.groups));
  const users = l => { const todo = new Set(l.filter(n => !seen.has(n))); if (!todo.size) return; todo.forEach(n => seen.add(n)); for (const s of o.program.body) refs(main(o) === s.declaration && s.declaration ? s.declaration.body : s, n => { if (todo.has(n.name)) look(o.program.body, [n.start, n.end], null); }); };
  // block：外面最近一個 if。裡面不是宣告的句子會改變房間，同一塊裡的檢查都可能受影響；不在 if 裡就是每一組都會做的事
  const look = (list, r, block) => { for (const s of list) { if (!over(s, r)) continue;
    const took = s.declaration && s.declaration === main(o) ? taken(o).filter(([, , a]) => inside(a, r)) : []; if (took.length) { users(took.map(([, n]) => n)); continue; }
    const t = within(s); if (t.some(x => inside(x, r))) { t.filter(x => inside(x, r)).forEach(x => add(x.groups)); continue; }
    if (t.length) { let next = null; walk(s, n => { if (next) return false; if (n.type === 'BlockStatement' && inside(n, r) && within(n).length) next = n; }); if (next) look(next.body, r, s.type === 'IfStatement' ? s : block); else whole(s); continue; }
    if (s.type === 'ImportDeclaration') throw null;
    const d = s.type === 'ExportNamedDeclaration' ? null : s; if (!d) throw null;
    const calls = new Set(); refs(s, n => { if (o.outside.has(n.name)) calls.add(o.outside.get(n.name)); }); if (calls.size) { calls.forEach(f => add(elsewhere(f))); if (s.type !== 'IfStatement') { if (!block) throw null; whole(block); } continue; }
    if (d.type === 'FunctionDeclaration') users([d.id.name]);
    else if (d.type === 'VariableDeclaration') { const some = d.declarations.filter(x => over(x, r)), l = []; (some.length ? some : d.declarations).forEach(x => refs(x.id, n => l.push(n.name))); users(l); }
    else if (tool(s)) users([tool(s)]);
    else if (s.type !== 'EmptyStatement') { if (!block) throw null; whole(block); }
  } };
  try { users(names); for (const r of ranges) look(o.program.body, r, null); return [...out]; } catch (e) { if (e) throw e; return null; }
}
// 新舊兩份文字差在哪裡：各自的字元範圍，去掉頭尾一樣的部分。只加不刪時舊的那一份沒有範圍，反過來也是
export function spans(diff, was, now) {
  const at = t => { const l = [0]; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) l.push(i + 1); l.push(t.length + 1); return l; }, A = at(was), B = at(now), out = [[], []];
  for (const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const [a, an, b, bn] = m.slice(1).map(x => x === undefined ? 1 : +x); let [p, q] = an ? [A[a - 1], A[a - 1 + an] - 1] : [0, 0], [r, s] = bn ? [B[b - 1], B[b - 1 + bn] - 1] : [0, 0];
    if (an && bn) { while (p < q && r < s && was[p] === now[r]) { p++; r++; } while (p < q && r < s && was[q - 1] === now[s - 1]) { q--; s--; } }
    if (q > p) out[0].push([p, q]); if (s > r) out[1].push([r, s]);
  }
  return out;
}
// checks.mjs 裡的三張清單，新舊各讀一次，看哪幾組不一樣
const table = text => { const v = { GROUPS: {}, EVERY: [], REAL: [] }; for (const s of parseSync('x.mjs', text).program.body) for (const d of s.declaration?.declarations ?? []) if (d.id.name in v) v[d.id.name] = Function('return ' + text.slice(d.init.start, d.init.end))(); return v; };
// 從 base 到 to（不給就是資料夾裡現在的樣子）改了哪些檔案、各要跑哪幾組。groups 是 null 就是全部
export function pick(base, to) {
  const show = (v, f) => { try { return git('show', `${v}:${f}`); } catch { return ''; } }, old = f => show(base, f), now = f => to ? show(to, f) : existsSync(HERE + f) ? readFileSync(HERE + f, 'utf8') : '', range = to ? [base, to] : [base], split = s => s.split('\0').filter(Boolean);
  const files = split(git('diff', '--name-only', '--no-renames', '-z', ...range)); if (!to) files.push(...split(git('ls-files', '-o', '--exclude-standard', '-z')));
  const checks = 'tests/checks.mjs', T0 = table(old(checks)), T1 = table(now(checks));
  const cases = f => {
    const was = old(f), is = now(f); if (!was || !is) return null; const [a, b] = spans(git('diff', '-U0', '--no-renames', '--no-color', '--no-ext-diff', ...range, '--', f), was, is), got = [];
    for (const [text, v, r, side] of [[was, T0.GROUPS, a, old], [is, T1.GROUPS, b, now]]) {
      // 一個檔案裡的每一組，加上它叫來的檔案（haul.mjs 叫 letgo.mjs）的每一組
      const own = c => { const o = outline(side(c), v), l = o.tests.length && o.tests.every(x => x.groups) ? o.tests.flatMap(x => x.groups) : null, more = uniq([...o.outside.values()]).map(own); return l && more.every(Boolean) ? [...l, ...more.flat()] : null; };
      if (f === TOOLS) {
        const names = helpers(outline(text, v), r, outline(text === was ? is : was, v)); if (!names) return null;
        for (const c of CASES) { if (c === f || !side(c)) continue; const o = outline(side(c), v); if (c === RUN) { let hit = false; walk(o.program, n => { if (n.type === 'Identifier' && names.includes(n.name)) hit = true; }); if (hit) return null; continue; }
          const mine = taken(o).filter(([n]) => names.includes(n)).map(([, n]) => n), l = mine.length ? touched(o, [], own, mine) ?? own(c) : []; if (!l) return null; got.push(...l); }
        continue;
      }
      // run.mjs 以外的檔案只在自己的組裡用到，對不清楚就跑那個檔案的每一組
      const l = touched(outline(text, v), r, own) ?? (f === RUN ? null : own(f)); if (!l) return null; got.push(...l);
    }
    return uniq(got).filter(g => GROUPS[g]);
  };
  const lists = () => { if (`${T0.EVERY}` !== `${T1.EVERY}`) return null; const moved = [...T0.REAL.filter(p => !T1.REAL.includes(p)), ...T1.REAL.filter(p => !T0.REAL.includes(p))].map(p => p.split(' ')[1]); return uniq([...Object.keys(T1.GROUPS).filter(g => `${T0.GROUPS[g]}` !== `${T1.GROUPS[g]}`), ...moved]).filter(g => GROUPS[g]); };
  const why = files.map(f => ({ f, groups: f === checks ? lists() : CASES.includes(f) ? cases(f) : groupsOf(f, every) })), all = why.some(w => !w.groups);
  return { why, all, groups: all ? every : every.filter(g => why.some(w => w.groups.includes(g))) };
}
export const partsOf = groups => PARTS.filter(p => groups.includes(OTHERS.includes(p) ? p : p.split(' ')[1]));
if (process.argv[1]?.endsWith('changed.mjs')) {
  verify(); const args = process.argv.slice(2), list = args.includes('--list'), [asked, ...more] = args.filter(a => a !== '--list'), sha = r => { try { return git('rev-parse', '--verify', '-q', r + '^{commit}').trim(); } catch { return ''; } };
  if (more.length || asked !== undefined && (asked.startsWith('-') || !sha(asked))) throw Error(`看不懂「${args.join(' ')}」。用法：node tests/changed.mjs [比較的版本] [--list]`);
  const head = sha('HEAD'), main = sha('main') || sha('origin/main'), fork = main && git('merge-base', main, head).trim(), base = asked ? sha(asked) : fork && fork !== head ? fork : git('status', '--porcelain').trim() ? head : sha('HEAD~1') || head;
  const { why, all, groups } = pick(base), run = partsOf(groups), slow = LONG.filter(g => groups.includes(g)); console.log(`跟 ${git('log', '-1', '--format=%h %s', base).trim()} 比，改了 ${why.length} 個檔案`);
  for (const { f, groups: g } of why) console.log(`  ${f} → ${!g ? '全部' : g.length ? g.join('、') : '不用跑'}`);
  console.log(!run.length ? '沒有要跑的檢查' : `要跑 ${run.length} 組，全部是 ${PARTS.length} 組${all ? '' : '：' + groups.filter(g => !slow.includes(g)).join('、')}`);
  if (slow.length) console.log(`另外這幾組要十分鐘以上，請指名跑：${slow.flatMap(g => DEVICES.map(d => `node tests/site.mjs ${d} ${g}`)).join('；')}`);
  if (!list && run.length) for (const a of [['node_modules/vite/bin/vite.js', 'build'], ['settle.js'], ['tests/all.mjs', 'only', ...run]]) if (spawnSync(process.execPath, a, { cwd: HERE, stdio: 'inherit' }).status) process.exit(1);
}
