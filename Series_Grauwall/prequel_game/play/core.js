// 試作の決まりごと（企画メモ v20 第6-3・6-4・9-1・9-2・11-1・11-4節）。画面を持たないので、node からも動かせる（test.js）。
// s：day 日（1＝霜月八日）、used 使った線（0〜8）、at いる所、n 話題の数、cards 拾った札、end 結末
const DAY = 8, MOVE = 4, NEED = 5;
const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const kan = n => (n >= 20 ? (n >= 30 ? '三' : '二') + '十' : n >= 10 ? '十' : '') + KAN[n % 10];
const dateOf = day => day <= 23 ? `霜月${kan(day + 7)}日` : `師走${kan(day - 23)}日`;

function makeGame(STORY, CARDS) {
  const byId = Object.fromEntries(CARDS.cards.map(c => [c.id, c]));
  const me = t => ['元マスター', t], left = s => DAY - s.used;
  const place = { gate: ['北門', '01_kitamon'], road: ['北街道', '02_kitakaido'], moor: ['棘草の荒れ野', '03_areno'], v: ['', '04_higashi_mura'], inn: ['石橋の宿', '05_ishibashi'], fort: ['北の砦', '12_kitatoride'], haus: ['ハウゼン', '07_hausen'], nebel: ['ネーベル', '10_nebel'] };
  const where = s => s.at[0] === 'v' ? { name: CARDS.places[s.at[1]].name, bg: place.v[1] } : { name: place[s.at.split('-')[0]][0], bg: place[s.at.split('-')[0]][1], fig: s.at === 'haus-q' ? 'zukin' : null };
  const textOf = s => s.at[0] === 'v' ? STORY.village[s.at[1]] : STORY[s.at.split('-')[0]];

  const start = () => ({ day: 1, used: 0, at: 'gate', n: { L: 0, S: 0, K: 0 }, cards: [], usagi: false, rewrote: false, nights: 0, told: false, via: {}, skip: false, route: null, job: null, hood: null, tied: false, end: null, chase: false, brandt: false });
  const intro = s => [{ bg: where(s).bg, fig: null }, ...textOf(s).open];
  // 旅の始まり。二度目からは、語りを飛ばして北門から始められる
  const begin = (s, skip) => [...(skip ? [] : STORY.prologue), ...intro(s)];
  // 村で訊く（第9-2節）：その村でひとつ目の話は線1本、ふたつ目からは2本。泊まるのは一晩まで
  const inVillage = s => s.at[0] === 'v' || s.at === 'inn', spot = s => s.at === 'inn' ? '6' : s.at[1];
  const talkCost = s => s.cards.some(id => id[1] === spot(s)) ? 2 : 1;
  const arrive = (s, at) => {
    s.used += MOVE; s.at = at; s.nights = 0; const out = intro(s);
    if (!inVillage(s) || s.told) return out;
    s.told = true; return [...out, ...STORY.manner];
  };

  function take(s, id, lead, key) {
    const c = byId[id]; s.via[id] = key; s.used += talkCost(s); s.cards.push(id); s.n[id[0]]++;
    return [{ fig: c.fig }, ...lead, [c.who, c.text], c.mind, { card: id }, `${STORY.got}`, { fig: null }];
  }
  function finish(s, key) {
    s.end = key;
    return key === 'nebel' || key === 'nebelL' ? landing(s) : [...STORY.ends[key].tail];
  }
  // ネーベル到着。どの遊び方でも師走三日の夕方（二十六日目）に着く。変わるのは、並ぶ旅人とピッペの一言と、群れに知られたこと
  function landing(s) {
    const N = STORY.nebel, h = s.hood, p = pippeOf(s); s.at = 'nebel'; s.day = 26; s.used = 6;
    return [...N.voyage, ...N.arrive, ...(N.meet[h] || N.meet.none), ...N.slope, ...N.tavern, ['付け耳の給仕', STORY.pippe[p]], ...N.after[p], ...N.memory, N.known[h] || N.known.none, ...N.beyond];
  }
  // 北の村と峠で三日。砦に着くのは夕方
  const toFort = s => { s.day += 3; s.used = 0; return arrive(s, 'fort'); };
  // 石橋を渡ってハウゼンへ。橋で尾けられるのは、頭巾の娘と組合の話が両方そろったとき
  function toHaus(s, route) {
    s.route = route;
    return [...STORY.bridge[route], ...(s.brandt ? STORY.brandt : []), ...(s.chase ? STORY.chase : []), ...arrive(s, 'haus')];
  }
  // ピッペの一言（第11-1節の優先順）
  const pippeOf = s => s.hood === 'talk' ? 'talk' : s.n.K >= NEED && s.job === 'kumi' ? 'kumiai' : 'normal';
  // 声をかけた旅は、数の上ではノーマルでも、ノーマルルートとは呼ばない
  // 始末して組の舟で下った旅はグッドエンド。ゾルムへ向かう旅は、始末していてもゾルムのまま
  const endKey = s => s.hood === 'kill' && (s.end === 'nebel' || s.end === 'nebelL') ? 'good' : s.end;
  const endName = s => s.end === 'nebel' && s.tied ? 'ネーベル（頭巾に知られた旅）' : STORY.ends[endKey(s)].name;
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
      // 兎人を先に出す（プロデューサーの指示 2026-12-25）
      add('usagi', '兎人について訊く', 1, () => { s.used++; s.usagi = true; s.n.L++; s.at = 'gate-e'; return T.gate.usagi; });
      add('fort', '北の砦について訊く', 1, () => [...T.gate.fort, ...toFort(s)]);
    } else if (s.at === 'gate-e') {
      add('east', '東へ逸れて荒れ野へ', MOVE, () => arrive(s, 'moor'));
    } else if (s.at === 'road') {
      add('avoid', '避けて荒れ野を行く', MOVE, () => [...T.road.avoid, ...arrive(s, 'moor')]);
      add('walk', '名乗って並んで歩く', 1, () => { s.used++; s.at = 'road-q'; return [fig('gorm'), ...T.road.walk]; });
    } else if (s.at === 'road-q') {
      add('usagi', '兎人について訊く', 1, () => { s.used++; s.usagi = true; s.n.L++; s.at = 'road-e'; return [...T.road.usagi, fig(null)]; });
      add('fort', '北の砦について訊く', 1, () => [...T.road.fort, ...toFort(s)]);
    } else if (s.at === 'fort') {
      // 仮の案：戻ると村を二つ飛ばすので、札はどの話題も 4 枚までになり、ノーマルに落ち着く
      add('back', '北門へ戻る', 0, () => { s.day += 3; s.used = 0; s.skip = true; return [...T.fort.back, ...arrive(s, 'moor')]; });
      add('enter', '門の中へ入る', 0, () => [...T.fort.enter, ...finish(s, 'fort')]);
    } else if (s.at === 'haus-q') {
      // tied：店の男と組合の男が同じひとりだと、頭巾の側に知られた（声をかけた代償）
      const b = (key, label) => add('h_' + key, label, 0, () => { s.hood = key; s.tied = key === 'talk'; return [{ place: 'ハウゼン' }, ...T.haus[key], ...(s.tied ? T.haus.talkCost : []), ...finish(s, s.job === 'shokai' ? 'zolm' : s.route)]; });
      b('none', '何もしない'); b('avoid', '並んで歩くのを避ける'); b('follow', '尾ける'); b('talk', '声をかける'); b('kill', '探られる前に始末する');
    } else if (s.at === 'road-e') {
      add('east', '東へ逸れて荒れ野へ', MOVE, () => arrive(s, 'moor'));
    } else {
      const inn = s.at === 'inn', haus = s.at === 'haus', k = inn ? 6 : s.at === 'moor' || haus ? 0 : +s.at[1], x = textOf(s);
      if (k) {
        const talk = (key, label, id, lead) => add(key, label, talkCost(s), () => take(s, id, T.lead[id] || lead || [me(T.question[key])], key), !s.cards.includes(id) ? '' : s.via[id] === key ? 'もう聞いた' : '同じ話になった');
        const r = CARDS.places[k].ruby;
        talk('R', '紅玉のことを訊く', r + k, [me(T.question.R), T.ruby[r]]);
        talk('L', inn ? '銭を払って宿帳を訊く' : '頭巾の客のことを訊く', 'L' + k, inn && T.inn.pay);
        talk('S', inn ? '白い衣の者に直に訊く' : '塔の方々のことを訊く', 'S' + k, inn && T.inn.sage);
        talk('K', '組合の者だと名乗って訊く', 'K' + k);
        if (inn) add('W', '噂を書き換えて置いていく', 1, () => { s.used++; s.rewrote = true; return T.inn.rewrite; }, s.rewrote ? 'もう置いた' : '');
      }
      if (inn) add('go', '宿を発つ', MOVE, () => { const v = verdict(s); if (v !== 'tower') return toHaus(s, v); s.used += MOVE; return finish(s, v); });
      else if (haus) {
        const job = (key, label, why) => add(key, label, 1, () => { s.job = key; s.used = 7; s.at = 'haus-q'; return [...T.haus[key], ...T.haus.hood, ...(s.chase ? T.haus.chased : []), ...T.haus.weigh]; }, why);
        job('kumi', '川舟の組の仕事を請ける');
        if (s.brandt) job('shokai', 'ブラント商会の仕事を請ける');
      } else if (!k && s.skip) add('go', '東の村へ発つ', MOVE, () => { s.day++; s.used = 0; return [...T.fort.skip, ...arrive(s, 'v3')]; });
      else { const next = k < 5 ? 'v' + (k + 1) : 'inn'; add('go', k === 0 ? '東の村へ発つ' : k < 5 ? '次の村へ発つ' : '石橋の宿へ発つ', MOVE, () => arrive(s, next)); }
    }
    // 北門と、話の途中のほかは、いつでも寝られる。線が一つでも残っていれば、食べてから寝る（食事は線一つ）
    if (!s.at.startsWith('gate') && !s.at.endsWith('-q') && s.at !== 'fort') {
      const x = textOf(s), meal = left(s) >= 1 && (s.nights ? x.again || x.meal : x.meal);
      add('sleep', meal ? '飯を食べて、寝る（翌朝になる）' : '寝る（翌朝になる）', meal ? 1 : 0, () => {
        const hungry = !meal && (inVillage(s) || s.at === 'haus');
        s.day++; s.nights++; s.used = 0;
        return [{ fig: null }, ...(meal || []), ...(x.sleep || STORY.roadSleep), { morning: true }, ...(hungry ? [STORY.hungry] : []), STORY.morning];
      });
    }
    // 一晩泊まった村では、もう寝られない。発つ分の線（MOVE）に食い込むこともできないので、行き止まりにはならない
    if (inVillage(s) && s.nights) for (const c of out) {
      if (c.id === 'sleep') c.why = '二晩は泊まらない';
      else if (c.id !== 'go' && !c.why && left(s) - c.cost < MOVE) c.why = '発てなくなる';
    }
    return out;
  }
  function pick(s, id) {
    const c = choices(s).find(c => c.id === id);
    if (!c || c.why) throw new Error(`選べない: ${id}`);
    return c.run();
  }
  return { start, begin, intro, choices, pick, where, byId, dateOf, pippeOf, endKey, endName };
}
if (typeof module !== 'undefined') module.exports = { makeGame, dateOf, DAY, NEED };
