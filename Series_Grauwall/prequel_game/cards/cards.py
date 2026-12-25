"""話の札の検査と書き出し。python3 cards.py（PyYAML が要る）"""
import itertools, pathlib, re, sys
import yaml

HERE = pathlib.Path(__file__).parent
D = yaml.safe_load((HERE / "cards.yaml").read_text())
T, P, C = D["話題"], D["場所"], D["札"]
BY = {c["id"]: c for c in C}
# 台詞と受け止めに出してはいけない語（企画メモ 第7節と、伏せておく去年の真相）
NG = "ルル シグ アガタ 兎人 灰狼 追手 紅玉 夜啼き 古砦の戦 挟み撃ち 一里塚 ボタン 偽の石 川原".split()


def ending(L, S, K):
    """企画メモ 第6-3節の条件。ハウゼンに着いたあとの選択は見ない。"""
    if L >= 5:
        return "ネーベル（頭巾の追跡）" if K >= 5 else "ネーベル"
    return "白塔" if S >= 5 else "ネーベル"


def check():
    bad = []
    want = {f"{t}{p}" for t, p in itertools.product(T, P)}
    if set(BY) != want or len(C) != 18:
        bad.append(f"札が 3×6 にそろっていない: {want ^ set(BY)}")
    for c in C:
        for w in NG:
            if w in c["台詞"] + c["受け止め"]:
                bad.append(f"{c['id']}: 出してはいけない語「{w}」")
        if c["id"][0] == "L" and c["id"] != "L6" and "見分け" not in c:
            bad.append(f"{c['id']}: 見分けがない")
        if c["絵"] != "なし" and not (HERE.parent / "art/chara" / f"{c['絵']}.png").exists():
            bad.append(f"{c['id']}: 絵がない {c['絵']}")
    # 紅玉だけを訊いて歩くと、どの話題も 5 に届かずノーマルになる（兎人について訊いて +1 でも）
    n = {t: sum(p["紅玉"] == t for p in P.values()) for t in T}
    for plus in (0, 1):
        if n["L"] + plus >= 5 or ending(n["L"] + plus, n["S"], n["K"]) != "ネーベル":
            bad.append(f"紅玉だけの旅がノーマルにならない: {n} +{plus}")
    return bad, n


def md():
    o = ["# 『二十日あまり』話の札 18 枚", "",
         "> `cards.yaml` から `cards.py` で書き出したもの。直すときは `cards.yaml` を直す。",
         "> 台詞は Claude の案。一枚拾うのに線ひとつ（1 時間）。", ""]
    o += ["| | " + " | ".join(t["名"] for t in T.values()) + " | 紅玉を訊くと出る札 |", "|---|" + "---|" * 4]
    for k, p in P.items():
        o.append(f"| {p['名']} | " + " | ".join(BY[f'{t}{k}']["題"] for t in T) + f" | {T[p['紅玉']]['名']} |")
    o += ["", "| 話題 | 訊き方 | 残る跡 |", "|---|---|---|"]
    o += [f"| {t['名']} | {t['訊き方']} | {t['残る跡']} |" for t in T.values()]
    for k, p in P.items():
        o += ["", f"## {p['名']}"]
        for t in T:
            c = BY[f"{t}{k}"]
            o += ["", f"### {c['id']}　{c['題']}（{T[t]['名']}）",
                  f"{c['話し手']}／{c['いつ']}／{c['確かさ']}", ""]
            o += [f"> {l}  " for l in c["台詞"].strip().split("\n")]
            o += ["", f"マスター：{c['受け止め']}", ""]
            if "見分け" in c:
                o.append(f"- 見分け：{c['見分け']}")
            o.append(f"- 裏づけ：{c['裏']}")
    return "\n".join(o) + "\n"


bad, n = check()
if bad:
    sys.exit("\n".join(bad))
(HERE / "話の札.md").write_text(md())
print(f"18 枚、問題なし。紅玉だけを訊くと {n} → ノーマル")
