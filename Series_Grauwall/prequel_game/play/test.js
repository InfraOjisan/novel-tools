// node test.js  全部の道を遊んで、行き止まりと決まりを確かめる
const assert = require('assert'), { makeGame, dateOf, NEED } = require('./core.js'), STORY = require('./story.js'), CARDS = require('./cards.js');
const G = makeGame(STORY, CARDS), copy = o => JSON.parse(JSON.stringify(o));
const pages = ps => ps.forEach(p => assert(typeof p === 'string' ? p : Array.isArray(p) ? p.length === 2 && p[0] && p[1] : typeof p === 'object', JSON.stringify(p)));

// 方針どおりに終わりまで遊ぶ。want は話題を拾う順
function run(first, want, { eat = 2 } = {}) {
  const s = G.start(); let steps = 0; pages(G.intro(s));
  while (!s.end) {
    assert(++steps < 400, '終わらない'); const open = G.choices(s).filter(c => !c.why).map(c => c.id); assert(open.length, `行き止まり ${s.at}`);
    const id = first.find(f => open.includes(f)) || (s.ate < eat && s.used >= 4 && open.includes('eat') && 'eat') || want.find(w => open.includes(w)) || (open.includes('go') && 'go') || (s.ate < eat && open.includes('eat') && 'eat') || 'sleep';
    pages(G.pick(s, id)); assert(s.used <= 8);
  }
  return s;
}
const N = ['pass', 'avoid'], U = ['ask', 'usagi', 'east'];
let s;
s = run(N, ['R']); assert.deepStrictEqual([s.end, s.n], ['nebel', { L: 3, S: 3, K: 0 }]); console.log('紅玉だけ', s.end, dateOf(s.day));
s = run(U, ['R']); assert.deepStrictEqual([s.end, s.n.L], ['nebel', 4]);
s = run(N, ['L']); assert.strictEqual(s.end, 'nebelL');
s = run(N, ['S']); assert.strictEqual(s.end, 'tower');
s = run(N, ['K']); assert(s.end === 'nebel' && s.brandt && !s.chase);
s = run(N, ['L', 'S', 'K']); assert(s.end === 'nebelL' && s.chase && s.cards.length === 18); console.log('全札', s.end, dateOf(s.day), `${s.day} 日目に宿を発つ`);
s = run(['ask', 'fort'], []); assert.strictEqual(s.end, 'fort');
s = run(['pass', 'walk', 'fort'], []); assert.strictEqual(s.end, 'fort');
s = run(['pass', 'walk', 'usagi', 'east'], ['L']); assert(s.usagi && s.n.L === 7);

// でたらめに二万回
const seen = {}; let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (let i = 0; i < 20000; i++) {
  const s = G.start(); let k = 0;
  while (!s.end) { assert(++k < 5000); const o = G.choices(s).filter(c => !c.why); assert(o.length); pages(G.pick(s, o[Math.floor(rnd() * o.length)].id)); assert(s.used <= 8); assert(new Set(s.cards).size === s.cards.length); }
  assert.strictEqual(s.end, s.end === 'fort' ? 'fort' : s.n.L >= NEED ? 'nebelL' : s.n.S >= NEED ? 'tower' : 'nebel');
  seen[s.end] = (seen[s.end] || 0) + 1;
}
console.log('でたらめ', seen); console.log('問題なし');
