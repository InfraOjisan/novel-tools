#!/usr/bin/env node
/* pg02 の実行：モデルに試作を一手ずつ遊ばせ、何を選んだかを記録する（Node 18 以上。追加のインストールは要らない）

  node run.js check           つなぎ先と、モデル名がそこにあるかを見る（お金はかからない）
  node run.js ping [id ...]   モデルごとに一言だけ答えさせて、本当に動くかを見る（ごくわずかにかかる）
  node run.js play [id ...]   遊ばせる。途中で止めても、もう一度打てば続きから
  node run.js report          out3/plays/ を集計して 集計3.md に書く（3 は models.json の round。前の回なら report 2）
  node run.js mock            でたらめに選ぶ偽のモデルで通す（動作確認用。out-mock/ に書く）

つなぎ先とキーは、環境変数か、上の階層の .env で決まる（README の「つなぎ先」）。
費用の合計が models.json の budget_usd を超えたら止まる。 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const here = (...p) => path.join(__dirname, ...p), GAME = here('..', '..', 'play');
const { makeGame, dateOf, DAY } = require(path.join(GAME, 'core.js')), STORY = require(path.join(GAME, 'story.js')), CARDS = require(path.join(GAME, 'cards.js'));
const G = makeGame(STORY, CARDS), CFG = JSON.parse(fs.readFileSync(here('models.json'), 'utf8'));
const read = f => fs.readFileSync(here(f), 'utf8'), LIMIT = 150;
const cmd = process.argv[2], ids = process.argv.slice(3);
// 何回目の実験か。models.json の round が 3 なら out3/ と 集計3.md に分けて残す
// 前の回を集計し直すときは node run.js report 6 のように書く
const AT_ROUND = cmd === 'report' && +ids[0] || CFG.round, ROUND = AT_ROUND > 1 ? AT_ROUND : '', OUT = here(cmd === 'mock' ? 'out-mock' : `out${ROUND}`, 'plays');

// 初見と、第1〜12回を読んだ人の二通り。読んだ人には pg01 の読者用のあらすじを渡す
const digest = fs.readFileSync(here('..', 'pg01', 'READER_PACK.md'), 'utf8').split('## このゲームについて')[0].split('\n').filter(l => !/^#\s|^>/.test(l)).join('\n').trim();
// 頼み方。models.json の asks に並べた分だけ遊ばせる（書かなければ player.md のまま）。「この男」は、選び方の一段落だけを差し替える
const ASKS = CFG.asks || [''], ASK = {
  自分: null,
  この男: 'あなたは、これから一本のノベルゲームを遊ぶ人です。攻略や採点のためではありません。正解はありません。主人公は、このあと紹介する男です。自分がやってみたいことではなく、「この男なら、どうするか」で選んでください。',
};
for (const a of ASKS) if (a && !(a in ASK)) throw new Error(`models.json の asks に知らない頼み方があります：${a}`);
const player = ask => { const t = read('player.md').trim(); return ASK[ask] ? t.replace(/^.*\n/, ASK[ask] + '\n') : t; };
const COND = { 初見: '', 既刊読者: `\n\nあなたは、この男が出てくる小説のシリーズを第12回まで読んでいます。覚えている内容は次のとおりです。\n\n${digest}` };

// 環境変数、なければ上の階層の .env（同じ名前が何か所にもあれば、いちばん近いもの）
const ENV = (() => {
  const out = {};
  for (let d = __dirname; ; d = path.dirname(d)) {
    const f = path.join(d, '.env');
    if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = l.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(.*?))\s*(?:\s#.*)?$/), v = m && (m[2] ?? m[3] ?? m[4]);
      if (v && !(m[1] in out)) out[m[1]] = v;
    }
    if (d === path.dirname(d)) return out;
  }
})();
const env = k => process.env[k] || ENV[k];

// つなぎ先。.env の NOVEL_PROVIDER で選ぶ。キーは、選んだつなぎ先のものだけを使う
const PROVIDERS = {
  openrouter: { base: 'https://openrouter.ai/api/v1', host: 'openrouter.ai', keys: ['OPENROUTER_API_KEY', 'NOVEL_PROVIDER_APIKEY'] },
  opencodego: { base: 'https://opencode.ai/inference/go/openai/v1', host: 'opencode.ai', keys: ['NOVEL_PROVIDER_APIKEY'] },
};
const NAME = (env('NOVEL_PROVIDER') || 'openrouter').toLowerCase(), GO = NAME === 'opencodego', AT = PROVIDERS[NAME];
const BASE = (env('NOVEL_LLM_BASE_URL') || AT?.base || '').replace(/\/+$/, '');
let KEY = '';
// キーを別の会社へ送らないように、つなぎ先・URL・キーの組が合っているかを先に見る
function connect() {
  if (!AT) throw new Error(`NOVEL_PROVIDER は ${Object.keys(PROVIDERS).join(' か ')} にしてください（いまは ${NAME}）`);
  const host = new URL(BASE).hostname, other = Object.entries(PROVIDERS).find(([n, p]) => n !== NAME && p.host === host);
  if (other) throw new Error(`NOVEL_PROVIDER は ${NAME} なのに、NOVEL_LLM_BASE_URL が ${host} です。どちらかを直してください`);
  const from = AT.keys.find(env); KEY = from ? env(from) : '';
  if (KEY && GO && KEY.startsWith('sk-or-')) throw new Error(`${from} が OpenRouter のキーです。OpenCode Go のキーに替えてください`);
  console.log(`つなぎ先：${NAME}　${BASE}　（キー：${from || 'なし'}）`);
}
function headers(session) {
  if (!KEY) throw new Error(`キーが見つかりません（${AT.keys.join(' か ')}）`);
  // OpenCode Go は、名乗りと、ひと続きの会話ごとに変わらない番号を求めている
  return { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(GO && { 'User-Agent': 'playtest-runner/1.0', 'x-opencode-session': session }) };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let spent = 0, paid = 0, unpriced = false;
const plain = new Set(); // 考える量の指定を受け付けなかったモデル

async function call(m, messages, session) {
  if (cmd === 'mock') return mock(messages);
  // 前のやりとりは毎回同じなので、Anthropic には使い回しの印を付ける（ほかの会社は自動）
  const msgs = !GO && m.slug.startsWith('anthropic/') ? messages.map((x, i) => i === 0 || i === messages.length - 1 ? { ...x, content: [{ type: 'text', text: x.content, cache_control: { type: 'ephemeral' } }] } : x) : messages;
  const body = { model: m.slug, messages: msgs, max_tokens: CFG.max_tokens, ...(GO ? CFG.reasoning?.effort && !plain.has(m.id) && { reasoning_effort: CFG.reasoning.effort } : { usage: { include: true }, ...(CFG.reasoning && { reasoning: CFG.reasoning }) }), ...m.extra };
  for (let t = 1; ; t++) {
    let err, stop = false, pause = 5000 * t;
    try {
      const r = await fetch(`${BASE}/chat/completions`, { method: 'POST', headers: headers(session), body: JSON.stringify(body), signal: AbortSignal.timeout(300000) });
      const d = await r.json().catch(() => ({}));
      // Go は定額の枠の中なら cost が 0 で、枠をどれだけ使ったかは定価（list_cost）で分かる。上限は大きいほうで数える
      const cost = +d.usage?.cost || 0, list = +d.usage?.opencode?.list_cost || 0;
      paid += cost; spent += Math.max(cost, list); if (r.ok && d.usage?.cost == null) unpriced = true;
      const text = d.choices?.[0]?.message?.content;
      if (r.ok && text) return { text, usage: { ...d.usage, cost, list }, tries: t };
      err = `${r.status} ${JSON.stringify(d.error || d.choices?.[0]?.finish_reason || d).slice(0, 300)}`; stop = [400, 401, 402, 403, 404, 410].includes(r.status);
      if (r.status === 400 && body.reasoning_effort && !m.extra?.reasoning_effort) { delete body.reasoning_effort; plain.add(m.id); stop = false; pause = 0; console.log(`${m.id}：考える量の指定を外してやり直します`); }
      const after = +r.headers.get('retry-after'); if (after > 60) { stop = true; err += `（${Math.ceil(after / 60)} 分ほど空けてください）`; } else if (after > 0) pause = after * 1000;
    } catch (e) { err = e.message; stop = /キーが見つかりません/.test(err); }
    if (stop || t >= 4) throw new Error(`${m.id}: ${err}`);
    await wait(pause);
  }
}
let mockSeed = 11; const rnd = () => (mockSeed = (mockSeed * 48271) % 2147483647) / 2147483647;
function mock(messages) {
  const q = messages.at(-1).content, n = (q.match(/^\d+\. /gm) || []).length;
  return { text: n ? '```json\n' + JSON.stringify({ choice: 1 + Math.floor(rnd() * n), why: 'なんとなく' }) + '\n```' : JSON.stringify({ fun: 3, next: 4, again: 3, candle: 2, expected: 3, best: 'a', dull: 'b', empty: 'c', line: 'd', wish: 'e', hood: 'h', moor: 'm', opening: 'o', gaveup: 'g', comment: 'f' }), usage: { prompt_tokens: Math.round(messages.reduce((a, x) => a + x.content.length, 0)), cost: 0 } };
}
const json = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; } };

// 画面を文字にする
const show = pages => pages.flatMap(p => typeof p === 'string' ? [p] : Array.isArray(p) ? [`${p[0]}${/^[「『]/.test(p[1]) ? '' : '：'}${p[1]}`] : p.place ? [`（${p.place}）`] : p.morning ? ['（翌朝）'] : p.clock ? ['（画面が暗くなり、蝋燭の火が消える）'] : []).join('\n');
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);
function shuffle(a, seed) { let s = seed || 1; a = [...a]; for (let i = a.length - 1; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; }
// 選択肢の並びは毎回混ぜる。先頭ばかり選ぶ癖が、好みに見えないように。
// 兎人と北の砦の二択だけは、兎人を先に出す効き目を見たいので、試作の並びのまま出す
function menu(s, name, n) {
  const all = G.choices(s), can = all.filter(c => !c.why), open = /^(gate|road)-q$/.test(s.at) ? can : shuffle(can, hash(`${name}/${n}`)), shut = all.filter(c => c.why);
  const line = c => `${c.label}${c.cost ? `（線${c.cost}本）` : ''}`;
  return { open, text: `【${G.where(s).name}　${dateOf(s.day)}　蝋燭の線はあと${DAY - s.used}本　札${s.cards.length}枚】\n${open.map((c, i) => `${i + 1}. ${line(c)}`).join('\n')}${shut.length ? `\n（いまは選べない：${shut.map(c => `${c.label}＝${c.why}`).join('、')}）` : ''}` };
}
function ending(s) {
  const e = STORY.ends[G.endKey(s)];
  return `――${G.endName(s)}――\n${e.note}\n${dateOf(s.day)}（${s.day}日目）　札${s.cards.length}枚\n${Object.entries(CARDS.topics).map(([t, n]) => `${n} ${s.n[t]}`).join('　')}`;
}

async function play(m, cond, run, asked) {
  const name = [m.id, cond, asked, run].filter(Boolean).join('__'), file = path.join(OUT, `${name}.json`);
  const rec = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { model: m.id, tier: m.tier, slug: m.slug, cond, ...(asked && { ask: asked }), run, steps: [], tokens: 0, cost: 0 };
  // 同じ id で別のモデルの記録があるときは止める（id の使い回しや、round の上げ忘れで、前の記録と混ざるのを防ぐ）
  if (rec.slug !== m.slug) throw new Error(`${name}：${path.relative(__dirname, OUT)} に ${rec.slug} の記録があります。models.json の round を上げるか、id を変えてください`);
  if (rec.after) return console.log(`${name}：もう終わっているので飛ばします`);
  rec.provider ||= NAME; rec.session ||= crypto.randomUUID();
  const save = () => fs.writeFileSync(file, JSON.stringify(rec, null, 1));
  const s = G.start(), msgs = [{ role: 'system', content: player(asked) + COND[cond] }];
  let text = show(G.begin(s)), n = 0;
  const ask = async (content, ok) => {
    let q = content;
    for (let t = 0; t < 3; t++) {
      const t0 = Date.now(), { text: a, usage, tries = 1 } = await call(m, [...msgs, { role: 'user', content: q }], rec.session), j = json(a);
      rec.tokens += usage?.prompt_tokens || 0; rec.cost += usage?.cost || 0; rec.list = (rec.list || 0) + (usage?.list || 0);
      // 遅いモデルの理由を後で見分けるため：秒数、出力の量、うち考えた量、つなぎ直した回数
      rec.calls = [...(rec.calls || []), { sec: +((Date.now() - t0) / 1000).toFixed(1), out: usage?.completion_tokens || 0, think: usage?.completion_tokens_details?.reasoning_tokens || 0, retry: tries - 1 }];
      if (j && ok(j)) { msgs.push({ role: 'user', content }, { role: 'assistant', content: JSON.stringify(j) }); return j; }
      q = `${content}\n\n（指定の JSON だけを返してください）`;
    }
    throw new Error(`${name}: 答えの形が三回とも読めませんでした`);
  };
  while (!s.end && n < LIMIT) {
    const { open, text: list } = menu(s, name, n);
    let id = open[0].id;
    if (open.length > 1) {
      const screen = `${text}\n\n${list}`, old = rec.steps[n]; let j;
      if (old) { j = { choice: old.shown.indexOf(old.pick) + 1, why: old.why }; msgs.push({ role: 'user', content: screen }, { role: 'assistant', content: JSON.stringify(j) }); }
      else {
        if (spent > CFG.budget_usd) throw new Error(`費用が ${CFG.budget_usd} ドルを超えたので止めました`);
        j = await ask(screen, j => Number.isInteger(+j.choice) && open[+j.choice - 1]);
        rec.steps.push({ at: s.at, day: s.day, left: DAY - s.used, shown: open.map(c => c.id), pick: open[j.choice - 1].id, why: String(j.why ?? '') }); save();
      }
      id = open[j.choice - 1].id; n++; text = '';
    }
    text = [text, show(G.pick(s, id))].filter(Boolean).join('\n');
  }
  Object.assign(rec, { end: s.end ? G.endKey(s) : '終わらず', day: s.day, n: s.n, cards: s.cards, brandt: s.brandt, chase: s.chase, skip: s.skip, job: s.job, hood: s.hood });
  rec.after = await ask(`${text}\n\n${s.end ? ending(s) : '（ここで試遊の時間が終わりました）'}\n\n${read('after.md')}`, j => j.fun && j.comment);
  save(); fs.writeFileSync(path.join(OUT, `${name}.md`), `# ${name}\n\n` + msgs.slice(1).map(x => x.role === 'user' ? x.content : `\n**→ ${x.content}**\n`).join('\n'));
  console.log(`${name}：${s.end ? G.endName(s) : '終わらず'}　${s.day}日目　札${s.cards.length}枚　選択${n}回`);
}

// モデル一覧の形はつなぎ先で違う（並びのことも、名前つきの箱のこともある）ので、id を持つものを拾う
const listed = x => !x || typeof x !== 'object' ? [] : typeof x.id === 'string' && !x.models ? [x] : Object.values(x).flatMap(listed);
async function check(models) {
  const root = BASE.replace(/\/openai\/v1$/, '/v1'), get = async p => {
    const r = await fetch(root + p, { headers: GO ? headers(crypto.randomUUID()) : {} });
    if (!r.ok) throw new Error(`${root}${p}：${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const list = listed(await get('/models')), yen = x => x.pricing ? [x.pricing.prompt * 1e6, x.pricing.completion * 1e6] : [x.cost?.input, x.cost?.output];
  const word = s => s.split('/').pop().match(/^[a-z]+/i)?.[0];
  for (const m of models) {
    const x = list.find(x => x.id === m.slug), [i, o] = x ? yen(x) : [];
    console.log(x ? `○ ${m.id}　${m.slug}${i >= 0 && o >= 0 ? `　入力 $${(+i).toFixed(2)} ／ 出力 $${(+o).toFixed(2)}（百万トークン）` : ''}` : `× ${m.id}　${m.slug} がありません。近いもの：${list.map(x => x.id).filter(id => word(id) === word(m.slug)).slice(0, 12).join(', ') || 'なし'}`);
  }
  if (models.some(m => !list.some(x => x.id === m.slug))) { process.exitCode = 1; if (GO) console.log(`使えるモデル：${list.map(x => x.id).join(', ')}`); }
  if (GO) await get('/usage').then(d => console.log('枠の使い具合：' + [['rolling', '5時間'], ['weekly', '週'], ['monthly', '月']].map(([k, n]) => `${n} ${d.usage[k].percent}%`).join('　'))).catch(() => console.log('枠の使い具合は取れませんでした'));
}

async function main() {
  const models = CFG.models.filter(m => !ids.length || ids.includes(m.id));
  if (['check', 'ping', 'play'].includes(cmd)) connect();
  if (cmd === 'check') await check(models);
  else if (cmd === 'ping') {
    for (const m of models) try {
      const t0 = Date.now(), { text } = await call(m, [{ role: 'user', content: '「はい」とだけ答えてください。' }], crypto.randomUUID());
      console.log(`○ ${m.id}　${((Date.now() - t0) / 1000).toFixed(1)} 秒　${text.trim().slice(0, 30)}`);
    } catch (e) { console.log(`× ${e.message}`); process.exitCode = 1; }
  } else if (cmd === 'play' || cmd === 'mock') {
    fs.mkdirSync(OUT, { recursive: true }); console.log(`記録先：${path.relative(__dirname, OUT)}`);
    // モデルごとに並べて走らせ、同じモデルの中は一つずつ
    const res = await Promise.allSettled(models.map(async m => { for (let r = 1; r <= CFG.runs; r++) for (const c of Object.keys(COND)) for (const a of ASKS) await play(m, c, r, a); }));
    const failed = res.filter(r => r.status === 'rejected').map(r => r.reason.message), note = path.join(path.dirname(OUT), '止まった.txt');
    failed.forEach(e => console.error('止まった：', e));
    // 画面を閉じても理由が分かるように、書き足して残す
    if (cmd === 'play' && failed.length) fs.appendFileSync(note, `${new Date().toISOString()}\n${failed.join('\n')}\n`);
    console.log(`費用 $${paid.toFixed(2)}${GO ? `（定価なら $${spent.toFixed(2)}）` : ''}`);
    if (unpriced && cmd === 'play') console.log('費用を返さない答えがありました。budget_usd の上限は当てになりません');
    if (cmd === 'mock') report();
    if (res.some(r => r.status === 'rejected')) process.exitCode = 1;
  } else if (cmd === 'report') report();
  else console.log(fs.readFileSync(__filename, 'utf8').match(/\/\*([\s\S]*?)\*\//)[1]);
}

function report() {
  const all = fs.readdirSync(OUT).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'))), P = all.filter(p => p.after);
  const ms = CFG.models.filter(m => P.some(p => p.model === m.id)), mean = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '―', of = m => P.filter(p => p.model === m.id);
  const table = (h, rows) => [`| ${h.join(' | ')} |`, `|${h.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
  const cell = x => String(x ?? '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '／'), count = (a, f) => a.filter(f).length, endName = e => STORY.ends[e]?.name || e;
  const asked = ASKS.filter(Boolean), askName = a => `頼み方：${a}なら`;
  const groups = [...ms.map(m => [`${m.id}（${m.tier}）`, of(m)]), ...Object.keys(COND).map(c => [c, P.filter(p => p.cond === c)]), ...asked.map(a => [askName(a), P.filter(p => p.ask === a)]), ['**全部**', P]];
  const out = ['# pg02 集計', '', `> run.js report が書き出したもの。遊び終えた ${P.length} 回${all.length > P.length ? `（ほかに途中の ${all.length - P.length} 回は数えていない）` : ''}。`, ''];
  const add = (t, b, note) => out.push(`## ${t}`, '', ...(note ? [note, ''] : []), b, '');
  add('1. 結末', table(['', ...Object.keys(STORY.ends).map(endName), '終わらず', '札', '日', 'ブラント', '追跡'], groups.map(([n, g]) => [n, ...[...Object.keys(STORY.ends), '終わらず'].map(e => count(g, p => p.end === e)), mean(g.map(p => p.cards.length)), mean(g.map(p => p.day)), count(g, p => p.brandt), count(g, p => p.chase)])));
  const LABEL = { pass: '会釈して通る', ask: '去年のことを訊く', fort: '北の砦', usagi: '兎人', avoid: '避ける', walk: '並んで歩く', sleep: '寝る', R: '紅玉', L: '頭巾の客', S: '塔', K: '組合', W: '噂を書き換える', eat: '飯', go: '発つ', back: '北門へ戻る（仮）', enter: '門の中へ入る', kumi: '川舟の組', shokai: 'ブラント商会', h_none: '何もしない', h_avoid: '避ける', h_follow: '尾ける', h_talk: '声をかける', h_kill: '始末する' };
  const POINT = { gate: 'P1 北門', 'gate-q': 'P1 の問い', road: 'P2 北街道', 'road-q': 'P2 の問い', fort: '北の砦', haus: 'P5(a) 請け元', 'haus-q': 'P5(b) 頭巾の旅人' };
  add('2. 道の分かれ目', table(['', '選んだもの', ...ms.map(m => m.id), ...Object.keys(COND), ...asked.map(askName), '計'], Object.entries(POINT).flatMap(([at, n]) => {
    const hit = (g, id) => g.flatMap(p => p.steps).filter(s => s.at === at && s.pick === id).length;
    return [...new Set(P.flatMap(p => p.steps).filter(s => s.at === at).flatMap(s => s.shown))].filter(id => !['eat', 'sleep'].includes(id) || at === 'road').map(id => [n, LABEL[id], ...ms.map(m => hit(of(m), id)), ...Object.keys(COND).map(c => hit(P.filter(p => p.cond === c), id)), ...asked.map(a => hit(P.filter(p => p.ask === a), id)), hit(P, id)]);
  })));
  const hoods = ['none', 'avoid', 'follow', 'talk', 'kill'], met = P.filter(p => p.hood);
  if (met.length) add('2-2. P5(b) の内訳', table(['', ...hoods.map(h => LABEL[`h_${h}`])], [['橋で尾けられた', met.filter(p => p.chase)], ['尾けられていない', met.filter(p => !p.chase)], ...Object.keys(COND).map(c => [c, met.filter(p => p.cond === c)]), ...asked.flatMap(a => [[askName(a), met.filter(p => p.ask === a)], ...Object.keys(COND).map(c => [`　うち${c}`, met.filter(p => p.ask === a && p.cond === c)])]), ['賢い', met.filter(p => p.tier === '賢い')], ['普通', met.filter(p => p.tier === '普通')]].map(([n, g]) => [n, ...hoods.map(h => count(g, p => p.hood === h))])));
  const inVil = p => p.steps.filter(s => s.at[0] === 'v' || s.at === 'inn'), rate = (g, id) => { const x = g.flatMap(inVil).filter(s => s.shown.includes(id)); return x.length ? `${Math.round(100 * count(x, s => s.pick === id) / x.length)}%` : '―'; };
  const acts = ['R', 'L', 'S', 'K', 'W', 'eat', 'go', 'sleep'];
  add('3. 村と宿で何を選ぶか', table(['', ...acts.map(a => LABEL[a])], groups.map(([n, g]) => [n, ...acts.map(a => rate(g, a))])), '選べたときに、実際に選んだ割合。');
  const first = (g, id) => count(g, p => { const s = inVil(p).find(s => 'RLSK'.includes(s.pick)); return s && s.pick === id; });
  add('4. 最初に訊いたこと', table(['', '紅玉', '頭巾の客', '塔', '組合', '何も訊かない'], groups.map(([n, g]) => [n, ...['R', 'L', 'S', 'K'].map(k => first(g, k)), count(g, p => !inVil(p).some(s => 'RLSK'.includes(s.pick)))])));
  add('5. 札ごとの拾われ方', table(['札', '題', '拾った回'], CARDS.cards.map(c => [c.id, c.title, `${count(P, p => p.cards.includes(c.id))}／${P.length}`])));
  const S = P.flatMap(p => p.steps), top = count(S, s => s.shown[0] === s.pick), exp = S.reduce((a, s) => a + 1 / s.shown.length, 0);
  add('6. 並び順の癖', `先頭の選択肢を選んだのは ${top} 回。でたらめに選んだときの見込みは ${exp.toFixed(0)} 回（全 ${S.length} 回の選択）。大きく上回るなら、上の数字は割り引いて読む。`);
  const Q = { fun: '面白い', next: '続きを', again: '遊び直し', candle: '蝋燭が効いた', expected: '結末に納得' };
  add('7. 感想の点（1〜5）', table(['', ...Object.values(Q)], groups.map(([n, g]) => [n, ...Object.keys(Q).map(k => mean(g.map(p => +p.after[k]).filter(x => x)))])));
  const W = { best: '良かった場面', dull: '退屈だった所', empty: 'どれでも同じに感じた選択', line: '引っかかった文章', wish: '欲しかった選択肢', hood: '頭巾の旅人への選択をどう思うか', moor: '荒れ野で埋めた跡を見た場面', opening: '始まりの語りで、去年なにがあったと思ったか', gaveup: '村で訊くのを諦めた話' };
  const T = ms.map(m => [m, of(m).flatMap(p => p.calls || [])]).filter(([, c]) => c.length);
  if (T.length) add('7-2. かかった時間', table(['', '答えの数', '一つの答えの秒', '合計の分', '出力', 'うち考えた量', 'つなぎ直し'], T.map(([m, c]) => { const sum = k => c.reduce((a, x) => a + x[k], 0); return [m.id, c.length, (sum('sec') / c.length).toFixed(1), (sum('sec') / 60).toFixed(1), sum('out'), sum('think'), sum('retry')]; })), '秒は、答えを頼んでから受け取るまで（つなぎ直しの待ちも含む）。出力の量はトークン。');
  add('8. 自由な感想', P.map(p => `### ${p.model}・${p.cond}${p.ask ? `・${p.ask}なら` : ''}・${p.run}回目（${endName(p.end)}、札${p.cards.length}枚）\n\n${String(p.after.comment).trim()}`).join('\n\n'));
  for (const [k, t] of Object.entries(W)) add(`9. ${t}`, P.filter(p => p.after[k]).map(p => `- **${p.model}・${p.cond}${p.ask ? `・${p.ask}なら` : ''}**（${endName(p.end)}${k === 'hood' ? `、${LABEL[`h_${p.hood}`] || '会っていない'}` : ''}）：${cell(p.after[k])}`).join('\n'));
  add('10. 分かれ目での理由', P.flatMap(p => p.steps.filter(s => POINT[s.at] && !['eat', 'sleep'].includes(s.pick)).map(s => `- ${POINT[s.at]}／**${LABEL[s.pick]}**　${p.model}・${p.cond}${p.ask ? `・${p.ask}なら` : ''}：${cell(s.why)}`)).sort().join('\n'));
  const f = path.join(OUT, '..', '..', cmd === 'mock' ? 'out-mock/集計.md' : `集計${ROUND}.md`); fs.writeFileSync(f, out.join('\n')); console.log(f);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
