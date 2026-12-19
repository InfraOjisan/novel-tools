#!/usr/bin/env python3
"""narrate.py — 章立て（PLAN.yaml）から、語られた材料だけで読者の見立てを計算し、書き手パケットを作る

  python3 tools/narrate.py work/seed0526/PLAN.yaml

出力（PLAN.yaml と同じフォルダ）
  out/author/NARRATION_REPORT.md   作者用：見立てと崩れ（語られた材料だけ）、ネタバレ検査、嘘と心象の義務、フェアの検査
  out/packets/<章>.md              書き手パケット：その章の語り手が知覚したことだけ

読者のモデル（素朴な読者）
- 語り手の知覚は真として受け取る（語り手は心象なしに嘘をつかない）。語り手が居た場所は、語り手のアリバイになる。
- 語られた「名指しの目撃」は、目撃された者のアリバイにも、怪しさにもなる。人影は誰の材料にもならない。
- 他の人物の申し立て（居場所）は信じない。目撃の名指しは怪しさとして効く（真偽は分からない）。
- 死の時間の窓：語られた医師の死亡推定があればそれ。なければ「語られた最後の生存確認〜発見」。
"""
import os, sys, yaml
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sim
from sim import P, ADJ, DIST, TICK, clock, hhmm, dt, spoken

KILL_ACTS = ("を刺した", "を殴った", "を絞めた", "を撃った", "を崖から突き落とした", "に毒を", "の杯に毒", "の水差しに毒")

def load(plan_path):
    plan = yaml.safe_load(open(plan_path, encoding="utf-8"))
    w = sim.World(plan["seed"]).run()
    for ch in plan["chapters"]:
        ch["_spans"] = [(dt(a), dt(b)) for a, b in ch["spans"]]
    return plan, w

def inside(t, spans, t1=None):
    t1 = t if t1 is None else t1
    return any(a <= t <= b or (t <= a and t1 >= a) for a, b in spans)

def N(w, i): return w.A[i].name if i in w.A else (i or "誰か")

# ------------------------------------------------------------------ 章ごとの材料
def material(w, ch):
    a = w.A[ch["narrator"]]
    sp = ch["_spans"]
    perc = [r for r in a.perc if inside(r["t"], sp, r.get("t1"))]
    stays = []
    for p, bel, t0, t1 in a.stays:
        for s0, s1 in sp:
            x0, x1 = max(t0, s0), min(t1, s1)
            if x0 < x1: stays.append((p, bel, x0, x1))
    stmts = [s for s in w.statements if inside(s["t"], sp) and (s["speaker"] == a.id or a.id in s["audience"])]
    exams = [e for e in w.events if e["kind"] == "exam" and inside(e["t"], sp) and any(
        r["kind"] == "told" and r.get("speaker") == "enami" and r["t"] == e["t"] for r in a.perc)]
    if a.id == "enami":
        exams = [e for e in w.events if e["kind"] == "exam" and inside(e["t"], sp)]
    # 死を知る：発見の場に居合わせたか、発見のあとの集まり・話で知る（章の区間が発見の時刻を含むか、その後2時間以内に始まる）
    finds = [e for e in w.events if e["kind"] in ("discovery", "missing") and any(s0 <= e["t"] + 120 and s1 >= e["t"] for s0, s1 in sp)
             and (sim.where(w, a.id, e["t"]) is not None)]
    return {"perc": perc, "stays": stays, "stmts": stmts, "exams": exams, "finds": finds}

# ------------------------------------------------------------------ 読者の見立て（語られた材料だけ）
def reader(w, plan, upto=None):
    """問題編の章（upto まで）の材料から、死ごとの手を下しえた者と怪しさを計算する"""
    chs = [c for c in plan["chapters"] if c["part"] == "problem"]
    if upto: chs = chs[:upto]
    seen = []          # (人, 場所, t0, t1, 出どころ)
    named = []         # (人, 申し立てid, 時刻)
    contra, glimpse, intent = [], [], []
    windows, known_dead = {}, {}
    alive_seen = defaultdict(list)  # 人 -> 生きて語られた時刻
    for ch in chs:
        m = material(w, ch); nid = ch["narrator"]
        for p, bel, t0, t1 in m["stays"]:
            seen.append((nid, p, t0, t1, f"{ch['id']}の語り手自身"))
            alive_seen[nid].append(t1)
        for r in m["perc"]:
            if r["kind"] == "see" and r.get("subject"):
                seen.append((r["subject"], r["place"], r["t"], r.get("t1", r["t"] + TICK), f"{ch['id']}で{N(w, nid)}が見た"))
                alive_seen[r["subject"]].append(r.get("t1", r["t"]))
            if r["kind"] == "contradiction": contra.append((r["subject"], r["t"], ch["id"]))
            if r["kind"] == "see_act": glimpse.append((r["subject"], r["t"], ch["id"]))
        for s in m["stmts"]:
            alive_seen[s["speaker"]].append(s["t"])
            sg = s.get("sighting")
            if sg: named.append((sg["subject"], s["id"], s["t"], ch["id"]))
        for e in m["exams"]:
            windows[e["victim"]] = (tuple(e["window"]), ch["id"])
        for e in m["finds"]:
            known_dead.setdefault(e["victim"], (e["t"], ch["id"]))
        # 語り手の殺意（その章の時点で抱いているもの）は、本人の章で語られうる
        if any(e["kind"] == "resolve" and e["actors"][0] == nid and e["t"] <= ch["_spans"][-1][1] for e in w.events):
            intent.append((nid, ch["id"]))
    rows = []
    for d in w.deaths:
        v = d["victim"]
        if v not in known_dead: continue
        found_t, found_ch = known_dead[v]
        if v in windows:
            win, wch = windows[v]
        else:
            last = max([t for t in alive_seen.get(v, []) if t <= d["t"]] or [sim.T_ARRIVE])
            win, wch = (last, found_t), None
        cons = []
        for c in w.A:
            if c == v: continue
            dead = known_dead.get(c)
            if dead and dead[0] <= win[0]: continue
            if d["method"] != "poison" and covered(w, c, d["place"], win, seen): continue
            cons.append(c)
        rows.append({"victim": v, "death": d, "window": win, "window_from": wch, "found": found_t, "found_ch": found_ch, "consistent": cons})
    return rows, {"seen": seen, "named": named, "contra": contra, "glimpse": glimpse, "intent": intent, "known_dead": known_dead}

def covered(w, c, scene, win, seen):
    near = {scene} | ADJ[scene]
    iv = []
    for who, p, t0, t1, src in seen:
        if who != c or p in near: continue
        hop = DIST[p][scene]
        slack = max(0, 2 * hop * TICK - 2 * TICK)
        iv.append((t0 - slack // 2, t1 + slack // 2))
    iv.sort(); cur = win[0]
    for a, b in iv:
        if a > cur: break
        cur = max(cur, b)
    return cur >= win[1]

def suspicion(w, ev, rows, c, upto_t):
    s, why = 0.0, []
    for r in rows:
        if r["found"] > upto_t: continue
        near = {r["death"]["place"]} | ADJ[r["death"]["place"]]
        hit = [x for x in ev["seen"] if x[0] == c and x[1] in near and x[2] < r["window"][1] and x[3] > r["window"][0] and "語り手自身" not in x[4]]
        if hit: s += 1; why.append(f"{N(w, r['victim'])}の死の窓に現場の近くで見られた（{hit[0][4]}）")
    nm = [x for x in ev["named"] if x[0] == c and x[2] <= upto_t]
    if nm: s += len(nm); why.append(f"目撃で名指し{len(nm)}回（{'、'.join(sorted({x[3] for x in nm}))}）")
    ct = [x for x in ev["contra"] if x[0] == c and x[1] <= upto_t]
    if ct: s += 0.5 * len(ct); why.append(f"申し立ての食い違い{len(ct)}回")
    gl = [x for x in ev["glimpse"] if x[0] == c and x[1] <= upto_t]
    if gl: s += 2 * len(gl); why.append("杯に手を伸ばすのを見られた")
    it = [x for x in ev["intent"] if x[0] == c]
    if it: s += 1; why.append(f"自分の章で殺意を語りうる（{'、'.join(x[1] for x in it)}）")
    return s, why

def illusion(w, plan):
    rows, ev = reader(w, plan)
    out = None
    for k in (3, 4):
        if len(rows) < k + 1: continue
        inter = set(rows[0]["consistent"])
        for r in rows[1:k]: inter &= set(r["consistent"])
        t_k = rows[k - 1]["found"]
        inter = {c for c in inter if c not in ev["known_dead"] or ev["known_dead"][c][0] > t_k}
        if not inter: continue
        sc = {c: suspicion(w, ev, rows[:k], c, rows[k]["found"] - 1) for c in inter}
        order = sorted(inter, key=lambda c: -sc[c][0])
        c = order[0]; margin = sc[c][0] - (sc[order[1]][0] if len(order) > 1 else 0)
        nxt = rows[k]
        if c == nxt["victim"] or (c in ev["known_dead"] and ev["known_dead"][c][0] <= nxt["found"]):
            how = "殺される"
        elif c not in nxt["consistent"]:
            how = "アリバイで外れる"
        else:
            how = None
        cand = {"k": k, "suspect": c, "score": sc[c][0], "why": sc[c][1], "margin": margin, "how": how, "next": nxt,
                "ranking": [(o, sc[o][0]) for o in order[:5]]}
        if how and margin >= 1 and (not out or k > out["k"]): out = cand
        elif not out: out = cand
    return rows, ev, out

# ------------------------------------------------------------------ 検査
def checks(w, plan):
    errs, notes, lies = [], [], []
    for ch in plan["chapters"]:
        a = w.A[ch["narrator"]]; sp = ch["_spans"]
        role = sim.CA["characters"][a.id]["role"]
        if role != "narrator" and ch["part"] == "problem":
            errs.append(f"{ch['id']}：{a.name}は語り手にならない役（{role}）")
        for s0, s1 in sp:
            d = next((x for x in w.deaths if x["victim"] == a.id), None)
            if d and s1 > d["t"] + (0 if ch["part"] == "solution" else -TICK):
                if ch["part"] == "problem": errs.append(f"{ch['id']}：語り手{a.name}は{clock(d['t'])}に死ぬ。問題編の章は死の前で切る")
        m = material(w, ch)
        for r in m["perc"]:
            if ch["part"] == "problem" and r["kind"] == "act" and any(k in r.get("what", "") for k in KILL_ACTS):
                errs.append(f"{ch['id']}：語り手が自分の犯行を知覚している（{r['clock']} {r['what']}）。章の区間を外す")
            if ch["part"] == "problem" and r["kind"] == "last":
                errs.append(f"{ch['id']}：語り手の最期が問題編に入っている（{r['clock']}）")
            if r["kind"] == "act" and not any(k in r.get("what", "") for k in KILL_ACTS):
                notes.append(f"{ch['id']}：{a.name}の行為「{r['what']}」（{r['clock']}）——語るか省くかを決める")
        # 章の外で、本人がすでにしていること（省略）
        if ch["part"] == "problem":
            past = [e for e in w.events if e["kind"] in ("murder", "poison_cup", "poison_carafe") and e["actors"][0] == a.id and e["t"] < sp[0][0]]
            if past:
                notes.append(f"{ch['id']}：{a.name}は章の前に手を下している（{'、'.join(clock(e['t']) + ' ' + e['kind'] for e in past)}）。この章では省略。解答編で回収")
        for s in m["stmts"]:
            if s["speaker"] != a.id: continue
            for c in s["claims"]:
                if not c["true"]:
                    lies.append({"ch": ch["id"], "who": a.name, "clock": s["clock"], "claim": f"{c['t0s']}〜{c['t1s']}は{c['place']}" + (f"で{N(w, c['with'])}と一緒" if c.get("with") else ""),
                                 "truth": P[c["true_place"]]["name"], "motive": c.get("lie_motive", "")})
            sg = s.get("sighting")
            if sg and not sg["true"]:
                lies.append({"ch": ch["id"], "who": a.name, "clock": s["clock"], "claim": f"{N(w, sg['subject'])}を{sg['t']}に{sg['place']}で見た", "truth": "作り話", "motive": "偽の目撃"})
    return errs, notes, lies

def fairness(w, plan, ev):
    """死ごとに、問題編に置かれた真相への手がかりと、解答編の出どころ"""
    probs = [c for c in plan["chapters"] if c["part"] == "problem"]
    sols = [c for c in plan["chapters"] if c["part"] == "solution"]
    out = []
    for d in w.deaths:
        k = d["by"]; near = {d["place"]} | ADJ[d["place"]]
        clues = []
        for who, p, t0, t1, src in ev["seen"]:
            if who == k and p in near and abs(t0 - d["t"]) <= 90 and "語り手自身" not in src:
                clues.append(f"{src}：{N(w, k)}が{P[p]['name']}（{hhmm(t0)}）")
        for ch in probs:
            m = material(w, ch)
            for r in m["perc"]:
                if r["kind"] == "silhouette" and r.get("true_subject") == k and r["place"] in near and abs(r["t"] - d["t"]) <= 30:
                    clues.append(f"{ch['id']}：{N(w, ch['narrator'])}が{P[r['place']]['name']}で人影（{hhmm(r['t'])}、正体は{N(w, k)}）")
                if r["kind"] == "see_act" and r.get("subject") == k:
                    clues.append(f"{ch['id']}：{N(w, ch['narrator'])}が「{r['what']}」（{hhmm(r['t'])}）")
            for s in m["stmts"]:
                if s["speaker"] == k and s.get("lie"):
                    clues.append(f"{ch['id']}：{N(w, k)}の申し立てに偽り（{s['clock']}）")
        if d["method"] == "poison":
            ex = next((e for e in w.events if e["kind"] in ("poison_cup", "poison_carafe") and e.get("victim") == d["victim"]), None)
            if ex: clues.append(f"（毒の手段：{ex['kind']}、{clock(ex['t'])}）")
        srcs = []
        for ch in sols:
            m = material(w, ch)
            if any(r["kind"] == "last" and r.get("subject") == k for r in m["perc"]) and ch["narrator"] == d["victim"]:
                srcs.append(f"{ch['id']}（被害者本人が犯人を見た）")
            elif any(r["kind"] == "act" and N(w, d["victim"]) in r.get("what", "") for r in m["perc"]) and ch["narrator"] == k:
                srcs.append(f"{ch['id']}（手を下した本人が語る）")
            elif any((r.get("subject") == k or r.get("true_subject") == k) and r["place"] in near and abs(r["t"] - d["t"]) <= 30 for r in m["perc"]):
                srcs.append(f"{ch['id']}（{N(w, ch['narrator'])}が近くで見ていた）")
            elif d["method"] == "poison" and any(r["kind"] == "see_act" and r.get("subject") == k for r in m["perc"]):
                srcs.append(f"{ch['id']}（{N(w, ch['narrator'])}が毒を盛る手つきを見た）")
        out.append({"d": d, "clues": clues, "srcs": srcs})
    return out

# ------------------------------------------------------------------ 書き手パケット
def packet(w, ch, path):
    a = w.A[ch["narrator"]]; m = material(w, ch)
    L = [f"# {ch['id']}　語り手：{a.name}", "",
         f"- 人物：{sim.CA['characters'][a.id]['desc']}。自室は{P[a.room]['name']}（家の者は「{spoken(a.room)}」と呼ぶ）",
         f"- 区間：" + "／".join(f"{clock(s0)}〜{clock(s1)}" for s0, s1 in ch["_spans"]),
         f"- この章の狙い：{' '.join(ch['aim'].split())}", "",
         "## 書き方の規則", "",
         "- 語り手が見た・聞いた・したことだけを書く。見ていないことは書かない（嘘をつく場面だけは例外。下の「嘘」を参照）。",
         "- 嘘をつく場面では、それが嘘だと読者に分かる心象を必ず添える。",
         "- 省くのは自由。ただし、書いた時間の流れは途切れないように（眠り・場面の切れ目は明示してよい）。",
         "- 部屋は家の中の呼び方（「三号室」「二階の廊下」など）で書く。東西の別は、窓の外や裏階段の先など、語り手が実際に目にした手がかりで示す。",
         "- 人影は人影のまま書く。誰だったかを推し量って名を書かない。", "",
         "## 時系列（語り手の知覚）", ""]
    items = []
    sees = [r for r in m["perc"] if r["kind"] == "see" and r.get("subject")]
    for p, bel, t0, t1 in m["stays"]:
        if sim.passage(p) and t1 - t0 <= TICK and not bel:
            continue                                   # 通り過ぎただけの廊下は、そこで人を見たときだけ書く
        name = P[bel]["name"] if bel else P[p]["name"]
        note = "（と本人は思っている。まだ取り違えに気づいていない）" if bel else ""
        def span_txt(r):
            a0, a1 = max(r["t"], t0), min(r.get("t1", r["t"]), t1)
            return "" if (a0 <= t0 + TICK and a1 >= t1 - TICK) else f"{hhmm(a0)}〜{hhmm(a1)}"
        here = sorted({N(w, r["subject"]) + ("（眠っている）" if r.get("subject_asleep") else "") + (f"（{span_txt(r)}）" if span_txt(r) else "")
                       for r in sees if r["place"] == p and t0 <= r["t"] < t1})
        far = sorted({f"{N(w, r['subject'])}（{P[r['place']]['name']}に見える）" for r in sees if r["place"] != p and t0 <= r["t"] < t1})
        who = "、".join(here + far)
        items.append((t0, f"{hhmm(t0)}〜{hhmm(t1)}　{name}にいる{note}" + (f"。居合わせた人：{who}" if who else "")))
    for p, bel, t0, t1 in m["stays"]:
        if sim.passage(p) and t1 - t0 <= TICK and not bel:
            ws = sorted({N(w, r["subject"]) for r in sees if r["place"] == p and t0 <= r["t"] < t1})
            if ws: items.append((t0, f"{hhmm(t0)}　{P[p]['name']}を通る。{'、'.join(ws)}とすれ違う"))
    for r in m["perc"]:
        k = r["kind"]; t = r["t"]
        if k == "see":
            pass
        elif k == "silhouette":
            pl = r["place"]
            if r.get("from") and r["from"] != sim.where(w, a.id, t) and r["from"] in P:   # 取り違えている最中
                pl = r["from"] if r["place"] == sim.where(w, a.id, t) else r["place"]
            items.append((t, f"{hhmm(t)}　暗がりに人影（{P[pl]['name']}）。顔は分からない"))
        elif k == "hear":
            items.append((t, f"{hhmm(t)}　{ {'scream': '悲鳴', 'gunshot': '銃声', 'thud': '重い物音', 'knock': '扉を叩く音', 'lock': '錠の音'}.get(r['sound'], r['sound']) }を聞く（{r['source']}から）" + ("。目が覚める" if r.get("woke") else "")))
        elif k == "told" and r.get("what"):
            items.append((t, f"{hhmm(t)}　{N(w, r.get('speaker'))}から聞く：「{r['what']}」"))
        elif k == "find":
            items.append((t, f"{hhmm(t)}　{r['what']}のを見つける"))
        elif k == "act":
            items.append((t, f"{hhmm(t)}　（自分の行為）{r['what']}"))
        elif k == "see_act":
            items.append((t, f"{hhmm(t)}　{r['what']}のを見る"))
        elif k == "contradiction":
            items.append((t, f"{hhmm(t)}　気づく：{r['what']}"))
        elif k == "reoriented":
            items.append((t, f"{hhmm(t)}　場所を取り違えていたと気づく（{r['why']}）"))
        elif k == "sleep":
            items.append((t, f"{hhmm(t)}　眠る"))
        elif k == "wake":
            items.append((t, f"{hhmm(t)}　目を覚ます"))
        elif k == "last":
            items.append((t, f"{hhmm(t)}　【最期】{r['what']}"))
    for e in w.events:
        if e["kind"] in ("break_door", "search_unlock", "will", "boat_lost", "pact", "open_door", "knock") and inside(e["t"], ch["_spans"]) and a.id in e["actors"]:
            txt = e.get("note") or {"open_door": f"{N(w, e['actors'][0])}が扉を開け、{N(w, e['actors'][1])}を入れる",
                                    "knock": f"{N(w, e['actors'][0])}が{P[e['place']]['name']}の扉を叩く"}.get(e["kind"], e["kind"])
            items.append((e["t"], f"{hhmm(e['t'])}　（その場の出来事）{txt}"))
    items.sort(key=lambda x: x[0])
    L += [f"- {x[1]}" for x in items]
    if m["stmts"]:
        L += ["", "## 集まりでの申し立て（語り手が聞いたもの）", ""]
        for s in m["stmts"]:
            merged = []
            for c in s["claims"]:
                if merged and merged[-1]["place"] == c["place"] and merged[-1].get("with") == c.get("with"):
                    merged[-1] = {**merged[-1], "t1s": c["t1s"]}
                else:
                    merged.append(dict(c))
            cl = "、".join(f"{c['t0s']}〜{c['t1s']}は{c['place']}" + (f"（{N(w, c['with'])}と一緒）" if c.get("with") else "") for c in merged) or "（特になし）"
            sg = s.get("sighting")
            sgs = f"。目撃：「{N(w, sg['subject'])}を{sg['t']}ごろ{sg['place']}で見た」" if sg else ""
            if s["speaker"] == a.id:
                L.append(f"- {s['clock'][4:]}　**語り手自身**：{cl}{sgs}")
                for c in s["claims"]:
                    if not c["true"]:
                        L.append(f"  - 【嘘】「{c['t0s']}〜{c['t1s']}は{c['place']}" + (f"で{N(w, c['with'])}と一緒" if c.get("with") else "") +
                                 f"」——本当は{P[c['true_place']]['name']}。動機：{c.get('lie_motive', '')}。**心象を添える**")
                if sg and not sg["true"]:
                    L.append(f"  - 【嘘】目撃は作り話。**心象を添える**")
            else:
                L.append(f"- {s['clock'][4:]}　{N(w, s['speaker'])}：{cl}{sgs}")
    open(path, "w", encoding="utf-8").write("\n".join(L) + "\n")

# ------------------------------------------------------------------ 報告
def report(w, plan, path):
    rows, ev, il = illusion(w, plan)
    errs, notes, lies = checks(w, plan)
    fair = fairness(w, plan, ev)
    L = [f"# 語りの検査 — seed {plan['seed']} {plan.get('title', '')}", ""]
    L += ["## 章立て", "", "| 章 | 編 | 語り手 | 区間 |", "|---|---|---|---|"]
    for ch in plan["chapters"]:
        L.append(f"| {ch['id']} | {'問題' if ch['part'] == 'problem' else '解答'} | {N(w, ch['narrator'])} | " + "／".join(f"{clock(a)}〜{hhmm(b)}" for a, b in ch["_spans"]) + " |")
    L += ["", "## 見立てと崩れ（問題編で語られた材料だけ）", ""]
    if il:
        L.append(f"- 第1〜{il['k']}の死まで、いちばん怪しく見えるのは **{N(w, il['suspect'])}**（怪しさ {il['score']}、二番手との差 {il['margin']}）")
        for x in il["why"]: L.append(f"  - {x}")
        L.append(f"- 怪しさの順：" + "、".join(f"{N(w, c)} {s}" for c, s in il["ranking"]))
        nx = il["next"]
        if il["how"]:
            L.append(f"- 第{il['k'] + 1}の死（{N(w, nx['victim'])}、{nx['found_ch']}で発見）で、{N(w, il['suspect'])}は**{il['how']}**。崩れは解答編より前に見える")
        else:
            L.append(f"- **崩れない**：第{il['k'] + 1}の死でも{N(w, il['suspect'])}は手を下しえる")
        ok = il["how"] and il["margin"] >= 1
        L.append(f"- 判定：{'成立' if ok else '不成立'}")
    else:
        L.append("- 見立てが立たない")
    L += ["", "| 死 | 被害者 | 発見の章 | 読者に見える窓 | 窓の出どころ | 手を下しえた者 |", "|---|---|---|---|---|---|"]
    for i, r in enumerate(rows, 1):
        L.append(f"| {i} | {N(w, r['victim'])} | {r['found_ch']} | {hhmm(r['window'][0])}〜{hhmm(r['window'][1])} | {r['window_from'] or '最後の生存確認〜発見'} | {'、'.join(N(w, c) for c in r['consistent'])} |")
    L += ["", "## ネタバレ検査", ""] + ([f"- ✗ {e}" for e in errs] or ["- 問題なし"])
    L += ["", "## 嘘と心象の義務（語り手の嘘）", ""]
    L += [f"- {x['ch']} {x['who']}（{x['clock']}）：「{x['claim']}」——本当は{x['truth']}。動機：{x['motive']}" for x in lies] or ["- なし"]
    L += ["", "## 語るか省くか（語り手の行為）・章の外で済ませていること", ""] + [f"- {n}" for n in notes]
    L += ["", "## フェアの検査（死ごとの手がかり）", "", "| 死 | 被害者 | 手を下した者 | 問題編の手がかり | 解答編の出どころ |", "|---|---|---|---|---|"]
    for i, f in enumerate(fair, 1):
        d = f["d"]
        L.append(f"| {i} | {N(w, d['victim'])} | {N(w, d['by'])}（{sim.METHOD[d['method']]}） | {'<br>'.join(f['clues']) or '**なし**'} | {'<br>'.join(f['srcs']) or '**なし**'} |")
    open(path, "w", encoding="utf-8").write("\n".join(L) + "\n")
    return il, errs

def main():
    plan_path = sys.argv[1]
    base = os.path.dirname(os.path.abspath(plan_path))
    plan, w = load(plan_path)
    os.makedirs(os.path.join(base, "out", "author"), exist_ok=True)
    os.makedirs(os.path.join(base, "out", "packets"), exist_ok=True)
    il, errs = report(w, plan, os.path.join(base, "out", "author", "NARRATION_REPORT.md"))
    for ch in plan["chapters"]:
        packet(w, ch, os.path.join(base, "out", "packets", f"{ch['id']}.md"))
    print(open(os.path.join(base, "out", "author", "NARRATION_REPORT.md"), encoding="utf-8").read())

if __name__ == "__main__":
    main()
