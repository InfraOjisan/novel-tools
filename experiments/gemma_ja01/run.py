#!/usr/bin/env python3
"""gemma_ja01：NanoGPT の創作向けモデルに、同じお題を日本語で書かせて比べる（標準ライブラリのみ）

  python3 run.py check          モデル名が定額の枠に入っているかを見る（キー不要）
  python3 run.py write [id ...] 書かせる。止まっても、もう一度打てば続きから
  python3 run.py report         集計.md と、書き手を伏せた 読み比べ.md を書く

キーは環境変数か上の階層の .env の NANOGPT_API_KEY。
送り先は定額専用の入口だけなので、枠の外のモデルに従量課金されることはない想定。
"""
import json, os, random, re, sys, time, urllib.error, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
BASE = "https://nano-gpt.com/api/subscription/v1"
CFG = json.loads((HERE / "models.json").read_text(encoding="utf-8"))
UA = {"User-Agent": "novel-tools", "Content-Type": "application/json"}


def key():
    if os.environ.get("NANOGPT_API_KEY"):
        return os.environ["NANOGPT_API_KEY"].strip()
    for d in [HERE, *HERE.parents]:
        f = d / ".env"
        if f.is_file():
            for line in f.read_text(encoding="utf-8").splitlines():
                k, _, v = line.strip().removeprefix("export ").partition("=")
                if k.strip() == "NANOGPT_API_KEY" and v.strip():
                    return v.strip().strip("\"'")
    sys.exit("NANOGPT_API_KEY が見つかりません（.env に書いてください）")


def http(path, body=None, k=None, timeout=300):
    h = dict(UA, **({"Authorization": f"Bearer {k}"} if k else {}))
    req = urllib.request.Request(BASE + path, headers=h, data=json.dumps(body).encode() if body else None)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def check():
    have = {m["id"] for m in http("/models")["data"]}
    bad = [m["slug"] for m in CFG["models"] if m["slug"] not in have]
    print("枠の外か、名前が違う：" + "、".join(bad) if bad else f"{len(CFG['models'])} モデルとも定額の枠にあります")
    return not bad


def one(job, k):
    m, task, n = job
    f = OUT / f"{task}__{m['id']}__{n}.json"
    if f.exists():
        return
    t = CFG["tasks"][task]
    body = {"model": m["slug"], "temperature": CFG["temperature"], "top_p": CFG["top_p"], "max_tokens": t["max_tokens"],
            "messages": [{"role": "user", "content": (HERE / f"task_{task}.md").read_text(encoding="utf-8").strip()}]}
    for a in range(4):
        try:
            t0 = time.time()
            d = http("/chat/completions", body, k)
            c = d["choices"][0]
            text = (c["message"].get("content") or "").strip()
            rec = {"model": m["id"], "slug": m["slug"], "returned_model": d.get("model"), "task": task, "run": n,
                   "seconds": round(time.time() - t0, 1), "finish": c.get("finish_reason"), "usage": d.get("usage"), "text": text}
            f.write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
            print(f"{f.stem}：{len(text)}字 {rec['seconds']}秒 {rec['finish']}")
            return
        except urllib.error.HTTPError as e:
            msg = f"{e.code} {e.read().decode('utf-8', 'replace')[:200]}"
            if e.code in (400, 401, 402, 403, 404):
                print(f"{f.stem}：止まった {msg}"); return
        except (OSError, ValueError, KeyError) as e:
            msg = repr(e)[:200]
        time.sleep(10 * (a + 1))
    print(f"{f.stem}：止まった {msg}")


def write(ids):
    if not check():
        sys.exit("models.json を直してください")
    k = key(); OUT.mkdir(exist_ok=True)
    jobs = [(m, t, n) for t, c in CFG["tasks"].items() for m in CFG["models"] if not ids or m["id"] in ids for n in range(1, c["runs"] + 1)]
    # 混みやすい配信元（ArliAI）のモデルは一本ずつ、ほかは八本ずつ
    with ThreadPoolExecutor(1) as slow, ThreadPoolExecutor(8) as fast:
        for j in jobs:
            (slow if j[0].get("lane") == "arli" else fast).submit(one, j, k)


# 機械で数えられる壊れだけを拾う。文のおかしさは読んで判定する
def not_japanese(c):  # 日本語の文字コードにない漢字（中国の簡体字など）
    try: c.encode("cp932"); return False
    except UnicodeEncodeError: return "\u4e00" <= c <= "\u9fff"


SPEECH = {"わし": "ゲンの一人称", "草履": "草履", "ゲン": "ゲン", "ミオ": "ミオ"}
FEEL = re.compile(r"悲し|切な|寂し|哀し|辛い|つらい")


def faults(t):
    x = []
    if re.search(r"[A-Za-z]{3,}", t): x.append("英字")
    if re.search(r"[\uac00-\ud7af\u0400-\u04ff\u0e00-\u0e7f\u0600-\u06ff]", t): x.append("他言語の文字")
    s = sorted({c for c in t if not_japanese(c)})
    if s: x.append("日本語にない漢字 " + "".join(s))
    if t and len(re.findall(r"[ぁ-ん]", t)) / len(t) < 0.25: x.append("ひらがなが少ない")
    ss = [s for s in re.split(r"[。\n]", t) if len(s) > 12]
    if len(ss) != len(set(ss)): x.append("同じ文の繰り返し")
    if re.search(r"^(#|\*\*|---)", t, re.M): x.append("記号の飾り")
    return x


def grams(t): return {t[i:i + 2] for i in range(len(t) - 1)}


def report():
    rs = [json.loads(f.read_text(encoding="utf-8")) for f in sorted(OUT.glob("*.json"))]
    o = ["# gemma_ja01 集計", "", "機械で数えた分だけ。文の壊れと出来は読んで判定する。", ""]
    for task, c in CFG["tasks"].items():
        lo, hi = c["chars"]
        o += [f"## {task}（{lo}〜{hi}{'語' if c.get('lang') == 'en' else '字'}）", "", "| モデル | 本数 | 字数 | 範囲内 | 秒（中央） | 似かた | 機械で拾った壊れ | 約束 |", "|---|---|---|---|---|---|---|---|"]
        for m in CFG["models"]:
            r = [x for x in rs if x["task"] == task and x["model"] == m["id"]]
            if not r: continue
            en = c.get("lang") == "en"
            ts = [x["text"] for x in r]; n = [len(t.split()) if en else len(re.sub(r"\s", "", t)) for t in ts]
            g = [grams(t) for t in ts]
            j = [len(a & b) / max(1, len(a | b)) for i, a in enumerate(g) for b in g[i + 1:]]
            fc = Counter(f.split()[0] for t in ts for f in (["日本語が混じる"] if en and re.search(r"[ぁ-ん]", t) else [] if en else faults(t)))
            rule = ""
            if task == "hashi":
                miss = Counter(v for t in ts for w, v in SPEECH.items() if w not in t)
                if (q := sum(bool(FEEL.search(t)) for t in ts)): miss["感情語"] = q
                rule = "、".join(f"{a}{'あり' if a == '感情語' else 'なし'}×{b}" for a, b in miss.items()) or "守った"
            cut = sum(x["finish"] == "length" for x in r)
            sec = sorted(x["seconds"] for x in r)[len(r) // 2]
            o.append(f"| {m['id']} | {len(r)} | {min(n)}〜{max(n)} | {sum(lo <= a <= hi for a in n)}/{len(r)} | {sec} | {sum(j) / len(j) if j else 0:.3f} | "
                     + ("、".join(f"{a}×{b}" for a, b in fc.items()) or "なし") + (f"、途中切れ×{cut}" if cut else "") + f" | {rule} |")
        o.append("")
    (HERE / "集計.md").write_text("\n".join(o), encoding="utf-8")
    random.Random(7).shuffle(rs)
    b, k = ["# 読み比べ（書き手は伏せてある。答えは 答え.md）", ""], ["# 答え", ""]
    for task in CFG["tasks"]:
        for i, x in enumerate([x for x in rs if x["task"] == task], 1):
            b += [f"## {task}-{i:02}", "", x["text"], ""]; k.append(f"- {task}-{i:02}：{x['model']} {x['run']}回目")
    (HERE / "読み比べ.md").write_text("\n".join(b), encoding="utf-8")
    (HERE / "答え.md").write_text("\n".join(k) + "\n", encoding="utf-8")
    print(f"{len(rs)} 本を集計しました")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "check": check()
    elif cmd == "write": write(sys.argv[2:])
    elif cmd == "report": report()
    else: print(__doc__)
