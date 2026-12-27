// node test.js  全部の道を遊んで、行き止まりと決まりを確かめる
const assert = require('assert'), { makeGame, dateOf, NEED } = require('./core.js'), STORY = require('./story.js'), CARDS = require('./cards.js');
const G = makeGame(STORY, CARDS), copy = o => JSON.parse(JSON.stringify(o));
const pages = ps => ps.forEach(p => assert(typeof p === 'string' ? p : Array.isArray(p) ? p.length === 2 && p[0] && p[1] : typeof p === 'object', JSON.stringify(p)));

// 方針どおりに終わりまで遊ぶ。want は話題を拾う順
function run(first, want) {
  const s = G.start(); let steps = 0; pages(G.intro(s));
  while (!s.end) {
    assert(++steps < 400, '終わらない'); const open = G.choices(s).filter(c => !c.why).map(c => c.id); assert(open.length, `行き止まり ${s.at}`);
    const short = G.choices(s).some(c => want.includes(c.id) && c.why === '蝋燭が足りない');
    const id = first.find(f => open.includes(f)) || want.find(w => open.includes(w)) || (short && open.includes('sleep') && 'sleep') || (open.includes('go') && 'go') || 'sleep';
    pages(G.pick(s, id)); assert(s.used <= 8);
  }
  return s;
}
const N = ['pass', 'avoid', 'kumi', 'h_none'], U = ['ask', 'usagi', 'east', 'kumi', 'h_none'];
let s;
s = run(N, ['R']); assert.deepStrictEqual([s.end, s.n], ['nebel', { L: 3, S: 3, K: 0 }]); console.log('紅玉だけ', s.end, dateOf(s.day));
s = run(U, ['R']); assert.deepStrictEqual([s.end, s.n.L], ['nebel', 4]);
s = run(N, ['L']); assert.strictEqual(s.end, 'nebelL');
s = run(N, ['S']); assert.strictEqual(s.end, 'tower');
s = run(N, ['K']); assert(s.end === 'nebel' && s.brandt && !s.chase && G.pippeOf(s) === 'kumiai');
s = run(N, ['L', 'K']); assert(s.end === 'nebelL' && s.chase && s.cards.length === 12); console.log('二つに絞る', s.end, dateOf(s.day), s.cards.length, '枚');
// 村で訊く決まり（第9-2節）：全部は訊けない。毎晩食べそこねても 18 枚には届かない
for (const w of [['L', 'S', 'K'], ['S', 'K', 'L'], ['K', 'L', 'S']]) { s = run(N, w); assert(s.cards.length < 18); console.log(`${w.join('→')}`, s.end, s.cards.length, '枚', dateOf(s.day)); }
s = { ...G.start(), at: 'v1', used: 4 }; const cost = id => G.choices(s).find(c => c.id === id);
assert.deepStrictEqual([cost('L').cost, G.pick(s, 'L') && cost('S').cost], [1, 2]);
G.pick(s, 'sleep'); assert(cost('sleep').why && !cost('S').why && G.pick(s, 'S') && G.pick(s, 'K') && s.used === 4 && !cost('go').why);
// 線が残っていれば食べてから寝る。使い切った夜は、食べそこねる。荒れ野で二晩目の飯は、別の文が出る
{ const night = used => { s = { ...G.start(), at: 'v1', used }; return G.pick(s, 'sleep'); }, meal = STORY.village[1].meal[0];
  assert(night(7).includes(meal) && !night(7).includes(STORY.hungry)); assert(!night(8).includes(meal) && night(8).includes(STORY.hungry));
  s = { ...G.start(), at: 'moor', used: 4 }; assert(G.pick(s, 'sleep').includes(STORY.moor.meal[0]) && G.pick(s, 'sleep').includes(STORY.moor.again[0])); }
// 決まりの説明は、はじめて入った村で一度だけ
s = G.start(); { let n = 0; while (!s.end && s.at !== 'haus') { const c = ['pass', 'avoid', 'go'].map(i => cost(i)).find(c => c && !c.why) || cost('sleep'); n += G.pick(s, c.id).includes(STORY.manner[0]); } assert.strictEqual(n, 1); }
s = run(['pass', 'avoid', 'shokai', 'h_talk'], ['K']); assert.strictEqual(s.end, 'zolm');
for (const b of ['none', 'avoid', 'follow', 'talk', 'kill']) { s = run(['pass', 'avoid', 'kumi', 'h_' + b], ['R']); assert(s.hood === b && s.tied === (b === 'talk') && G.pippeOf(s) === (b === 'talk' ? 'talk' : 'normal')); assert.strictEqual(G.endName(s) === STORY.ends.nebel.name, !['talk', 'kill'].includes(b)); assert.strictEqual(G.endKey(s), b === 'kill' ? 'good' : 'nebel'); }
s = run(['pass', 'avoid', 'kumi', 'h_kill'], ['L']); assert.deepStrictEqual([s.end, G.endKey(s)], ['nebelL', 'good']);
s = run(['pass', 'avoid', 'shokai', 'h_kill'], ['K']); assert.strictEqual(G.endKey(s), 'zolm');
// 北の砦：入れば北砦エンド、戻れば全部訊いてもノーマル（仮の案）
s = run(['ask', 'fort', 'enter'], []); assert.deepStrictEqual([s.end, dateOf(s.day)], ['fort', '霜月十一日']);
s = run(['pass', 'walk', 'fort', 'enter'], []); assert.strictEqual(s.end, 'fort');
s = run(['ask', 'fort', 'back', 'kumi', 'h_none'], ['L', 'S', 'K']); assert(s.end === 'nebel' && s.skip && s.cards.length <= 12 && s.day === 26); console.log('砦から戻る', s.end, dateOf(s.day), s.cards.length, '枚');
s = run(['pass', 'walk', 'usagi', 'east', 'kumi', 'h_none'], ['L']); assert(s.usagi && s.n.L === 7);
assert.deepStrictEqual(['gate-q', 'road-q'].map(at => G.choices({ ...G.start(), at })[0].id), ['usagi', 'usagi']);

// 追手の跡は、東へ進むどの道でも通る荒れ野に出る
assert(STORY.moor.open.some(p => p.includes('掘り返された様子がなかった')));
// 遊び手が最初に知っておくこと：頭巾の男、期日、砦に兎人はいないこと（問いを選ぶ前に出る）
for (const w of ['茶色の頭巾', '師走三日', '赤い石', '白塔']) assert(STORY.prologue.some(p => JSON.stringify(p).includes(w)));
assert.strictEqual(G.begin(G.start()).length - G.begin(G.start(), true).length, STORY.prologue.length);
pages(G.begin(G.start()));
for (const p of [STORY.gate.ask, STORY.road.walk]) assert(p.at(-1).includes('砦に、兎人はいない'));
// 頭巾姿の前振りは、どの道でもハウゼンより前に出る（市の立つ村と山すその村）
for (const k of [4, 5]) assert(STORY.village[k].open.some(p => Array.isArray(p) && p[1].includes('頭巾')));

// ネーベル到着：どの遊び方でも師走三日。並ぶ旅人の言葉は、頭巾の旅人への選択で変わる
{ const say = {}; for (const b of ['none', 'avoid', 'follow', 'talk', 'kill']) for (const w of ['R', 'L']) {
    s = { ...G.start(), at: 'haus-q', day: 9, job: 'kumi', route: w === 'L' ? 'nebelL' : 'nebel' }; const ps = G.pick(s, 'h_' + b), t = JSON.stringify(ps); pages(ps);
    assert.deepStrictEqual([dateOf(s.day), G.where(s).name], ['師走三日', 'ネーベル']); assert(t.includes('赤い実の人') && t.includes(STORY.nebel.memory.at(-1)) && !t.includes('undefined'));
    assert.strictEqual(t.includes('錆び釘亭の豆'), b === 'talk'); say[b] = t; }
  assert(say.follow.includes('後ろを歩いて') && say.kill.includes('椀がひとつ余った') && say.none.includes('旅かどうかを訊いて') && say.avoid.includes('旅かどうかを訊いて')); }

// でたらめに二万回
const seen = {}; let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (let i = 0; i < 20000; i++) {
  const s = G.start(); let k = 0;
  while (!s.end) { assert(++k < 5000); const o = G.choices(s).filter(c => !c.why); assert(o.length); pages(G.pick(s, o[Math.floor(rnd() * o.length)].id)); assert(s.used <= 8 && s.cards.length < 18); if (!s.end && s.nights && /^(v|inn)/.test(s.at)) assert(s.used <= 4); assert(new Set(s.cards).size === s.cards.length); }
  assert.strictEqual(s.end, ['fort', 'zolm'].includes(s.end) ? s.end : s.n.L >= NEED ? 'nebelL' : s.n.S >= NEED ? 'tower' : 'nebel');
  seen[s.end] = (seen[s.end] || 0) + 1;
}
console.log('でたらめ', seen); console.log('問題なし');
