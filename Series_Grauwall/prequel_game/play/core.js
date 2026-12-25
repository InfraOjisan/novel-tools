// 試作の決まりごと（企画メモ v12 第6-3・6-4・9-1節）。画面を持たないので、node からも動かせる（test.js）。
// s：day 日（1＝霜月八日）、used 使った線（0〜8）、at いる所、n 話題の数、cards 拾った札、end 結末
const DAY = 8, MOVE = 4, NEED = 5;
const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const kan = n => (n >= 20 ? (n >= 30 ? '三' : '二') + '十' : n >= 10 ? '十' : '') + KAN[n % 10];
const dateOf = day => day <= 23 ? `霜月${kan(day + 7)}日` : `師走${kan(day - 23)}日`;

function makeGame(STORY, CARDS) {
  const byId = Object.fromEntries(CARDS.cards.map(c => [c.id, c]));
  const me = t => ['元マスター', t], left = s => DAY - s.used;
  const place = { gate: ['北門', '01_kitamon'], road: ['北街道', '02_kitakaido'], moor: ['棘草の荒れ野', '03_areno'], v: ['', '04_higashi_mura'], inn: ['石橋の宿', '05_ishibashi'] };
  const where = s => s.at[0] === 'v' ? { name: CARDS.places[s.at[1]].name, bg: place.v[1] } : { name: place[s.at.split('-')[0]][0], bg: place[s.at.split('-')[0]][1] };
  const textOf = s => s.at[0] === 'v' ? STORY.village[s.at[1]] : STORY[s.at.split('-')[0]];

  const start = () => ({ day: 1, used: 0, at: 'gate', n: { L: 0, S: 0, K: 0 }, cards: [], ate: 0, usagi: false, rewrote: false, end: null, chase: false, brandt: false });
  const intro = s => [{ bg: where(s).bg, fig: null }, ...textOf(s).open];
  const arrive = (s, at) => { s.used += MOVE; s.at = at; return intro(s); };

  function take(s, id, lead) {
    const c = byId[id]; s.used++; s.cards.push(id); s.n[id[0]]++;
    return [{ fig: c.fig }, ...lead, [c.who, c.text], c.mind, { card: id }, `${STORY.got}`, { fig: null }];
  }
  function finish(s, key) {
    s.end = key; const e = STORY.ends[key], out = [...e.tail];
    if (key.startsWith('nebel')) { if (s.brandt) out.push(...STORY.brandt); if (s.chase) out.push(...STORY.chase); }
    return out;
  }
  // 石橋の宿を発つ朝の判定（第6-3節の順）
  function verdict(s) {
    s.brandt = s.n.K >= NEED; s.chase = s.brandt && s.n.L >= NEED;
    return s.n.L >= NEED ? 'nebelL' : s.n.S >= NEED ? 'tower' : 'nebel';
  }

  function choices(s) {
    if (s.end) return [];
    const T = STORY, out = [], add = (id, label, cost, run, why) => out.push({ id, label, cost, run, why: why || (cost > left(s) ? '蝋燭が足りない' : '') });
    const fig = f => ({ fig: f });
    if (s.at === 'gate') {
      add('pass', '会釈して通る', MOVE, () => [fig('roujin'), ...T.gate.pass, ...arrive(s, 'road')]);
      add('ask', '去年のことを訊く', 1, () => { s.used++; s.at = 'gate-q'; return [fig('roujin'), ...T.gate.ask]; });
    } else if (s.at === 'gate-q') {
      add('fort', '北の砦について訊く', 1, () => { s.used++; return [...T.gate.fort, ...finish(s, 'fort')]; });
      add('usagi', '兎人について訊く', 1, () => { s.used++; s.usagi = true; s.n.L++; s.at = 'gate-e'; return T.gate.usagi; });
    } else if (s.at === 'gate-e') {
      add('east', '東へ逸れて荒れ野へ', MOVE, () => arrive(s, 'moor'));
    } else if (s.at === 'road') {
      add('avoid', '避けて荒れ野を行く', MOVE, () => [...T.road.avoid, ...arrive(s, 'moor')]);
      add('walk', '名乗って並んで歩く', 1, () => { s.used++; s.at = 'road-q'; return [fig('gorm'), ...T.road.walk]; });
    } else if (s.at === 'road-q') {
      add('fort', '北の砦について訊く', 1, () => { s.used++; return [...T.road.fort, ...finish(s, 'fort')]; });
      add('usagi', '兎人について訊く', 1, () => { s.used++; s.usagi = true; s.n.L++; s.at = 'road-e'; return [...T.road.usagi, fig(null)]; });
    } else if (s.at === 'road-e') {
      add('east', '東へ逸れて荒れ野へ', MOVE, () => arrive(s, 'moor'));
    } else {
      const inn = s.at === 'inn', k = inn ? 6 : s.at === 'moor' ? 0 : +s.at[1], x = textOf(s);
      if (k) {
        const talk = (key, label, id, lead) => add(key, label, 1, () => take(s, id, T.lead[id] || lead || [me(T.question[key])]), s.cards.includes(id) ? 'もう聞いた' : '');
        const r = CARDS.places[k].ruby;
        talk('R', '紅玉のことを訊く', r + k, [me(T.question.R), T.ruby[r]]);
        talk('L', inn ? '銭を払って宿帳を訊く' : '頭巾の客のことを訊く', 'L' + k, inn && T.inn.pay);
        talk('S', inn ? '白い衣の者に直に訊く' : '塔の方々のことを訊く', 'S' + k, inn && T.inn.sage);
        talk('K', '組合の者だと名乗って訊く', 'K' + k);
        if (inn) add('W', '噂を書き換えて置いていく', 1, () => { s.used++; s.rewrote = true; return T.inn.rewrite; }, s.rewrote ? 'もう置いた' : '');
      }
      add('eat', '飯にする', 1, () => { s.used++; s.ate++; return x.meal; }, s.ate >= 2 ? 'もう二度食べた' : '');
      if (inn) add('go', '宿を発つ', MOVE, () => { s.used += MOVE; return finish(s, verdict(s)); });
      else { const next = k < 5 ? 'v' + (k + 1) : 'inn'; add('go', k === 0 ? '東の村へ発つ' : k < 5 ? '次の村へ発つ' : '石橋の宿へ発つ', MOVE, () => arrive(s, next)); }
    }
    // 北門と、話の途中のほかは、いつでも寝られる
    if (!s.at.startsWith('gate') && !s.at.endsWith('-q')) add('sleep', '寝る（翌朝になる）', 0, () => {
      // 初日は食べる間がないまま荒れ野に着くので、村に入ってから数える
      const hungry = !s.ate && (s.at[0] === 'v' || s.at === 'inn'), t = textOf(s).sleep || STORY.roadSleep; s.day++; s.used = 0; s.ate = 0;
      return [{ fig: null }, ...t, { morning: true }, ...(hungry ? [STORY.hungry] : []), STORY.morning];
    });
    return out;
  }
  function pick(s, id) {
    const c = choices(s).find(c => c.id === id);
    if (!c || c.why) throw new Error(`選べない: ${id}`);
    return c.run();
  }
  return { start, intro, choices, pick, where, byId, dateOf };
}
if (typeof module !== 'undefined') module.exports = { makeGame, dateOf, DAY, NEED };
