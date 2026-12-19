#!/usr/bin/env python3
"""INPUT_PACK.md を作る。書き手モデルに渡す前提一式（設定資料の抜粋・既刊のあらすじ・ゲームの企画メモ）。

  python3 build_pack.py            # INPUT_PACK.md と READER_PACK.md を書き出す

- 書き手用（INPUT_PACK.md）：マスターが知っていることに絞った抜粋。マスターの知らない秘密（エーリカの気づき、砦の覚書、マグダの結末など）は入れない。
- 読者用（READER_PACK.md）：読者が第12回までに知っていることだけ（既刊のあらすじ＋ゲームの前提）。設定資料の【秘密】は入れない。
"""
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SG = HERE.parents[2]  # Series_Grauwall
BIBLE = (SG / "SERIES_BIBLE.md").read_text(encoding="utf-8")
LEDGER = (SG / "SERIES_LEDGER.md").read_text(encoding="utf-8")
MEMO = sorted((SG / "prequel_game").glob("企画メモ_v*.md"), key=lambda p: int(re.search(r"v(\d+)", p.name).group(1)))[-1]
MEMO_TXT = MEMO.read_text(encoding="utf-8")


def section(text, head):
    i = text.index("\n" + head) + 1
    m = re.search(r"\n#{2,3} ", text[i + len(head):])
    return text[i:(i + len(head) + m.start()) if m else len(text)].rstrip()


def bullets(text, head, keys):
    body = section(text, head)
    keep = [head + "（抜粋）"]
    for line in body.split("\n"):
        if line.startswith("- ") and any(k in line for k in keys):
            keep.append(line)
    return "\n".join(keep)


def seeds(ids):
    rows = [l for l in BIBLE.split("\n") if re.match(r"^\| S\d+ \|", l) and l.split("|")[1].strip() in ids]
    return "### 10. シリーズの長い糸（抜粋）\n| 番号 | 糸 | 状態 | 中身 |\n|---|---|---|---|\n" + "\n".join(rows)


def memo_part1():
    i = MEMO_TXT.index("## 第1部")
    j = MEMO_TXT.index("### 8. ストーリーの【確認】")
    return MEMO_TXT[i:j].rstrip()


def summaries():
    out = []
    for m in re.finditer(r"^## (第\d+回.*?)$\n(.*?)(?=^## |\Z)", LEDGER, re.S | re.M):
        sm = re.search(r"^SUMMARY: (.*)$", m.group(2), re.M)
        if sm:
            out.append(f"- **{m.group(1)}**：{sm.group(1)}")
    return "\n".join(out)


writer = [
    "# INPUT_PACK — 前日譚ゲーム『二十日あまり』正常ルートの前提",
    f"> build_pack.py が作成。元：SERIES_BIBLE.md、SERIES_LEDGER.md、{MEMO.name}。手で直さない。",
    "## A. 既刊のあらすじ（第1〜11回）", summaries(),
    "## B. ゲームの企画（ストーリーの概略）", memo_part1(),
    "## C. 設定資料の抜粋",
    section(BIBLE, "### 2-1."), section(BIBLE, "### 2-3."), section(BIBLE, "### 2-4."),
    section(BIBLE, "### 3-1."), section(BIBLE, "### 3-2."), section(BIBLE, "### 3-3."),
    section(BIBLE, "### 4-2."), section(BIBLE, "### 5-1."), section(BIBLE, "### 5-4."),
    section(BIBLE, "### 5-5."), section(BIBLE, "### 5-7."),
    section(BIBLE, "### 9-1."),
    bullets(BIBLE, "### 9-6.", ["白塔は紅玉を追い続ける", "白塔の見え方"]),
    bullets(BIBLE, "### 9-8.", ["ゴルム", "砦の鴉"]),
    bullets(BIBLE, "### 9-11.", ["**マスター**", "マスターの道筋", "アガタの旅", "ブラントの裁き"]),
    seeds({"S7", "S11", "S12", "S14", "S18", "S19"}),
]
(HERE / "INPUT_PACK.md").write_text("\n\n".join(writer) + "\n", encoding="utf-8")

reader = [
    "# READER_PACK — 読者が知っていること",
    "> build_pack.py が作成。読者は第1〜12回を読んでいる。作者だけが知る設定は含まない。",
    "## 既刊のあらすじ（第1〜11回）", summaries(),
    "## 第12回の結び（公開済みの本文から）",
    "- 霜月八日の朝、元マスター（名は書かれない）は荷を背負い、北門のほうへ出ていった。蝶結びの革袋は背負い袋の底にある。",
    "- 師走三日の夕方、元マスターは川下から上ってきた舟でネーベルの船着き場に着く。左の靴紐に、北の荒れ野の赤い棘草の実。茶色の頭巾の旅人と並び、問いで返され、旅人は先に坂を上った。",
    "## このゲームについて",
    "- 第12回の出立から船着き場までの「二十日あまり」を、元マスターの一人称「俺」で歩くノベルゲーム。終点と日付は動かない。途中の選択で、第2シリーズの始まりの世界が変わる。",
]
(HERE / "READER_PACK.md").write_text("\n\n".join(reader) + "\n", encoding="utf-8")
print(f"INPUT_PACK.md {len(chr(10).join(writer))} chars / READER_PACK.md {len(chr(10).join(reader))} chars / memo={MEMO.name}")
