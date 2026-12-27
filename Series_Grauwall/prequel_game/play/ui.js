// 画面。文章は story.js、決まりは core.js
{
  const $ = id => document.getElementById(id), G = makeGame(STORY, CARDS);
  const art = f => ART ? ART[f] : `../art/${f}`;
  const KEY = 'hatsuka-amari-play2', load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })); } catch {} };
  const LINES = ['', 'ひとつ', 'ふたつ', 'みっつ', 'よっつ'];
  const HOOD = { none: '何もしなかった', avoid: '避けた', follow: '尾けた', talk: '声をかけた', kill: '始末した' };
  let s = null, queue = [], clock = null, place = null;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

  function setBg(name) {
    $('bg').style.backgroundImage = name ? `url("${art(`bg/${name}.jpg`)}")` : 'none';
  }
  function setFig(f) { if (f) $('fig').src = art(`chara/${f}.png`); $('fig').classList.toggle('on', !!f); }
  function head() {
    const w = G.where(s), day = $('clock').lastChild;
    $('clock').hidden = !!place; // 始まりの語りのあいだは、まだ日を数えていない
    $('where').replaceChildren(place || (s.end === 'tower' ? '' : w.name), el('small', `札 ${s.cards.length} 枚`));
    $('clock').firstChild.src = art(`ui/rousoku_${clock || s.used}.png`);
    $('clock').firstChild.alt = clock ? '火の消えた蝋燭' : `刻み蝋燭。残りの線は ${DAY - s.used}`;
    day.textContent = clock ? '――' : dateOf(s.day);
    // 蝋燭が減るほど暗くなる
    $('bg').style.filter = `brightness(${(1.35 - s.used * .06).toFixed(2)})`;
  }

  function next() {
    while (queue.length) {
      const p = queue.shift();
      if (typeof p === 'object' && !Array.isArray(p)) {
        if ('bg' in p) setBg(p.bg);
        if ('fig' in p) setFig(p.fig);
        if (p.clock) clock = p.clock;
        if ('place' in p) place = p.place;
        if (p.card) { queue[0] = `札「${G.byId[p.card].title}」を、手帳に挟んだ。`; }
        head(); continue;
      }
      return page(...(Array.isArray(p) ? p : [null, p]));
    }
    s.end ? result() : menu();
  }
  function page(who, text) {
    const b = $('box'); b.className = ''; b.disabled = false; $('menu').replaceChildren();
    b.replaceChildren(...(who ? [el('b', who)] : []), el('span', text), Object.assign(el('span', '次へ'), { id: 'more' }));
    b.focus({ preventScroll: true });
  }
  function menu() {
    save({ s }); setFig(G.where(s).fig); head();
    const b = $('box'), left = DAY - s.used; b.className = 'choose'; b.disabled = true;
    b.replaceChildren(el('span', left ? `どうするか。蝋燭の線は、あと${left}本。` : '蝋燭が燃え尽きた。今日はもう、寝るしかない。'));
    $('menu').replaceChildren(...G.choices(s).map(c => {
      const e = el('button', c.label); e.dataset.id = c.id; e.disabled = !!c.why;
      e.append(el('i', c.why || (c.cost ? `線${LINES[c.cost]}` : '')));
      e.onclick = () => { queue = G.pick(s, c.id); head(); next(); };
      return e;
    }));
  }

  function book() {
    const b = $('book'), close = el('button', '閉じる', 'tool'); close.onclick = () => b.classList.remove('on');
    const parts = Object.entries(CARDS.topics).flatMap(([t, name]) => {
      const have = s.cards.filter(id => id[0] === t);
      return [el('h2', `${name}　${have.length} 枚`), ...have.map(id => {
        const c = G.byId[id], a = el('article'); a.append(el('h3', c.title), el('small', `${CARDS.places[id[1]].name}・${c.who}／${c.when}／${c.sure}`), el('p', c.text), el('p', `――${c.mind}`)); return a;
      })];
    });
    // 覚え書きは、始まりの語りで書いた三行。一行目は墨で消してある
    const memo = STORY.prologue.filter(p => p[0] === '覚え書き').map(([, t], i) => el(i ? 'p' : 's', t));
    b.replaceChildren(close, el('h2', '覚え書き'), ...memo, ...parts); b.classList.add('on'); b.scrollTop = 0; close.focus();
  }

  function cover(...kids) { $('cover').replaceChildren(...kids); $('cover').hidden = false; $('low').hidden = $('clock').hidden = $('tools').hidden = $('where').hidden = true; }
  function play(state, pages) { s = state; queue = pages; clock = place = null; $('cover').hidden = true; $('low').hidden = $('clock').hidden = $('tools').hidden = $('where').hidden = false; head(); next(); }
  function title() {
    setBg('01_kitamon'); setFig(null); $('bg').style.filter = '';
    const go = el('button', '旅を始める', 'tool'), saved = load();
    const from = skip => () => { const n = G.start(); play(n, G.begin(n, skip)); };
    go.onclick = from(false);
    const kids = [el('h1', '二十日あまり'), el('p', '師走三日までに、川港ネーベルへ。訊いた話で、行き先が変わる。この試作はハウゼンまで。'), go];
    if (saved.s && !saved.s.end) { const c = el('button', `${dateOf(saved.s.day)}の続きから`, 'tool'); c.onclick = () => { setBg(G.where(saved.s).bg); play(saved.s, []); }; kids.push(c); }
    if (saved.ends?.length) { const k = el('button', '語りを飛ばして、北門から', 'tool'); k.onclick = from(true); kids.push(k); }
    if (saved.ends?.length) kids.push(el('p', `見た結末：${saved.ends.map(k => STORY.ends[k].name).join('、')}`));
    cover(...kids); go.focus({ preventScroll: true });
  }
  function result() {
    const e = STORY.ends[G.endKey(s)], again = el('button', 'はじめに戻る', 'tool'), ul = el('ul');
    save({ s: null, ends: [...new Set([...(load().ends || []), G.endKey(s)])] });
    const rows = [`${dateOf(s.day)}（${s.day} 日目）　札 ${s.cards.length} 枚`, ...Object.entries(CARDS.topics).map(([t, n]) => `${n}　${s.n[t]}${s.n[t] >= NEED ? '　← 5 に届いた' : ''}`)];
    if (s.usagi) rows.push('（頭巾の娘の足跡のうち 1 は、兎人について訊いた分）');
    if (s.brandt) rows.push('ブラント商会の仕事が選べるようになった'); if (s.chase) rows.push('頭巾の旅人に、橋から尾けられた');
    if (s.skip) rows.push('北の砦から戻った（仮の道）。村を二つ飛ばした');
    if (s.hood) rows.push(`頭巾の旅人に：${HOOD[s.hood]}`);
    if (s.tied) rows.push('代償：店の男と組合の男が同じひとりだと、頭巾の側に知られた');
    if (s.hood && s.end !== 'zolm') rows.push(`ネーベルで待っている一言：${STORY.pippe[G.pippeOf(s)]}`);
    ul.append(...rows.map(r => el('li', r)));
    again.onclick = title; setFig(null); cover(el('h1', G.endName(s)), el('p', e.note), ul, again); $('cover').firstChild.style.fontSize = 'clamp(28px,5vw,46px)'; again.focus({ preventScroll: true });
  }

  $('box').onclick = next; $('open').onclick = book;
  addEventListener('keydown', e => {
    if (e.key === 'Escape') $('book').classList.remove('on');
    if ($('book').classList.contains('on') || !$('cover').hidden) return;
    const b = $('menu').children[+e.key - 1]; if (b && !b.disabled) b.click();
  });
  title();
}
